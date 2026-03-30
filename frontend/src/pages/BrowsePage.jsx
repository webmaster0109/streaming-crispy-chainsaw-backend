import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import CatalogGrid from "../components/CatalogGrid";
import AdSlot from "../components/AdSlot";
import { api } from "../lib/api";

export default function BrowsePage({
  forcedKind = "",
  forcedGenre = "",
  excludeGenre = "",
  hideSearch = false,
  title = "Search Results",
}) {
  const [searchParams] = useSearchParams();
  const [items, setItems] = useState([]);
  const [query, setQuery] = useState(searchParams.get("q") || "");
  const [error, setError] = useState("");
  const [nextPage, setNextPage] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    setQuery(searchParams.get("q") || "");
  }, [searchParams]);

  useEffect(() => {
    const fetchInitial = async () => {
      setIsLoading(true);
      setError("");
      try {
        const params = new URLSearchParams();
        if (query) params.set("q", query);
        if (forcedKind) params.set("kind", forcedKind);
        if (forcedGenre) params.set("genre", forcedGenre);
        if (excludeGenre) params.set("exclude_genre", excludeGenre);
        params.set("page", "1");
        const qp = params.toString() ? `?${params.toString()}` : "";
        const data = await api(`/titles/${qp}`);
        setItems(data.results || []);
        setNextPage(data.next || null);
      } catch (err) {
        setError(err.message);
      } finally {
        setIsLoading(false);
      }
    };
    fetchInitial();
  }, [query, forcedKind, forcedGenre, excludeGenre]);

  const loadMore = async () => {
    if (!nextPage || isLoading) return;
    setIsLoading(true);
    setError("");
    try {
      const queryPart = nextPage.includes("?") ? nextPage.split("?")[1] : "";
      const data = await api(`/titles/?${queryPart}`);
      setItems((prev) => [...prev, ...(data.results || [])]);
      setNextPage(data.next || null);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const rowTitle = query ? `Results for "${query}"` : title;

  return (
    <div className="content-shell padded-top">
      {!hideSearch && (
        <input
          className="search"
          placeholder={forcedKind === "movie" ? "Search movies..." : forcedKind === "series" ? "Search TV series..." : "Search movies, series..."}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      )}
      {error && <p className="state">{error}</p>}
      <CatalogGrid title={rowTitle} items={items} isLoading={!error && isLoading && items.length === 0} />
      <AdSlot placement="inline" className="ad-inline" title="Recommended Sponsor" />
      {nextPage && (
        <div className="catalog-actions">
          <button className="primary-btn" onClick={loadMore} disabled={isLoading}>
            {isLoading ? "Loading..." : "Load More"}
          </button>
        </div>
      )}
    </div>
  );
}
