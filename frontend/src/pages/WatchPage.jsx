import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import AdSlot from "../components/AdSlot";
import { api } from "../lib/api";

function toLabelCase(value) {
  if (!value) return "";
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function formatDuration(minutes) {
  const total = Number(minutes || 0);
  if (!total) return "-";
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (!h) return `${m} min`;
  if (!m) return `${h}h`;
  return `${h}h ${m}m`;
}

export default function WatchPage() {
  const { id } = useParams();
  const [item, setItem] = useState(null);
  const [selectedEpisodeId, setSelectedEpisodeId] = useState(null);

  useEffect(() => {
    api(`/titles/${id}/`)
      .then((payload) => {
        setItem(payload);
        if (payload.kind === "series" && payload.episodes?.length) {
          setSelectedEpisodeId(payload.episodes[0].id);
        } else {
          setSelectedEpisodeId(null);
        }
      })
      .catch(() => setItem(null));
  }, [id]);

  const episodes = item?.episodes || [];
  const selectedEpisode = useMemo(
    () => episodes.find((episode) => episode.id === selectedEpisodeId) || null,
    [episodes, selectedEpisodeId]
  );

  const playbackSource = selectedEpisode?.playback_url || item?.playback_url || "";
  const poster = selectedEpisode?.thumbnail_url || item?.backdrop_url || item?.poster_url || "";
  const nowPlayingTitle = selectedEpisode
    ? `S${selectedEpisode.season_number} • E${selectedEpisode.episode_number} • ${selectedEpisode.name || selectedEpisode.title}`
    : item?.title;

  if (!item) {
    return (
      <div className="watch-page">
        <section className="watch-hero">
          <div className="skeleton skeleton-line skeleton-title" />
          <div className="skeleton skeleton-line" />
          <div className="player-shell">
            <div className="skeleton skeleton-player" />
          </div>
        </section>
      </div>
    );
  }
  const detailsPath = item.kind === "series" ? `/series/${item.id}` : `/movies/${item.id}`;

  return (
    <div className="watch-page">
      <section className="watch-hero">
        

        <div className="player-shell">
          <video
            className="player"
            controls
            autoPlay
            poster={poster}
            src={playbackSource}
          />
          <div className="player-bar">
            <strong>Now Playing</strong>
            <span>{nowPlayingTitle}</span>
          </div>
        </div>
        <div className="watch-hero-head">
          {/* <div className="watch-hero-actions">
            <Link className="ghost-btn" to={detailsPath}>Back To Details</Link>
            <Link className="secondary-btn" to="/browse">Browse More</Link>
          </div> */}
          <h1>{item.title}</h1>
          <div className="watch-head-meta">
            <span>{toLabelCase(item.kind)}</span>
            <span>{item.release_year || "-"}</span>
            <span>{item.maturity_rating || "13+"}</span>
            <span>{formatDuration(selectedEpisode?.duration_minutes || item.duration_minutes)}</span>
          </div>
        </div>
      </section>

      <section className="watch-layout">
        <article className="watch-panel">
          <h2>About This Title</h2>
          <p>{item.description || "Overview is not available yet for this title."}</p>
          <div className="watch-facts">
            <div className="info-row"><span>Original Title</span><strong>{item.original_title || item.title}</strong></div>
            <div className="info-row"><span>Release Date</span><strong>{item.release_date || "-"}</strong></div>
            <div className="info-row"><span>Status</span><strong>{item.status || "-"}</strong></div>
            <div className="info-row"><span>Language</span><strong>{item.original_language || "-"}</strong></div>
          </div>
        </article>

        {item.kind === "series" && (
          <article className="watch-panel">
            <h2>Episodes</h2>
            {!episodes.length && <p className="watch-empty">Episodes are not available yet.</p>}
            <div className="episode-list">
              {episodes.map((episode) => {
                const isActive = selectedEpisodeId === episode.id;
                return (
                  <button
                    key={episode.id}
                    type="button"
                    className={`episode-item ${isActive ? "active" : ""}`}
                    onClick={() => setSelectedEpisodeId(episode.id)}
                  >
                    <img
                      src={episode.thumbnail_url || item.backdrop_url || item.poster_url}
                      alt={episode.name || episode.title}
                      loading="lazy"
                    />
                    <div>
                      <strong>
                        S{episode.season_number}E{episode.episode_number} • {episode.name || episode.title}
                      </strong>
                      <span>{formatDuration(episode.duration_minutes)}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </article>
        )}
      </section>
      <AdSlot placement="inline" className="ad-inline" title="Streaming Partner" />
      {!playbackSource && (
        <p className="state">No playback source is configured for this title yet.</p>
      )}
      {playbackSource && (
        <div className="watch-meta">
          <h2>Streaming Notes</h2>
          <p>
            Video quality adapts based on your network. For the best experience, use a stable high-speed connection.
          </p>
        </div>
      )}
    </div>
  );
}
