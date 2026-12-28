"use client";

import { useEffect, useRef } from "react";
import { useTx } from "@/lib/i18n";

/* A mastering session drawn on canvas: live spectrum, the EQ curve taking
   shape, and the waveform of the track going from rough mix to master.
   Loop: mix (0-2.4 s) -> processing (2.4-5.2 s) -> master -> back. */

const LOOP = 11;
const BPM = 124;
const COLS = 260;

// EQ moves: centre (Hz), gain (dB), width (octaves). Shelf when width is 0.
const EQ = [
  { f: 58, g: 3.2, w: 0.8 },
  { f: 310, g: -5.2, w: 0.9 },
  { f: 2900, g: 3.4, w: 1.1 },
  { f: 11000, g: 4.6, w: 0 },
];
const F0 = 28;
const OCT = Math.log2(18000 / F0);
const xOf = (f: number) => Math.log2(f / F0) / OCT;

const eqDb = (x: number) =>
  EQ.reduce((sum, b) => {
    const d = x * OCT - Math.log2(b.f / F0);
    return sum + (b.w ? b.g * Math.exp(-(d * d) / (2 * b.w * b.w)) : b.g / (1 + Math.exp(-d * 2.4)));
  }, 0);

const noise = (n: number) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};
const ease = (p: number) => {
  const c = Math.min(1, Math.max(0, p));
  return c * c * (3 - 2 * c);
};

// One phrase of a track: intro, groove, break, drop. [peak, body] per column
const WAVE = Array.from({ length: COLS }, (_, i) => {
  const p = i / COLS;
  const section = p < 0.14 ? 0.34 + p * 1.6 : p < 0.46 ? 0.74 : p < 0.62 ? 0.3 + (p - 0.46) * 1.7 : p < 0.94 ? 0.92 : 0.92 - (p - 0.94) * 12;
  const beat = (i % 6.5) / 6.5;
  const hit = Math.exp(-beat * 2.6);
  const drums = p > 0.46 && p < 0.62 ? 0.25 : 1;
  const peak = Math.max(0.03, section * (0.42 + 0.5 * hit * drums + 0.2 * noise(i)));
  return [Math.min(1, peak), peak * (0.42 + 0.16 * noise(i + 900))];
});

