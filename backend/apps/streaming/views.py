from django.contrib.auth.models import User
from django.db.models import Prefetch
from django.utils.text import slugify
import json
import os
from urllib.error import URLError, HTTPError
from urllib.request import Request, urlopen
from rest_framework import viewsets, permissions, generics
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from .models import Genre, Profile, Title, CastMember, Episode, Watchlist, WatchHistory, AdvertisementSetting
from .serializers import (
    GenreSerializer,
    TitleListSerializer,
    TitleDetailSerializer,
    CastMemberListSerializer,
    CastMemberDetailSerializer,
    EpisodeSerializer,
    WatchlistSerializer,
    WatchHistorySerializer,
    RegisterSerializer,
    ProfileSerializer,
    AdvertisementSettingSerializer,
)


class RegisterView(generics.CreateAPIView):
    queryset = User.objects.all()
    serializer_class = RegisterSerializer
    permission_classes = [permissions.AllowAny]


class ProfileView(generics.RetrieveUpdateAPIView):
    serializer_class = ProfileSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_object(self):
        profile, _ = Profile.objects.get_or_create(user=self.request.user)
        return profile


class GenreViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Genre.objects.all()
    serializer_class = GenreSerializer
    permission_classes = [permissions.AllowAny]


class TitleViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = TitleListSerializer
    permission_classes = [permissions.AllowAny]

    def get_serializer_class(self):
        if self.action == "retrieve":
            return TitleDetailSerializer
        return TitleListSerializer

    def get_queryset(self):
        queryset = Title.objects.prefetch_related(
            "genres",
            Prefetch("episodes", queryset=Episode.objects.all()),
            "title_casts__cast_member",
        )
        q = self.request.query_params.get("q")
        genre = self.request.query_params.get("genre")
        exclude_genre = self.request.query_params.get("exclude_genre")
        kind = self.request.query_params.get("kind")
        featured = self.request.query_params.get("featured")

        if q:
            queryset = queryset.filter(title__icontains=q)
        if genre:
            queryset = queryset.filter(genres__slug=genre)
        if exclude_genre:
            queryset = queryset.exclude(genres__slug=exclude_genre)
        if kind:
            queryset = queryset.filter(kind=kind)
        if featured == "true":
            queryset = queryset.filter(is_featured=True)

        return queryset.distinct()


class CastMemberViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [permissions.AllowAny]
    serializer_class = CastMemberListSerializer

    def get_serializer_class(self):
        if self.action == "retrieve":
            return CastMemberDetailSerializer
        return CastMemberListSerializer

    def get_queryset(self):
        queryset = CastMember.objects.all()
        q = self.request.query_params.get("q")
        if q:
            queryset = queryset.filter(name__icontains=q)
        return queryset


class EpisodeViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Episode.objects.select_related("title")
    serializer_class = EpisodeSerializer
    permission_classes = [permissions.AllowAny]


class WatchlistViewSet(viewsets.ModelViewSet):
    serializer_class = WatchlistSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Watchlist.objects.filter(user=self.request.user).select_related("title")

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


class WatchHistoryViewSet(viewsets.ModelViewSet):
    serializer_class = WatchHistorySerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return WatchHistory.objects.filter(user=self.request.user).select_related("title", "episode")

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


@api_view(["GET"])
@permission_classes([permissions.AllowAny])
def advertisement_settings(request):
    config = AdvertisementSetting.objects.filter(is_active=True).order_by("-updated_at").first()
    if config:
        return Response(AdvertisementSettingSerializer(config).data)
    return Response(
        {
            "provider": AdvertisementSetting.PROVIDER_PLACEHOLDER,
            "sponsored_label": "Sponsored",
            "adsense_client_id": "",
            "adsense_slot_top": "",
            "adsense_slot_inline": "",
            "adsense_slot_bottom": "",
            "other_script_url": "",
            "other_slot_top": "",
            "other_slot_inline": "",
            "other_slot_bottom": "",
        }
    )


@api_view(["GET"])
@permission_classes([permissions.AllowAny])
def dashboard(request):
    base = Title.objects.prefetch_related("genres")

    featured = list(base.filter(is_featured=True).order_by("-release_year", "-updated_at")[:8])
    if not featured:
        featured = list(
            base.exclude(genres__slug="animation")
            .distinct()
            .order_by("-release_year", "-updated_at")[:8]
        )

    non_anim = base.exclude(genres__slug="animation").distinct().order_by("-release_year", "-updated_at")
    anim = base.filter(genres__slug="animation").distinct().order_by("-release_year", "-updated_at")

    trending = list(non_anim[:14]) + list(anim[:6])
    movies = list(non_anim.filter(kind=Title.MOVIE)[:14]) + list(anim.filter(kind=Title.MOVIE)[:6])
    series = list(non_anim.filter(kind=Title.SERIES)[:14]) + list(anim.filter(kind=Title.SERIES)[:6])

    return Response(
        {
            "featured": TitleListSerializer(featured, many=True).data,
            "trending": TitleListSerializer(trending, many=True).data,
            "movies": TitleListSerializer(movies, many=True).data,
            "series": TitleListSerializer(series, many=True).data,
        }
    )


