"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import gsap from "gsap";
import { rich } from "@/lib/rich";
import { useLanguage, useTx } from "@/lib/i18n";
import { Button } from "@/components/ui/Button";
import { Eyebrow } from "@/components/ui/SectionHeader";

const FRAMES = 124; // one frame out of three from the 372-frame shot
const FW = 720;
const FH = 1280;
// First frame of each chapter; every chapter takes the same scroll distance
const STOPS = [0, 12, 27, 62, 91, 98, FRAMES - 1];

type Item = { name: string; text: string };

const COPY = {
  es: {
    eyebrow: "Arte 3D",
    title: "Personajes y universos 3D.",
    intro: "El soldado de SYNEX, hecho en **Blender**: modelado, texturas, luz y cámara. Es un solo plano de 12 segundos y lo movés con el scroll.",
    chapters: [
      { name: "Mochila", text: "Mangueras de goma acanalada alrededor de un tubo encendido. La luz naranja recorta el borde de la goma y la tela del hombro." },
      { name: "Radio y linterna", text: "Carcasa rugosa, perilla dentada, soporte de metal desnudo y una lente que devuelve la luz." },
      { name: "Máscara", text: "Metal oscuro y gastado: rayas, manchas, bordes pulidos por el uso y remaches de bronce." },
      { name: "Casco", text: "Funda de tela con la trama a la vista, tiras con su costura y una placa atornillada al frente." },
      { name: "Mirada", text: "Los ojos se encienden y el naranja se refleja dentro del visor." },
      { name: "Universo", text: "La cámara se aleja y aparece SYNEX Laboratorios: hormigón manchado, letras en relieve, una pared rota y cables colgando." },
    ] as Item[],
    benchTitle: "De la malla al render.",
    benchText: "Arrastrá la línea para comparar el modelo sin texturas con la imagen final. Elegí un material para verlo de cerca.",
    mesh: "Malla en Blender",
    render: "Render final",
    slider: "Comparar malla y render",
    whole: "Personaje completo",
    materials: [
      { name: "Metal gastado", text: "Rayas finas, manchas y bordes más claros, donde el uso se llevó el acabado." },
      { name: "Tela", text: "Trama tejida que sigue la curva del casco. Las costuras tienen volumen propio." },
      { name: "Goma", text: "Anillos modelados con un acabado mate que apenas devuelve la luz." },
      { name: "Bronce", text: "Perilla y remaches envejecidos, el único brillo cálido sobre el equipo negro." },
      { name: "Luz", text: "Los ojos emiten luz propia y tiñen el interior del visor." },
    ] as Item[],
    cta: "Hablemos de tu personaje",
    alt: "Soldado de SYNEX con casco, máscara de metal y ojos naranjas encendidos",
  },
  en: {
    eyebrow: "3D art",
    title: "3D characters and worlds.",
    intro: "The SYNEX soldier, made in **Blender**: modeling, textures, light and camera. It is a single 12-second shot, and you move it by scrolling.",
    chapters: [
      { name: "Backpack", text: "Ribbed rubber hoses around a glowing tube. The orange light outlines the edge of the rubber and the shoulder fabric." },
      { name: "Radio and flashlight", text: "Rough casing, a notched knob, a bare metal bracket and a lens that throws the light back." },
      { name: "Mask", text: "Dark, worn metal: scratches, stains, edges polished by use and brass rivets." },
      { name: "Helmet", text: "A fabric cover with a visible weave, stitched straps and a plate bolted to the front." },
      { name: "Eyes", text: "The eyes light up and the orange reflects inside the visor." },
      { name: "World", text: "The camera pulls back to reveal SYNEX Laboratorios: stained concrete, raised lettering, a broken wall and hanging cables." },
    ] as Item[],
    benchTitle: "From mesh to render.",
    benchText: "Drag the line to compare the untextured model with the final image. Pick a material to see it up close.",
    mesh: "Mesh in Blender",
    render: "Final render",
    slider: "Compare mesh and render",
    whole: "Full character",
    materials: [
      { name: "Worn metal", text: "Fine scratches, stains and lighter edges where use took the finish off." },
      { name: "Fabric", text: "A woven texture that follows the curve of the helmet. The stitching has its own volume." },
      { name: "Rubber", text: "Modeled rings with a matte finish that barely returns the light." },
      { name: "Brass", text: "Aged knob and rivets, the only warm shine on the black gear." },
      { name: "Light", text: "The eyes emit their own light and tint the inside of the visor." },
    ] as Item[],
    cta: "Let's talk about your character",
    alt: "SYNEX soldier with a helmet, a metal mask and glowing orange eyes",
  },
};

