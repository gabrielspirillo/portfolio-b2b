"use client";

import { useEffect, useRef, useState } from "react";
import { rich } from "@/lib/rich";
import { useLanguage } from "@/lib/i18n";
import { Button } from "@/components/ui/Button";
import { SectionHeader } from "@/components/ui/SectionHeader";

// Close-ups on the final render: focus point (%) and zoom. 0 is the whole image.
const VIEWS = [
  { x: 50, y: 50, z: 1 },
  { x: 51, y: 41, z: 2.1 },
  { x: 47, y: 23, z: 2.5 },
  { x: 21, y: 63, z: 2.3 },
  { x: 69, y: 85, z: 3.4 },
  { x: 50, y: 37, z: 2.8 },
  { x: 30, y: 10, z: 2.2 },
];

const COPY = {
  es: {
    eyebrow: "Arte 3D",
    title: "Personajes y universos 3D.",
    intro: "El soldado de SYNEX y el laboratorio donde vive, hechos en **Blender**: modelado, texturas, luz y animación de cámara.",
    raw: "El modelo en crudo",
    rawText: "La escena en Blender, antes de las texturas y la luz.",
    video: "La animación final",
    videoText: "Un solo plano de 12 segundos.",
    rawAlt: "Vista de Blender con el soldado de SYNEX modelado en gris, sin texturas",
    alt: "Soldado de SYNEX con casco, máscara de metal y ojos naranjas encendidos",
    play: "Reproducir animación",
    pause: "Pausar animación",
    texTitle: "Cada superficie tiene su textura.",
    texText: "Elegí un material para verlo de cerca.",
    whole: "Ver completo",
    materials: [
      { name: "Metal", text: "La máscara está gastada: rayas finas, manchas y bordes más claros, donde el uso se llevó el acabado." },
      { name: "Tela", text: "La funda del casco tiene una trama tejida que sigue la curva. Las costuras de las tiras tienen volumen propio." },
      { name: "Goma", text: "La manguera está modelada anillo por anillo, con un acabado mate que apenas devuelve la luz." },
      { name: "Bronce", text: "Perillas y remaches envejecidos: el único brillo cálido sobre el equipo negro." },
      { name: "Luz", text: "Los ojos emiten luz propia y tiñen de naranja el interior del visor." },
      { name: "Hormigón", text: "La pared del laboratorio tiene placas, manchas y el cartel de SYNEX en relieve, con sombras que lo cruzan." },
    ],
    cta: "Hablemos de tu personaje",
  },
  en: {
    eyebrow: "3D art",
    title: "3D characters and worlds.",
    intro: "The SYNEX soldier and the lab he lives in, made in **Blender**: modeling, textures, light and camera animation.",
    raw: "The raw model",
    rawText: "The scene in Blender, before textures and light.",
    video: "The final animation",
    videoText: "A single 12-second shot.",
    rawAlt: "Blender viewport with the SYNEX soldier modeled in gray, without textures",
    alt: "SYNEX soldier with a helmet, a metal mask and glowing orange eyes",
    play: "Play animation",
    pause: "Pause animation",
    texTitle: "Every surface has its own texture.",
    texText: "Pick a material to see it up close.",
    whole: "See it whole",
    materials: [
      { name: "Metal", text: "The mask is worn: fine scratches, stains and lighter edges where use took the finish off." },
      { name: "Fabric", text: "The helmet cover has a woven texture that follows the curve. The stitching on the straps has its own volume." },
      { name: "Rubber", text: "The hose is modeled ring by ring, with a matte finish that barely returns the light." },
      { name: "Brass", text: "Aged knobs and rivets: the only warm shine on the black gear." },
      { name: "Light", text: "The eyes emit their own light and tint the inside of the visor orange." },
      { name: "Concrete", text: "The lab wall has panels, stains and the SYNEX sign in relief, with shadows falling across it." },
    ],
    cta: "Let's talk about your character",
  },
};

/* Plays by itself while on screen; the button pauses it (or starts it when
   the phone blocks autoplay, as iPhones do in low power mode). */
function Clip({ label, play, pause }: { label: string; play: string; pause: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const stopped = useRef(false);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    stopped.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) v.pause();
      else if (!stopped.current) v.play().catch(() => {});
    }, { threshold: 0.2 });
    io.observe(v);
    return () => io.disconnect();
  }, []);

  const toggle = () => {
    const v = ref.current;
    if (!v) return;
    stopped.current = !v.paused;
    if (v.paused) v.play().catch(() => {});
    else v.pause();
  };

  return (
    <>
      <video
        ref={ref}
        data-manual
        src="/soldado/soldado.mp4"
        poster="/soldado/poster.webp"
        aria-label={label}
        muted
        loop
        playsInline
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        className="absolute inset-0 w-full h-full object-cover"
      />
      <button type="button" onClick={toggle} aria-label={playing ? pause : play} className="absolute right-4 bottom-4 w-11 h-11 rounded-full grid place-items-center bg-black/60 border border-white/20 text-white hover:bg-black/80 transition-colors duration-300">
        <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor">
          <path d={playing ? "M6 4h4v16H6zM14 4h4v16h-4z" : "M7 4l14 8-14 8z"} />
        </svg>
      </button>
    </>
  );
}

