from django.contrib.auth.models import User
from rest_framework import serializers
from .models import Genre, Profile, Title, CastMember, TitleCast, Episode, Watchlist, WatchHistory, AdvertisementSetting
from .utils import sign_stream_path


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)

    class Meta:
        model = User
        fields = ("id", "username", "email", "password")

    def create(self, validated_data):
        user = User.objects.create_user(
            username=validated_data["username"],
            email=validated_data.get("email", ""),
            password=validated_data["password"],
        )
        Profile.objects.get_or_create(user=user)
        return user


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ("id", "username", "email")


class ProfileSerializer(serializers.ModelSerializer):
    user = UserSerializer(read_only=True)

    class Meta:
        model = Profile
        fields = ("id", "user", "avatar_url", "preferred_language", "maturity_level")


class GenreSerializer(serializers.ModelSerializer):
    class Meta:
        model = Genre
        fields = ("id", "name", "slug")


class EpisodeSerializer(serializers.ModelSerializer):
    playback_url = serializers.SerializerMethodField()

    class Meta:
        model = Episode
        fields = (
            "id",
            "title",
            "season_number",
            "episode_number",
            "name",
            "synopsis",
            "duration_minutes",
            "thumbnail_url",
            "playback_url",
        )

    def get_playback_url(self, obj):
        return sign_stream_path(obj.stream_path)


class TitleListSerializer(serializers.ModelSerializer):
    genres = GenreSerializer(many=True, read_only=True)
    playback_url = serializers.SerializerMethodField()

    class Meta:
        model = Title
        fields = (
            "id",
            "title",
            "original_title",
            "slug",
            "description",
            "kind",
            "tmdb_id",
            "release_year",
            "release_date",
            "maturity_rating",
            "duration_minutes",
            "vote_average",
            "popularity",
            "budget",
            "revenue",
            "poster_url",
            "backdrop_url",
            "trailer_url",
            "is_featured",
            "genres",
            "playback_url",
        )

    def get_playback_url(self, obj):
        return sign_stream_path(obj.stream_path)


class TitleDetailSerializer(TitleListSerializer):
    episodes = EpisodeSerializer(many=True, read_only=True)
    cast = serializers.SerializerMethodField()

    class Meta(TitleListSerializer.Meta):
        fields = TitleListSerializer.Meta.fields + (
            "tagline",
            "end_date",
            "number_of_seasons",
            "number_of_episodes",
            "status",
            "original_language",
            "vote_count",
            "homepage_url",
            "imdb_id",
            "spoken_languages",
            "production_countries",
            "production_companies",
            "networks",
            "keywords",
            "cast",
            "directors",
            "writers",
            "creators",
            "episodes",
        )

    def get_cast(self, obj):
        credits = getattr(obj, "title_casts", None)
        if credits is not None and hasattr(credits, "all"):
            rows = credits.all()[:20]
            payload = []
            for row in rows:
                person = row.cast_member
                payload.append(
                    {
                        "id": person.id,
                        "tmdb_person_id": person.tmdb_person_id,
                        "name": person.name,
                        "character": row.character_name,
                        "profile_path": person.profile_url,
                    }
                )
            if payload:
                return payload
        return obj.cast


class CastMemberListSerializer(serializers.ModelSerializer):
    class Meta:
        model = CastMember
        fields = (
            "id",
            "tmdb_person_id",
            "name",
            "profile_url",
            "known_for_department",
            "popularity",
        )


class CastMemberDetailSerializer(CastMemberListSerializer):
    movies = serializers.SerializerMethodField()
    series = serializers.SerializerMethodField()

    class Meta(CastMemberListSerializer.Meta):
        fields = CastMemberListSerializer.Meta.fields + (
            "biography",
            "birthday",
            "deathday",
            "place_of_birth",
            "gender",
            "movies",
            "series",
        )

    def _titles_for_kind(self, obj, kind: str):
        credits = (
            obj.cast_credits.select_related("title")
            .prefetch_related("title__genres")
            .filter(title__kind=kind)
            .order_by("-title__release_year", "-title__updated_at")
        )
        seen = set()
        items = []
        for credit in credits:
            tid = credit.title_id
            if tid in seen:
                continue
            seen.add(tid)
            items.append(credit.title)
        return items[:40]

    def get_movies(self, obj):
        return TitleListSerializer(self._titles_for_kind(obj, Title.MOVIE), many=True).data

    def get_series(self, obj):
        return TitleListSerializer(self._titles_for_kind(obj, Title.SERIES), many=True).data


class WatchlistSerializer(serializers.ModelSerializer):
    title = TitleListSerializer(read_only=True)
    title_id = serializers.PrimaryKeyRelatedField(queryset=Title.objects.all(), source="title", write_only=True)

    class Meta:
        model = Watchlist
        fields = ("id", "title", "title_id", "created_at")


class WatchHistorySerializer(serializers.ModelSerializer):
    title = TitleListSerializer(read_only=True)
    title_id = serializers.PrimaryKeyRelatedField(queryset=Title.objects.all(), source="title", write_only=True)
    episode_id = serializers.PrimaryKeyRelatedField(
        queryset=Episode.objects.all(), source="episode", write_only=True, required=False, allow_null=True
    )

    class Meta:
        model = WatchHistory
        fields = (
            "id",
            "title",
            "title_id",
            "episode",
            "episode_id",
            "progress_seconds",
            "completed",
            "updated_at",
        )
        read_only_fields = ("episode",)


class AdvertisementSettingSerializer(serializers.ModelSerializer):
    class Meta:
        model = AdvertisementSetting
        fields = (
            "provider",
            "sponsored_label",
            "adsense_client_id",
            "adsense_slot_top",
            "adsense_slot_inline",
            "adsense_slot_bottom",
            "other_script_url",
            "other_slot_top",
            "other_slot_inline",
            "other_slot_bottom",
        )
