import { useState } from "react";
import { useNavigate } from "react-router-dom";
import AdSlot from "../components/AdSlot";
import { useAuth } from "../context/AuthContext";

const API = import.meta.env.VITE_API_BASE || "http://localhost:8000/api";

export default function LoginPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const { login } = useAuth();
  const navigate = useNavigate();

  const onSubmit = async (event) => {
    event.preventDefault();
    setError("");

    try {
      const response = await fetch(`${API}/auth/login/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });

      if (!response.ok) {
        throw new Error("Invalid credentials");
      }

      const data = await response.json();
      login(data);
      navigate("/home");
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="auth-wrap">
      <div className="auth-stack">
        <form className="auth-card" onSubmit={onSubmit}>
          <h1>Sign In</h1>
          <input placeholder="Username" value={username} onChange={(e) => setUsername(e.target.value)} />
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {error && <p className="error">{error}</p>}
          <button className="primary-btn" type="submit">Continue</button>
        </form>
        <AdSlot placement="inline" className="ad-inline auth-ad" title="Sponsored" compact />
      </div>
    </div>
  );
}
