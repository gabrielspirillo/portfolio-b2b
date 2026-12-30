/* Visit metrics, browser side. No cookies or storage: the visit id lives in
   memory and ends with the page. */
type Event = { type: "open" | "contact" | "click"; name: string; place?: string };

const visit = {
  id: "",
  lang: "es",
  seconds: 0,
  sections: {} as Record<string, number>,
  furthest: "",
  events: [] as Event[],
};
let openName = "";

export function send() {
  if (!visit.id) return;
  const p = new URLSearchParams(location.search);
  const body = JSON.stringify({ ...visit, referrer: document.referrer, source: p.get("utm_source"), campaign: p.get("utm_campaign") });
  visit.events = [];
  if (!navigator.sendBeacon?.("/api/m", body)) fetch("/api/m", { method: "POST", body, keepalive: true }).catch(() => {});
}

function track(e: Event) {
  if (!visit.id) return;
  visit.events.push(e);
  send();
}

/* A project or service was opened. Returns the cleanup for when it closes. */
export function trackOpen(name: string) {
  openName = name;
  track({ type: "open", name });
  return () => {
    openName = "";
  };
}

export function setLang(lang: string) {
  visit.lang = lang;
}

export function start() {
  if (visit.id || navigator.webdriver || !crypto.randomUUID) return () => {};
  visit.id = crypto.randomUUID();

  const all = Array.from(document.querySelectorAll<HTMLElement>("main section[id]"));
  let current = "";
  let far = -1;
  // The current section is the one crossing the middle of the screen
  const io = new IntersectionObserver(
    (entries) =>
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        current = e.target.id;
        far = Math.max(far, all.indexOf(e.target as HTMLElement));
        visit.furthest = all[far].id;
      }),
    { rootMargin: "-50% 0px -50% 0px" }
  );
  all.forEach((s) => io.observe(s));

  // Seconds of real attention: tab visible and some activity in the last minute
  let active = Date.now();
  const touch = () => {
    active = Date.now();
  };
  const timer = setInterval(() => {
    if (document.hidden || Date.now() - active > 60_000) return;
    visit.seconds++;
    if (current) visit.sections[current] = (visit.sections[current] ?? 0) + 1;
    if (visit.seconds === 10 || visit.seconds % 60 === 0) send();
  }, 1000);

  const onClick = (e: MouseEvent) => {
    const a = (e.target as Element).closest?.<HTMLAnchorElement>("a[href]");
    if (!a) return;
    const place = openName || a.closest("main section[id]")?.id || (a.closest("footer") ? "footer" : "header");
    if (a.hostname === "wa.link") track({ type: "contact", name: "WhatsApp", place });
    else if (a.protocol === "mailto:") track({ type: "contact", name: "Mail", place });
    else if (a.protocol.startsWith("http") && a.host !== location.host) track({ type: "click", name: a.hostname.replace(/^www\./, ""), place });
  };
  const onHide = () => document.hidden && send();

  const opts = { passive: true, capture: true };
  const moves = ["scroll", "pointermove", "pointerdown", "keydown"];
  moves.forEach((m) => addEventListener(m, touch, opts));
  document.addEventListener("click", onClick, true);
  document.addEventListener("visibilitychange", onHide);
  addEventListener("pagehide", send);
  send();

  return () => {
    io.disconnect();
    clearInterval(timer);
    moves.forEach((m) => removeEventListener(m, touch, opts));
    document.removeEventListener("click", onClick, true);
    document.removeEventListener("visibilitychange", onHide);
    removeEventListener("pagehide", send);
    visit.id = "";
  };
}
