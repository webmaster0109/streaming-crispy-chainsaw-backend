import json
import os
import time
from datetime import datetime
from urllib.parse import urlencode
from urllib.error import URLError
from urllib.request import urlopen

from django.core.management.base import BaseCommand, CommandError
from django.db import OperationalError
from django.utils.text import slugify

from apps.streaming.models import Genre, Title, CastMember, TitleCast

TMDB_BASE_URL = "https://api.themoviedb.org/3"
TMDB_IMAGE_BASE = "https://image.tmdb.org/t/p/original"
ANIMATION_GENRE_ID = 16


class Command(BaseCommand):
    help = "Import movies, series, and animation titles from TMDB"

    def add_arguments(self, parser):
        parser.add_argument("--api-key", type=str, default="")
        parser.add_argument("--pages", type=int, default=5)
        parser.add_argument("--page-start", type=int, default=1)
        parser.add_argument("--page-end", type=int, default=0)
        parser.add_argument("--language", type=str, default="en-US")
        parser.add_argument(
            "--only-kind",
            type=str,
            choices=("all", "movie", "series"),
            default="all",
            help="Import only one media kind. Defaults to all.",
        )
        parser.add_argument(
            "--discover-only",
            action="store_true",
            help="Use only discover endpoints (faster, broad catalog ingestion).",
        )
        parser.add_argument(
            "--skip-detail-fetch",
            action="store_true",
            help="Skip per-title TMDB detail fetch during import (use sync command later).",
        )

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

    def _is_db_locked(self, exc: Exception) -> bool:
        return "database is locked" in str(exc).lower()

    def _db_retry(self, func, attempts: int = 8):
        for attempt in range(1, attempts + 1):
            try:
                return func()
            except OperationalError as exc:
                if not self._is_db_locked(exc) or attempt == attempts:
                    raise
                time.sleep(0.2 * attempt)

    def _rating(self, raw_item: dict) -> str:
        if raw_item.get("adult"):
            return "18+"
        return "13+"

    def _year(self, raw_item: dict, kind: str) -> int:
        date_field = "release_date" if kind == Title.MOVIE else "first_air_date"
        value = raw_item.get(date_field, "")
        if value and len(value) >= 4 and value[:4].isdigit():
            return int(value[:4])
        return 2000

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
        cast_members = credits.get("cast", [])[:15]
        crew_members = credits.get("crew", [])

        cast = [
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
            for c in cast_members
            if c.get("name") and c.get("id")
        ]

        directors = []
        writers = []
        seen_directors = set()
        seen_writers = set()
        writer_jobs = {"Writer", "Screenplay", "Story", "Teleplay"}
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

    def _tmdb_detail(self, tmdb_id: int, kind: str, api_key: str, language: str):
        media_type = "movie" if kind == Title.MOVIE else "tv"
        return self._get_json(
            f"/{media_type}/{tmdb_id}",
            {
                "api_key": api_key,
                "language": language,
                "append_to_response": "credits,keywords,videos",
            },
        )

    def _upsert_title(
        self,
        item: dict,
        kind: str,
        tmdb_genres: dict,
        api_key: str,
        language: str,
        skip_detail_fetch: bool = False,
    ) -> bool:
        tmdb_id = item.get("id")
        if not tmdb_id:
            return False

        name = item.get("title") if kind == Title.MOVIE else item.get("name")
        if not name:
            return False

        detail = {}
        if not skip_detail_fetch:
            try:
                detail = self._tmdb_detail(tmdb_id, kind, api_key, language)
            except Exception:
                detail = {}

        cast, directors, writers, creators = self._extract_credits(detail)
        videos = detail.get("videos", {}).get("results", [])
        trailer_url = ""
        for video in videos:
            if video.get("site") == "YouTube" and video.get("type") in ("Trailer", "Teaser") and video.get("key"):
                trailer_url = f"https://www.youtube.com/watch?v={video['key']}"
                break

        spoken_languages = [x.get("english_name") or x.get("name") for x in detail.get("spoken_languages", []) if x.get("english_name") or x.get("name")]
        production_countries = [x.get("name") for x in detail.get("production_countries", []) if x.get("name")]
        production_companies = [x.get("name") for x in detail.get("production_companies", []) if x.get("name")]
        networks = [x.get("name") for x in detail.get("networks", []) if x.get("name")]

        slug = f"{slugify(name)[:220]}-{kind}-{tmdb_id}"
        episode_runtime = detail.get("episode_run_time") or []
        payload = {
            "title": name,
            "original_title": detail.get("original_title")
            or detail.get("original_name")
            or item.get("original_title")
            or item.get("original_name")
            or name,
            "slug": slug,
            "tmdb_id": tmdb_id,
            "description": detail.get("overview") or item.get("overview") or "Synopsis coming soon.",
            "tagline": detail.get("tagline") or "",
            "kind": kind,
            "release_year": self._year(item, kind),
            "release_date": self._parse_date(detail.get("release_date") or item.get("release_date")),
            "end_date": self._parse_date(detail.get("last_air_date")),
            "maturity_rating": self._rating(item),
            "duration_minutes": detail.get("runtime")
            or (episode_runtime[0] if episode_runtime else (120 if kind == Title.MOVIE else 45)),
            "number_of_seasons": detail.get("number_of_seasons") or 0,
            "number_of_episodes": detail.get("number_of_episodes") or 0,
            "status": detail.get("status") or "",
            "original_language": detail.get("original_language") or item.get("original_language") or "",
            "vote_average": float(detail.get("vote_average", item.get("vote_average", 0.0)) or 0.0),
            "vote_count": int(detail.get("vote_count", item.get("vote_count", 0)) or 0),
            "popularity": float(detail.get("popularity", item.get("popularity", 0.0)) or 0.0),
            "budget": int(detail.get("budget", 0) or 0),
            "revenue": int(detail.get("revenue", 0) or 0),
            "homepage_url": detail.get("homepage") or "",
            "imdb_id": detail.get("imdb_id") or "",
            "poster_url": self._poster(detail.get("poster_path") or item.get("poster_path")),
            "backdrop_url": self._poster(detail.get("backdrop_path") or item.get("backdrop_path")),
            "trailer_url": trailer_url,
            "stream_path": f"/media/tmdb/{kind}/{tmdb_id}/master.m3u8",
            "is_featured": False,
            "spoken_languages": spoken_languages,
            "production_countries": production_countries,
            "production_companies": production_companies,
            "networks": networks,
            "keywords": self._extract_keywords(detail, kind),
            "cast": cast,
            "directors": directors,
            "writers": writers,
            "creators": creators,
        }
        title, created = self._db_retry(lambda: Title.objects.update_or_create(slug=slug, defaults=payload))

        local_genres = []
        for genre_id in item.get("genre_ids", []):
            genre_obj = tmdb_genres.get(genre_id)
            if genre_obj:
                local_genres.append(genre_obj)
        if local_genres:
            self._db_retry(lambda: title.genres.set(local_genres))

        if cast:
            self._sync_title_cast(title, cast)

        return created

    def _sync_title_cast(self, title: Title, cast_payload: list):
        self._db_retry(lambda: TitleCast.objects.filter(title=title).delete())
        relations = []
        for member in cast_payload:
            person_id = member.get("tmdb_person_id")
            name = member.get("name")
            if not person_id or not name:
                continue

            cast_member, _ = self._db_retry(
                lambda: CastMember.objects.update_or_create(
                    tmdb_person_id=person_id,
                    defaults={
                        "name": name,
                        "profile_url": member.get("profile_path", ""),
                        "known_for_department": member.get("known_for_department", ""),
                        "gender": member.get("gender", 0) or 0,
                        "popularity": float(member.get("popularity", 0.0) or 0.0),
                    },
                )
            )
            relations.append(
                TitleCast(
                    title=title,
                    cast_member=cast_member,
                    character_name=member.get("character", "")[:255],
                    credit_order=int(member.get("credit_order", 999) or 999),
                )
            )

        if relations:
            self._db_retry(lambda: TitleCast.objects.bulk_create(relations, ignore_conflicts=True))

    def _load_tmdb_genres(self, api_key: str, language: str) -> dict:
        genre_map = {}
        for media_type in ("movie", "tv"):
            data = self._get_json(
                f"/genre/{media_type}/list",
                {
                    "api_key": api_key,
                    "language": language,
                },
            )
            for raw in data.get("genres", []):
                name = raw.get("name", "").strip()
                gid = raw.get("id")
                if not name or not gid:
                    continue
                slug = slugify(name)
                genre, _ = self._db_retry(
                    lambda: Genre.objects.get_or_create(
                        slug=slug,
                        defaults={
                            "name": name,
                        },
                    )
                )
                if genre.name != name:
                    genre.name = name
                    self._db_retry(lambda: genre.save(update_fields=["name"]))
                genre_map[gid] = genre
        return genre_map

    def handle(self, *args, **options):
        api_key = options["api_key"] or os.getenv("TMDB_API_KEY", "")
        pages = max(1, options["pages"])
        page_start = max(1, int(options.get("page_start") or 1))
        page_end = int(options.get("page_end") or 0)
        if page_end <= 0:
            page_end = pages
        page_end = max(page_start, page_end)
        language = options["language"]
        only_kind = options.get("only_kind", "all")
        discover_only = options.get("discover_only", False)
        skip_detail_fetch = options.get("skip_detail_fetch", False)
        if not api_key:
            raise CommandError("TMDB API key missing. Use --api-key or set TMDB_API_KEY in environment.")

        self.stdout.write("Loading TMDB genres...")
        tmdb_genres = self._load_tmdb_genres(api_key, language)

        sources = [
            ("/movie/popular", Title.MOVIE, {}),
            ("/movie/top_rated", Title.MOVIE, {}),
            ("/movie/now_playing", Title.MOVIE, {}),
            ("/discover/movie", Title.MOVIE, {"sort_by": "popularity.desc"}),
            ("/tv/popular", Title.SERIES, {}),
            ("/tv/top_rated", Title.SERIES, {}),
            ("/discover/tv", Title.SERIES, {"sort_by": "popularity.desc"}),
            ("/discover/movie", Title.MOVIE, {"with_genres": ANIMATION_GENRE_ID, "sort_by": "popularity.desc"}),
            ("/discover/tv", Title.SERIES, {"with_genres": ANIMATION_GENRE_ID, "sort_by": "popularity.desc"}),
        ]
        if discover_only:
            sources = [source for source in sources if source[0].startswith("/discover/")]
        if only_kind == Title.MOVIE:
            sources = [source for source in sources if source[1] == Title.MOVIE]
        elif only_kind == Title.SERIES:
            sources = [source for source in sources if source[1] == Title.SERIES]

        created_count = 0
        updated_count = 0
        featured_slugs = []
        seen_tmdb_ids = {
            Title.MOVIE: set(),
            Title.SERIES: set(),
        }

        for endpoint, kind, extra in sources:
            self.stdout.write(f"Importing {endpoint} ({kind}) ...")
            endpoint_total_pages = None
            for page in range(page_start, page_end + 1):
                if endpoint_total_pages is not None and page > endpoint_total_pages:
                    break
                params = {
                    "api_key": api_key,
                    "language": language,
                    "page": page,
                }
                params.update(extra)
                try:
                    data = self._get_json(endpoint, params)
                except Exception as exc:
                    self.stdout.write(
                        self.style.WARNING(
                            f"Skipping {endpoint} page {page} due to network error: {exc}"
                        )
                    )
                    continue
                endpoint_total_pages = min(int(data.get("total_pages") or page_end), page_end)
                for idx, item in enumerate(data.get("results", [])):
                    tmdb_id = item.get("id")
                    if tmdb_id and tmdb_id in seen_tmdb_ids[kind]:
                        continue
                    if tmdb_id:
                        seen_tmdb_ids[kind].add(tmdb_id)
                    was_created = self._upsert_title(
                        item,
                        kind,
                        tmdb_genres,
                        api_key,
                        language,
                        skip_detail_fetch=skip_detail_fetch,
                    )
                    if was_created:
                        created_count += 1
                    else:
                        updated_count += 1

                    if endpoint in ("/movie/popular", "/tv/popular") and page == 1 and idx < 6:
                        name = item.get("title") if kind == Title.MOVIE else item.get("name")
                        tmdb_id = item.get("id")
                        if name and tmdb_id:
                            featured_slugs.append(f"{slugify(name)[:220]}-{kind}-{tmdb_id}")

        if featured_slugs:
            self._db_retry(lambda: Title.objects.update(is_featured=False))
            self._db_retry(lambda: Title.objects.filter(slug__in=featured_slugs).update(is_featured=True))
        elif Title.objects.exists():
            fallback_ids = list(
                Title.objects.exclude(genres__slug="animation")
                .distinct()
                .order_by("-release_year", "-updated_at")
                .values_list("id", flat=True)[:12]
            )
            if not fallback_ids:
                fallback_ids = list(Title.objects.order_by("-release_year", "-updated_at").values_list("id", flat=True)[:12])
            if fallback_ids:
                self._db_retry(lambda: Title.objects.update(is_featured=False))
                self._db_retry(lambda: Title.objects.filter(id__in=fallback_ids).update(is_featured=True))

        total = created_count + updated_count
        self.stdout.write(
            self.style.SUCCESS(
                f"TMDB import complete. Processed {total} titles (created={created_count}, updated={updated_count})."
            )
        )
