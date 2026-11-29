// Génère assets/city-dark.svg et assets/city-light.svg : la ville 3D des contributions GitHub
// de l'année en cours. Aucune dépendance : Node 20+ (fetch natif).
// Usage : GITHUB_TOKEN=... node scripts/city.mjs [login]
import { writeFileSync, mkdirSync } from "node:fs";

const LOGIN = process.argv[2] || process.env.GITHUB_LOGIN || "0x80070006";
const TOKEN = process.env.GITHUB_TOKEN;
if (!TOKEN) throw new Error("GITHUB_TOKEN manquant");

const now = new Date();
const year = now.getUTCFullYear();
const from = `${year}-01-01T00:00:00Z`;
const to = now.toISOString();

const query = `query($login:String!,$from:DateTime!,$to:DateTime!){
  user(login:$login){ contributionsCollection(from:$from,to:$to){ contributionCalendar{
    totalContributions weeks{ contributionDays{ contributionCount date weekday } } } } } }`;

const res = await fetch("https://api.github.com/graphql", {
  method: "POST",
  headers: { Authorization: `bearer ${TOKEN}`, "Content-Type": "application/json", "User-Agent": "contribution-city" },
  body: JSON.stringify({ query, variables: { login: LOGIN, from, to } }),
});
const json = await res.json();
if (json.errors) throw new Error(JSON.stringify(json.errors));
const cal = json.data.user.contributionsCollection.contributionCalendar;

// Grille : semaine (u) × jour (v, 0 = dimanche)
const days = [];
cal.weeks.forEach((w, u) => w.contributionDays.forEach((d) => days.push({ u, v: d.weekday, n: d.contributionCount, date: d.date })));
const weeks = cal.weeks.length;
const max = Math.max(1, ...days.map((d) => d.n));
const active = days.filter((d) => d.n > 0).length;
const best = days.reduce((a, b) => (b.n > a.n ? b : a), days[0]);

const fmt = (n) => n.toLocaleString("fr-FR").replace(/ | /g, " ");
const fmtDate = (iso) => new Date(iso + "T12:00:00Z").toLocaleDateString("fr-FR", { day: "numeric", month: "long", timeZone: "UTC" });
const today = now.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" });

// Palette Handle (cobalt). [dessus, face gauche, face droite] par niveau.
const THEMES = {
  dark: {
    bg: "#0B0E14", line: "#1B2130", text: "#E6E9EF", muted: "#A0A8B8", dim: "#5B6478", accent: "#6B85FF",
    levels: [
      ["#232A3A", "#181D2A", "#131722"],
      ["#2B3E8C", "#1F2D66", "#18234F"],
      ["#3355FF", "#2440C7", "#1B329C"],
      ["#6B85FF", "#4A63D9", "#3A4FB0"],
      ["#B4C2FF", "#8597E0", "#6A7BBF"],
    ],
  },
  light: {
    bg: "#F4F6F9", line: "#D9DEE7", text: "#121620", muted: "#5B6478", dim: "#7D879B", accent: "#3355FF",
    levels: [
      ["#E1E5EC", "#CDD3DD", "#BEC5D1"],
      ["#C3CEFF", "#9EAEF0", "#8797DD"],
      ["#8098FF", "#5C74E6", "#4A60C9"],
      ["#3355FF", "#2440C7", "#1B329C"],
      ["#1A2E9E", "#122277", "#0D1A5C"],
    ],
  },
};

const level = (n) => (n === 0 ? 0 : Math.min(4, 1 + Math.floor((3.999 * n) / max)));
const height = (n) => (n === 0 ? 2 : 6 + Math.sqrt(n / max) * 150);

const S = 14, C = Math.cos(Math.PI / 6);
const W = 1280, H = 640;
const X0 = 440 + 7 * C * S, Y0 = 190;
const P = (u, v, z) => [X0 + (u - v) * C * S, Y0 + (u + v) * 0.5 * S - z];
const pts = (a) => a.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");

