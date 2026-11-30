// claude.use(name) → namespace or null; null also outside a Claude viewer.
export async function getCap(name) {
  try {
    if (typeof window === 'undefined' || !window.claude?.use) return null;
    return (await window.claude.use(name)) || null;
  } catch {
    return null;
  }
}