@api_view(["POST"])
@permission_classes([permissions.AllowAny])
def ask_ai(request):
    payload = request.data or {}
    mood = str(payload.get("mood", "")).strip()
    genres = payload.get("genres", [])
    if isinstance(genres, str):
        genres = [g.strip() for g in genres.split(",") if g.strip()]
    country = str(payload.get("country", "")).strip()
    content_type = str(payload.get("type", "all")).strip().lower()
    preferences = str(payload.get("preferences", "")).strip()

    queryset = Title.objects.prefetch_related("genres").order_by("-popularity", "-release_year", "-updated_at")
    if content_type in ("movie", "series"):
        queryset = queryset.filter(kind=content_type)
    if country:
        queryset = queryset.filter(production_countries__icontains=country)
    if genres:
        for genre_name in genres:
            queryset = queryset.filter(genres__slug=slugify(genre_name))
    queryset = queryset.distinct()[:120]

    candidates = []
    for title in queryset:
        candidates.append(
            {
                "id": title.id,
                "title": title.title,
                "kind": title.kind,
                "year": title.release_year,
                "genres": [g.name for g in title.genres.all()[:5]],
                "countries": (title.production_countries or [])[:3],
                "overview": (title.description or "")[:220],
            }
        )

    def local_fallback_response(reason_text: str):
        picks = []
        for candidate in candidates[:12]:
            picks.append(
                {
                    "id": candidate["id"],
                    "title": candidate["title"],
                    "kind": candidate["kind"],
                    "release_year": candidate["year"],
                    "maturity_rating": "13+",
                    "poster_url": "",
                    "backdrop_url": "",
                    "reason": reason_text,
                }
            )

        if picks:
            titles = {t.id: t for t in Title.objects.prefetch_related("genres").filter(id__in=[p["id"] for p in picks])}
            for item in picks:
                title = titles.get(item["id"])
                if not title:
                    continue
                item["maturity_rating"] = title.maturity_rating
                item["poster_url"] = title.poster_url
                item["backdrop_url"] = title.backdrop_url
        return Response(
            {
                "answer": "Here are strong matches from your current catalog based on your inputs.",
                "recommendations": picks,
                "fallback": True,
            }
        )

    if not candidates:
        return Response(
            {
                "answer": "I could not find matching titles in the current catalog. Please broaden your preferences.",
                "recommendations": [],
            },
            status=200,
        )

    ollama_api_key = os.getenv("OLLAMA_API_KEY", "").strip()
    ollama_host = os.getenv("OLLAMA_HOST", "https://ollama.com").strip().rstrip("/")
    ollama_model = os.getenv("OLLAMA_MODEL", "gpt-oss:120b-cloud").strip()
    if not ollama_api_key:
        return local_fallback_response("Matched by your selected filters.")

    system_prompt = (
        "You are a movie recommendation assistant for a streaming platform. "
        "Pick recommendations ONLY from the provided candidates. "
        "Respond as strict JSON with keys: summary, picks. "
        "picks must be an array of up to 8 objects with keys: id, reason."
    )
    user_prompt = {
        "mood": mood,
        "genres": genres,
        "country": country,
        "type": content_type,
        "preferences": preferences,
        "candidates": candidates,
    }

    request_body = {
        "model": ollama_model,
        "stream": False,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": json.dumps(user_prompt)},
        ],
    }

    req = Request(
        f"{ollama_host}/api/chat",
        data=json.dumps(request_body).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {ollama_api_key}",
        },
        method="POST",
    )

    try:
        with urlopen(req, timeout=90) as resp:
            ai_data = json.loads(resp.read().decode("utf-8"))
    except HTTPError as exc:
        _ = exc.read().decode("utf-8", errors="ignore")
        return local_fallback_response("Recommended from filtered catalog while AI service is temporarily unavailable.")
    except URLError as exc:
        return local_fallback_response(f"Recommended from filtered catalog due to AI network issue: {exc}")

    content = (
        ai_data.get("message", {}).get("content")
        or ai_data.get("response")
        or ""
    ).strip()
    if not content:
        return local_fallback_response("Recommended from filtered catalog while AI returned no content.")

    try:
        parsed = json.loads(content)
    except json.JSONDecodeError:
        parsed = {"summary": content, "picks": []}

    pick_ids = [int(p.get("id")) for p in parsed.get("picks", []) if str(p.get("id", "")).isdigit()]
    id_to_reason = {int(p.get("id")): str(p.get("reason", "")).strip() for p in parsed.get("picks", []) if str(p.get("id", "")).isdigit()}
    if pick_ids:
        picked_titles = {t.id: t for t in Title.objects.prefetch_related("genres").filter(id__in=pick_ids)}
        recommendations = []
        for tid in pick_ids:
            title = picked_titles.get(tid)
            if not title:
                continue
            recommendations.append(
                {
                    "id": title.id,
                    "title": title.title,
                    "kind": title.kind,
                    "release_year": title.release_year,
                    "maturity_rating": title.maturity_rating,
                    "poster_url": title.poster_url,
                    "backdrop_url": title.backdrop_url,
                    "reason": id_to_reason.get(title.id, ""),
                }
            )
    else:
        recommendations = []

    return Response(
        {
            "answer": parsed.get("summary", "Here are some titles you may enjoy."),
            "recommendations": recommendations,
        }
    )
