"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { useAudio } from "@/lib/audio";
import { rich } from "@/lib/rich";
import { useLanguage } from "@/lib/i18n";
import { Button } from "@/components/ui/Button";

const WHATSAPP = "https://wa.link/bdi66k";
const BRANDBOOST_LOGO = "https://res.cloudinary.com/dcnik6ovx/image/upload/v1775668501/Brandboost_AI_2_mm6lwr_kda9lz.png";

const SOCIAL = [
  { label: "LinkedIn", href: "https://www.linkedin.com/in/gabrielpirillo/", handle: "in/gabrielpirillo", path: "M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" },
  { label: "Instagram", href: "https://www.instagram.com/salvatto_ofc/", handle: "@salvatto_ofc", path: "M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z" },
];

function SocialIcon({ path, className = "" }: { path: string; className?: string }) {
  return <svg viewBox="0 0 24 24" className={className} fill="currentColor"><path d={path} /></svg>;
}

function RolePill({ children }: { children: React.ReactNode }) {
  return (
    <span className="shrink-0 rounded-full border border-white/40 bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-white">
      <span className="opacity-80">{"//"}</span> {children}
    </span>
  );
}

export function HeroSection() {
  const { t } = useLanguage();
  const { playEarcon } = useAudio();
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      // Elements start hidden via CSS (.hero-element / .hero-card) to avoid a flash before hydration
      gsap.timeline({ defaults: { ease: "expo.out" } })
        .fromTo(".hero-element", { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: 1.1, stagger: 0.08, delay: 0.1 })
        .fromTo(
          ".hero-card",
          { y: 40, opacity: 0, rotate: 0 },
          { y: 0, opacity: 1, rotate: (i: number) => (window.innerWidth < 1024 ? [-1.2, 0.8, -0.8] : [-2.5, -1, -1.8])[i], duration: 1.3, stagger: 0.12 },
          0.35
        );
    }, containerRef);

    return () => ctx.revert();
  }, []);

  return (
    <section id="about" data-anim ref={containerRef} className="relative w-full px-5 pt-32 pb-24 md:pt-40 md:pb-32 lg:min-h-[100svh] lg:flex lg:items-center">
      <div className="w-full max-w-6xl mx-auto grid lg:grid-cols-[1.15fr_0.85fr] gap-16 lg:gap-10 items-center">
        {/* Copy */}
        <div className="flex flex-col items-start">
          <div className="hero-element glass-blur inline-flex items-center gap-3 rounded-full px-4 py-2 text-sm md:text-[15px]">
            <span className="relative z-10 text-ember-500 font-semibold">{"//"}</span>
            <span className="relative z-10 font-semibold text-white">Gabriel Pirillo</span>
            <span className="relative z-10 w-px h-4 bg-white/20" />
            <span className="relative z-10 text-white/70">Full Stack Developer</span>
          </div>

          <h1 className="hero-element mt-8 text-[clamp(1.9rem,9.8vw,2.75rem)] leading-[0.98] sm:text-6xl md:text-7xl lg:text-[4.8vw] xl:text-[4.25rem] font-bold tracking-[-0.055em] text-white">
            <span className="lg:whitespace-nowrap">{t("hero_title_1")}</span>
            <br />
            <span className="text-ember-gradient pr-1">{t("hero_title_2")}</span>
          </h1>

          <div className="hero-element mt-10 flex items-center gap-6 md:gap-7">
            <div className="relative w-24 h-24 md:w-32 md:h-32 shrink-0 rounded-full p-[3px] bg-gradient-to-br from-ember-400 to-ember-700 shadow-[0_0_60px_-8px_rgba(255,90,31,0.75)]">
              <div
                className="w-full h-full rounded-full overflow-hidden bg-carbon-800 relative"
                dangerouslySetInnerHTML={{
                  __html: `<video src="https://res.cloudinary.com/dcnik6ovx/video/upload/f_auto,q_auto,w_400/v1775590423/IMG_7596_gctekf.mp4" autoplay loop muted playsinline style="width:100%;height:100%;object-fit:cover;position:absolute;inset:0"></video>`,
                }}
              />
            </div>
            <div>
              <p className="text-base md:text-xl leading-snug text-white/75 max-w-md tracking-tight">{rich(t("hero_sub"))}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {SOCIAL.map((x) => (
                  <a key={x.label} href={x.href} target="_blank" rel="noopener noreferrer" aria-label={x.label} className="glass-blur inline-flex items-center gap-2 rounded-full pl-2.5 pr-3.5 py-1.5 text-[13px] text-white/80 hover:text-white transition-colors">
                    <SocialIcon path={x.path} className="relative z-10 w-3.5 h-3.5 text-ember-500" />
                    <span className="relative z-10 font-medium">{x.handle}</span>
                  </a>
                ))}
              </div>
            </div>
          </div>

          <div className="hero-element mt-10 flex flex-wrap items-center gap-3">
            <Button href={WHATSAPP} target="_blank" rel="noopener noreferrer">{t("hero_cta")}</Button>
            <a
              href="#projects"
              onClick={playEarcon}
              className="px-5 py-3 rounded-full text-[15px] font-medium text-white/70 hover:text-white transition-colors"
            >
              {t("hero_secondary")}
            </a>
          </div>
        </div>

        {/* Stacked glass cards (from the brand banner), levitating on offset rhythms */}
        <div className="relative flex flex-col lg:pl-6">
          <div className="flex flex-col gap-7 lg:gap-9">
            <div className="levitate relative z-10 lg:mr-10" style={{ ["--lev-dur" as string]: "6.5s" }}>
              <div className="hero-card glass-ember rounded-[28px] p-6 md:p-7 overflow-hidden">
                <div className="relative z-10 flex items-center justify-between gap-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/synex-logo.png" alt="Synex" className="h-3 md:h-3.5 w-auto" />
                  <RolePill>Founder</RolePill>
                </div>
                <p className="relative z-10 mt-5 text-[15px] leading-snug text-white/90 max-w-sm">{t("card_synex_desc")}</p>
              </div>
            </div>

            <div className="levitate relative z-20 lg:ml-8" style={{ ["--lev-dur" as string]: "7.5s", ["--lev-delay" as string]: "-2.5s" }}>
              <div className="hero-card glass-ember rounded-[28px] p-6 md:p-7 overflow-hidden">
                <div className="relative z-10 flex items-center justify-between gap-4">
                  <span className="flex items-center gap-2.5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={BRANDBOOST_LOGO} alt="" className="h-6 w-auto brightness-0 invert" />
                    <span className="text-xl md:text-2xl font-bold tracking-[-0.03em] text-white">Brandboost AI</span>
                  </span>
                  <RolePill>Co-Founder</RolePill>
                </div>
                <p className="relative z-10 mt-4 text-[15px] leading-snug text-white/90">{t("card_bb_desc")}</p>
              </div>
            </div>

            <div className="levitate relative z-30 lg:ml-16" style={{ ["--lev-dur" as string]: "6s", ["--lev-delay" as string]: "-4s" }}>
              <a
                href={WHATSAPP}
                target="_blank"
                rel="noopener noreferrer"
                onMouseEnter={playEarcon}
                className="hero-card group glass-ember rounded-[28px] p-6 md:p-7 flex items-center justify-between gap-4 overflow-hidden"
              >
                <span className="relative z-10">
                  <span className="block text-sm text-white/85"><span className="opacity-80">{"//"}</span> {t("card_cta_eyebrow")}</span>
                  <span className="block mt-1 text-xl font-bold tracking-[-0.03em] text-white lg:whitespace-nowrap">{t("card_cta_title")}</span>
                </span>
                <span className="relative z-10 w-12 h-12 md:w-14 md:h-14 shrink-0 rounded-full bg-white overflow-hidden flex items-center justify-center shadow-[0_10px_30px_-8px_rgba(0,0,0,0.5)]">
                  <span className="absolute inset-0 rounded-full bg-carbon-950 scale-50 opacity-0 group-hover:scale-100 group-hover:opacity-100 transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]" />
                  <svg viewBox="0 0 24 24" fill="none" className="relative w-5 h-5 text-ember-600 group-hover:text-white transition-[transform,color] duration-[600ms] ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:rotate-180"><path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
                </span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
