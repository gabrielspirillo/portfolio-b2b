import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PANEL_COOKIE, rpc } from "@/lib/metrics-db";
import { Bars } from "./Bars";

export const metadata: Metadata = { title: "Métricas", robots: { index: false, follow: false } };

type Totals = { visits: number; visitors: number; contacts: number; seconds: number };
type Row = { name: string; visits: number; contacts: number };
type Slot = { label: string | number; visits: number; contacts: number };
type Stats = {
  tz: string;
  now: Totals;
  before: Totals;
  days: Slot[];
  hours: Slot[];
  dims: Partial<Record<"source" | "campaign" | "country" | "city" | "device" | "os" | "browser" | "lang", Row[]>>;
  sections: Record<string, { visits: number; seconds: number }>;
  events: { type: string; name: string; place: string | null; count: number; visits: number }[];
  recent: { at: string; country: string | null; city: string | null; source: string; campaign: string | null; device: string; os: string; seconds: number; furthest: string | null; events: { type: string; name: string }[] }[];
};

const RANGES = [7, 30, 90];

// In page order
const SECTIONS: [string, string][] = [
  ["about", "Portada"],
  ["about-me", "Sobre mí"],
  ["services", "Servicios"],
  ["3d", "Arte 3D"],
  ["projects", "Proyectos"],
  ["collaboration", "Colaboración"],
  ["testimonials", "Reseñas"],
  ["process", "Cómo trabajo"],
  ["tech-stack", "Tecnologías"],
  ["education", "Estudios"],
  ["contact", "Contacto"],
];
const PLACES: Record<string, string> = { ...Object.fromEntries(SECTIONS), header: "Menú", footer: "Pie de página" };

async function login(form: FormData) {
  "use server";
  const key = String(form.get("key") ?? "").trim();
  let ok = false;
  try {
    ok = !!(await rpc("portfolio_stats", { p_key: key, p_days: 1, p_tz: "" }));
  } catch {
    redirect("/panel?error=2");
  }
  if (!ok) redirect("/panel?error=1");
  (await cookies()).set(PANEL_COOKIE, key, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 180 });
  redirect("/panel");
}

async function logout() {
  "use server";
  (await cookies()).delete(PANEL_COOKIE);
  redirect("/panel");
}

const time = (s: number) => {
  const r = Math.round(s);
  return r < 60 ? `${r} s` : `${Math.floor(r / 60)} min ${r % 60} s`;
};
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "0%");
const regions = new Intl.DisplayNames(["es"], { type: "region" });
const country = (code: string | null) => {
  try {
    return code ? regions.of(code) ?? code : "Sin dato";
  } catch {
    return code ?? "Sin dato";
  }
};

