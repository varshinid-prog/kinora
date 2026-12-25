export function validateSearchQuery(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const query = value.trim();
  if (query.length < 2 || query.length > 80 || /[\u0000-\u001f<>]/u.test(query)) return null;
  return query;
}

export function escapeLikeQuery(value: string): string {
  return value.replace(/[\\%_]/g, (character) => `\\${character}`);
}
