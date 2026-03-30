import { useState } from "react";
import { Link } from "react-router-dom";
import AdSlot from "../components/AdSlot";
import { api } from "../lib/api";

function normalizeText(value) {
  return String(value || "").toLowerCase();
}

function getGenreNames(title) {
  return (title?.genres || []).map((genre) => normalizeText(genre?.name));
}

function rankLocalTitle(title, filters) {
  const text = `${title?.title || ""} ${title?.description || ""}`.toLowerCase();
  const countries = (title?.production_countries || []).map((country) => normalizeText(country));
  const titleGenres = getGenreNames(title);
  let score = 0;

  if (filters.mood && text.includes(filters.mood)) score += 2;
  if (filters.preferences && text.includes(filters.preferences)) score += 2;
  if (filters.country && countries.some((country) => country.includes(filters.country))) score += 3;
  if (filters.genres.length) {
    for (const genre of filters.genres) {
      if (titleGenres.some((item) => item.includes(genre))) score += 3;
    }
  }
  score += Number(title?.popularity || 0) / 100;
  return score;
}

async function fetchFallbackRecommendations({ mood, type, genres, country, preferences }) {
  const params = new URLSearchParams();
  if (type && type !== "all") params.set("kind", type);
  const baseResults = [];

  const fetchPage = async (extra = "") => {
    const separator = params.toString() ? `${params.toString()}&` : "";
    const query = `/titles/?${separator}${extra}`.replace(/[?&]$/, "");
    const data = await api(query);
    return data?.results || [];
  };

  baseResults.push(...(await fetchPage()));

  if (baseResults.length < 16 && mood.trim()) {
    baseResults.push(...(await fetchPage(`q=${encodeURIComponent(mood.trim())}`)));
  }

  if (baseResults.length < 16 && genres.trim()) {
    const firstGenre = genres
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean)[0];
    if (firstGenre) {
      baseResults.push(...(await fetchPage(`q=${encodeURIComponent(firstGenre)}`)));
    }
  }

  const deduped = [];
  const seen = new Set();
  for (const item of baseResults) {
    if (!item?.id || seen.has(item.id)) continue;
    seen.add(item.id);
    deduped.push(item);
  }

  const filters = {
    mood: normalizeText(mood.trim()),
    preferences: normalizeText(preferences.trim()),
    country: normalizeText(country.trim()),
    genres: genres
      .split(",")
      .map((item) => normalizeText(item.trim()))
      .filter(Boolean),
  };

  return deduped
    .map((title) => ({ title, score: rankLocalTitle(title, filters) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 12)
    .map(({ title }) => ({
      id: title.id,
      title: title.title,
      kind: title.kind,
      release_year: title.release_year,
      maturity_rating: title.maturity_rating || "13+",
      poster_url: title.poster_url,
      backdrop_url: title.backdrop_url,
      reason: "Matched from your catalog filters and preferences.",
    }));
}

export default function AskAIPage() {
  const [mood, setMood] = useState("");
  const [type, setType] = useState("all");
  const [genres, setGenres] = useState("");
  const [country, setCountry] = useState("");
  const [preferences, setPreferences] = useState("");
  const [answer, setAnswer] = useState("");
  const [recommendations, setRecommendations] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();
    setIsLoading(true);
    setError("");
    setAnswer("");
    setRecommendations([]);
    try {
      const data = await api("/ask-ai/", {
        method: "POST",
        body: JSON.stringify({
          mood,
          type,
          genres: genres
            .split(",")
            .map((g) => g.trim())
            .filter(Boolean),
          country,
          preferences,
        }),
      });
      setAnswer(data.answer || "");
      setRecommendations(data.recommendations || []);
    } catch (err) {
      try {
        const fallbackRecommendations = await fetchFallbackRecommendations({
          mood,
          type,
          genres,
          country,
          preferences,
        });
        setAnswer("AI service is temporarily unavailable, so these picks are from your current catalog.");
        setRecommendations(fallbackRecommendations);
        if (!fallbackRecommendations.length) {
          setError("No matching titles found yet. Try broader mood/genre filters.");
        }
      } catch (_) {
        setError(err.message || "Failed to get AI suggestions.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="askai-page">
      <section className="askai-form-card">
        <h1>Ask AI</h1>
        <p>Tell AI your mood and preferences to get personalized recommendations.</p>
        <form className="askai-form" onSubmit={handleSubmit}>
          <label>
            Mood
            <input value={mood} onChange={(e) => setMood(e.target.value)} placeholder="e.g. feel-good, intense, romantic" />
          </label>
          <label>
            Content Type
            <select value={type} onChange={(e) => setType(e.target.value)}>
              <option value="all">All</option>
              <option value="movie">Movies</option>
              <option value="series">Series</option>
            </select>
          </label>
          <label>
            Genres
            <input value={genres} onChange={(e) => setGenres(e.target.value)} placeholder="e.g. drama, thriller, sci-fi" />
          </label>
          <label>
            Country
            <input value={country} onChange={(e) => setCountry(e.target.value)} placeholder="e.g. United States, Korea" />
          </label>
          <label>
            Extra Preferences
            <textarea
              value={preferences}
              onChange={(e) => setPreferences(e.target.value)}
              rows={4}
              placeholder="Describe stories, pace, actors, language, era, or anything else."
            />
          </label>
          <button className="primary-btn" type="submit" disabled={isLoading}>
            {isLoading ? "Thinking..." : "Suggest Titles"}
          </button>
        </form>
      </section>

      <section className="askai-result-card">
        <h2>AI Suggestions</h2>
        {error && <p className="state">{error}</p>}
        {!error && !isLoading && !answer && <p className="state">Your suggestions will appear here.</p>}
        {isLoading && (
          <div className="askai-skeleton-grid">
            {Array.from({ length: 6 }).map((_, idx) => (
              <article key={`ai-skeleton-${idx}`} className="card card-skeleton">
                <div className="skeleton skeleton-media" />
                <div className="card-meta">
                  <div className="skeleton skeleton-line skeleton-title" />
                  <div className="skeleton skeleton-line skeleton-subtitle" />
                </div>
              </article>
            ))}
          </div>
        )}
        {!!answer && <p className="askai-answer">{answer}</p>}
        {!!recommendations.length && (
          <div className="askai-result-grid">
            {recommendations.map((item) => (
              <Link
                key={item.id}
                className="card"
                to={item.kind === "series" ? `/series/${item.id}` : `/movies/${item.id}`}
              >
                <img src={item.poster_url || item.backdrop_url} alt={item.title} loading="lazy" />
                <div className="card-meta">
                  <strong>{item.title}</strong>
                  <span>{item.release_year || "-"} • {item.kind === "series" ? "Series" : "Movie"}</span>
                  {item.reason && <span>{item.reason}</span>}
                </div>
                <span className="rating-pill">{item.maturity_rating || "13+"}</span>
              </Link>
            ))}
          </div>
        )}
      </section>

      <AdSlot placement="inline" className="ad-inline askai-ad" title="AI Discovery Partner" />
    </div>
  );
}
