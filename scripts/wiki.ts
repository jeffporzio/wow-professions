// Shared warcraft.wiki.gg (CC BY-SA) API access for the data scripts.
const API = 'https://warcraft.wiki.gg/api.php';
const UA = 'wow-professions-recipe-sync/0.1 (static profit calculator)';
export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function wikitext(title: string): Promise<{ text: string; title: string } | null> {
  const url = `${API}?action=parse&page=${encodeURIComponent(title)}&prop=wikitext&format=json&formatversion=2&redirects=1`;
  let res = await fetch(url, { headers: { 'User-Agent': UA } });
  // Back off when rate-limited instead of recording the page as missing.
  for (let wait = 5000; res.status === 429 && wait <= 80000; wait *= 2) {
    await sleep(Number(res.headers.get('retry-after')) * 1000 || wait);
    res = await fetch(url, { headers: { 'User-Agent': UA } });
  }
  if (!res.ok) throw new Error(`${res.status} ${title}`);
  const j = (await res.json()) as { parse?: { title: string; wikitext: string } };
  return j.parse ? { text: j.parse.wikitext, title: j.parse.title } : null;
}
