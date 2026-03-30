import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import AdSlot from "../components/AdSlot";
import { api } from "../lib/api";

const DEFAULT_AVATAR =
  "https://images.unsplash.com/photo-1527980965255-d3b416303d12?auto=format&fit=crop&w=240&q=80";

export default function ProfilePage() {
  const [profile, setProfile] = useState(null);
  const [watchlist, setWatchlist] = useState([]);
  const [activeSection, setActiveSection] = useState("overview");
  const [form, setForm] = useState({
    avatar_url: "",
    preferred_language: "en",
    maturity_level: "13+",
  });
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadAll = async () => {
    setError("");
    try {
      const [profileData, watchlistData] = await Promise.all([api("/auth/profile/"), api("/watchlist/")]);
      setProfile(profileData);
      setForm({
        avatar_url: profileData.avatar_url || "",
        preferred_language: profileData.preferred_language || "en",
        maturity_level: profileData.maturity_level || "13+",
      });
      setWatchlist(watchlistData.results || watchlistData || []);
    } catch (err) {
      setError(err.message || "Unable to load profile data.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const savedTitles = useMemo(() => watchlist.map((entry) => entry.title).filter(Boolean), [watchlist]);

  const handleSave = async (event) => {
    event.preventDefault();
    setIsSaving(true);
    setError("");
    setMessage("");
    try {
      const updated = await api("/auth/profile/", {
        method: "PATCH",
        body: JSON.stringify(form),
      });
      setProfile(updated);
      setMessage("Profile updated.");
    } catch (err) {
      setError(err.message || "Unable to update profile.");
    } finally {
      setIsSaving(false);
    }
  };

  const removeFromList = async (entryId) => {
    setError("");
    try {
      await api(`/watchlist/${entryId}/`, { method: "DELETE" });
      setWatchlist((prev) => prev.filter((entry) => entry.id !== entryId));
    } catch (err) {
      setError(err.message || "Unable to remove title from list.");
    }
  };

  if (isLoading) {
    return (
      <div className="profile-page">
        <div className="profile-layout">
          <aside className="profile-sidebar">
            <div className="skeleton skeleton-avatar" />
            <div className="skeleton skeleton-line" />
            <div className="skeleton skeleton-line skeleton-subtitle" />
          </aside>
          <section className="profile-card">
            <div className="skeleton skeleton-line skeleton-title" />
            <div className="skeleton skeleton-line" />
            <div className="skeleton skeleton-line" />
            <div className="skeleton skeleton-line" />
          </section>
        </div>
      </div>
    );
  }

  const avatar = form.avatar_url || profile?.avatar_url || DEFAULT_AVATAR;
  const username = profile?.user?.username || "Profile";
  const email = profile?.user?.email || "No email provided";

  return (
    <div className="profile-page">
      {error && <p className="state">{error}</p>}
      {message && <p className="profile-message">{message}</p>}

      <div className="profile-layout">
        <aside className="profile-sidebar">
          <div className="profile-sidebar-head">
            <img src={avatar} alt={username} className="profile-avatar" />
            <div>
              <h1>{username}</h1>
              <p>{email}</p>
            </div>
          </div>
          <nav className="profile-nav">
            <button
              className={`profile-nav-item ${activeSection === "overview" ? "active" : ""}`}
              type="button"
              onClick={() => setActiveSection("overview")}
            >
              Overview
            </button>
            <button
              className={`profile-nav-item ${activeSection === "edit" ? "active" : ""}`}
              type="button"
              onClick={() => setActiveSection("edit")}
            >
              Edit Profile
            </button>
            <button
              className={`profile-nav-item ${activeSection === "list" ? "active" : ""}`}
              type="button"
              onClick={() => setActiveSection("list")}
            >
              My List
            </button>
          </nav>
        </aside>

        <section className="profile-main">
          {activeSection === "overview" && (
            <section className="profile-card">
              <h2>Account Overview</h2>
              <div className="profile-overview-grid">
                <article className="stat-card">
                  <span>Username</span>
                  <strong>{username}</strong>
                </article>
                <article className="stat-card">
                  <span>Email</span>
                  <strong>{email}</strong>
                </article>
                <article className="stat-card">
                  <span>Preferred Language</span>
                  <strong>{form.preferred_language || "-"}</strong>
                </article>
                <article className="stat-card">
                  <span>Maturity Level</span>
                  <strong>{form.maturity_level || "-"}</strong>
                </article>
                <article className="stat-card">
                  <span>Saved Titles</span>
                  <strong>{savedTitles.length}</strong>
                </article>
              </div>
            </section>
          )}

          {activeSection === "edit" && (
            <section className="profile-card">
              <h2>Edit Profile</h2>
              <form className="profile-form" onSubmit={handleSave}>
                <label>
                  Avatar URL
                  <input
                    value={form.avatar_url}
                    onChange={(e) => setForm((prev) => ({ ...prev, avatar_url: e.target.value }))}
                    placeholder="https://..."
                  />
                </label>
                <label>
                  Preferred Language
                  <input
                    value={form.preferred_language}
                    onChange={(e) => setForm((prev) => ({ ...prev, preferred_language: e.target.value }))}
                    placeholder="en"
                  />
                </label>
                <label>
                  Maturity Level
                  <select
                    value={form.maturity_level}
                    onChange={(e) => setForm((prev) => ({ ...prev, maturity_level: e.target.value }))}
                  >
                    <option value="7+">7+</option>
                    <option value="13+">13+</option>
                    <option value="16+">16+</option>
                    <option value="18+">18+</option>
                  </select>
                </label>
                <button className="primary-btn" type="submit" disabled={isSaving}>
                  {isSaving ? "Saving..." : "Save Profile"}
                </button>
              </form>
            </section>
          )}

          {activeSection === "list" && (
            <section className="profile-card">
              <div className="row-head">
                <h2>My List</h2>
                <span className="profile-list-count">{savedTitles.length} titles</span>
              </div>
              {!watchlist.length && <p className="state">Your list is empty. Add titles from detail pages.</p>}
              {!!watchlist.length && (
                <div className="profile-list-grid">
                  {watchlist.map((entry) => {
                    const title = entry.title;
                    if (!title) return null;
                    const href = title.kind === "series" ? `/series/${title.id}` : `/movies/${title.id}`;
                    return (
                      <article key={entry.id} className="profile-list-card">
                        <Link className="profile-list-link" to={href}>
                          <img src={title.poster_url || title.backdrop_url} alt={title.title} loading="lazy" />
                          <div className="profile-list-meta">
                            <strong>{title.title}</strong>
                            <span>{title.kind === "series" ? "Series" : "Movie"} • {title.release_year || "-"}</span>
                          </div>
                        </Link>
                        <button className="ghost-btn" type="button" onClick={() => removeFromList(entry.id)}>
                          Remove
                        </button>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          <AdSlot placement="inline" className="ad-inline" title="Partner Picks" compact />
        </section>
      </div>
    </div>
  );
}
