
const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000";

export const apiFetch = (
  input: RequestInfo | URL,
  init: RequestInit = {}
): Promise<Response> => {
  const token = localStorage.getItem("ghosttrace_token");

  const headers = new Headers(init.headers);

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const url =
    typeof input === "string" && input.startsWith("/")
      ? `${API_URL}${input}`
      : input;

  return fetch(url, {
    ...init,
    headers,
  });
};
