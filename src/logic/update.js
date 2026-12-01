// Website only: the page carries <meta name="paukbar-build">. We ask the server
// (revalidating, so an unchanged page costs only a 304) whether a newer build is online.
export const buildOf = text => (String(text).match(/<meta name="paukbar-build" content="([^"]+)"/) || [])[1] || null;

export async function checkForUpdate(fetchFn, url, mine) {
  if (!mine) return false;
  try {
    const r = await fetchFn(url, { cache: 'no-cache' });
    if (!r.ok) return false;
    const b = buildOf(await r.text());
    return !!b && b !== mine;
  } catch {
    return false;
  }
}
