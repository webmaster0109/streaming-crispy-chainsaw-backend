from django.contrib import admin
from .models import (
    Genre,
    Profile,
    Title,
    CastMember,
    TitleCast,
    Episode,
    Watchlist,
    WatchHistory,
    AdvertisementSetting,
)


@admin.register(Genre)
class GenreAdmin(admin.ModelAdmin):
    list_display = ("name", "slug")


@admin.register(Profile)
class ProfileAdmin(admin.ModelAdmin):
    list_display = ("user", "maturity_level", "preferred_language")


@admin.register(Title)
class TitleAdmin(admin.ModelAdmin):
    list_display = ("title", "kind", "tmdb_id", "release_year", "status", "is_featured")
    list_filter = ("kind", "is_featured", "release_year", "status")
    search_fields = ("title", "description")


@admin.register(Episode)
class EpisodeAdmin(admin.ModelAdmin):
    list_display = ("title", "season_number", "episode_number", "name")
    list_filter = ("season_number",)


@admin.register(CastMember)
class CastMemberAdmin(admin.ModelAdmin):
    list_display = ("name", "tmdb_person_id", "known_for_department", "popularity")
    search_fields = ("name",)


@admin.register(TitleCast)
class TitleCastAdmin(admin.ModelAdmin):
    list_display = ("cast_member", "title", "character_name", "credit_order")
    list_filter = ("title__kind",)
    search_fields = ("cast_member__name", "title__title", "character_name")


@admin.register(Watchlist)
class WatchlistAdmin(admin.ModelAdmin):
    list_display = ("user", "title", "created_at")


@admin.register(WatchHistory)
class WatchHistoryAdmin(admin.ModelAdmin):
    list_display = ("user", "title", "episode", "progress_seconds", "completed", "updated_at")


@admin.register(AdvertisementSetting)
class AdvertisementSettingAdmin(admin.ModelAdmin):
    list_display = ("name", "provider", "is_active", "updated_at")
    list_filter = ("provider", "is_active")
    search_fields = ("name", "sponsored_label", "adsense_client_id", "other_script_url")

    fieldsets = (
        ("General", {"fields": ("name", "is_active", "provider", "sponsored_label")}),
        (
            "Google AdSense",
            {
                "fields": (
                    "adsense_client_id",
                    "adsense_slot_top",
                    "adsense_slot_inline",
                    "adsense_slot_bottom",
                )
            },
        ),
        (
            "Other Ad Network",
            {
                "fields": (
                    "other_script_url",
                    "other_slot_top",
                    "other_slot_inline",
                    "other_slot_bottom",
                )
            },
        ),
    )
