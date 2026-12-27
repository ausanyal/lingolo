"use client";

import React from "react";

interface AmbientBackdropProps {
  accentColor: string;
}

const FLOATING_GLYPHS = [
  { char: "ñ", left: "4%", top: "14%", size: "3.2rem", delay: "0s", duration: "22s" },
  { char: "अ", left: "91%", top: "12%", size: "3.4rem", delay: "-4s", duration: "25s" },
  { char: "文", left: "86%", top: "48%", size: "3.1rem", delay: "-9s", duration: "28s" },
  { char: "ಕ", left: "6%", top: "56%", size: "3.2rem", delay: "-6s", duration: "24s" },
  { char: "é", left: "14%", top: "84%", size: "2.9rem", delay: "-12s", duration: "26s" },
  { char: "ব", left: "89%", top: "82%", size: "3.1rem", delay: "-3s", duration: "23s" },
  { char: "മ", left: "48%", top: "8%", size: "2.6rem", delay: "-7s", duration: "27s" },
  { char: "ਪ", left: "54%", top: "88%", size: "2.8rem", delay: "-15s", duration: "29s" },
];

const LIGHT_MOTES = [
  { left: "12%", top: "22%", size: 5, delay: "0s", duration: "6.5s" },
  { left: "28%", top: "14%", size: 4, delay: "-2.1s", duration: "7.8s" },
  { left: "66%", top: "18%", size: 6, delay: "-4.4s", duration: "8.2s" },
  { left: "82%", top: "30%", size: 4, delay: "-1.3s", duration: "6.9s" },
  { left: "18%", top: "70%", size: 5, delay: "-3.6s", duration: "7.4s" },
  { left: "76%", top: "66%", size: 5, delay: "-5.2s", duration: "8.6s" },
  { left: "42%", top: "44%", size: 3, delay: "-2.8s", duration: "6.2s" },
  { left: "92%", top: "58%", size: 4, delay: "-1.9s", duration: "7.1s" },
  { left: "34%", top: "86%", size: 5, delay: "-4.9s", duration: "8.0s" },
];

/**
 * Soothing, GPU-composited atmospheric backdrop customized for Light Mode
 * (sunlit Mediterranean dawn) and Dark Mode (serene twilight aurora).
 * Automatically freezes animations under prefers-reduced-motion.
 */
export function AmbientBackdrop({ accentColor }: AmbientBackdropProps) {
  return (
    <div
      aria-hidden="true"
      className="lingolo-backdrop fixed inset-0 -z-10 overflow-hidden pointer-events-none select-none"
      style={{ "--lang-glow": accentColor } as React.CSSProperties}
    >
      {/* Slow-breathing aurora mesh orbs */}
      <div className="ambient-orb ambient-orb-1" />
      <div className="ambient-orb ambient-orb-2" />
      <div className="ambient-orb ambient-orb-3" />

      {/* Subtle architectural radial sheen */}
      <div className="ambient-veil" />

      {/* Gentle breathing light motes (stardust in dark mode, warm sunbeams in light mode) */}
      {LIGHT_MOTES.map((mote, i) => (
        <span
          key={i}
          className="ambient-mote"
          style={{
            left: mote.left,
            top: mote.top,
            width: `${mote.size}px`,
            height: `${mote.size}px`,
            animationDelay: mote.delay,
            animationDuration: mote.duration,
          }}
        />
      ))}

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

      {/* Ultra-fine silk grain to eliminate gradient banding */}
      <div className="ambient-grain" />
    </div>
  );
}
