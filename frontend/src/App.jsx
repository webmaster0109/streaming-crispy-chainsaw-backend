import { Navigate, Route, Routes } from "react-router-dom";
import { Analytics } from "@vercel/analytics/react";
import NavBar from "./components/NavBar";
import HomePage from "./pages/HomePage";
import BrowsePage from "./pages/BrowsePage";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import LandingPage from "./pages/LandingPage";
import WatchPage from "./pages/WatchPage";
import MovieDetailPage from "./pages/MovieDetailPage";
import SeriesDetailPage from "./pages/SeriesDetailPage";
import CastDetailPage from "./pages/CastDetailPage";
import ProfilePage from "./pages/ProfilePage";
import AskAIPage from "./pages/AskAIPage";
import AdSlot from "./components/AdSlot";
import { useAuth } from "./context/AuthContext";

function ProtectedRoute({ children }) {
  const { isAuthenticated } = useAuth();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return children;
}

export default function App() {
  const { isAuthenticated } = useAuth();

  return (
    <div className="app">
      {isAuthenticated && <NavBar />}
      {isAuthenticated && <AdSlot placement="top" className="ad-top" />}
      <Routes>
        <Route path="/" element={isAuthenticated ? <Navigate to="/home" replace /> : <LandingPage />} />
        <Route path="/login" element={isAuthenticated ? <Navigate to="/home" replace /> : <LoginPage />} />
        <Route path="/register" element={isAuthenticated ? <Navigate to="/home" replace /> : <RegisterPage />} />
        <Route
          path="/home"
          element={
            <ProtectedRoute>
              <HomePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/browse"
          element={
            <ProtectedRoute>
              <BrowsePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/movies"
          element={
            <ProtectedRoute>
              <BrowsePage forcedKind="movie" excludeGenre="animation" hideSearch title="Movies" />
            </ProtectedRoute>
          }
        />
        <Route
          path="/series-list"
          element={
            <ProtectedRoute>
              <BrowsePage forcedKind="series" excludeGenre="animation" hideSearch title="Series" />
            </ProtectedRoute>
          }
        />
        <Route
          path="/animation"
          element={
            <ProtectedRoute>
              <BrowsePage forcedGenre="animation" hideSearch title="Animation" />
            </ProtectedRoute>
          }
        />
        <Route
          path="/tv"
          element={
            <ProtectedRoute>
              <BrowsePage forcedKind="series" excludeGenre="animation" hideSearch title="Series" />
            </ProtectedRoute>
          }
        />
        <Route
          path="/movies/:id"
          element={
            <ProtectedRoute>
              <MovieDetailPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/series/:id"
          element={
            <ProtectedRoute>
              <SeriesDetailPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/cast/:id"
          element={
            <ProtectedRoute>
              <CastDetailPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/ask-ai"
          element={
            <ProtectedRoute>
              <AskAIPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/profile"
          element={
            <ProtectedRoute>
              <ProfilePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/watch/:id"
          element={
            <ProtectedRoute>
              <WatchPage />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Navigate to={isAuthenticated ? "/home" : "/"} replace />} />
      </Routes>
      {isAuthenticated && <AdSlot placement="bottom" className="ad-bottom" />}
      <Analytics />
    </div>
  );
}
