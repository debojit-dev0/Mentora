/**
 * BRAND MARK (Mentora icon)
 * =========================
 *
 * Draws the Mentora app icon: a rounded square with an "M" shaped like an open book and a
 * four-point star above it, in a violet-to-blue gradient on deep indigo.
 *
 * Which artwork is shown
 * ----------------------
 *  1. The real icon file served at `/brand/icon.png` (put the supplied PNG in client/public/brand/).
 *  2. If that file is missing or fails to load, an inline SVG recreation of the same mark is shown
 *     so the header is never broken. The SVG is also the favicon (public/favicon.svg).
 *
 * The icon is drawn on its own dark rounded square, so it stays clearly visible on both the dark
 * and the light theme. The PNG is pre-cropped to the rounded square, so no transparent margin is left.
 *
 * Use cases
 * ---------
 *  - Header brand lockup (components/common/Header.jsx) and the setup screen hero.
 */
import { useState } from 'react';
import { CONFIG } from '../../config.js';

/**
 * Inline vector fallback of the Mentora icon.
 * @param {{size: number}} props Rendered width/height in px.
 * @returns {JSX.Element} The SVG icon.
 */
function FallbackIcon({ size }) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" role="img" aria-label={CONFIG.brand.name} className="brand-icon">
      <defs>
        <linearGradient id="mb-bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#3a1a8c" /><stop offset="1" stopColor="#0a0820" /></linearGradient>
        <linearGradient id="mb-m" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#d28bff" /><stop offset=".5" stopColor="#7a5cff" /><stop offset="1" stopColor="#36b6ff" /></linearGradient>
      </defs>
      <rect width="120" height="120" rx="30" fill="url(#mb-bg)" />
      <path d="M22 80C22 52 29 38 40 38c8 0 14 8 20 18 6-10 12-18 20-18 11 0 18 14 18 42H84V58c0-4-2-5-5-3L64 72h-8L41 55c-3-2-5-1-5 3v22z" fill="url(#mb-m)" />
      <path d="M18 88Q40 74 60 92Q80 74 102 88Q80 83 60 98Q40 83 18 88z" fill="url(#mb-m)" />
      <path d="M60 12l3.2 7.8L71 23l-7.8 3.2L60 34l-3.2-7.8L49 23l7.8-3.2z" fill="#efe6ff" />
    </svg>
  );
}

/**
 * Renders the Mentora icon (real PNG when available, vector fallback otherwise).
 * @param {{size?: number}} props Rendered size in px (default 44).
 * @returns {JSX.Element} The brand icon.
 */
export function BrandMark({ size = 44 }) {
  const [broken, setBroken] = useState(false);
  if (broken) return <FallbackIcon size={size} />;
  return (
    <span className="brand-icon-wrap" style={{ width: size, height: size }}>
      <img src={CONFIG.brand.iconUrl} alt={CONFIG.brand.name} onError={() => setBroken(true)} />
    </span>
  );
}
