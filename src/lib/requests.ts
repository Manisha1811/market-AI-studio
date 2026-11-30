/**
 * Before Phase 3, requests were kept in the browser. This module only reads and
 * clears those legacy entries so they can be moved into the account once.
 */
export { MAX_REQUEST_LENGTH, validateRequest } from "./request-rules";

export type LegacyRequest = { id: string; text: string; createdAt: string };
const KEY = "marketai.requests.v1";

export function loadLegacyRequests(): LegacyRequest[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((r) => typeof r?.text === "string") : [];
  } catch {
    return [];
  }
}

export function clearLegacyRequests() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