function Card({ title, note, className = "", children }: { title: string; note?: string; className?: string; children: React.ReactNode }) {
  return (
    <section className={`min-w-0 rounded-3xl border border-white/10 bg-[#0d0d0e] p-5 md:p-6 ${className}`}>
      <h2 className="text-base font-semibold text-white">{title}</h2>
      {note && <p className="mt-1 text-[13px] text-white/55">{note}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

function List({ rows, total, empty = "Todavía no hay datos." }: { rows: { name: string; value: number; detail?: string }[]; total: number; empty?: string }) {
  if (!rows.length) return <p className="text-sm text-white/50">{empty}</p>;
  return (
    <ul className="flex flex-col gap-3.5">
      {rows.map((r) => (
        <li key={r.name}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate text-white/85">{r.name}</span>
            <span className="shrink-0 tabular-nums text-white/55">
              {r.detail && <span className="mr-3 text-[13px]">{r.detail}</span>}
              <span className="font-medium text-white">{r.value}</span>
            </span>
          </div>
          <div className="mt-1.5 h-1.5 rounded-full bg-white/[0.07]">
            <div className="h-full rounded-full bg-ember-500" style={{ width: `${Math.min(100, (r.value / Math.max(1, total)) * 100)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return <main className="w-full min-h-[100svh] bg-[#050505] px-4 py-8 md:px-8 md:py-12">{children}</main>;
}

export default async function Panel({ searchParams }: { searchParams: Promise<{ [key: string]: string | string[] | undefined }> }) {
  const q = await searchParams;
  const key = (await cookies()).get(PANEL_COOKIE)?.value;
  const days = RANGES.includes(Number(q.d)) ? Number(q.d) : 30;
  const tz = (await headers()).get("x-vercel-ip-timezone") ?? "";

  let s: Stats | null = null;
  let failed = q.error === "2";
  if (key) {
    try {
      s = await rpc("portfolio_stats", { p_key: key, p_days: days, p_tz: tz });
    } catch {
      failed = true;
    }
  }

  if (!s) {
    return (
      <Shell>
        <form action={login} className="mx-auto mt-[18svh] flex max-w-sm flex-col">
          <h1 className="text-3xl font-semibold tracking-[-0.035em] text-white">Métricas</h1>
          <label htmlFor="key" className="mt-8 text-sm text-white/70">Contraseña</label>
          <input id="key" name="key" type="password" autoComplete="current-password" required autoFocus className="mt-2 rounded-2xl border border-white/15 bg-white/[0.05] px-4 py-3 text-base text-white outline-none focus:border-ember-500" />
          {(q.error || failed) && (
            <p role="alert" className="mt-3 text-sm text-ember-300">{failed ? "No se pudieron leer los datos. Probá de nuevo en un momento." : "La contraseña no es correcta."}</p>
          )}
          <button type="submit" className="mt-5 rounded-full bg-ember-500 px-5 py-3 text-[15px] font-medium text-white transition-colors hover:bg-ember-600">Entrar</button>
        </form>
      </Shell>
    );
  }

  const { now, before } = s;
  const tiles: { name: string; value: string; a: number; b: number; note?: string }[] = [
    { name: "Visitas", value: String(now.visits), a: now.visits, b: before.visits },
    { name: "Visitantes", value: String(now.visitors), a: now.visitors, b: before.visitors, note: "Quien vuelve otro día cuenta de nuevo" },
    { name: "Visitas con contacto", value: String(now.contacts), a: now.contacts, b: before.contacts, note: `${pct(now.contacts, now.visits)} de las visitas` },
    { name: "Tiempo típico", value: time(now.seconds), a: now.seconds, b: before.seconds, note: "La mitad se queda más" },
  ];
  const dim = (k: keyof Stats["dims"], label: (n: string) => string = (n) => n, max = 8) =>
    (s!.dims[k] ?? []).slice(0, max).map((r) => ({ name: label(r.name), value: r.visits, detail: r.contacts ? `${r.contacts} con contacto` : undefined }));
  const events = (type: string) =>
    s!.events.filter((e) => e.type === type).map((e) => ({
      name: e.place ? `${e.name}, desde ${PLACES[e.place] ?? e.place}` : e.name,
      value: e.count,
    }));
  const top = (rows: { value: number }[]) => Math.max(1, ...rows.map((r) => r.value));
  const day = (d: string | number, o: Intl.DateTimeFormatOptions) => new Date(`${d}T12:00:00Z`).toLocaleDateString("es-AR", { timeZone: "UTC", ...o });
  const opens = events("open");
  const contacts = events("contact");
  const clicks = events("click");
  const campaigns = dim("campaign");

  return (
    <Shell>
      <div className="mx-auto flex max-w-6xl flex-col gap-4">
        <header className="mb-4 flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-3xl font-semibold tracking-[-0.035em] text-white md:text-4xl">Métricas</h1>
          <div className="flex items-center gap-3">
            <nav aria-label="Período" className="flex rounded-full border border-white/10 bg-white/[0.04] p-1">
              {RANGES.map((r) => (
                <Link key={r} href={`/panel?d=${r}`} aria-current={r === days ? "page" : undefined} className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${r === days ? "bg-white text-black" : "text-white/65 hover:text-white"}`}>{r} días</Link>
              ))}
            </nav>
            <form action={logout}><button type="submit" className="text-sm text-white/55 transition-colors hover:text-white">Salir</button></form>
          </div>
        </header>

        <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {tiles.map((x) => (
            <div key={x.name} className="flex flex-col rounded-3xl border border-white/10 bg-[#0d0d0e] p-5">
              <dt className="text-sm text-white/60">{x.name}</dt>
              <dd className="mt-2 text-3xl font-semibold tracking-[-0.035em] text-white">{x.value}</dd>
              {x.note && <dd className="mt-1 text-[13px] text-white/55">{x.note}</dd>}
              {x.b > 0 && (
                <dd className="mt-auto pt-2 text-[13px] text-white/55">
                  <span className="font-medium text-white/85">{x.a >= x.b ? "+" : "-"}{Math.round(Math.abs(x.a / x.b - 1) * 100)}%</span> vs. {days} días antes
                </dd>
              )}
            </div>
          ))}
        </dl>

        <Card title="Visitas por día">
          <Bars title="Visitas por día" data={s.days.map((d) => ({ label: day(d.label, { weekday: "long", day: "numeric", month: "long" }), short: day(d.label, { day: "numeric", month: "numeric" }), visits: d.visits, contacts: d.contacts }))} />
        </Card>

        <div className="grid gap-4 md:grid-cols-2">
          <Card title="Hasta dónde llegan" note="Visitas que vieron cada sección y cuánto se quedan en ella.">
            <List total={now.visits} rows={SECTIONS.map(([id, name]) => {
              const x = s!.sections[id];
              return { name, value: x?.visits ?? 0, detail: x ? `${pct(x.visits, now.visits)}, ${time(x.seconds)}` : undefined };
            })} />
          </Card>
          <div className="grid min-w-0 grid-rows-[auto_1fr] gap-4">
            <Card title="De dónde llegan"><List rows={dim("source")} total={now.visits} /></Card>
            <Card title="Qué abren" note="Proyectos y servicios, por cantidad de aperturas."><List rows={opens} total={top(opens)} /></Card>
          </div>
          <Card title="Toques en contacto" note="Dónde tocaron WhatsApp o el mail."><List rows={contacts} total={top(contacts)} /></Card>
          <Card title="Otros enlaces"><List rows={clicks} total={top(clicks)} /></Card>
          <Card title="Países"><List rows={dim("country", country)} total={now.visits} /></Card>
          <Card title="Ciudades" note="Aproximadas, según la conexión."><List rows={dim("city", (n) => { const [c, p] = n.split("|"); return p ? `${c}, ${country(p)}` : c; })} total={now.visits} /></Card>
          <Card title="Dispositivos"><List rows={dim("device")} total={now.visits} /></Card>
          <Card title="Idioma elegido"><List rows={dim("lang", (n) => (n === "en" ? "Inglés" : "Español"))} total={now.visits} /></Card>
          <Card title="Sistema"><List rows={dim("os")} total={now.visits} /></Card>
          <Card title="Navegador"><List rows={dim("browser")} total={now.visits} /></Card>
          {campaigns.length > 0 && <Card title="Campañas"><List rows={campaigns} total={now.visits} /></Card>}
        </div>

        <Card title="A qué hora entran" note={`Hora de ${s.tz.split("/").pop()!.replace(/_/g, " ")}.`}>
          <Bars title="Visitas por hora" data={s.hours.map((h) => ({ label: `${h.label} h`, short: `${h.label} h`, visits: h.visits, contacts: h.contacts }))} />
        </Card>

        <Card title="Últimas visitas">
          {s.recent.length === 0 ? <p className="text-sm text-white/50">Todavía no hay visitas.</p> : (
            <ul className="divide-y divide-white/[0.08]">
              {s.recent.map((v, i) => {
                const contact = v.events.filter((e) => e.type === "contact").map((e) => e.name);
                const seen = v.events.filter((e) => e.type === "open").map((e) => e.name);
                return (
                  <li key={i} className="grid gap-x-6 gap-y-1 py-3.5 text-sm md:grid-cols-[8rem_1fr_1.4fr]">
                    <span className="tabular-nums text-white/55">{new Date(v.at).toLocaleString("es-AR", { timeZone: s!.tz, day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit", hour12: false })}</span>
                    <span className="text-white/85">
                      {v.city ? `${v.city}, ` : ""}{country(v.country)}
                      <span className="block text-[13px] text-white/55">{v.source}{v.campaign ? ` (${v.campaign})` : ""}, {v.device.toLowerCase()} {v.os}</span>
                    </span>
                    <span className="text-white/70">
                      {time(v.seconds)}{v.furthest ? `, llegó a ${PLACES[v.furthest] ?? v.furthest}` : ""}
                      {seen.length > 0 && <span className="block text-[13px] text-white/55">Abrió {[...new Set(seen)].join(", ")}</span>}
                      {contact.length > 0 && <span className="block text-[13px] font-medium text-ember-300">Tocó {[...new Set(contact)].join(" y ")}</span>}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>
    </Shell>
  );
}
