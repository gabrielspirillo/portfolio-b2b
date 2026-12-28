"use client";

import { useEffect, useRef, useState } from "react";
import { rich } from "@/lib/rich";
import { useLanguage } from "@/lib/i18n";
import { SectionHeader } from "@/components/ui/SectionHeader";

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
      </div>
    </section>
  );
}
