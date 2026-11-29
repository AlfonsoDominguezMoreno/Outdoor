const API_BASE = "https://portfolio-api-three-black.vercel.app/api/v1";

function getToken() {
  return localStorage.getItem("authToken");
}

function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem("authUser"));
  } catch {
    return null;
  }
}

function saveSession(token, user) {
  localStorage.setItem("authToken", token);
  if (user) {
    localStorage.setItem("authUser", JSON.stringify(user));
  }
}

function clearSession() {
  localStorage.removeItem("authToken");
  localStorage.removeItem("authUser");
}

async function apiRequest(endpoint, options = {}) {
  const token = getToken();
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };

  if (token) {
    headers["auth-token"] = token;
  }

  const res = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    if (res.status === 401 || res.status === 403) {
      clearSession();
    }
    throw new Error(data.message || data.error || `Error ${res.status} en la solicitud`);
  }

  return data;
}