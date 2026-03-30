from django.contrib import admin
from django.urls import path, include
from rest_framework.routers import DefaultRouter
from apps.streaming.views import (
    GenreViewSet,
    TitleViewSet,
    CastMemberViewSet,
    EpisodeViewSet,
    WatchlistViewSet,
    WatchHistoryViewSet,
    RegisterView,
    ProfileView,
    dashboard,
    ask_ai,
    advertisement_settings,
)
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
from django.conf import settings
from django.conf.urls.static import static
from django.contrib.staticfiles.urls import staticfiles_urlpatterns

router = DefaultRouter()
router.register("genres", GenreViewSet, basename="genre")
router.register("titles", TitleViewSet, basename="title")
router.register("cast", CastMemberViewSet, basename="cast")
router.register("episodes", EpisodeViewSet, basename="episode")
router.register("watchlist", WatchlistViewSet, basename="watchlist")
router.register("history", WatchHistoryViewSet, basename="history")

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/dashboard/", dashboard, name="dashboard"),
    path("api/auth/register/", RegisterView.as_view(), name="register"),
    path("api/auth/login/", TokenObtainPairView.as_view(), name="token_obtain_pair"),
    path("api/auth/refresh/", TokenRefreshView.as_view(), name="token_refresh"),
    path("api/auth/profile/", ProfileView.as_view(), name="profile"),
    path("api/ask-ai/", ask_ai, name="ask_ai"),
    path("api/ad-settings/", advertisement_settings, name="ad_settings"),
    path("api/", include(router.urls)),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)

urlpatterns += staticfiles_urlpatterns()