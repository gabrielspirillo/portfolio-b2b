/* Server side only. The publishable key is public by design: it can only call
   the two functions defined in supabase/portfolio_metrics.sql. */
const URL = "https://wnohtrqnhubqlantpmff.supabase.co/rest/v1/rpc/";
const KEY = "sb_publishable_7y281Pssyp1KLOshWpG9Pw_5GjQ0Ctc";

export const PANEL_COOKIE = "gp_panel";

export async function rpc(fn: "portfolio_track" | "portfolio_stats", args: object) {
  const res = await fetch(URL + fn, {
    method: "POST",
    headers: { apikey: KEY, "Content-Type": "application/json" },
    body: JSON.stringify(args),
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`${fn}: ${res.status}`);
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}
