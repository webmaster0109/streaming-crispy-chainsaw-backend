from django.conf import settings
from django.db import models


class TimeStampedModel(models.Model):
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        abstract = True


class Genre(TimeStampedModel):
    name = models.CharField(max_length=100, unique=True)
    slug = models.SlugField(max_length=120, unique=True)

    def __str__(self) -> str:
        return self.name


class Profile(TimeStampedModel):
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="profile")
    avatar_url = models.URLField(blank=True)
    preferred_language = models.CharField(max_length=12, default="en")
    maturity_level = models.CharField(max_length=20, default="13+")

    def __str__(self) -> str:
        return f"{self.user.username} profile"


class Title(TimeStampedModel):
    MOVIE = "movie"
    SERIES = "series"
    KIND_CHOICES = ((MOVIE, "Movie"), (SERIES, "Series"))

    title = models.CharField(max_length=255)
    original_title = models.CharField(max_length=255, blank=True)
    slug = models.SlugField(max_length=280, unique=True)
    tmdb_id = models.PositiveIntegerField(null=True, blank=True, db_index=True)
    description = models.TextField()
    tagline = models.CharField(max_length=300, blank=True)
    kind = models.CharField(max_length=10, choices=KIND_CHOICES)
    release_year = models.PositiveIntegerField()
    release_date = models.DateField(null=True, blank=True)
    end_date = models.DateField(null=True, blank=True)
    maturity_rating = models.CharField(max_length=10, default="13+")
    duration_minutes = models.PositiveIntegerField(default=90)
    number_of_seasons = models.PositiveIntegerField(default=0)
    number_of_episodes = models.PositiveIntegerField(default=0)
    status = models.CharField(max_length=80, blank=True)
    original_language = models.CharField(max_length=12, blank=True)
    vote_average = models.FloatField(default=0.0)
    vote_count = models.PositiveIntegerField(default=0)
    popularity = models.FloatField(default=0.0)
    budget = models.BigIntegerField(default=0)
    revenue = models.BigIntegerField(default=0)
    homepage_url = models.URLField(blank=True)
    imdb_id = models.CharField(max_length=30, blank=True)
    poster_url = models.URLField(blank=True)
    backdrop_url = models.URLField(blank=True)
    trailer_url = models.URLField(blank=True)
    stream_path = models.CharField(max_length=300, help_text="Path to HLS manifest or video file")
    is_featured = models.BooleanField(default=False)
    spoken_languages = models.JSONField(default=list, blank=True)
    production_countries = models.JSONField(default=list, blank=True)
    production_companies = models.JSONField(default=list, blank=True)
    networks = models.JSONField(default=list, blank=True)
    keywords = models.JSONField(default=list, blank=True)
    cast = models.JSONField(default=list, blank=True)
    directors = models.JSONField(default=list, blank=True)
    writers = models.JSONField(default=list, blank=True)
    creators = models.JSONField(default=list, blank=True)
    genres = models.ManyToManyField(Genre, related_name="titles", blank=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return self.title


class CastMember(TimeStampedModel):
    tmdb_person_id = models.PositiveIntegerField(unique=True, db_index=True)
    name = models.CharField(max_length=255)
    profile_url = models.URLField(blank=True)
    biography = models.TextField(blank=True)
    birthday = models.DateField(null=True, blank=True)
    deathday = models.DateField(null=True, blank=True)
    place_of_birth = models.CharField(max_length=255, blank=True)
    known_for_department = models.CharField(max_length=80, blank=True)
    gender = models.PositiveSmallIntegerField(default=0)
    popularity = models.FloatField(default=0.0)

    class Meta:
        ordering = ["name"]

    def __str__(self) -> str:
        return self.name


class TitleCast(TimeStampedModel):
    title = models.ForeignKey(Title, on_delete=models.CASCADE, related_name="title_casts")
    cast_member = models.ForeignKey(CastMember, on_delete=models.CASCADE, related_name="cast_credits")
    character_name = models.CharField(max_length=255, blank=True)
    credit_order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["credit_order", "cast_member__name"]
        unique_together = ("title", "cast_member", "character_name")

    def __str__(self) -> str:
        return f"{self.cast_member.name} in {self.title.title}"


class Episode(TimeStampedModel):
    title = models.ForeignKey(Title, on_delete=models.CASCADE, related_name="episodes")
    season_number = models.PositiveIntegerField()
    episode_number = models.PositiveIntegerField()
    name = models.CharField(max_length=255)
    synopsis = models.TextField(blank=True)
    duration_minutes = models.PositiveIntegerField(default=45)
    stream_path = models.CharField(max_length=300)
    thumbnail_url = models.URLField(blank=True)

    class Meta:
        unique_together = ("title", "season_number", "episode_number")
        ordering = ["season_number", "episode_number"]

    def __str__(self) -> str:
        return f"{self.title.title} S{self.season_number}E{self.episode_number}"


class Watchlist(TimeStampedModel):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="watchlist_items")
    title = models.ForeignKey(Title, on_delete=models.CASCADE, related_name="watchlist_entries")

    class Meta:
        unique_together = ("user", "title")


class WatchHistory(TimeStampedModel):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="watch_history")
    title = models.ForeignKey(Title, on_delete=models.CASCADE, related_name="history_items")
    episode = models.ForeignKey(Episode, on_delete=models.SET_NULL, null=True, blank=True, related_name="history_items")
    progress_seconds = models.PositiveIntegerField(default=0)
    completed = models.BooleanField(default=False)

    class Meta:
        ordering = ["-updated_at"]
        unique_together = ("user", "title", "episode")


class AdvertisementSetting(TimeStampedModel):
    PROVIDER_ADSENSE = "adsense"
    PROVIDER_OTHER = "other"
    PROVIDER_PLACEHOLDER = "placeholder"
    PROVIDER_CHOICES = (
        (PROVIDER_ADSENSE, "Google AdSense"),
        (PROVIDER_OTHER, "Other Network"),
        (PROVIDER_PLACEHOLDER, "Placeholder"),
    )

    name = models.CharField(max_length=120, default="Primary Ads")
    is_active = models.BooleanField(default=True)
    provider = models.CharField(max_length=20, choices=PROVIDER_CHOICES, default=PROVIDER_PLACEHOLDER)
    sponsored_label = models.CharField(max_length=80, default="Sponsored")

    adsense_client_id = models.CharField(max_length=120, blank=True)
    adsense_slot_top = models.CharField(max_length=60, blank=True)
    adsense_slot_inline = models.CharField(max_length=60, blank=True)
    adsense_slot_bottom = models.CharField(max_length=60, blank=True)

    other_script_url = models.URLField(blank=True)
    other_slot_top = models.CharField(max_length=120, blank=True)
    other_slot_inline = models.CharField(max_length=120, blank=True)
    other_slot_bottom = models.CharField(max_length=120, blank=True)

    class Meta:
        ordering = ["-is_active", "-updated_at"]

    def __str__(self) -> str:
        status = "active" if self.is_active else "inactive"
        return f"{self.name} ({status})"
