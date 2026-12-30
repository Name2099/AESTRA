export const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000";

export async function requestJson(
  path,
  options,
  fallback = "Request failed."
) {
  const response = await fetch(
    `${API_URL}${path}`,
    options
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || fallback);
  }

  return data;
}