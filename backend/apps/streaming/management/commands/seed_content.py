from django.core.management.base import BaseCommand
from apps.streaming.models import Genre, Title


class Command(BaseCommand):
    help = "Seed sample streaming content"

    def handle(self, *args, **options):
        genres = [
            ("Action", "action"),
            ("Drama", "drama"),
            ("Sci-Fi", "sci-fi"),
            ("Thriller", "thriller"),
        ]
        genre_objs = {}
        for name, slug in genres:
            genre_objs[slug], _ = Genre.objects.get_or_create(name=name, slug=slug)

        samples = [
            {
                "title": "Orbit Protocol",
                "slug": "orbit-protocol",
                "description": "A rogue engineer uncovers a conspiracy buried in a lunar data vault.",
                "kind": "movie",
                "release_year": 2025,
                "maturity_rating": "16+",
                "duration_minutes": 124,
                "poster_url": "https://images.unsplash.com/photo-1542204625-de293a06df56",
                "backdrop_url": "https://images.unsplash.com/photo-1446776811953-b23d57bd21aa",
                "stream_path": "/media/orbit-protocol/master.m3u8",
                "is_featured": True,
                "genre_slugs": ["sci-fi", "thriller"],
            },
            {
                "title": "City of Echoes",
                "slug": "city-of-echoes",
                "description": "A detective with synesthetic memory tracks crimes before they happen.",
                "kind": "series",
                "release_year": 2026,
                "maturity_rating": "13+",
                "duration_minutes": 50,
                "poster_url": "https://images.unsplash.com/photo-1478720568477-152d9b164e26",
                "backdrop_url": "https://images.unsplash.com/photo-1504674900247-0877df9cc836",
                "stream_path": "/media/city-of-echoes/s01e01/master.m3u8",
                "is_featured": True,
                "genre_slugs": ["drama", "thriller"],
            },
        ]

        for payload in samples:
            genre_slugs = payload.pop("genre_slugs")
            obj, _ = Title.objects.update_or_create(slug=payload["slug"], defaults=payload)
            obj.genres.set([genre_objs[s] for s in genre_slugs])

        self.stdout.write(self.style.SUCCESS("Sample content seeded."))