function Caption({ title, text }: { title: string; text: string }) {
  return (
    <figcaption className="mt-4">
      <span className="block text-lg font-semibold tracking-[-0.02em] text-white">{title}</span>
      <span className="mt-0.5 block text-[15px] leading-relaxed text-white/60">{text}</span>
    </figcaption>
  );
}

function Materials() {
  const { language } = useLanguage();
  const c = COPY[language === "en" ? "en" : "es"];
  const [view, setView] = useState(0);
  const v = VIEWS[view];
  // Keep the focus point centred without ever showing past the image edge
  const shift = (p: number) => Math.min(0, Math.max(100 - v.z * 100, 50 - p * v.z));

  return (
    <div className="mt-20 md:mt-28 grid lg:grid-cols-[3fr_4fr] gap-x-16 gap-y-7 lg:items-center">
      <div className="lg:col-start-2 lg:row-start-1 lg:self-end">
        <h3 className="text-[1.75rem] md:text-4xl leading-[1.08] font-semibold tracking-[-0.035em] text-white">{c.texTitle}</h3>
        <p className="mt-3 text-base md:text-lg leading-relaxed text-white/60">{c.texText}</p>
      </div>

      <div className="relative aspect-[4/5] w-full overflow-hidden rounded-[28px] bg-carbon-900 lg:row-span-2 lg:col-start-1 lg:row-start-1">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/soldado/render.webp" alt={c.alt} loading="lazy" decoding="async" className="ch-zoom" style={{ transform: `translate(${shift(v.x)}%, ${shift(v.y)}%) scale(${v.z})` }} />
        <button
          type="button"
          onClick={() => setView(0)}
          tabIndex={view ? 0 : -1}
          aria-hidden={!view}
          className={`absolute left-4 bottom-4 px-4 py-2.5 rounded-full bg-black/70 border border-white/20 text-[13px] font-medium text-white hover:bg-black/85 transition-opacity duration-300 ${view ? "" : "opacity-0 pointer-events-none"}`}
        >
          {c.whole}
        </button>
      </div>

      <div className="lg:col-start-2 lg:row-start-2 lg:self-start">
        <ul className="grid grid-cols-6 gap-1 sm:gap-3">
          {c.materials.map((m, i) => {
            const on = view === i + 1;
            return (
              <li key={m.name}>
                <button type="button" aria-pressed={on} onClick={() => setView(on ? 0 : i + 1)} className="group/m w-full flex flex-col items-center gap-2.5 pt-1">
                  <span
                    aria-hidden="true"
                    className={`w-12 h-12 md:w-16 md:h-16 rounded-full bg-cover transition-shadow duration-500 ${on ? "shadow-[0_0_0_2px_#000,0_0_0_4px_#FF5A1F]" : "shadow-[0_0_0_1px_rgba(255,255,255,0.18)] group-hover/m:shadow-[0_0_0_1px_rgba(255,255,255,0.6)]"}`}
                    style={{ backgroundImage: `url(/soldado/m${i}.webp)` }}
                  />
                  <span className={`text-[11px] md:text-sm font-medium transition-colors duration-300 ${on ? "text-white" : "text-white/60 group-hover/m:text-white"}`}>{m.name}</span>
                </button>
              </li>
            );
          })}
        </ul>
        <div className="mt-6 grid" aria-live="polite">
          {c.materials.map((m, i) => (
            <p key={m.name} aria-hidden={view !== i + 1} className={`ch-cap [grid-area:1/1] text-base md:text-lg leading-relaxed text-white/75 ${view === i + 1 ? "is-on" : ""}`}>{m.text}</p>
          ))}
        </div>
        <Button className="mt-6" href="https://wa.link/bdi66k" target="_blank" rel="noopener noreferrer">{c.cta}</Button>
      </div>
    </div>
  );
}

export function CharacterSection() {
  const { language } = useLanguage();
  const c = COPY[language === "en" ? "en" : "es"];

  return (
    <section id="3d" className="relative w-full py-24 md:py-32 px-5">
      <div className="max-w-6xl mx-auto">
        <SectionHeader eyebrow={c.eyebrow} title={<span className="block text-balance">{c.title}</span>}>
          <p className="max-w-sm text-base leading-relaxed text-white/65">{rich(c.intro)}</p>
        </SectionHeader>

        {/* 5fr/3fr matches both ratios, so the two pieces share one height */}
        <div className="grid md:grid-cols-[5fr_3fr] gap-x-4 gap-y-10">
          <figure className="order-2 md:order-1">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/soldado/blender.webp" width={1500} height={1600} alt={c.rawAlt} loading="lazy" decoding="async" className="w-full h-auto rounded-[28px]" />
            <Caption title={c.raw} text={c.rawText} />
          </figure>
          <figure className="order-1 md:order-2">
            <div className="relative aspect-[9/16] rounded-[28px] overflow-hidden bg-black">
              <Clip label={c.alt} play={c.play} pause={c.pause} />
            </div>
            <Caption title={c.video} text={c.videoText} />
          </figure>
        </div>

        <Materials />
      </div>
    </section>
  );
}
