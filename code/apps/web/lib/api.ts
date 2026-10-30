// Só é usado no servidor Next.js: o browser nunca fala diretamente com a API.
const API_URL = process.env.API_URL ?? "http://localhost:3001";

export type LostItemReport = {
  id: string;
  description: string;
  createdAt: string;
};

export async function createLostItem(
  description: string,
): Promise<LostItemReport> {
  const res = await fetch(`${API_URL}/lost-items`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ description }),
  });
  if (!res.ok) {
    throw new Error(`API respondeu ${res.status}`);
  }
  return res.json();
}

export async function getLostItem(id: string): Promise<LostItemReport | null> {
  const res = await fetch(`${API_URL}/lost-items/${encodeURIComponent(id)}`);
  if (res.status === 404 || res.status === 400) {
    return null;
  }
  if (!res.ok) {
    throw new Error(`API respondeu ${res.status}`);
  }
  return res.json();
}
