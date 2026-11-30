/**
 * Phase 1 keeps the owner's requests in this browser so nothing they type is lost.
 * Phase 3 moves this to the database (ai_runs table), Phase 4 executes them.
 */
export type SavedRequest = { id: string; text: string; createdAt: string };

const KEY = "marketai.requests.v1";
export const MAX_REQUEST_LENGTH = 1000;

export function validateRequest(text: string): string | null {
  const t = text.trim();
  if (!t) return "Tell MarketAI what you'd like to promote.";
  if (t.length < 4) return "Add a few more words so MarketAI understands your goal.";
  if (t.length > MAX_REQUEST_LENGTH) return `Please keep it under ${MAX_REQUEST_LENGTH} characters.`;
  return null;
}

export function loadRequests(): SavedRequest[] {
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((r) => typeof r?.text === "string") : [];
  } catch {
    return [];
  }
}

export function saveRequest(text: string): SavedRequest {
  const req: SavedRequest = {
    id: typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Date.now()),
    text: text.trim(),
    createdAt: new Date().toISOString(),
  };
  try {
    localStorage.setItem(KEY, JSON.stringify([req, ...loadRequests()].slice(0, 50)));
  } catch {
    /* storage unavailable (private mode): the request still shows for this visit */
  }
  return req;
}

export function clearRequests() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
