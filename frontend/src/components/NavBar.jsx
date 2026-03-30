import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { FiLogOut, FiSearch, FiUser } from "react-icons/fi";
import { useAuth } from "../context/AuthContext";
import { api } from "../lib/api";

export default function NavBar() {
  const { isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchValue, setSearchValue] = useState("");
  const [results, setResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const searchInputRef = useRef(null);

  useEffect(() => {
    if (isSearchOpen && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [isSearchOpen]);

  useEffect(() => {
    setIsSearchOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!isSearchOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        setIsSearchOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isSearchOpen]);

  useEffect(() => {
    if (!isSearchOpen) return;
    if (!searchValue.trim()) {
      setResults([]);
      setSearchError("");
      setIsSearching(false);
      return;
    }

    const timer = window.setTimeout(async () => {
      setIsSearching(true);
      setSearchError("");
      try {
        const data = await api(`/titles/?q=${encodeURIComponent(searchValue.trim())}`);
        setResults(data.results || []);
      } catch (err) {
        setSearchError(err.message || "Search failed");
      } finally {
        setIsSearching(false);
      }
    }, 240);

    return () => window.clearTimeout(timer);
  }, [searchValue, isSearchOpen]);

  const openSearch = () => {
    setIsSearchOpen(true);
    setSearchError("");
  };

  const closeSearch = () => {
    setIsSearchOpen(false);
    setSearchValue("");
    setResults([]);
    setSearchError("");
    setIsSearching(false);
  };

  const openTitle = (item) => {
    closeSearch();
    navigate(item.kind === "series" ? `/series/${item.id}` : `/movies/${item.id}`);
  };

  return (
    <header className="nav-wrap">
      <div className="nav">
        <div className="nav-left">
          <Link className="brand" to={isAuthenticated ? "/home" : "/"}>StreamSphere</Link>
          <nav className="nav-links">
            <NavLink end to="/home" className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}>Home</NavLink>
            <NavLink to="/browse" className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}>Browse</NavLink>
            <NavLink to="/movies" className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}>Movies</NavLink>
            <NavLink to="/series-list" className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}>TV Shows</NavLink>
            <NavLink to="/animation" className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}>Animation</NavLink>
            <NavLink to="/ask-ai" className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}>Ask AI</NavLink>
          </nav>
        </div>
        <div className="nav-right">
          <button
            className="ghost-btn nav-search-btn"
            onClick={openSearch}
            aria-expanded={isSearchOpen}
            aria-controls="header-search"
            aria-label="Open search"
          >
            <FiSearch className="search-icon" aria-hidden="true" />
          </button>
          {!isAuthenticated && <Link to="/login">Login</Link>}
          {isAuthenticated && (
            <>
              <NavLink
                to="/profile"
                className={({ isActive }) => `ghost-btn nav-icon-btn ${isActive ? "active" : ""}`}
                aria-label="Profile"
                title="Profile"
              >
                <FiUser className="nav-icon" aria-hidden="true" />
              </NavLink>
              <button
                className="ghost-btn nav-icon-btn"
                onClick={() => {
                  logout();
                  navigate("/");
                }}
                aria-label="Logout"
                title="Logout"
              >
                <FiLogOut className="nav-icon" aria-hidden="true" />
              </button>
            </>
          )}
        </div>
      </div>
      <div
        id="header-search"
        className={`search-overlay ${isSearchOpen ? "open" : ""}`}
        onClick={(event) => {
          if (event.target === event.currentTarget) closeSearch();
        }}
      >
        <div className="search-panel">
          <div className="search-panel-head">
            <span className="search-panel-title">Search Titles</span>
            <button className="ghost-btn" onClick={closeSearch}>Close</button>
          </div>
          <div className="search-panel-input-wrap">
            <FiSearch className="search-input-icon" aria-hidden="true" />
            <input
              ref={searchInputRef}
              value={searchValue}
              onChange={(event) => setSearchValue(event.target.value)}
              placeholder="Search your favorite movie or series..."
              aria-label="Search movies or series"
            />
          </div>
          <div className="search-results">
            {!searchValue.trim() && <p className="search-state">Start typing to find movies and series.</p>}
            {isSearching && <p className="search-state">Searching...</p>}
            {searchError && <p className="search-state">{searchError}</p>}
            {!isSearching && searchValue.trim() && !searchError && results.length === 0 && (
              <p className="search-state">No results found.</p>
            )}
            {results.map((item) => (
              <button key={item.id} className="search-result-item" onClick={() => openTitle(item)}>
                <img src={item.poster_url || item.backdrop_url} alt={item.title} />
                <div>
                  <strong>{item.title}</strong>
                  <span>{item.kind === "series" ? "Series" : "Movie"} • {item.release_year || "-"}</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </header>
  );
}
