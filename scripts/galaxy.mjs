// Dessine la galaxie du profil (versions sombre et claire). Usage : node scripts/galaxy.mjs
// Pour ajouter un projet : une ligne ici, une ligne dans README.md.
import { writeFileSync, mkdirSync } from "node:fs";

// nom, couleur sur fond sombre, couleur sur fond clair (charte Handle), de l'orbite la plus proche à la plus lointaine
const PROJECTS = [
  ["Cutz", "#FF8A7A", "#D23A26"],
  ["Kerbos", "#A78BFA", "#7C4DFF"],
  ["SMS · Appel · Contacts", "#A3E635", "#4D7C0F"],
  ["Bastion", "#F5B23D", "#C47A00"],
  ["RaspyTV", "#F06298", "#D6246E"],
  ["TelecomHand", "#22D3EE", "#0E7490"],
];
const THEMES = {
  dark: { dust: "#A0A8B8", text: "#E6E9EF", core: "#E6E9EF", accent: 1 },
  light: { dust: "#5B6475", text: "#1B2130", core: "#2A3243", accent: 2 },
};
const W = 1280, H = 400, TILT = 0.3, PERIOD = 300; // un tour en 5 minutes

function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function galaxy({ dust, text, core, accent }) {
  const r = rng(80070006);
  const stars = Array.from({ length: 700 }, (_, i) => {
    const t = r();
    const radius = 20 + t ** 0.8 * 540;
    const angle = t * 3 * Math.PI + (i % 2) * Math.PI + (r() - 0.5) * 0.9;
    const x = Math.cos(angle) * radius, y = Math.sin(angle) * radius;
    // trait de longueur nulle à bout rond : reste un point net malgré l'inclinaison
    return `<path d="M${x.toFixed(1)} ${y.toFixed(1)}h0" stroke-width="${(1 + r() * 1.3).toFixed(1)}" opacity="${(0.25 + r() * 0.6).toFixed(2)}" vector-effect="non-scaling-stroke"/>`;
  }).join("");
  const planets = PROJECTS.map((p, i) => {
    const rx = 130 + i * 78, ry = rx * TILT;
    const begin = (((i * 137.5) % 360) / 360) * PERIOD;
    return `<g><animateMotion dur="${PERIOD}s" begin="-${begin.toFixed(1)}s" repeatCount="indefinite" path="M${rx},0 A${rx},${ry} 0 1,1 ${-rx},0 A${rx},${ry} 0 1,1 ${rx},0"/><circle r="9" fill="${p[accent]}"/><text y="32" text-anchor="middle">${p[0]}</text></g>`;
  }).join("\n");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}">
<g transform="translate(${W / 2} ${H / 2 - 8})">
<g transform="scale(1 ${TILT})" stroke="${dust}" stroke-linecap="round"><g><animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="${PERIOD}s" repeatCount="indefinite"/>${stars}</g></g>
<circle r="6" fill="${core}"/>
<g font-family="Segoe UI, -apple-system, Helvetica, Arial, sans-serif" font-size="19" font-weight="500" fill="${text}">
${planets}
</g>
</g>
</svg>
`;
}

mkdirSync("assets", { recursive: true });
for (const [name, theme] of Object.entries(THEMES)) writeFileSync(`assets/galaxy-${name}.svg`, galaxy(theme));