function city(t) {
  const out = [];
  const sorted = [...days].sort((a, b) => a.u + a.v - (b.u + b.v) || a.u - b.u);
  for (const d of sorted) {
    const h = height(d.n), [top, left, right] = t.levels[level(d.n)];
    const g = 0.08; // joint entre les blocs
    const u0 = d.u + g, u1 = d.u + 1 - g, v0 = d.v + g, v1 = d.v + 1 - g;
    out.push(`<polygon points="${pts([P(u0, v1, 0), P(u1, v1, 0), P(u1, v1, h), P(u0, v1, h)])}" fill="${left}"/>`);
    out.push(`<polygon points="${pts([P(u1, v0, 0), P(u1, v1, 0), P(u1, v1, h), P(u1, v0, h)])}" fill="${right}"/>`);
    out.push(`<polygon points="${pts([P(u0, v0, h), P(u1, v0, h), P(u1, v1, h), P(u0, v1, h)])}" fill="${top}"/>`);
  }
  return out.join("");
}

function svg(t) {
  const sans = "Segoe UI, -apple-system, Helvetica, Arial, sans-serif";
  const mono = "Consolas, Menlo, SFMono-Regular, monospace";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Ville des contributions ${year} : ${cal.totalContributions} contributions">
<title>Ville des contributions ${year} de ${LOGIN}</title>
<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="24" fill="${t.bg}" stroke="${t.line}"/>
<g font-family="${sans}">
<text x="64" y="96" fill="${t.accent}" font-family="${mono}" font-size="16" letter-spacing="3">VILLE DES CONTRIBUTIONS · ${year}</text>
<text x="62" y="186" fill="${t.text}" font-size="88" font-weight="700" letter-spacing="-2">${fmt(cal.totalContributions)}</text>
<text x="64" y="224" fill="${t.muted}" font-size="22">contributions depuis le 1er janvier</text>
<text x="64" y="292" fill="${t.text}" font-size="20" font-weight="600">${active} <tspan fill="${t.muted}" font-weight="400">jours actifs</tspan></text>
<text x="64" y="326" fill="${t.text}" font-size="20" font-weight="600">${best.n} <tspan fill="${t.muted}" font-weight="400">le ${fmtDate(best.date)}, record de l'année</tspan></text>
<text x="64" y="${H - 72}" fill="${t.text}" font-family="${mono}" font-size="18">@${LOGIN}</text>
<text x="64" y="${H - 44}" fill="${t.dim}" font-size="14">Mis à jour le ${today}</text>
</g>
<g>${city(t)}</g>
</svg>`;
}

// Nom en relief, extrudé dans la même direction que les immeubles de la ville.
function nameSvg(t, dark) {
  const mono = "Consolas, Menlo, SFMono-Regular, monospace";
  const depth = 14;
  const side = dark ? ["#1B329C", "#2440C7"] : ["#9EAEF0", "#C3CEFF"];
  const word = (fill0x, fillRest) =>
    `<tspan fill="${fill0x}">0x</tspan><tspan fill="${fillRest}">${LOGIN.replace(/^0x/, "")}</tspan>`;
  const layers = [];
  for (let i = depth; i >= 1; i--) {
    const c = i > depth / 2 ? side[0] : side[1];
    layers.push(`<text x="${640 + i * 0.9}" y="${150 + i * 1.1}">${word(c, c)}</text>`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 240" width="1280" height="240" role="img" aria-label="${LOGIN}">
<title>${LOGIN}</title>
<g font-family="${mono}" font-size="132" font-weight="700" text-anchor="middle" letter-spacing="4">
${layers.join("\n")}
<text x="640" y="150">${word(t.accent, t.text)}</text>
</g>
<text x="640" y="214" text-anchor="middle" font-family="${mono}" font-size="20" letter-spacing="6" fill="${t.muted}">ERROR_INVALID_HANDLE · APPLIS LIBRES, PRIVÉES, HORS LIGNE</text>
</svg>`;
}

mkdirSync("assets", { recursive: true });
for (const [name, t] of Object.entries(THEMES)) {
  writeFileSync(`assets/city-${name}.svg`, svg(t));
  writeFileSync(`assets/name-${name}.svg`, nameSvg(t, name === "dark"));
}
console.log(`${LOGIN} ${year} : ${cal.totalContributions} contributions, ${active} jours actifs, record ${best.n} le ${best.date}, ${weeks} semaines`);
