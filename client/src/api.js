export async function api(path = "", body, signal) {
  const response = await fetch("/api/incidents" + path, {
    method: body ? "POST" : "GET",
    signal,
    headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Request failed.");
  return data;
}
