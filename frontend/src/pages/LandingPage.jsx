import { Link } from "react-router-dom";
import { FiCheckCircle, FiSmartphone, FiStar } from "react-icons/fi";
import AdSlot from "../components/AdSlot";

export default function LandingPage() {
  return (
    <div className="landing-page">
      <header className="landing-nav">
        <span className="brand">StreamSphere</span>
        <div className="landing-nav-actions">
          {/* <Link className="ghost-btn" to="/login">Login</Link> */}
          <Link className="primary-btn" to="/register">Get Started</Link>
        </div>
      </header>

      <main className="landing-hero">
        <section className="landing-hero-card">
          <p className="landing-kicker">Premium Streaming Platform</p>
          <h1>StreamSphere</h1>
          <p className="landing-description">
            Discover blockbuster movies, binge-worthy series, and beloved animation in one beautiful cinematic space.
            Personalized recommendations, rich title details, and a smooth watch experience built for modern viewers.
          </p>
          <div className="landing-cta">
            <Link className="primary-btn" to="/register">Create Account</Link>
            <Link className="secondary-btn" to="/login">Sign In</Link>
          </div>
        </section>

        <section className="landing-feature-grid">
          <article className="landing-feature">
            <FiCheckCircle aria-hidden="true" />
            <h3>Ads-Free Subscription</h3>
            <p>Enjoy uninterrupted streaming with our premium ad-free subscription plans.</p>
          </article>
          <article className="landing-feature">
            <FiSmartphone aria-hidden="true" />
            <h3>Android App Available</h3>
            <p>Watch on the go with our Android app experience optimized for mobile binge sessions.</p>
          </article>
          <article className="landing-feature">
            <FiStar aria-hidden="true" />
            <h3>Curated Experiences</h3>
            <p>Browse expertly organized categories and AI-assisted picks tailored to your mood.</p>
          </article>
        </section>

        <AdSlot placement="inline" className="ad-inline landing-ad" title="Sponsored" />
      </main>
    </div>
  );
}
