"use client";

import React from "react";

interface ConceptArtProps {
  visualKey: string;
  size?: "sm" | "md" | "lg";
}

/**
 * Custom crisp vector concept illustrations (no generic stock links)
 * so learners associate words directly with vivid visual concepts.
 */
export function ConceptIllustration({ visualKey, size = "md" }: ConceptArtProps) {
  const dim =
    size === "sm" ? "h-12 w-12" : size === "lg" ? "h-28 w-28" : "h-20 w-20";

  switch (visualKey) {
    case "wallet":
      return (
        <svg viewBox="0 0 100 100" className={dim} aria-hidden="true">
          <rect x="14" y="28" width="72" height="52" rx="12" fill="#9A5B32" />
          <rect x="24" y="18" width="44" height="26" rx="6" fill="#22C55E" transform="rotate(-6 24 18)" />
          <rect x="34" y="22" width="40" height="22" rx="6" fill="#38BDF8" />
          <rect x="14" y="34" width="72" height="46" rx="12" fill="#B46938" />
          <rect x="58" y="48" width="28" height="18" rx="9" fill="#7C4321" />
          <circle cx="67" cy="57" r="4" fill="#FDE047" />
        </svg>
      );
    case "suitcase":
      return (
        <svg viewBox="0 0 100 100" className={dim} aria-hidden="true">
          <rect x="36" y="16" width="28" height="16" rx="5" fill="none" stroke="#64748B" strokeWidth="6" />
          <rect x="14" y="28" width="72" height="56" rx="12" fill="#D97706" />
          <rect x="26" y="28" width="8" height="56" fill="#92400E" />
          <rect x="66" y="28" width="8" height="56" fill="#92400E" />
          <circle cx="52" cy="46" r="9" fill="#F43F5E" />
          <rect x="44" y="60" width="18" height="11" rx="3" fill="#38BDF8" transform="rotate(-8 44 60)" />
        </svg>
      );
    case "dress":
      return (
        <svg viewBox="0 0 100 100" className={dim} aria-hidden="true">
          <path d="M36 16V34M64 16V34" stroke="#F43F5E" strokeWidth="7" strokeLinecap="round" />
          <path d="M33 32H67L62 50L78 86H22L38 50L33 32Z" fill="#FB7185" />
          <path d="M38 50H62" stroke="#FFE4E6" strokeWidth="5" strokeLinecap="round" />
          <circle cx="50" cy="41" r="4" fill="#FFF1F2" />
        </svg>
      );
    case "keys":
      return (
        <svg viewBox="0 0 100 100" className={dim} aria-hidden="true">
          <circle cx="34" cy="38" r="16" fill="none" stroke="#F59E0B" strokeWidth="8" />
          <path d="M46 48L82 82M68 68L78 58M76 76L86 66" stroke="#F59E0B" strokeWidth="8" strokeLinecap="round" />
          <circle cx="34" cy="38" r="5" fill="#FEF3C7" />
        </svg>
      );
    case "water":
      return (
        <svg viewBox="0 0 100 100" className={dim} aria-hidden="true">
          <path d="M50 14C50 14 22 48 22 65C22 80 34 90 50 90C66 90 78 80 78 65C78 48 50 14 50 14Z" fill="#38BDF8" />
          <path d="M38 66C38 74 44 79 51 79" stroke="#E0F2FE" strokeWidth="5" strokeLinecap="round" fill="none" />
        </svg>
      );
    case "cup":
      return (
        <svg viewBox="0 0 100 100" className={dim} aria-hidden="true">
          <path d="M36 24C34 17 40 14 38 9M50 22C48 15 54 12 52 7M64 24C62 17 68 14 66 9" stroke="#F97316" strokeWidth="4" strokeLinecap="round" fill="none" />
          <path d="M22 36H70V62C70 76 59 84 46 84C33 84 22 76 22 62V36Z" fill="#FB923C" />
          <path d="M70 43H77C83 43 87 48 87 54C87 60 83 65 77 65H70" stroke="#EA580C" strokeWidth="7" fill="none" />
          <ellipse cx="46" cy="36" rx="24" ry="6" fill="#7C2D12" />
        </svg>
      );
    case "sparkles":
      return (
        <svg viewBox="0 0 100 100" className={dim} aria-hidden="true">
          <path d="M50 12L58 40L86 48L58 56L50 84L42 56L14 48L42 40L50 12Z" fill="#FACC15" />
          <path d="M78 16L81 26L91 29L81 32L78 42L75 32L65 29L75 26L78 16Z" fill="#FB923C" />
          <circle cx="24" cy="76" r="7" fill="#34D399" />
        </svg>
      );
    case "coin":
      return (
        <svg viewBox="0 0 100 100" className={dim} aria-hidden="true">
          <circle cx="50" cy="50" r="36" fill="#F59E0B" />
          <circle cx="50" cy="50" r="28" fill="#FDE047" />
          <text x="50" y="61" textAnchor="middle" fontSize="34" fontWeight="800" fill="#B45309">₹</text>
        </svg>
      );
    case "map":
      return (
        <svg viewBox="0 0 100 100" className={dim} aria-hidden="true">
          <path d="M14 26L38 18L62 28L86 20V76L62 84L38 74L14 82V26Z" fill="#BBF7D0" stroke="#16A34A" strokeWidth="4" />
          <path d="M38 18V74M62 28V84" stroke="#22C55E" strokeWidth="3" strokeDasharray="5 4" />
          <path d="M50 28C42 28 36 34 36 42C36 53 50 66 50 66C50 66 64 53 64 42C64 34 58 28 50 28Z" fill="#EF4444" />
          <circle cx="50" cy="42" r="5" fill="#FFFFFF" />
        </svg>
      );
    case "rocket":
      return (
        <svg viewBox="0 0 100 100" className={dim} aria-hidden="true">
          <path d="M50 12C64 24 68 46 66 64H34C32 46 36 24 50 12Z" fill="#6366F1" />
          <circle cx="50" cy="42" r="9" fill="#E0F2FE" />
          <path d="M34 54L20 68L34 66Z" fill="#F43F5E" />
          <path d="M66 54L80 68L66 66Z" fill="#F43F5E" />
          <path d="M42 66L50 88L58 66Z" fill="#F59E0B" />
        </svg>
      );
    case "heart":
      return (
        <svg viewBox="0 0 100 100" className={dim} aria-hidden="true">
          <path d="M50 84C50 84 16 62 16 37C16 24 26 16 37 16C44 16 48 20 50 24C52 20 56 16 63 16C74 16 84 24 84 37C84 62 50 84 50 84Z" fill="#F43F5E" />
          <circle cx="34" cy="34" r="6" fill="#FECDD3" />
        </svg>
      );
    case "star":
      return (
        <svg viewBox="0 0 100 100" className={dim} aria-hidden="true">
          <path d="M50 12L61 36L88 39L68 57L73 84L50 71L27 84L32 57L12 39L39 36L50 12Z" fill="#F59E0B" />
        </svg>
      );
    case "badge":
      return (
        <svg viewBox="0 0 100 100" className={dim} aria-hidden="true">
          <rect x="14" y="24" width="72" height="52" rx="12" fill="#38BDF8" />
          <rect x="14" y="24" width="72" height="16" rx="10" fill="#0284C7" />
          <circle cx="34" cy="56" r="10" fill="#FFF" />
          <rect x="50" y="50" width="26" height="6" rx="3" fill="#FFF" />
          <rect x="50" y="61" width="18" height="5" rx="2.5" fill="#E0F2FE" />
        </svg>
      );
    case "smile":
      return (
        <svg viewBox="0 0 100 100" className={dim} aria-hidden="true">
          <circle cx="50" cy="50" r="36" fill="#FDE047" />
          <circle cx="38" cy="42" r="5" fill="#1E293B" />
          <circle cx="62" cy="42" r="5" fill="#1E293B" />
          <path d="M34 57C39 68 61 68 66 57" stroke="#1E293B" strokeWidth="6" strokeLinecap="round" fill="none" />
        </svg>
      );
    case "hand":
      return (
        <svg viewBox="0 0 100 100" className={dim} aria-hidden="true">
          <circle cx="50" cy="50" r="36" fill="#A78BFA" />
          <text x="50" y="64" textAnchor="middle" fontSize="44">🙋</text>
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 100 100" className={dim} aria-hidden="true">
          <circle cx="50" cy="50" r="36" fill="#FB923C" />
          <text x="50" y="64" textAnchor="middle" fontSize="44">👋</text>
        </svg>
      );
  }
}

