import { SQL_API_URL } from "@/config";

const REQUEST_TIMEOUT_MS = 3500;

/**
 * Send a food event log to the Django SQL service.
 * Fails silently and returns false if Django is unreachable so Firebase flows keep working.
 */
export async function logFoodEvent({
  item_name,
  category = "General",
  action = "added",
  quantity = 1,
  actor_email = "",
}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${SQL_API_URL}/api/logs/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        item_name,
        category,
        action,
        quantity: Number(quantity) || 1,
        actor_email,
      }),
      signal: controller.signal,
    });
    return response.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Fetch SQL summary aggregations from Django. Returns null if Django is unavailable.
 */
export async function fetchSqlSummary() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${SQL_API_URL}/api/summary/`, {
      signal: controller.signal,
    });
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