export function SoundScene({ compact = false }: { compact?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const tx = useTx();
  const mixLabel = tx("Mezcla", "Mix");

  useEffect(() => {
    const cv = ref.current;
    const c = cv?.getContext("2d");
    if (!cv || !c) return;
    const font = getComputedStyle(document.body).fontFamily;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const BINS = compact ? 72 : 120;
    const bins = new Float32Array(BINS);
    const meter = [0, 0];
    const hold = [0, 0];
    let w = 0, h = 0, raf = 0, last = 0, clock = 0, visible = false;

    const draw = (t: number, still = false) => {
      const lt = t % LOOP;
      const m = ease((lt - 2.4) / 2.8) * (1 - ease((lt - 10.2) / 0.8)); // 0 mix, 1 master
      const small = w < 440;
      const pad = compact ? 0 : small ? 12 : 24;
      const meterW = compact ? 0 : small ? 44 : 84;
      const gap = compact ? 0 : small ? 10 : 20;
      const pw = w - pad * 2 - meterW - gap;
      const top = compact ? 10 : small ? 32 : 56;
      const waveH = h * (compact ? 0.3 : 0.24);
      const waveY = h - pad - waveH - (compact ? 12 : 0);
      const sh = waveY - top - (compact ? 10 : small ? 12 : 26);
      const mid = top + sh * 0.42;
      const db = sh / 26;
      c.clearRect(0, 0, w, h);

      /* Grid */
      c.lineWidth = 1;
      c.font = `500 ${small ? 8 : 10}px ${font}`;
      c.textAlign = "center";
      for (const f of [50, 100, 200, 500, 1000, 2000, 5000, 10000]) {
        const x = Math.round(pad + xOf(f) * pw) + 0.5;
        const major = f === 100 || f === 1000 || f === 10000;
        c.strokeStyle = `rgba(255,255,255,${major ? 0.09 : 0.04})`;
        c.beginPath(); c.moveTo(x, top); c.lineTo(x, top + sh); c.stroke();
        if (major && !compact) {
          c.fillStyle = "rgba(255,255,255,0.45)";
          c.fillText(f >= 1000 ? `${f / 1000} kHz` : `${f} Hz`, x, top + sh + (small ? 9 : 15));
        }
      }
      c.strokeStyle = "rgba(255,255,255,0.09)";
      c.beginPath(); c.moveTo(pad, Math.round(mid) + 0.5); c.lineTo(pad + pw, Math.round(mid) + 0.5); c.stroke();

      /* Spectrum: kick, offbeat bass, chords, hats, then the EQ on top */
      const b = (t * BPM) / 60;
      const kick = Math.exp(-(b % 1) * 5);
      const bass = Math.exp(-((b + 0.5) % 1) * 2.4);
      const hat = Math.exp(-((b * 2 + 1) % 2) * 3.6);
      const clap = Math.exp(-((b + 1) % 2) * 5);
      const chord = 0.6 + 0.25 * Math.sin(b * 0.8);
      const bump = (x: number, f: number, s: number) => Math.exp(-(((x - xOf(f)) * OCT) ** 2) / (2 * s * s));
      for (let i = 0; i < BINS; i++) {
        const x = i / (BINS - 1);
        const raw =
          0.86 * kick * bump(x, 56, 0.6) + 0.62 * bass * bump(x, 95, 0.7) + 0.5 * chord * bump(x, 340, 1.1) +
          0.34 * chord * bump(x, 1150, 1) + 0.36 * clap * bump(x, 2300, 0.9) + 0.42 * hat * bump(x, 9200, 0.8) +
          0.13 * (1 - x * 0.6) + 0.1 * (noise(i + Math.floor(t * 18) * 31) - 0.5);
        const v = Math.max(0.02, Math.min(1, raw * Math.pow(10, (eqDb(x) * m) / 26) * (0.86 + 0.16 * m)));
        bins[i] = still ? v : bins[i] + (v - bins[i]) * (v > bins[i] ? 0.55 : 0.14);
      }
      const base = top + sh;
      const sp = new Path2D();
      const px = (i: number) => pad + (i / (BINS - 1)) * pw;
      const py = (i: number) => base - bins[i] * sh * 0.88;
      sp.moveTo(px(0), py(0));
      for (let i = 1; i < BINS; i++) sp.quadraticCurveTo(px(i - 1), py(i - 1), (px(i - 1) + px(i)) / 2, (py(i - 1) + py(i)) / 2);
      sp.lineTo(px(BINS - 1), py(BINS - 1));
      const area = new Path2D(sp);
      area.lineTo(pad + pw, base); area.lineTo(pad, base); area.closePath();
      const g = c.createLinearGradient(0, top, 0, base);
      g.addColorStop(0, "rgba(255,122,69,0.6)"); g.addColorStop(1, "rgba(255,90,31,0.02)");
      c.fillStyle = g; c.fill(area);
      c.strokeStyle = "rgba(255,140,92,0.85)"; c.lineWidth = 1.2; c.stroke(sp);

      /* EQ curve and its four bands */
      c.beginPath();
      for (let x = 0; x <= pw; x += 3) {
        const y = mid - eqDb(x / pw) * m * db;
        if (x) c.lineTo(pad + x, y); else c.moveTo(pad, y);
      }
      c.strokeStyle = "#fff"; c.lineWidth = compact ? 1.5 : 1.8; c.stroke();
      for (const e of EQ) {
        const x = pad + xOf(e.f) * pw;
        const y = mid - eqDb(xOf(e.f)) * m * db;
        const r = small || compact ? 3 : 4.5;
        c.beginPath(); c.arc(x, y, r + 3, 0, 7); c.fillStyle = "rgba(255,255,255,0.14)"; c.fill();
        c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = "#fff"; c.fill();
      }

      /* Waveform: quiet and uneven -> full and controlled */
      const step = small || compact ? 3 : 2;
      const n = Math.floor(pw / step);
      const cy = waveY + waveH / 2;
      const head = lt / LOOP;
      for (let i = 0; i < n; i++) {
        const [pk, body] = WAVE[Math.floor((i / n) * COLS)];
        const peak = pk * 0.58 * (1 - m) + Math.min(0.97, pk * 1.55) * m;
        const rms = body * 0.55 * (1 - m) + Math.min(0.66, body * 1.5) * m;
        const played = i / n <= head;
        const x = pad + i * step;
        c.fillStyle = played ? "rgba(255,90,31,0.5)" : "rgba(255,255,255,0.16)";
        c.fillRect(x, cy - (peak * waveH) / 2, step - 1, peak * waveH);
        c.fillStyle = played ? "#FF7A45" : "rgba(255,255,255,0.34)";
        c.fillRect(x, cy - (rms * waveH) / 2, step - 1, rms * waveH);
      }
      c.fillStyle = "#fff";
      c.fillRect(Math.round(pad + head * pw), waveY - 3, 1, waveH + 6);

      if (compact) return;

      /* Mix / Master state */
      c.textAlign = "left";
      c.textBaseline = "alphabetic";
      c.font = `600 ${small ? 11 : 14}px ${font}`;
      const ty = small ? 21 : 36;
      c.fillStyle = `rgba(255,255,255,${0.95 - 0.6 * m})`;
      c.fillText(mixLabel, pad, ty);
      const mw = c.measureText(mixLabel).width;
      const lx = pad + mw + 10;
      const lw = small ? 26 : 46;
      c.fillStyle = "rgba(255,255,255,0.16)"; c.fillRect(lx, ty - 5, lw, 2);
      c.fillStyle = "#FF5A1F"; c.fillRect(lx, ty - 5, lw * m, 2);
      c.fillStyle = `rgba(255,255,255,${0.35 + 0.6 * m})`;
      c.fillText("Master", lx + lw + 10, ty);

      /* Stereo meter with peak hold, and loudness */
      const mx = w - pad - meterW;
      const mh = h - pad - top - (small ? 26 : 44);
      const bw = small ? 9 : 13;
      const drive = Math.min(1, 0.34 + 0.3 * kick + 0.16 * bass + 0.08 * hat);
      for (let k = 0; k < 2; k++) {
        const target = Math.min(0.94, (drive + 0.05 * (noise(Math.floor(t * 14) + k * 77) - 0.5)) * (0.72 + 0.42 * m));
        meter[k] = still ? target : meter[k] + (target - meter[k]) * (target > meter[k] ? 0.5 : 0.09);
        hold[k] = Math.max(hold[k] - 0.0025, meter[k]);
        const x = mx + k * (bw + 4);
        const segs = small ? 22 : 34;
        const s = mh / segs;
        for (let i = 0; i < segs; i++) {
          const on = i / segs < meter[k] || Math.round(hold[k] * segs) === i;
          c.fillStyle = !on ? "rgba(255,255,255,0.07)" : i / segs > 0.82 ? "#fff" : i / segs > 0.55 ? "#FF7A45" : "#E5410F";
          c.fillRect(x, top + mh - (i + 1) * s, bw, s - 1.5);
        }
      }
      if (!small) {
        c.font = `500 9px ${font}`;
        c.fillStyle = "rgba(255,255,255,0.45)";
        ["0", "−6", "−12", "−24", "−48"].forEach((l, i) => c.fillText(l, mx + bw * 2 + 12, top + 7 + i * ((mh - 7) / 4)));
      }
      const lufs = 21 - 7 * m;
      c.fillStyle = "#fff";
      c.font = `600 ${small ? 13 : 22}px ${font}`;
      c.fillText(`−${lufs.toFixed(1)}`, mx, h - pad - (small ? 9 : 14));
      c.font = `500 ${small ? 8 : 10}px ${font}`;
      c.fillStyle = "rgba(255,255,255,0.55)";
      c.fillText("LUFS", mx, h - pad);
    };

    const size = () => {
      const d = Math.min(2, window.devicePixelRatio || 1);
      w = cv.clientWidth; h = cv.clientHeight;
      cv.width = Math.round(w * d); cv.height = Math.round(h * d);
      c.setTransform(d, 0, 0, d, 0, 0);
      if (w) draw(reduced ? 7.3 : clock, true);
    };
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = now - last;
      if (dt < 30) return; // ~30 fps is enough here and keeps phones cool
      last = now;
      if (compact && document.documentElement.classList.contains("modal-open")) return;
      clock += Math.min(dt, 60) / 1000;
      draw(clock);
    };
    const ro = new ResizeObserver(size);
    ro.observe(cv);
    const io = new IntersectionObserver(([e]) => {
      if (reduced || e.isIntersecting === visible) return;
      visible = e.isIntersecting;
      cancelAnimationFrame(raf);
      if (visible) raf = requestAnimationFrame(tick);
    });
    io.observe(cv);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); };
  }, [compact, mixLabel]);

  return <canvas ref={ref} aria-hidden="true" className="absolute inset-0 w-full h-full" />;
}
