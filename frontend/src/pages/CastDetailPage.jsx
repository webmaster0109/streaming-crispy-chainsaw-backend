import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import AdSlot from "../components/AdSlot";
import Row from "../components/Row";
import { api } from "../lib/api";

export default function CastDetailPage() {
  const { id } = useParams();
  const [person, setPerson] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    setError("");
    api(`/cast/${id}/`)
      .then(setPerson)
      .catch((err) => setError(err.message));
  }, [id]);

  if (error) return <p className="state">{error}</p>;
  if (!person) return <p className="state">Loading cast profile...</p>;

  return (
    <div className="cast-page">
      <section className="cast-hero">
        <img src={person.profile_url} alt={person.name} className="cast-portrait" />
        <div className="cast-head">
          <p className="cast-kicker">Cast Profile</p>
          <h1>{person.name}</h1>
          <p>{person.biography || "Biography is not available yet for this cast member."}</p>
          <div className="cast-facts">
            <span><strong>Department:</strong> {person.known_for_department || "-"}</span>
            <span><strong>Birthday:</strong> {person.birthday || "-"}</span>
            <span><strong>Birthplace:</strong> {person.place_of_birth || "-"}</span>
            <span><strong>Popularity:</strong> {person.popularity || 0}</span>
          </div>
          <div className="cast-actions">
            <Link className="secondary-btn" to="/browse">Back To Browse</Link>
          </div>
        </div>
      </section>

      <div className="content-shell">
        <AdSlot placement="inline" className="ad-inline" title="Featured Brand" />
        <Row title="Movies" items={person.movies || []} />
        <Row title="Series" items={person.series || []} />
      </div>
    </div>
  );
}
