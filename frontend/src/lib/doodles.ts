// 10 hand-drawn doodle avatars as inline SVG strings.
// Each is a 200x200 SVG with a soft gradient backdrop and a friendly creature.

export interface Doodle {
  id: string;
  name: string;
  svg: string;
}

const wrap = (bg1: string, bg2: string, inner: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="100%" height="100%">
    <defs><radialGradient id="g" cx="50%" cy="40%" r="70%"><stop offset="0%" stop-color="${bg1}"/><stop offset="100%" stop-color="${bg2}"/></radialGradient></defs>
    <rect width="200" height="200" rx="100" fill="url(#g)"/>
    ${inner}
  </svg>`;

export const DOODLES: Doodle[] = [
  {
    id: "fox",
    name: "Fox",
    svg: wrap("#FDBA74", "#F97316", `
      <path d="M60 70 L80 50 L90 80 Z" fill="#F97316" stroke="#7c2d12" stroke-width="3"/>
      <path d="M140 70 L120 50 L110 80 Z" fill="#F97316" stroke="#7c2d12" stroke-width="3"/>
      <ellipse cx="100" cy="115" rx="48" ry="42" fill="#FED7AA" stroke="#7c2d12" stroke-width="3"/>
      <circle cx="82" cy="110" r="5" fill="#1f1d1b"/><circle cx="118" cy="110" r="5" fill="#1f1d1b"/>
      <circle cx="83" cy="108" r="1.5" fill="#fff"/><circle cx="119" cy="108" r="1.5" fill="#fff"/>
      <ellipse cx="100" cy="130" rx="6" ry="4" fill="#1f1d1b"/>
      <path d="M88 140 Q100 150 112 140" stroke="#1f1d1b" stroke-width="3" fill="none" stroke-linecap="round"/>
      <circle cx="70" cy="130" r="6" fill="#FCA5A5" opacity="0.6"/>
      <circle cx="130" cy="130" r="6" fill="#FCA5A5" opacity="0.6"/>
    `),
  },
  {
    id: "cat",
    name: "Cat",
    svg: wrap("#C4B5FD", "#7C3AED", `
      <path d="M62 75 L78 55 L88 85 Z" fill="#1e1b4b" stroke="#0f172a" stroke-width="2"/>
      <path d="M138 75 L122 55 L112 85 Z" fill="#1e1b4b" stroke="#0f172a" stroke-width="2"/>
      <circle cx="100" cy="115" r="48" fill="#312e81" stroke="#0f172a" stroke-width="3"/>
      <ellipse cx="82" cy="112" rx="6" ry="9" fill="#FDE047"/><ellipse cx="118" cy="112" rx="6" ry="9" fill="#FDE047"/>
      <ellipse cx="82" cy="113" rx="2" ry="6" fill="#0f172a"/><ellipse cx="118" cy="113" rx="2" ry="6" fill="#0f172a"/>
      <path d="M100 128 L96 134 L104 134 Z" fill="#FCA5A5"/>
      <path d="M100 134 Q92 140 88 138 M100 134 Q108 140 112 138" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/>
      <path d="M65 115 L78 117 M65 121 L78 121 M135 115 L122 117 M135 121 L122 121" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/>
    `),
  },
  {
    id: "panda",
    name: "Panda",
    svg: wrap("#E5E7EB", "#94A3B8", `
      <circle cx="68" cy="78" r="16" fill="#1f2937"/>
      <circle cx="132" cy="78" r="16" fill="#1f2937"/>
      <circle cx="100" cy="115" r="50" fill="#fafafa" stroke="#1f2937" stroke-width="3"/>
      <ellipse cx="82" cy="115" rx="10" ry="13" fill="#1f2937"/>
      <ellipse cx="118" cy="115" rx="10" ry="13" fill="#1f2937"/>
      <circle cx="82" cy="115" r="4" fill="#fff"/><circle cx="118" cy="115" r="4" fill="#fff"/>
      <ellipse cx="100" cy="135" rx="5" ry="3.5" fill="#1f2937"/>
      <path d="M92 144 Q100 150 108 144" stroke="#1f2937" stroke-width="2.5" fill="none" stroke-linecap="round"/>
    `),
  },
  {
    id: "frog",
    name: "Frog",
    svg: wrap("#86EFAC", "#16A34A", `
      <circle cx="78" cy="78" r="20" fill="#22c55e" stroke="#14532d" stroke-width="3"/>
      <circle cx="122" cy="78" r="20" fill="#22c55e" stroke="#14532d" stroke-width="3"/>
      <circle cx="78" cy="80" r="9" fill="#fff"/><circle cx="122" cy="80" r="9" fill="#fff"/>
      <circle cx="78" cy="82" r="5" fill="#0f172a"/><circle cx="122" cy="82" r="5" fill="#0f172a"/>
      <ellipse cx="100" cy="120" rx="55" ry="42" fill="#22c55e" stroke="#14532d" stroke-width="3"/>
      <path d="M70 130 Q100 160 130 130" stroke="#14532d" stroke-width="3.5" fill="none" stroke-linecap="round"/>
      <circle cx="78" cy="138" r="5" fill="#86efac"/><circle cx="122" cy="138" r="5" fill="#86efac"/>
    `),
  },
  {
    id: "bear",
    name: "Bear",
    svg: wrap("#FCD34D", "#D97706", `
      <circle cx="68" cy="72" r="16" fill="#92400e" stroke="#451a03" stroke-width="2.5"/>
      <circle cx="132" cy="72" r="16" fill="#92400e" stroke="#451a03" stroke-width="2.5"/>
      <circle cx="68" cy="72" r="8" fill="#fde68a"/><circle cx="132" cy="72" r="8" fill="#fde68a"/>
      <circle cx="100" cy="115" r="50" fill="#b45309" stroke="#451a03" stroke-width="3"/>
      <ellipse cx="100" cy="130" rx="28" ry="22" fill="#fde68a"/>
      <circle cx="84" cy="108" r="5" fill="#1f1d1b"/><circle cx="116" cy="108" r="5" fill="#1f1d1b"/>
      <ellipse cx="100" cy="124" rx="6" ry="4" fill="#1f1d1b"/>
      <path d="M92 138 Q100 144 108 138" stroke="#1f1d1b" stroke-width="2.5" fill="none" stroke-linecap="round"/>
    `),
  },
  {
    id: "bunny",
    name: "Bunny",
    svg: wrap("#FBCFE8", "#EC4899", `
      <ellipse cx="80" cy="55" rx="10" ry="28" fill="#fce7f3" stroke="#831843" stroke-width="2.5"/>
      <ellipse cx="120" cy="55" rx="10" ry="28" fill="#fce7f3" stroke="#831843" stroke-width="2.5"/>
      <ellipse cx="80" cy="58" rx="4" ry="18" fill="#f9a8d4"/>
      <ellipse cx="120" cy="58" rx="4" ry="18" fill="#f9a8d4"/>
      <circle cx="100" cy="118" r="48" fill="#fdf2f8" stroke="#831843" stroke-width="3"/>
      <circle cx="84" cy="115" r="4.5" fill="#1f1d1b"/><circle cx="116" cy="115" r="4.5" fill="#1f1d1b"/>
      <path d="M100 128 L96 132 L104 132 Z" fill="#ec4899"/>
      <path d="M92 138 Q100 144 108 138" stroke="#1f1d1b" stroke-width="2.5" fill="none" stroke-linecap="round"/>
      <circle cx="76" cy="130" r="5" fill="#f9a8d4"/><circle cx="124" cy="130" r="5" fill="#f9a8d4"/>
    `),
  },
  {
    id: "owl",
    name: "Owl",
    svg: wrap("#A5F3FC", "#0891B2", `
      <path d="M55 80 L70 60 L80 80 Z" fill="#0e7490" stroke="#083344" stroke-width="2"/>
      <path d="M145 80 L130 60 L120 80 Z" fill="#0e7490" stroke="#083344" stroke-width="2"/>
      <ellipse cx="100" cy="115" rx="52" ry="50" fill="#155e75" stroke="#083344" stroke-width="3"/>
      <ellipse cx="100" cy="160" rx="40" ry="10" fill="#0e7490"/>
      <circle cx="80" cy="105" r="18" fill="#fff"/><circle cx="120" cy="105" r="18" fill="#fff"/>
      <circle cx="80" cy="105" r="9" fill="#fde047"/><circle cx="120" cy="105" r="9" fill="#fde047"/>
      <circle cx="80" cy="105" r="5" fill="#0f172a"/><circle cx="120" cy="105" r="5" fill="#0f172a"/>
      <path d="M100 122 L94 130 L100 134 L106 130 Z" fill="#f59e0b"/>
    `),
  },
  {
    id: "ghost",
    name: "Ghost",
    svg: wrap("#E0E7FF", "#6366F1", `
      <path d="M55 95 Q55 50 100 50 Q145 50 145 95 L145 160 L130 148 L115 160 L100 148 L85 160 L70 148 L55 160 Z"
        fill="#fafafa" stroke="#312e81" stroke-width="3" stroke-linejoin="round"/>
      <circle cx="82" cy="100" r="7" fill="#312e81"/><circle cx="118" cy="100" r="7" fill="#312e81"/>
      <circle cx="84" cy="98" r="2" fill="#fff"/><circle cx="120" cy="98" r="2" fill="#fff"/>
      <ellipse cx="100" cy="120" rx="10" ry="6" fill="#312e81"/>
      <circle cx="68" cy="118" r="6" fill="#fca5a5" opacity="0.6"/>
      <circle cx="132" cy="118" r="6" fill="#fca5a5" opacity="0.6"/>
    `),
  },
  {
    id: "alien",
    name: "Alien",
    svg: wrap("#86EFAC", "#10B981", `
      <ellipse cx="100" cy="115" rx="55" ry="50" fill="#34d399" stroke="#064e3b" stroke-width="3"/>
      <path d="M88 65 L88 50 M112 65 L112 50" stroke="#064e3b" stroke-width="2.5" stroke-linecap="round"/>
      <circle cx="88" cy="50" r="4" fill="#fde047"/><circle cx="112" cy="50" r="4" fill="#fde047"/>
      <ellipse cx="78" cy="110" rx="11" ry="15" fill="#0f172a"/>
      <ellipse cx="122" cy="110" rx="11" ry="15" fill="#0f172a"/>
      <ellipse cx="80" cy="105" rx="3" ry="5" fill="#fff"/>
      <ellipse cx="124" cy="105" rx="3" ry="5" fill="#fff"/>
      <path d="M88 138 Q100 132 112 138" stroke="#064e3b" stroke-width="2.5" fill="none" stroke-linecap="round"/>
    `),
  },
  {
    id: "robot",
    name: "Robot",
    svg: wrap("#BFDBFE", "#3B82F6", `
      <line x1="100" y1="50" x2="100" y2="65" stroke="#1e3a8a" stroke-width="3"/>
      <circle cx="100" cy="48" r="6" fill="#fde047" stroke="#1e3a8a" stroke-width="2"/>
      <rect x="55" y="70" width="90" height="85" rx="18" fill="#cbd5e1" stroke="#1e3a8a" stroke-width="3"/>
      <rect x="68" y="92" width="64" height="36" rx="10" fill="#0f172a"/>
      <circle cx="84" cy="110" r="6" fill="#22d3ee"/><circle cx="116" cy="110" r="6" fill="#22d3ee"/>
      <rect x="86" y="138" width="28" height="6" rx="3" fill="#1e3a8a"/>
      <rect x="48" y="100" width="10" height="20" rx="3" fill="#94a3b8" stroke="#1e3a8a" stroke-width="2"/>
      <rect x="142" y="100" width="10" height="20" rx="3" fill="#94a3b8" stroke="#1e3a8a" stroke-width="2"/>
    `),
  },
];

export const dataUri = (svg: string) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;

export const findDoodle = (id?: string | null) =>
  DOODLES.find((d) => d.id === id) ?? null;
