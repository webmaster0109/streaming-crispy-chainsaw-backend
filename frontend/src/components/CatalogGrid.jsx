import { Link } from "react-router-dom";

export default function CatalogGrid({ title, items = [], isLoading = false, skeletonCount = 12 }) {
  return (
    <section className="catalog-section">
      <div className="row-head">
        <h2>{title}</h2>
      </div>
      <div className="catalog-grid">
        {isLoading && !items.length
          ? Array.from({ length: skeletonCount }).map((_, index) => (
              <article key={`grid-skeleton-${index}`} className="card card-skeleton">
                <div className="skeleton skeleton-media" />
                <div className="card-meta">
                  <div className="skeleton skeleton-line skeleton-title" />
                  <div className="skeleton skeleton-line skeleton-subtitle" />
                </div>
              </article>
            ))
          : items.map((item) => (
              <Link
                key={item.id}
                className="card"
                to={item.kind === "series" ? `/series/${item.id}` : `/movies/${item.id}`}
              >
                <img src={item.poster_url || item.backdrop_url} alt={item.title} />
                <div className="card-meta">
                  <strong>{item.title}</strong>
                  <span>{item.release_year}</span>
                </div>
                <span className="rating-pill">{item.maturity_rating}</span>
              </Link>
            ))}
      </div>
    </section>
  );
}
