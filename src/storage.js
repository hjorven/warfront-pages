const SAVE_KEY = "warfront-pages-save-v1";
const cfg = () => window.WARFRONT_CONFIG || {};

export function backendConfigured() {
  const c = cfg();
  return Boolean(c.supabaseUrl && c.supabaseAnonKey);
}

export function saveLocal(data) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function loadLocal() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function headers(withJson = false) {
  const c = cfg();
  const h = {
    apikey: c.supabaseAnonKey,
    Authorization: `Bearer ${c.supabaseAnonKey}`,
  };
  if (withJson) h["Content-Type"] = "application/json";
  return h;
}

export async function getScores() {
  if (!backendConfigured()) return [];
  try {
    const url = `${cfg().supabaseUrl}/rest/v1/scores?select=name,tiles,score,created_at&order=score.desc&limit=10`;
    const res = await fetch(url, { headers: headers() });
    if (!res.ok) return [];
    return await res.json();
  } catch {
    return [];
  }
}

export async function postScore(entry) {
  if (!backendConfigured()) return false;
  try {
    const res = await fetch(`${cfg().supabaseUrl}/rest/v1/scores`, {
      method: "POST",
      headers: headers(true),
      body: JSON.stringify(entry),
    });
    return res.ok;
  } catch {
    return false;
  }
}
