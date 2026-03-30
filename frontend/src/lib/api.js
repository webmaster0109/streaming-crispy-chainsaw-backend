const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:8000/api";
let adSettingsPromise = null;

export async function api(path, options = {}) {
  const run = async (withAuth = true) => {
    const accessToken = withAuth ? localStorage.getItem("accessToken") : null;
    const headers = {
      "Content-Type": "application/json",
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...(options.headers || {}),
    };

    const response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
    });

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));

      // If JWT is stale/invalid, clear local tokens and retry once without auth.
      if (response.status === 401 && withAuth && accessToken) {
        localStorage.removeItem("accessToken");
        localStorage.removeItem("refreshToken");
        return run(false);
      }

      throw new Error(data.detail || JSON.stringify(data) || "Request failed");
    }

    if (response.status === 204) {
      return {};
    }

    return response.json();
  };

  return run(true);
}

export function getAdSettings() {
  if (!adSettingsPromise) {
    adSettingsPromise = api("/ad-settings/").catch((error) => {
      adSettingsPromise = null;
      throw error;
    });
  }
  return adSettingsPromise;
}

export { API_BASE };
