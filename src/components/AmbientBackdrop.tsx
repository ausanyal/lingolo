"use client";

import React, { useEffect, useRef } from "react";

interface AmbientBackdropProps {
  accentColor: string;
  isDark: boolean;
}

const FLOATING_GLYPHS = [
  { char: "ñ", left: "3.5%", top: "16%", size: "3.1rem", delay: "0s", duration: "24s" },
  { char: "अ", left: "92%", top: "14%", size: "3.2rem", delay: "-5s", duration: "27s" },
  { char: "文", left: "89%", top: "52%", size: "2.9rem", delay: "-11s", duration: "30s" },
  { char: "ಕ", left: "4.5%", top: "58%", size: "3rem", delay: "-7s", duration: "26s" },
  { char: "é", left: "11%", top: "86%", size: "2.7rem", delay: "-13s", duration: "28s" },
  { char: "ব", left: "91%", top: "84%", size: "2.9rem", delay: "-3s", duration: "25s" },
];

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [255, 106, 51];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

interface BokehParticle {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  phase: number;
  speed: number;
  tone: 0 | 1 | 2;
}

/**
 * Atelier-grade living atmospheric backdrop:
 * Flowing multi-layered silk light ribbons, dreamy drifting bokeh, orbital
 * hairline geometry, and subtle floating script glyphs — tailored separately
 * for Dark Mode (Obsidian & Champagne Aurora) and Light Mode (Sunlit Silk Dawn).
 */