interface InteractiveRoomSceneProps {
  activeConceptId: string;
  onSelectConcept: (conceptId: string) => void;
  labels: Record<string, string>;
}

/**
 * Interactive illustrated "Say Where Your Things Are" room scene!
 * Directly elevates Duolingo's static flashcard quiz into spatial,
 * concept-first immersion: tap the wallet, suitcase, dress, or keys in the room!
 */
export function InteractiveRoomScene({
  activeConceptId,
  onSelectConcept,
  labels,
}: InteractiveRoomSceneProps) {
  const hotspots = [
    { id: "suitcase", x: "14%", y: "62%", visual: "suitcase" },
    { id: "dress", x: "42%", y: "34%", visual: "dress" },
    { id: "wallet", x: "72%", y: "44%", visual: "wallet" },
    { id: "keys", x: "70%", y: "68%", visual: "keys" },
  ];

  return (
    <div className="relative h-64 w-full overflow-hidden rounded-3xl border-2 border-amber-200 bg-gradient-to-b from-sky-100 via-amber-50 to-orange-100 shadow-inner sm:h-72">
      {/* Room architectural backdrop */}
      <svg
        viewBox="0 0 600 280"
        className="pointer-events-none absolute inset-0 h-full w-full"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        {/* Warm sunlit wall + floor */}
        <rect x="0" y="0" width="600" height="190" fill="#FFF7ED" />
        <rect x="0" y="190" width="600" height="90" fill="#FDE68A" />
        {/* Window with sunny sky */}
        <rect x="30" y="25" width="105" height="90" rx="12" fill="#7DD3FC" stroke="#F59E0B" strokeWidth="6" />
        <circle cx="100" cy="55" r="14" fill="#FDE047" />
        <path d="M82 25V115M30 70H135" stroke="#F59E0B" strokeWidth="4" />
        {/* Door on left */}
        <rect x="45" y="135" width="76" height="92" rx="8" fill="#D97706" opacity="0.25" />
        {/* Wardrobe in center */}
        <rect x="200" y="34" width="120" height="156" rx="14" fill="#FDBA74" stroke="#EA580C" strokeWidth="4" />
        <line x1="260" y1="34" x2="260" y2="190" stroke="#EA580C" strokeWidth="3" />
        {/* Table on right */}
        <rect x="375" y="145" width="185" height="20" rx="8" fill="#B45309" />
        <rect x="395" y="165" width="14" height="65" rx="4" fill="#92400E" />
        <rect x="526" y="165" width="14" height="65" rx="4" fill="#92400E" />
      </svg>

      <div className="absolute left-3 top-3 rounded-full bg-white/90 px-3 py-1 text-xs font-bold text-slate-700 shadow-sm">
        Tap any object in the room to hear & discover it!
      </div>

      {hotspots.map((spot) => {
        const isActive = activeConceptId === spot.id;
        return (
          <button
            key={spot.id}
            type="button"
            onClick={() => onSelectConcept(spot.id)}
            style={{ left: spot.x, top: spot.y }}
            className={`group absolute -translate-x-1/2 -translate-y-1/2 rounded-2xl p-2 transition-all ${
              isActive
                ? "z-20 scale-115 bg-white shadow-xl ring-4 ring-orange-400"
                : "z-10 bg-white/85 shadow-md hover:scale-110 hover:bg-white"
            }`}
          >
            <ConceptIllustration visualKey={spot.visual} size="sm" />
            {labels[spot.id] && (
              <span
                className={`mt-1 block whitespace-nowrap rounded-full px-2 py-0.5 text-center text-xs font-extrabold ${
                  isActive
                    ? "bg-orange-500 text-white"
                    : "bg-slate-800/85 text-white"
                }`}
              >
                {labels[spot.id]}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
