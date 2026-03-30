import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

const AUTO_SLIDE_MS = 6000;

export default function Hero({ items = [] }) {
  const slides = useMemo(() => items.filter(Boolean).slice(0, 8), [items]);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    setActiveIndex(0);
  }, [slides.length]);

  useEffect(() => {
    if (slides.length <= 1) return undefined;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, AUTO_SLIDE_MS);
    return () => window.clearInterval(timer);
  }, [slides.length]);

  if (!slides.length) return null;

  const currentSlide = slides[activeIndex];

  const goNext = () => {
    setActiveIndex((prev) => (prev + 1) % slides.length);
  };

  const goPrev = () => {
    setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length);
  };

  return (
    <section className="hero-slider" aria-label="Featured titles">
      <div className="hero-track">
        {slides.map((item, index) => (
          <article
            key={item.id}
            className={`hero-slide ${index === activeIndex ? "is-active" : ""}`}
            style={{ backgroundImage: `url(${item.backdrop_url || item.poster_url})` }}
          >
            <div className="hero-overlay">
              <div className="hero-content">
                <div className="hero-chips">
                  <span>{item.kind === "series" ? "Series" : "Film"}</span>
                  <span>{item.release_year}</span>
                  <span>{item.maturity_rating}</span>
                </div>
                <h1>{item.title}</h1>
                <p>{item.description}</p>
              </div>
              <div className="hero-actions">
                <Link className="primary-btn" to={`/watch/${item.id}`}>Play</Link>
                <Link className="secondary-btn" to={item.kind === "series" ? `/series/${item.id}` : `/movies/${item.id}`}>
                  More Info
                </Link>
              </div>
            </div>
          </article>
        ))}
      </div>

      {slides.length > 1 && (
        <>
          <button className="hero-control hero-prev" onClick={goPrev} aria-label="Previous featured title">
            <span aria-hidden="true">‹</span>
          </button>
          <button className="hero-control hero-next" onClick={goNext} aria-label="Next featured title">
            <span aria-hidden="true">›</span>
          </button>
          <div className="hero-dots" role="tablist" aria-label="Featured title slides">
            {slides.map((item, index) => (
              <button
                key={item.id}
                className={`hero-dot ${index === activeIndex ? "is-active" : ""}`}
                onClick={() => setActiveIndex(index)}
                aria-label={`Go to slide ${index + 1}`}
                aria-selected={index === activeIndex}
              />
            ))}
          </div>
        </>
      )}

      <div className="hero-mini-meta">
        <strong>{currentSlide.title}</strong>
        <span>{currentSlide.kind === "series" ? "Series" : "Film"} • {currentSlide.release_year}</span>
      </div>
    </section>
  );
}