export function AmbientBackdrop({ accentColor, isDark }: AmbientBackdropProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    const [lr, lg, lb] = hexToRgb(accentColor);

    let width = window.innerWidth;
    let height = window.innerHeight;
    let rafId = 0;

    const particles: BokehParticle[] = Array.from({ length: 28 }, (_, i) => ({
      x: ((i * 137.5) % 100) / 100,
      y: ((i * 73.1 + 19) % 100) / 100,
      r: 1.4 + (i % 5) * 1.15,
      vx: ((i % 2 === 0 ? 1 : -1) * (0.000012 + (i % 4) * 0.000006)),
      vy: -(0.000015 + (i % 3) * 0.000008),
      phase: i * 0.9,
      speed: 0.45 + (i % 5) * 0.16,
      tone: (i % 3) as 0 | 1 | 2,
    }));

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener("resize", resize, { passive: true });

    const drawRibbon = (
      t: number,
      opts: {
        yRatio: number;
        amp: number;
        freq: number;
        speed: number;
        thickness: number;
        stops: Array<[number, string]>;
        phase: number;
      }
    ) => {
      const baseY = height * opts.yRatio;
      const steps = 28;
      const dx = width / steps;

      ctx.save();
      ctx.beginPath();

      // Top contour of flowing silk wave
      for (let i = 0; i <= steps; i++) {
        const x = i * dx;
        const norm = i / steps;
        const wave =
          Math.sin(norm * Math.PI * opts.freq + t * opts.speed + opts.phase) *
            opts.amp +
          Math.cos(norm * Math.PI * (opts.freq * 0.55) - t * opts.speed * 0.7) *
            (opts.amp * 0.45);
        const y = baseY + wave;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }

      // Bottom contour with organic swell
      for (let i = steps; i >= 0; i--) {
        const x = i * dx;
        const norm = i / steps;
        const swell =
          opts.thickness *
          (0.68 + 0.36 * Math.sin(norm * Math.PI * 1.4 + t * 0.25 + opts.phase));
        const wave =
          Math.sin(
            norm * Math.PI * opts.freq + t * opts.speed + opts.phase + 0.4
          ) *
            (opts.amp * 0.85) +
          Math.cos(norm * Math.PI * (opts.freq * 0.5) - t * opts.speed * 0.65) *
            (opts.amp * 0.35);
        ctx.lineTo(x, baseY + wave + swell);
      }
      ctx.closePath();

      const grad = ctx.createLinearGradient(0, baseY - opts.amp, width, baseY + opts.thickness);
      for (const [offset, color] of opts.stops) {
        grad.addColorStop(offset, color);
      }
      ctx.fillStyle = grad;
      ctx.filter = "blur(44px)";
      ctx.fill();
      ctx.restore();
    };

    const renderFrame = (timeMs: number) => {
      const t = timeMs * 0.001;
      ctx.clearRect(0, 0, width, height);

      // 1. Soft atmospheric hero spotlight glow (Atelier signature warm champagne + language aura)
      const spotX = width * (0.72 + Math.sin(t * 0.14) * 0.05);
      const spotY = height * (0.24 + Math.cos(t * 0.12) * 0.04);
      const spotR = Math.max(width, height) * 0.58;
      const spotGrad = ctx.createRadialGradient(spotX, spotY, 0, spotX, spotY, spotR);
      if (isDark) {
        spotGrad.addColorStop(0, "rgba(229, 213, 181, 0.17)");
        spotGrad.addColorStop(0.35, `rgba(${lr}, ${lg}, ${lb}, 0.14)`);
        spotGrad.addColorStop(0.7, "rgba(45, 212, 191, 0.06)");
        spotGrad.addColorStop(1, "rgba(6, 8, 16, 0)");
      } else {
        spotGrad.addColorStop(0, "rgba(255, 198, 146, 0.34)");
        spotGrad.addColorStop(0.4, `rgba(${lr}, ${lg}, ${lb}, 0.13)`);
        spotGrad.addColorStop(0.75, "rgba(94, 234, 212, 0.11)");
        spotGrad.addColorStop(1, "rgba(255, 250, 244, 0)");
      }
      ctx.fillStyle = spotGrad;
      ctx.fillRect(0, 0, width, height);

      // Secondary opposite corner counter-glow
      const spot2X = width * (0.18 + Math.cos(t * 0.11) * 0.04);
      const spot2Y = height * (0.78 + Math.sin(t * 0.13) * 0.04);
      const spot2R = Math.max(width, height) * 0.5;
      const spot2Grad = ctx.createRadialGradient(spot2X, spot2Y, 0, spot2X, spot2Y, spot2R);
      if (isDark) {
        spot2Grad.addColorStop(0, "rgba(139, 92, 246, 0.18)");
        spot2Grad.addColorStop(0.45, "rgba(30, 64, 175, 0.11)");
        spot2Grad.addColorStop(1, "rgba(6, 8, 16, 0)");
      } else {
        spot2Grad.addColorStop(0, "rgba(165, 180, 252, 0.28)");
        spot2Grad.addColorStop(0.5, "rgba(244, 180, 200, 0.16)");
        spot2Grad.addColorStop(1, "rgba(255, 250, 244, 0)");
      }
      ctx.fillStyle = spot2Grad;
      ctx.fillRect(0, 0, width, height);

      // 2. Flowing liquid-silk aurora curtains (3 interlocking translucent waves)
      ctx.save();
      ctx.globalCompositeOperation = isDark ? "screen" : "multiply";

      drawRibbon(t, {
        yRatio: 0.2,
        amp: height * 0.08,
        freq: 1.5,
        speed: 0.24,
        thickness: height * 0.22,
        phase: 0.4,
        stops: isDark
          ? [
              [0, `rgba(${lr}, ${lg}, ${lb}, 0.22)`],
              [0.48, "rgba(229, 213, 181, 0.18)"],
              [1, "rgba(45, 212, 191, 0.16)"],
            ]
          : [
              [0, "rgba(255, 224, 204, 0.45)"],
              [0.5, "rgba(254, 236, 210, 0.38)"],
              [1, "rgba(204, 243, 238, 0.42)"],
            ],
      });

      drawRibbon(t, {
        yRatio: 0.48,
        amp: height * 0.095,
        freq: 1.8,
        speed: -0.19,
        thickness: height * 0.24,
        phase: 2.1,
        stops: isDark
          ? [
              [0, "rgba(56, 189, 248, 0.14)"],
              [0.52, "rgba(129, 140, 248, 0.17)"],
              [1, `rgba(${lr}, ${lg}, ${lb}, 0.16)`],
            ]
          : [
              [0, "rgba(219, 234, 254, 0.42)"],
              [0.52, "rgba(233, 225, 255, 0.36)"],
              [1, "rgba(255, 228, 214, 0.4)"],
            ],
      });

      drawRibbon(t, {
        yRatio: 0.76,
        amp: height * 0.07,
        freq: 1.35,
        speed: 0.16,
        thickness: height * 0.2,
        phase: 4.3,
        stops: isDark
          ? [
              [0, "rgba(20, 184, 166, 0.16)"],
              [0.5, "rgba(167, 139, 250, 0.14)"],
              [1, "rgba(229, 213, 181, 0.14)"],
            ]
          : [
              [0, "rgba(209, 250, 229, 0.36)"],
              [0.5, "rgba(237, 233, 254, 0.36)"],
              [1, "rgba(254, 243, 199, 0.36)"],
            ],
      });

      ctx.restore();

      // 3. Delicate architectural orbital arc (gives luxury Atelier depth)
      ctx.save();
      ctx.strokeStyle = isDark
        ? "rgba(229, 213, 181, 0.075)"
        : "rgba(180, 135, 95, 0.09)";
      ctx.lineWidth = 1;
      const arcR = Math.min(width, height) * 0.62;
      ctx.beginPath();
      ctx.arc(width * 0.78, height * 0.28, arcR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = isDark
        ? "rgba(94, 234, 212, 0.055)"
        : "rgba(20, 184, 166, 0.075)";
      ctx.beginPath();
      ctx.arc(width * 0.14, height * 0.82, arcR * 0.72, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // 4. Dreamy drifting bokeh & starlight motes
      for (const p of particles) {
        if (!prefersReduced) {
          p.x = (p.x + p.vx + 1) % 1;
          p.y = (p.y + p.vy + 1) % 1;
        }
        const px = p.x * width;
        const py = p.y * height;
        const twinkle = 0.32 + 0.68 * (0.5 + 0.5 * Math.sin(t * p.speed + p.phase));
        const glowR = p.r * (isDark ? 4.2 : 5.2);

        const g = ctx.createRadialGradient(px, py, 0, px, py, glowR);
        if (isDark) {
          const rgb =
            p.tone === 0
              ? "229, 213, 181" // champagne gold
              : p.tone === 1
              ? "94, 234, 212" // soft teal
              : `${lr}, ${lg}, ${lb}`; // active language glow
          g.addColorStop(0, `rgba(${rgb}, ${(0.72 * twinkle).toFixed(3)})`);
          g.addColorStop(0.45, `rgba(${rgb}, ${(0.22 * twinkle).toFixed(3)})`);
          g.addColorStop(1, `rgba(${rgb}, 0)`);
        } else {
          const rgb =
            p.tone === 0
              ? "255, 138, 76" // sunlit coral
              : p.tone === 1
              ? "20, 184, 166" // sea-glass teal
              : "129, 140, 248"; // soft periwinkle
          g.addColorStop(0, `rgba(${rgb}, ${(0.42 * twinkle).toFixed(3)})`);
          g.addColorStop(0.5, `rgba(${rgb}, ${(0.12 * twinkle).toFixed(3)})`);
          g.addColorStop(1, `rgba(${rgb}, 0)`);
        }
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(px, py, glowR, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    if (prefersReduced) {
      renderFrame(2000);
    } else {
      const loop = (now: number) => {
        if (!document.hidden) {
          renderFrame(now);
        }
        rafId = window.requestAnimationFrame(loop);
      };
      rafId = window.requestAnimationFrame(loop);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, [accentColor, isDark]);

  return (
    <div
      aria-hidden="true"
      className="lingolo-backdrop fixed inset-0 -z-10 overflow-hidden pointer-events-none select-none"
      style={{ "--lang-glow": accentColor } as React.CSSProperties}
    >
      {/* Flowing liquid-silk canvas stage */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 h-full w-full"
      />

      {/* Editorial vignette scrim so frosted glass cards & typography stay razor sharp */}
      <div className="ambient-veil" />

      {/* Whisper-soft floating script glyphs celebrating all 13 languages */}
      {FLOATING_GLYPHS.map((g) => (
        <span
          key={g.char}
          className="ambient-glyph font-display"
          style={{
            left: g.left,
            top: g.top,
            fontSize: g.size,
            animationDelay: g.delay,
            animationDuration: g.duration,
          }}
        >
          {g.char}
        </span>
      ))}

      {/* Atelier silky micro-grain overlay */}
      <div className="ambient-grain" />
    </div>
  );
}
