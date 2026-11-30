export const MAX_REQUEST_LENGTH = 1000;

export function validateRequest(text: string): string | null {
  const t = text.trim();
  if (!t) return "Tell MarketAI what you'd like to promote.";
  if (t.length < 4) return "Add a few more words so MarketAI understands your goal.";
  if (t.length > MAX_REQUEST_LENGTH) return `Please keep it under ${MAX_REQUEST_LENGTH} characters.`;
  return null;
}
