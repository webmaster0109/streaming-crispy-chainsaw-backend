import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

export default function Row({ title, items = [], isLoading = false, skeletonCount = 8 }) {
  const scrollerRef = useRef(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);

  const updateControls = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const maxLeft = Math.max(0, el.scrollWidth - el.clientWidth);
    setCanPrev(el.scrollLeft > 6);
    setCanNext(el.scrollLeft < maxLeft - 6);
  }, []);

  useEffect(() => {
    updateControls();
    window.addEventListener("resize", updateControls);
    return () => window.removeEventListener("resize", updateControls);
  }, [items.length, updateControls]);

  const handleSlide = (direction) => {
    const el = scrollerRef.current;
    if (!el) return;
    const amount = Math.max(220, Math.round(el.clientWidth * 0.86));
    el.scrollBy({ left: direction * amount, behavior: "smooth" });
  };

  return (
    <section className="row">
      <div className="row-head">
        <h2>{title}</h2>
      </div>
      <div className="row-slider">
        <button
          type="button"
          className="row-slider-btn row-slider-prev"
          onClick={() => handleSlide(-1)}
          disabled={!canPrev}
          aria-label={`Scroll ${title} left`}
        >
          <span aria-hidden="true">‹</span>
        </button>
        <div className="cards" ref={scrollerRef} onScroll={updateControls}>
          {isLoading && !items.length
            ? Array.from({ length: skeletonCount }).map((_, index) => (
                <article key={`skeleton-${index}`} className="card card-skeleton">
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
        <button
          type="button"
          className="row-slider-btn row-slider-next"
          onClick={() => handleSlide(1)}
          disabled={!canNext}
          aria-label={`Scroll ${title} right`}
        >
          <span aria-hidden="true">›</span>
        </button>
      </div>
    </section>
  );
}
