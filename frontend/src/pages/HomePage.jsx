import { useEffect, useState } from "react";
import Hero from "../components/Hero";
import Row from "../components/Row";
import AdSlot from "../components/AdSlot";
import { api } from "../lib/api";

export default function HomePage() {
  const [dashboard, setDashboard] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api("/dashboard/")
      .then(setDashboard)
      .catch((err) => setError(err.message));
  }, []);

  if (error) return <p className="state">{error}</p>;
  if (!dashboard) {
    return (
      <>
        <section className="hero-slider hero-skeleton">
          <div className="skeleton skeleton-hero" />
        </section>
        <div className="content-shell">
          <Row title="Trending Now" isLoading />
          <AdSlot placement="inline" className="ad-inline" title="Trending Sponsor" />
          <Row title="Movies" isLoading />
          <Row title="Series" isLoading />
        </div>
      </>
    );
  }

  return (
    <>
      <Hero items={dashboard.featured?.length ? dashboard.featured : dashboard.trending} />
      <div className="content-shell">
        <Row title="Trending Now" items={dashboard.trending} />
        <AdSlot placement="inline" className="ad-inline" title="Trending Sponsor" />
        <Row title="Movies" items={dashboard.movies} />
        <Row title="Series" items={dashboard.series} />
      </div>
    </>
  );
}