/* ---------------- The shot, driven by scroll ---------------- */
function Film() {
  const { language } = useLanguage();
  const c = COPY[language === "en" ? "en" : "es"];
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const glow = useRef<HTMLCanvasElement>(null);
  const bars = useRef<(HTMLSpanElement | null)[]>([]);
  const [chapter, setChapter] = useState(0);

  useEffect(() => {
    const el = root.current;
    const cv = canvas.current;
    const ctx = cv?.getContext("2d");
    const gctx = glow.current?.getContext("2d");
    if (!el || !cv || !ctx) return;

    const imgs: (HTMLImageElement | undefined)[] = new Array(FRAMES);
    let drawn = -1, pos = 0, raf = 0, near = false, started = false, dead = false, ch = 0;

    const render = (i: number) => {
      // Nearest frame already decoded
      let k = -1;
      for (let d = 0; d < FRAMES && k < 0; d++) k = imgs[i - d] ? i - d : imgs[i + d] ? i + d : -1;
      if (k < 0 || k === drawn) return;
      drawn = k;
      ctx.drawImage(imgs[k]!, 0, 0, FW, FH);
      if (gctx && glow.current?.offsetParent) gctx.drawImage(imgs[k]!, 0, 0, 18, 32);
    };

    const load = async () => {
      // Coarse to fine: the whole move is scrubbable early, then it sharpens
      const order: number[] = [];
      for (const s of [16, 8, 4, 2, 1]) for (let i = 0; i < FRAMES; i += s) if (!order.includes(i)) order.push(i);
      const worker = async () => {
        while (order.length && !dead) {
          const i = order.shift()!;
          const im = new Image();
          im.src = `/soldado/f/${i}.webp`;
          try { await im.decode(); } catch { continue; }
          imgs[i] = im;
          if (Math.abs(i - pos) < Math.abs(drawn - pos) || drawn < 0) render(Math.round(pos));
        }
      };
      await Promise.all(Array.from({ length: 6 }, worker));
    };

    const tick = () => {
      raf = requestAnimationFrame(tick);
      const r = el.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, -r.top / (r.height - window.innerHeight)));
      const n = STOPS.length - 1;
      const seg = Math.min(n - 1, Math.floor(p * n));
      const f = p * n - seg;
      const target = STOPS[seg] + (STOPS[seg + 1] - STOPS[seg]) * f;
      pos += (target - pos) * 0.2;
      if (Math.abs(target - pos) < 0.05) pos = target;
      render(Math.round(pos));
      bars.current.forEach((b, i) => { if (b) b.style.transform = `scaleX(${i < seg ? 1 : i > seg ? 0 : f})`; });
      if (seg !== ch) { ch = seg; setChapter(seg); }
    };

    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !started) { started = true; load(); }
      if (e.isIntersecting === near) return;
      near = e.isIntersecting;
      cancelAnimationFrame(raf);
      if (near) raf = requestAnimationFrame(tick);
    }, { rootMargin: "100% 0px" });
    io.observe(el);
    return () => { dead = true; io.disconnect(); cancelAnimationFrame(raf); };
  }, []);

  const go = (i: number) => {
    const el = root.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const n = STOPS.length - 1;
    window.scrollTo({ top: top + ((i + 0.55) / n) * (el.offsetHeight - window.innerHeight) });
  };

  return (
    <div ref={root} className="relative h-[480svh]">
      <div className="sticky top-0 h-[100svh] overflow-hidden bg-black">
        {/* The scene's own light spilling over the page (desktop) */}
        <canvas ref={glow} width={18} height={32} aria-hidden="true" className="hidden lg:block absolute right-[-14%] top-[-20%] w-[86%] h-[140%] opacity-45 blur-[50px]" />

        <canvas
          ref={canvas}
          width={FW}
          height={FH}
          role="img"
          aria-label={c.alt}
          className="ch-film absolute inset-0 w-full h-full object-cover lg:left-auto lg:right-[7%] lg:w-[min(44vw,64svh)]"
        />
        <div aria-hidden="true" className="lg:hidden absolute inset-x-0 bottom-0 h-[62%] bg-gradient-to-t from-black via-black/75 to-transparent" />

        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black to-transparent" />

        <div className="absolute inset-0 px-5">
          <div className="relative h-full max-w-6xl mx-auto">
            {/* Phone and tablet: one caption at a time */}
            <div className="lg:hidden absolute inset-x-0 bottom-[max(1.75rem,env(safe-area-inset-bottom))]">
              <div className="grid items-end">
                {c.chapters.map((x, i) => (
                  <div key={x.name} aria-hidden={i !== chapter} className={`ch-cap [grid-area:1/1] ${i === chapter ? "is-on" : ""}`}>
                    {i === 0 && (
                      <div className="mb-7">
                        <Eyebrow>{c.eyebrow}</Eyebrow>
                        <h2 className="mt-3 text-[2.5rem] leading-[1] font-semibold tracking-[-0.04em] text-white">{c.title}</h2>
                        <p className="mt-4 text-[15px] leading-relaxed text-white/75">{rich(c.intro)}</p>
                      </div>
                    )}
                    {i > 0 && (
                      <>
                        <h3 className="text-[1.75rem] leading-tight font-semibold tracking-[-0.035em] text-white">{x.name}</h3>
                        <p className="mt-2 text-[15px] leading-relaxed text-white/75 max-w-md">{x.text}</p>
                      </>
                    )}
                  </div>
                ))}
              </div>
              <div aria-hidden="true" className="mt-6 flex gap-1.5">
                {c.chapters.map((x, i) => (
                  <span key={x.name} className="h-[3px] flex-1 rounded-full bg-white/20 overflow-hidden">
                    <span ref={(n) => { bars.current[i] = n; }} className="block h-full bg-ember-500 origin-left" style={{ transform: "scaleX(0)" }} />
                  </span>
                ))}
              </div>
            </div>

            {/* Desktop: title and the list of parts, the current one open */}
            <div className="hidden lg:flex absolute inset-y-0 left-0 w-[45%] flex-col justify-center pt-16">
              <Eyebrow>{c.eyebrow}</Eyebrow>
              <h2 className="mt-4 text-5xl xl:text-6xl [@media(max-height:760px)]:text-5xl leading-[1] font-semibold tracking-[-0.04em] text-white">{c.title}</h2>
              <p className="mt-5 text-base xl:text-lg leading-relaxed text-white/70 max-w-lg">{rich(c.intro)}</p>
              <ul className="mt-8 [@media(max-height:760px)]:mt-5">
                {c.chapters.map((x, i) => (
                  <li key={x.name}>
                    <button
                      type="button"
                      onClick={() => go(i)}
                      aria-current={i === chapter ? "step" : undefined}
                      className={`block w-full text-left py-1.5 text-xl [@media(max-height:760px)]:text-lg [@media(max-height:760px)]:py-1 font-semibold tracking-[-0.025em] transition-colors duration-500 ${i === chapter ? "text-white" : "text-white/40 hover:text-white/75"}`}
                    >
                      {x.name}
                    </button>
                    <div className={`grid transition-[grid-template-rows,opacity] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${i === chapter ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
                      <p className="overflow-hidden text-[15px] leading-relaxed text-white/70 max-w-md"><span className="block pb-3">{x.text}</span></p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------------- Mesh vs render, with a close-up per material ---------------- */
// Focus point (% of the image) and zoom. Index 0 is the whole character.
const VIEWS = [
  { x: 50, y: 50, z: 1 },
  { x: 51, y: 41, z: 2.1 },
  { x: 47, y: 23, z: 2.5 },
  { x: 21, y: 63, z: 2.3 },
  { x: 69, y: 85, z: 3.4 },
  { x: 50, y: 37, z: 2.8 },
];

function Bench() {
  const { language } = useLanguage();
  const tx = useTx();
  const c = COPY[language === "en" ? "en" : "es"];
  const stage = useRef<HTMLDivElement>(null);
  const cut = useRef({ v: 50 });
  const [view, setView] = useState(0);
  const [value, setValue] = useState(50);

  const set = (v: number) => {
    cut.current.v = Math.min(100, Math.max(0, v));
    stage.current?.style.setProperty("--cut", `${cut.current.v}%`);
  };

  // First time on screen: the textures sweep over the bare model once
  useEffect(() => {
    const el = stage.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    set(100);
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      gsap.to(cut.current, { v: 50, duration: 1.8, delay: 0.3, ease: "power3.inOut", onUpdate: () => set(cut.current.v) });
    }, { threshold: 0.45 });
    io.observe(el);
    const o = cut.current;
    return () => { io.disconnect(); gsap.killTweensOf(o); };
  }, []);

  const drag = (e: PointerEvent<HTMLDivElement>) => {
    if (e.type === "pointerdown") {
      gsap.killTweensOf(cut.current);
      e.currentTarget.setPointerCapture(e.pointerId);
    } else if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const r = e.currentTarget.getBoundingClientRect();
    set(((e.clientX - r.left) / r.width) * 100);
    setValue(Math.round(cut.current.v));
  };
  const key = (e: KeyboardEvent) => {
    const d = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5, Home: -100, End: 100 }[e.key];
    if (!d) return;
    e.preventDefault();
    gsap.killTweensOf(cut.current);
    set(cut.current.v + d);
    setValue(Math.round(cut.current.v));
  };

  // Close-ups slide the line aside so the finished material takes the stage
  const pick = (i: number) => {
    setView(i);
    gsap.killTweensOf(cut.current);
    gsap.to(cut.current, {
      v: i ? 14 : 50, duration: 1.1, ease: "power3.inOut",
      onUpdate: () => set(cut.current.v),
      onComplete: () => setValue(Math.round(cut.current.v)),
    });
  };

  const v = VIEWS[view];
  // Keep the focus point centred without ever showing past the image edge
  const shift = (p: number) => Math.min(0, Math.max(100 - v.z * 100, 50 - p * v.z));
  const move = { transform: `translate(${shift(v.x)}%, ${shift(v.y)}%) scale(${v.z})` };

  return (
    <div className="px-5 py-20 md:py-28 bg-gradient-to-b from-black to-transparent">
      <div className="max-w-6xl mx-auto grid lg:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)] lg:grid-rows-[auto_1fr] gap-x-16 gap-y-7">
        <div className="lg:col-start-2 lg:self-end lg:pt-6">
          <h3 className="text-[2rem] md:text-5xl leading-[1.05] font-semibold tracking-[-0.035em] text-white">{c.benchTitle}</h3>
          <p className="mt-4 text-base md:text-lg leading-relaxed text-white/65">{c.benchText}</p>
        </div>

        <div
          ref={stage}
          onPointerDown={drag}
          onPointerMove={drag}
          className="ch-bench relative aspect-[4/5] lg:max-h-[78svh] lg:row-span-2 lg:col-start-1 lg:row-start-1 w-full overflow-hidden rounded-[28px] bg-carbon-900 cursor-ew-resize touch-pan-y select-none"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/soldado/render.webp" alt={c.alt} loading="lazy" decoding="async" draggable={false} className="ch-zoom" style={move} />
          <span className="ch-tag ch-tag-r">{c.render}</span>
          <div className="ch-clay absolute inset-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/soldado/clay.webp" alt="" loading="lazy" decoding="async" draggable={false} className="ch-zoom" style={move} />
            <span className="ch-tag ch-tag-l">{c.mesh}</span>
          </div>
          <div
            role="slider"
            tabIndex={0}
            aria-label={c.slider}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={value}
            aria-valuetext={tx(`${value}% malla`, `${value}% mesh`)}
            onKeyDown={key}
            className="ch-line group/line"
          >
            <span className="glass-ember !absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-12 h-12 rounded-full grid place-items-center">
              <svg viewBox="0 0 24 24" fill="none" className="relative z-10 w-5 h-5"><path d="M9 7l-5 5 5 5M15 7l5 5-5 5" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </span>
          </div>
        </div>

        <div className="lg:col-start-2">
          {/* Phone: swatches in one row under the image. Desktop: a list. */}
          <ul className="grid grid-cols-5 gap-2 lg:block">
            {c.materials.map((m, i) => {
              const on = view === i + 1;
              return (
                <li key={m.name} className="lg:border-t lg:border-white/10 lg:last:border-b">
                  <button type="button" aria-pressed={on} onClick={() => pick(on ? 0 : i + 1)} className="group/m w-full flex flex-col lg:flex-row items-center gap-2.5 lg:gap-4 lg:py-3 text-center lg:text-left">
                    <span
                      aria-hidden="true"
                      className={`w-14 h-14 lg:w-11 lg:h-11 shrink-0 rounded-full bg-cover transition-shadow duration-500 ${on ? "shadow-[0_0_0_2px_#000,0_0_0_4px_#FF5A1F]" : "shadow-[0_0_0_1px_rgba(255,255,255,0.18)]"}`}
                      style={{ backgroundImage: `url(/soldado/m${i}.webp)` }}
                    />
                    <span className={`text-xs leading-tight lg:text-lg font-semibold tracking-[-0.01em] lg:tracking-[-0.02em] transition-colors duration-300 ${on ? "text-white" : "text-white/65 group-hover/m:text-white"}`}>{m.name}</span>
                  </button>
                  <div className={`hidden lg:grid transition-[grid-template-rows,opacity] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${on ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
                    <p className="overflow-hidden pl-[60px] text-[15px] leading-relaxed text-white/65"><span className="block pb-4">{m.text}</span></p>
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="lg:hidden mt-5 grid">
            {c.materials.map((m, i) => (
              <p key={m.name} aria-hidden={view !== i + 1} className={`ch-cap [grid-area:1/1] text-[15px] leading-relaxed text-white/75 ${view === i + 1 ? "is-on" : ""}`}>{m.text}</p>
            ))}
          </div>
          <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-4">
            <Button href="https://wa.link/bdi66k" target="_blank" rel="noopener noreferrer">{c.cta}</Button>
            <button type="button" onClick={() => pick(0)} className={`text-sm font-medium text-white/65 hover:text-white transition-opacity duration-300 ${view ? "" : "opacity-0 pointer-events-none"}`} tabIndex={view ? 0 : -1}>{c.whole}</button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function CharacterSection() {
  return (
    <section id="3d" className="relative w-full">
      <div aria-hidden="true" className="h-32 md:h-48 -mt-16 md:-mt-24 bg-gradient-to-b from-transparent to-black" />
      <Film />
      <Bench />
    </section>
  );
}
