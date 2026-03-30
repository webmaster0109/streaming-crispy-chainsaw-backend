import json
import os
import time
from urllib.error import URLError
from urllib.parse import urlencode
from urllib.request import urlopen

from django.core.management.base import BaseCommand, CommandError
from django.db import OperationalError

from apps.streaming.models import Episode, Title

TMDB_BASE_URL = "https://api.themoviedb.org/3"
TMDB_IMAGE_BASE = "https://image.tmdb.org/t/p/original"


class Command(BaseCommand):
    help = "Fetch and sync all TMDB episode details for every series title."

    def add_arguments(self, parser):
        parser.add_argument("--api-key", type=str, default="")
        parser.add_argument("--language", type=str, default="en-US")
        parser.add_argument("--limit-series", type=int, default=0)
        parser.add_argument("--sleep-ms", type=int, default=0)
        parser.add_argument("--replace", action="store_true")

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

    def _image(self, path: str) -> str:
        if not path:
            return ""
        return f"{TMDB_IMAGE_BASE}{path}"

    def handle(self, *args, **options):
        api_key = options["api_key"] or os.getenv("TMDB_API_KEY", "")
        language = options["language"]
        limit_series = max(0, options["limit_series"])
        sleep_ms = max(0, options["sleep_ms"])
        replace = options["replace"]

        if not api_key:
            raise CommandError("TMDB API key missing. Use --api-key or set TMDB_API_KEY.")

        queryset = Title.objects.filter(kind=Title.SERIES).exclude(tmdb_id__isnull=True).exclude(tmdb_id=0).order_by("id")
        if limit_series:
            queryset = queryset[:limit_series]

        processed_series = 0
        failed_series = 0
        total_created = 0
        total_updated = 0
        total_deleted = 0

        for title in queryset:
            processed_series += 1
            try:
                details = self._get_json(
                    f"/tv/{title.tmdb_id}",
                    {
                        "api_key": api_key,
                        "language": language,
                    },
                )
            except Exception as exc:
                failed_series += 1
                self.stdout.write(self.style.WARNING(f"[{processed_series}] {title.title}: metadata fetch failed: {exc}"))
                continue

            season_numbers = [s.get("season_number") for s in details.get("seasons", []) if s.get("season_number") is not None]
            season_numbers = sorted({int(sn) for sn in season_numbers if int(sn) >= 1})
            if not season_numbers:
                continue

            if replace:
                removed, _ = self._db_retry(lambda: Episode.objects.filter(title=title).delete())
                total_deleted += removed

            for season_number in season_numbers:
                try:
                    season_detail = self._get_json(
                        f"/tv/{title.tmdb_id}/season/{season_number}",
                        {
                            "api_key": api_key,
                            "language": language,
                        },
                    )
                except Exception as exc:
                    self.stdout.write(
                        self.style.WARNING(
                            f"[{processed_series}] {title.title} S{season_number}: season fetch failed: {exc}"
                        )
                    )
                    continue

                for ep in season_detail.get("episodes", []):
                    episode_number = ep.get("episode_number")
                    if episode_number is None:
                        continue

                    payload = {
                        "name": (ep.get("name") or f"Episode {episode_number}")[:255],
                        "synopsis": ep.get("overview") or "",
                        "duration_minutes": int(ep.get("runtime") or title.duration_minutes or 45),
                        "stream_path": f"/media/tmdb/series/{title.tmdb_id}/s{season_number}e{episode_number}/master.m3u8",
                        "thumbnail_url": self._image(ep.get("still_path")),
                    }
                    _, created = self._db_retry(
                        lambda: Episode.objects.update_or_create(
                            title=title,
                            season_number=season_number,
                            episode_number=int(episode_number),
                            defaults=payload,
                        )
                    )
                    if created:
                        total_created += 1
                    else:
                        total_updated += 1

                if sleep_ms:
                    time.sleep(sleep_ms / 1000)

        self.stdout.write(
            self.style.SUCCESS(
                "TMDB episode sync complete. "
                f"series_processed={processed_series}, series_failed={failed_series}, "
                f"episodes_created={total_created}, episodes_updated={total_updated}, "
                f"episodes_deleted={total_deleted}."
            )
        )
