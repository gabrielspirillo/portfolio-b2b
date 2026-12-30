import { NextRequest } from "next/server";
import { PANEL_COOKIE, rpc } from "@/lib/metrics-db";

const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit|whatsapp\/|curl|python|monitor/i;

const SITES: [RegExp, string][] = [
  [/(^|\.)google\./, "Google"],
  [/(^|\.)bing\.com$/, "Bing"],
  [/(^|\.)duckduckgo\.com$/, "DuckDuckGo"],
  [/(^|\.)(linkedin\.com|lnkd\.in)$|linkedin\.android/, "LinkedIn"],
  [/(^|\.)instagram\.com$/, "Instagram"],
  [/(^|\.)(facebook\.com|fb\.com)$/, "Facebook"],
  [/(^|\.)(t\.co|x\.com|twitter\.com)$/, "X"],
  [/(^|\.)(whatsapp\.com|wa\.me)$/, "WhatsApp"],
  [/(^|\.)(chatgpt\.com|openai\.com)$/, "ChatGPT"],
  [/(^|\.)github\.com$/, "GitHub"],
];

function source(referrer: unknown, host: string, ua: string) {
  // Apps open links in their own browser, often without a referrer
  if (/Instagram/.test(ua)) return "Instagram";
  if (/LinkedInApp/.test(ua)) return "LinkedIn";
  if (/FBAN|FBAV/.test(ua)) return "Facebook";
  try {
    const h = new URL(String(referrer)).hostname;
    if (h === host.split(":")[0]) return "Directo";
    return SITES.find(([re]) => re.test(h))?.[1] ?? h.replace(/^www\./, "");
  } catch {
    return "Directo";
  }
}

const device = (ua: string) => (/iPad|Tablet|Android(?!.*Mobile)/.test(ua) ? "Tablet" : /Mobi|iPhone/.test(ua) ? "Celular" : "Computadora");
const os = (ua: string) =>
  /iPhone|iPad/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac OS/.test(ua) ? "macOS" : /Linux|CrOS/.test(ua) ? "Linux" : "Otro";
const browser = (ua: string) =>
  /Instagram|LinkedInApp|FBAN|FBAV/.test(ua) ? "Dentro de una app" : /Edg/.test(ua) ? "Edge" : /OPR|Opera/.test(ua) ? "Opera" : /SamsungBrowser/.test(ua) ? "Samsung" : /Firefox|FxiOS/.test(ua) ? "Firefox" : /Chrome|CriOS/.test(ua) ? "Chrome" : /Safari/.test(ua) ? "Safari" : "Otro";

function decode(v: string | null) {
  try {
    return v && decodeURIComponent(v);
  } catch {
    return v;
  }
}

const done = () => new Response(null, { status: 204 });

export async function POST(req: NextRequest) {
  const h = req.headers;
  const ua = h.get("user-agent") ?? "";
  const host = h.get("host") ?? "";
  if (process.env.VERCEL_ENV !== "production" && !process.env.METRICS_TEST) return done();
  // Skip bots, other sites, and the owner's own devices (signed in to /panel)
  if (!ua || BOT.test(ua) || req.cookies.has(PANEL_COOKIE)) return done();
  if (h.get("origin")?.split("//")[1] !== host) return done();

  try {
    const raw = await req.text();
    if (raw.length > 6000) return done();
    const b = JSON.parse(raw);
    await rpc("portfolio_track", {
      p: {
        id: b.id, lang: b.lang, seconds: b.seconds, sections: b.sections, furthest: b.furthest || null, events: b.events,
        source: b.source || source(b.referrer, host, ua),
        campaign: b.campaign || null,
        country: h.get("x-vercel-ip-country"),
        region: h.get("x-vercel-ip-country-region"),
        city: decode(h.get("x-vercel-ip-city")),
        device: device(ua), os: os(ua), browser: browser(ua),
        ip: h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0], ua,
      },
    });
  } catch (e) {
    console.error("metrics", e instanceof Error ? e.message : e);
  }
  return done();
}
