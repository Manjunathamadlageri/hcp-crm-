/**
 * Thin wrapper around the backend REST API.
 * Set VITE_API_URL in your .env if the backend isn't on localhost:8000.
 */
const BASE_URL = import.meta.env?.VITE_API_URL || "http://localhost:8000";

async function request(path, options = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.detail || `Request failed: ${res.status}`);
  }
  if (res.status === 204) return null;
  return res.json();
}

export const api = {
  listHCPs: () => request("/api/hcps"),
  getHCP: (id) => request(`/api/hcps/${id}`),
  createHCP: (data) => request("/api/hcps", { method: "POST", body: JSON.stringify(data) }),
  updateHCP: (id, data) => request(`/api/hcps/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
  deleteHCP: (id) => request(`/api/hcps/${id}`, { method: "DELETE" }),
  addNote: (hcpId, summary) =>
    request(`/api/hcps/${hcpId}/notes`, { method: "POST", body: JSON.stringify({ summary }) }),
  chatWithAgent: (message, hcpId, threadId = "default") =>
    request("/api/agent/chat", {
      method: "POST",
      body: JSON.stringify({ message, hcp_id: hcpId || null, thread_id: threadId }),
    }),
  health: () => request("/api/health"),
};
