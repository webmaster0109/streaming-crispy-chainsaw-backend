import json
import os
import re
import time
from datetime import datetime
from urllib.error import URLError
from urllib.parse import urlencode
from urllib.request import urlopen

from django.core.management.base import BaseCommand, CommandError
from django.db import OperationalError
from django.db.models import Q
from django.utils.text import slugify

from apps.streaming.models import CastMember, Genre, Title, TitleCast

TMDB_BASE_URL = "https://api.themoviedb.org/3"
TMDB_IMAGE_BASE = "https://image.tmdb.org/t/p/original"
SLUG_ID_PATTERN = re.compile(r"-(movie|series)-(\d+)$")


class Command(BaseCommand):
    help = "Backfill and sync full TMDB metadata for existing titles"

    def add_arguments(self, parser):
        parser.add_argument("--api-key", type=str, default="")
        parser.add_argument("--language", type=str, default="en-US")
        parser.add_argument("--missing-only", action="store_true")
        parser.add_argument("--limit", type=int, default=0)
        parser.add_argument("--sleep-ms", type=int, default=0)

    def _get_json(self, path: str, params: dict) -> dict:
        url = f"{TMDB_BASE_URL}{path}?{urlencode(params)}"
        attempts = 5
        for attempt in range(1, attempts + 1):
            try:
                with urlopen(url, timeout=30) as response:
                    return json.loads(response.read().decode("utf-8"))
            except URLError:
                if attempt == attempts:
                    raise
                time.sleep(attempt)
        return {}

    def _parse_date(self, value: str):
        if not value:
            return None
        try:
            return datetime.strptime(value, "%Y-%m-%d").date()
        except ValueError:
            return None

    def _poster(self, path: str) -> str:
        if not path:
            return ""
        return f"{TMDB_IMAGE_BASE}{path}"

    def _extract_credits(self, detail: dict):
        credits = detail.get("credits", {})
        cast_members = credits.get("cast", [])[:20]
        crew_members = credits.get("crew", [])

        cast = []
        for c in cast_members:
            if not c.get("name") or not c.get("id"):
                continue
            cast.append(
                {
                    "tmdb_person_id": c.get("id"),
                    "name": c.get("name", ""),
                    "character": c.get("character", ""),
                    "profile_path": self._poster(c.get("profile_path")),
                    "credit_order": c.get("order", 999),
                    "gender": c.get("gender", 0) or 0,
                    "known_for_department": c.get("known_for_department", ""),
                    "popularity": float(c.get("popularity", 0.0) or 0.0),
                }
            )

        writer_jobs = {"Writer", "Screenplay", "Story", "Teleplay"}
        directors = []
        writers = []
        seen_directors = set()
        seen_writers = set()
        for crew in crew_members:
            name = crew.get("name")
            if not name:
                continue
            job = crew.get("job", "")
            dept = crew.get("department", "")
            if job == "Director" and name not in seen_directors:
                directors.append(name)
                seen_directors.add(name)
            if (job in writer_jobs or dept == "Writing") and name not in seen_writers:
                writers.append(name)
                seen_writers.add(name)

        creators = [c.get("name") for c in detail.get("created_by", []) if c.get("name")]
        return cast, directors[:10], writers[:10], creators[:10]

    def _extract_keywords(self, detail: dict, kind: str):
        if kind == Title.MOVIE:
            raw = detail.get("keywords", {}).get("keywords", [])
        else:
            raw = detail.get("keywords", {}).get("results", [])
        return [x.get("name") for x in raw if x.get("name")][:20]

    def _sync_title_cast(self, title: Title, cast_payload: list):
        TitleCast.objects.filter(title=title).delete()
        rows = []
        for person in cast_payload:
            member = self._upsert_cast_member_with_retry(person)
            rows.append(
                TitleCast(
                    title=title,
                    cast_member=member,
                    character_name=person.get("character", "")[:255],
                    credit_order=int(person.get("credit_order", 999) or 999),
                )
            )
        if rows:
            TitleCast.objects.bulk_create(rows, ignore_conflicts=True)

    def _upsert_cast_member_with_retry(self, person: dict):
        attempts = 5
        for attempt in range(1, attempts + 1):
            try:
                member, _ = CastMember.objects.update_or_create(
                    tmdb_person_id=person["tmdb_person_id"],
                    defaults={
                        "name": person.get("name", ""),
                        "profile_url": person.get("profile_path", ""),
                        "known_for_department": person.get("known_for_department", ""),
                        "gender": person.get("gender", 0) or 0,
                        "popularity": float(person.get("popularity", 0.0) or 0.0),
                    },
                )
                return member
            except OperationalError as exc:
                if "database is locked" not in str(exc).lower() or attempt == attempts:
                    raise
                time.sleep(0.3 * attempt)

    def _backfill_tmdb_ids(self):
        updated = 0
        for title in Title.objects.filter(Q(tmdb_id__isnull=True) | Q(tmdb_id=0)).only("id", "slug"):
            match = SLUG_ID_PATTERN.search(title.slug or "")
            if not match:
                continue
            title.tmdb_id = int(match.group(2))
            title.save(update_fields=["tmdb_id"])
            updated += 1
        return updated

    def handle(self, *args, **options):
        api_key = options["api_key"] or os.getenv("TMDB_API_KEY", "")
        language = options["language"]
        missing_only = options["missing_only"]
        limit = max(0, options["limit"])
        sleep_ms = max(0, options["sleep_ms"])
        if not api_key:
            raise CommandError("TMDB API key missing. Use --api-key or set TMDB_API_KEY.")

        filled_ids = self._backfill_tmdb_ids()
        self.stdout.write(self.style.SUCCESS(f"Backfilled tmdb_id for {filled_ids} titles from slug."))

        queryset = Title.objects.exclude(tmdb_id__isnull=True).exclude(tmdb_id=0).order_by("id")
        if missing_only:
            queryset = queryset.filter(
                Q(cast=[])
                | Q(directors=[])
                | Q(writers=[])
                | Q(release_date__isnull=True)
                | Q(original_language="")
                | Q(title_casts__isnull=True)
            ).distinct()
        if limit:
            queryset = queryset[:limit]

        processed = 0
        updated = 0
        failed = 0

        for title in queryset:
            processed += 1
            media_type = "movie" if title.kind == Title.MOVIE else "tv"
            try:
                detail = self._get_json(
                    f"/{media_type}/{title.tmdb_id}",
                    {
                        "api_key": api_key,
                        "language": language,
                        "append_to_response": "credits,keywords,videos",
                    },
                )
            except Exception as exc:
                failed += 1
                self.stdout.write(self.style.WARNING(f"[{processed}] {title.title}: fetch failed: {exc}"))
                continue

            cast, directors, writers, creators = self._extract_credits(detail)
            videos = detail.get("videos", {}).get("results", [])
            trailer_url = ""
            for video in videos:
                if video.get("site") == "YouTube" and video.get("type") in ("Trailer", "Teaser") and video.get("key"):
                    trailer_url = f"https://www.youtube.com/watch?v={video['key']}"
                    break

            episode_runtime = detail.get("episode_run_time") or []
            title.original_title = (
                detail.get("original_title")
                or detail.get("original_name")
                or title.original_title
                or title.title
            )
            title.description = detail.get("overview") or title.description or "Synopsis coming soon."
            title.tagline = detail.get("tagline", "") or title.tagline
            title.release_date = self._parse_date(detail.get("release_date")) or title.release_date
            title.end_date = self._parse_date(detail.get("last_air_date")) or title.end_date
            title.duration_minutes = detail.get("runtime") or (episode_runtime[0] if episode_runtime else title.duration_minutes)
            title.number_of_seasons = detail.get("number_of_seasons") or title.number_of_seasons
            title.number_of_episodes = detail.get("number_of_episodes") or title.number_of_episodes
            title.status = detail.get("status", "") or title.status
            title.original_language = detail.get("original_language") or title.original_language
            title.vote_average = float(detail.get("vote_average", title.vote_average) or 0.0)
            title.vote_count = int(detail.get("vote_count", title.vote_count) or 0)
            title.popularity = float(detail.get("popularity", title.popularity) or 0.0)
            title.budget = int(detail.get("budget", title.budget) or 0)
            title.revenue = int(detail.get("revenue", title.revenue) or 0)
            title.homepage_url = detail.get("homepage", "") or title.homepage_url
            title.imdb_id = detail.get("imdb_id", "") or title.imdb_id
            title.poster_url = self._poster(detail.get("poster_path")) or title.poster_url
            title.backdrop_url = self._poster(detail.get("backdrop_path")) or title.backdrop_url
            title.trailer_url = trailer_url or title.trailer_url
            title.spoken_languages = [
                x.get("english_name") or x.get("name")
                for x in detail.get("spoken_languages", [])
                if x.get("english_name") or x.get("name")
            ]
            title.production_countries = [x.get("name") for x in detail.get("production_countries", []) if x.get("name")]
            title.production_companies = [x.get("name") for x in detail.get("production_companies", []) if x.get("name")]
            title.networks = [x.get("name") for x in detail.get("networks", []) if x.get("name")]
            title.keywords = self._extract_keywords(detail, title.kind)
            title.cast = cast
            title.directors = directors
            title.writers = writers
            title.creators = creators
            title.save()

            raw_genres = detail.get("genres", [])
            if raw_genres:
                local_genres = []
                for raw in raw_genres:
                    name = raw.get("name")
                    if not name:
                        continue
                    genre, _ = Genre.objects.get_or_create(slug=slugify(name), defaults={"name": name})
                    local_genres.append(genre)
                if local_genres:
                    title.genres.set(local_genres)

            self._sync_title_cast(title, cast)
            updated += 1

            if sleep_ms:
                time.sleep(sleep_ms / 1000)

        self.stdout.write(
            self.style.SUCCESS(
                f"TMDB detail sync complete. processed={processed}, updated={updated}, failed={failed}"
            )
        )
