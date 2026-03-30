import { useEffect, useMemo, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { FiCheck, FiCompass, FiPlay, FiPlus } from "react-icons/fi";
import AdSlot from "../components/AdSlot";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";

function joinOrDash(items) {
  if (!items || !items.length) return "-";
  return items.join(", ");
}

function valueOrDash(value) {
  if (value === null || value === undefined || value === "") return "-";
  return value;
}

function formatMoney(value) {
  const amount = Number(value || 0);
  if (!amount) return "-";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(amount);
}

function InfoList({ title, items = [] }) {
  if (!items.length) return null;
  return (
    <section className="detail-section">
      <h3>{title}</h3>
      <div className="pill-grid">
        {items.map((item) => (
          <span key={`${title}-${item}`} className="meta-pill">{item}</span>
        ))}
      </div>
    </section>
  );
}

export default function TitleDetailPage({ expectedKind }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const [item, setItem] = useState(null);
  const [error, setError] = useState("");
  const [watchlistId, setWatchlistId] = useState(null);
  const [isWatchlistLoading, setIsWatchlistLoading] = useState(false);
  const [watchlistError, setWatchlistError] = useState("");

  useEffect(() => {
    setError("");
    api(`/titles/${id}/`)
      .then(setItem)
      .catch((err) => setError(err.message));
  }, [id]);

  useEffect(() => {
    if (!isAuthenticated || !item?.id) {
      setWatchlistId(null);
      return;
    }
    let isActive = true;
    setWatchlistError("");
    api("/watchlist/")
      .then((data) => {
        if (!isActive) return;
        const rows = data?.results || data || [];
        const match = rows.find((entry) => entry?.title?.id === item.id);
        setWatchlistId(match ? match.id : null);
      })
      .catch(() => {
        if (!isActive) return;
        setWatchlistError("Unable to load your list right now.");
      });

    return () => {
      isActive = false;
    };
  }, [isAuthenticated, item?.id]);

  const handleListToggle = async () => {
    if (!item?.id) return;
    if (!isAuthenticated) {
      navigate("/login");
      return;
    }
    setIsWatchlistLoading(true);
    setWatchlistError("");
    try {
      if (watchlistId) {
        await api(`/watchlist/${watchlistId}/`, { method: "DELETE" });
        setWatchlistId(null);
      } else {
        const row = await api("/watchlist/", {
          method: "POST",
          body: JSON.stringify({ title_id: item.id }),
        });
        setWatchlistId(row.id);
      }
    } catch (err) {
      setWatchlistError(err.message || "Unable to update your list.");
    } finally {
      setIsWatchlistLoading(false);
    }
  };

  const topCast = useMemo(() => (item?.cast || []).slice(0, 12), [item]);
  const quickStats = useMemo(
    () => [
      { label: "User Rating", value: item?.vote_average ? Number(item.vote_average).toFixed(1) : "N/A" },
      { label: "Votes", value: item?.vote_count || 0 },
      { label: "Popularity", value: item?.popularity ? Number(item.popularity).toFixed(1) : "N/A" },
      { label: item?.kind === "series" ? "Seasons" : "Runtime", value: item?.kind === "series" ? item?.number_of_seasons || 0 : `${item?.duration_minutes || 0} min` },
    ],
    [item]
  );

  if (error) return <p className="state">{error}</p>;
  if (!item) {
    return (
      <div className="detail-page">
        <section className="detail-hero detail-skeleton-wrap">
          <div className="skeleton skeleton-hero" />
        </section>
        <div className="detail-content">
          <section className="detail-section">
            <div className="skeleton skeleton-line skeleton-title" />
            <div className="skeleton skeleton-line" />
            <div className="skeleton skeleton-line" />
          </section>
          <section className="detail-section">
            <div className="skeleton skeleton-line skeleton-title" />
            <div className="skeleton skeleton-line" />
            <div className="skeleton skeleton-line" />
          </section>
        </div>
      </div>
    );
  }

  if (expectedKind && item.kind !== expectedKind) {
    return <Navigate to={item.kind === "series" ? `/series/${item.id}` : `/movies/${item.id}`} replace />;
  }

  return (
    <div className="detail-page">
      <section className="detail-hero" style={{ backgroundImage: `url(${item.backdrop_url || item.poster_url})` }}>
        <div className="detail-hero-overlay">
          <div className="detail-hero-layout">
            <img
              className="detail-poster"
              src={item.poster_url || item.backdrop_url}
              alt={item.title}
              loading="lazy"
            />
            <div className="detail-head-content">
              <div className="detail-meta-chips">
                <span>{item.kind === "series" ? "Series" : "Movie"}</span>
                <span>{item.release_date || item.release_year}</span>
                <span>{item.maturity_rating}</span>
                <span>{item.status || "Upcoming"}</span>
              </div>
              <h1>{item.title}</h1>
              {item.tagline && <p className="tagline">{item.tagline}</p>}
              <p>{item.description}</p>
              <div className="detail-hero-actions">
                <Link className="primary-btn detail-action-btn" to={`/watch/${item.id}`}>
                  <FiPlay aria-hidden="true" />
                  <span>Play</span>
                </Link>
                <button
                  className={`secondary-btn detail-list-icon-btn ${watchlistId ? "is-added" : ""}`}
                  type="button"
                  onClick={handleListToggle}
                  disabled={isWatchlistLoading}
                  aria-label={watchlistId ? "Remove from list" : "Add to list"}
                  title={watchlistId ? "In your list" : "Add to list"}
                >
                  {watchlistId ? <FiCheck aria-hidden="true" /> : <FiPlus aria-hidden="true" />}
                </button>
                <Link className="secondary-btn detail-action-btn" to="/browse">
                  <FiCompass aria-hidden="true" />
                  <span>Browse More</span>
                </Link>
              </div>
              {watchlistError && <p className="detail-inline-error">{watchlistError}</p>}
            </div>
          </div>
        </div>
      </section>

      <div className="detail-content">
        <section className="detail-section">
          <h3>Performance</h3>
          <div className="quick-stats">
            {quickStats.map((stat) => (
              <article key={stat.label} className="stat-card">
                <span>{stat.label}</span>
                <strong>{stat.value}</strong>
              </article>
            ))}
          </div>
        </section>

        <section className="detail-main-grid">
          <section className="detail-section">
            <h3>Overview</h3>
            <p className="detail-text">{item.description || "No overview available."}</p>
            <div className="detail-subgrid">
              <div className="info-row"><span>Original Title</span><strong>{valueOrDash(item.original_title || item.title)}</strong></div>
              <div className="info-row"><span>Release Date</span><strong>{valueOrDash(item.release_date)}</strong></div>
              <div className="info-row"><span>End Date</span><strong>{valueOrDash(item.end_date)}</strong></div>
              <div className="info-row"><span>Runtime</span><strong>{item.duration_minutes ? `${item.duration_minutes} min` : "-"}</strong></div>
              <div className="info-row"><span>Language</span><strong>{valueOrDash(item.original_language)}</strong></div>
              <div className="info-row"><span>IMDb</span><strong>{valueOrDash(item.imdb_id)}</strong></div>
              <div className="info-row"><span>Budget</span><strong>{formatMoney(item.budget)}</strong></div>
              <div className="info-row"><span>Revenue</span><strong>{formatMoney(item.revenue)}</strong></div>
            </div>
          </section>

          <section className="detail-section">
            <h3>Credits & Production</h3>
            <div className="info-stack">
              <div className="info-row"><span>Directors</span><strong>{joinOrDash(item.directors)}</strong></div>
              <div className="info-row"><span>Writers</span><strong>{joinOrDash(item.writers)}</strong></div>
              <div className="info-row"><span>Creators</span><strong>{joinOrDash(item.creators)}</strong></div>
              <div className="info-row"><span>Genres</span><strong>{joinOrDash((item.genres || []).map((g) => g.name))}</strong></div>
              <div className="info-row"><span>Spoken Languages</span><strong>{joinOrDash(item.spoken_languages)}</strong></div>
              <div className="info-row"><span>Countries</span><strong>{joinOrDash(item.production_countries)}</strong></div>
              <div className="info-row"><span>Companies</span><strong>{joinOrDash(item.production_companies)}</strong></div>
              <div className="info-row"><span>Networks</span><strong>{joinOrDash(item.networks)}</strong></div>
              <div className="info-row"><span>Status</span><strong>{valueOrDash(item.status)}</strong></div>
              <div className="info-row"><span>Total Episodes</span><strong>{valueOrDash(item.number_of_episodes)}</strong></div>
            </div>
          </section>
        </section>

        <AdSlot placement="inline" className="ad-inline" title="Sponsored For You" />

        <InfoList title="Keywords" items={item.keywords || []} />

        <section className="detail-section">
          <h3>Top Cast</h3>
          {!topCast.length && <div className="empty-cast">Cast details are not available for this title yet.</div>}
          <div className="cast-grid">
            {topCast.map((person, index) => (
              <Link
                key={`${person.name}-${index}`}
                className="cast-card cast-link"
                to={person.id ? `/cast/${person.id}` : "#"}
                onClick={(event) => {
                  if (!person.id) event.preventDefault();
                }}
              >
                <img
                  src={person.profile_path || item.poster_url || item.backdrop_url}
                  alt={person.name}
                  loading="lazy"
                />
                <div>
                  <strong>{person.name}</strong>
                  <span>{person.character || "Cast"}</span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
