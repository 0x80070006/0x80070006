// Génère le README de profil « galaxie de dépôts » et ses SVG animés.
// Aucune dépendance : Node 20+. Usage : GITHUB_TOKEN=... node scripts/galaxy.mjs [login]
import { writeFileSync, mkdirSync } from "node:fs";

const LOGIN = process.argv[2] || process.env.GITHUB_LOGIN || "0x80070006";
const TOKEN = process.env.GITHUB_TOKEN;
if (!TOKEN) throw new Error("GITHUB_TOKEN manquant");

const query = `query($login:String!){ user(login:$login){
  followers{ totalCount }
  repositories(first:100, privacy:PUBLIC, ownerAffiliations:OWNER, isFork:false){ nodes{
    name description stargazerCount pushedAt url
    primaryLanguage{ name color }
    languages(first:12, orderBy:{field:SIZE, direction:DESC}){ totalSize edges{ size node{ name color } } }
    repositoryTopics(first:6){ nodes{ topic{ name } } } } }
  contributionsCollection{ contributionCalendar{ totalContributions weeks{ contributionDays{ contributionCount date } } } } } }`;

const res = await fetch("https://api.github.com/graphql", {
  method: "POST",
  headers: { Authorization: `bearer ${TOKEN}`, "Content-Type": "application/json", "User-Agent": "repo-galaxy" },
  body: JSON.stringify({ query, variables: { login: LOGIN } }),
});
const json = await res.json();
if (json.errors) throw new Error(JSON.stringify(json.errors));
const user = json.data.user;

const repos = user.repositories.nodes.filter((r) => r.name.toLowerCase() !== LOGIN.toLowerCase());
const stars = repos.reduce((s, r) => s + r.stargazerCount, 0);
const cal = user.contributionsCollection.contributionCalendar;
const days = cal.weeks.flatMap((w) => w.contributionDays);
let streak = 0, run = 0;
for (const d of days) { run = d.contributionCount > 0 ? run + 1 : 0; streak = Math.max(streak, run); }

// Langages : octets cumulés sur les dépôts publics
const langs = new Map();
for (const r of repos) for (const e of r.languages.edges) {
  const l = langs.get(e.node.name) || { name: e.node.name, color: e.node.color || "#8B93A7", size: 0, repos: 0 };
  l.size += e.size; l.repos += 1; langs.set(e.node.name, l);
}
const langList = [...langs.values()].sort((a, b) => b.size - a.size);
const langTotal = langList.reduce((s, l) => s + l.size, 0) || 1;

// ---------- utilitaires ----------
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const fr = (n) => n.toLocaleString("fr-FR").replace(/ | /g, " ");
const MONO = "Consolas, Menlo, SFMono-Regular, monospace";
const SANS = "Segoe UI, -apple-system, Helvetica, Arial, sans-serif";
function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function wrap(text, max, lines) {
  const out = [""];
  for (const w of String(text || "").split(/\s+/)) {
    if ((out[out.length - 1] + " " + w).trim().length <= max) out[out.length - 1] = (out[out.length - 1] + " " + w).trim();
    else if (out.length < lines) out.push(w);
    else { out[out.length - 1] = out[out.length - 1].replace(/[ ,.;:]*$/, "") + "…"; break; }
  }
  return out;
}
function ago(iso) {
  const d = Math.floor((Date.now() - new Date(iso)) / 86400000);
  return d <= 0 ? "mis à jour aujourd'hui" : d === 1 ? "mis à jour hier" : `mis à jour il y a ${d} j`;
}
const defs = `<defs>
  <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0A0E1C"/><stop offset=".55" stop-color="#0D1024"/><stop offset="1" stop-color="#170F2E"/></linearGradient>
  <radialGradient id="nebA" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#4C3AA8" stop-opacity=".35"/><stop offset="1" stop-color="#4C3AA8" stop-opacity="0"/></radialGradient>
  <radialGradient id="nebB" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#1F5FBF" stop-opacity=".28"/><stop offset="1" stop-color="#1F5FBF" stop-opacity="0"/></radialGradient>
  <filter id="glow" x="-200%" y="-200%" width="500%" height="500%"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
</defs>`;
const frame = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
${defs}
<rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="22" fill="url(#bg)" stroke="#2B3358"/>
<ellipse cx="${w * 0.72}" cy="${h * 0.35}" rx="${w * 0.35}" ry="${h * 0.6}" fill="url(#nebA)"/>
<ellipse cx="${w * 0.25}" cy="${h * 0.8}" rx="${w * 0.3}" ry="${h * 0.5}" fill="url(#nebB)"/>
${body}
</svg>`;

// ---------- 1. Galaxie ----------
function galaxy() {
  const W = 1280, H = 480, cx = 830, cy = 232, tilt = 0.42, period = 300;
  const r = rng(80070006);
  const palette = [...langList.slice(0, 5).map((l) => l.color), "#FFFFFF", "#C9D4FF", "#FFE7A8"];
  const dust = [];
  for (let i = 0; i < 650; i++) {
    const arm = i % 3, t = r();
    const rad = 14 + Math.pow(t, 0.8) * 370;
    const a = t * 3.6 * Math.PI + (arm * 2 * Math.PI) / 3 + (r() - 0.5) * 0.9;
    const x = Math.cos(a) * rad + (r() - 0.5) * 18, y = Math.sin(a) * rad + (r() - 0.5) * 18;
    const c = palette[Math.floor(r() * palette.length)];
    dust.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(0.6 + r() * 1.7).toFixed(2)}" fill="${c}" opacity="${(0.25 + r() * 0.7).toFixed(2)}"/>`);
  }
  const sorted = [...repos].sort((a, b) => b.stargazerCount - a.stargazerCount || new Date(b.pushedAt) - new Date(a.pushedAt));
  const bodies = sorted.map((repo, i) => {
    const orbit = 80 + (i * 230) / Math.max(1, sorted.length - 1);
    const ry = orbit * tilt, phase = ((i * 137.5) % 360) / 360;
    const size = 4 + Math.sqrt(repo.stargazerCount) * 2.6;
    const color = repo.primaryLanguage?.color || "#C9D4FF";
    const path = `M${orbit},0 A${orbit},${ry} 0 1,1 ${-orbit},0 A${orbit},${ry} 0 1,1 ${orbit},0`;
    return `<g>
  <animateMotion dur="${period}s" begin="-${(phase * period).toFixed(1)}s" repeatCount="indefinite" path="${path}"/>
  <circle r="${(size * 2.4).toFixed(1)}" fill="${color}" opacity=".18"/>
  <circle r="${size.toFixed(1)}" fill="${color}" filter="url(#glow)"/>
  <circle r="${(size * 0.45).toFixed(1)}" fill="#FFFFFF"/>
  <text y="${(size + 17).toFixed(1)}" text-anchor="middle" font-family="${MONO}" font-size="13" fill="#E6E9FF">${esc(repo.name)} <tspan fill="#8E97C7">★ ${repo.stargazerCount}</tspan></text>
</g>`;
  });
  const legend = langList.slice(0, 4).map((l, i) => `<g transform="translate(56 ${328 + i * 30})">
  <circle cx="6" cy="-5" r="6" fill="${l.color}"/><text x="22" y="0" font-size="16" font-weight="600" fill="#E6E9FF">${esc(l.name)}</text>
  <text x="290" y="0" text-anchor="end" font-family="${MONO}" font-size="14" fill="#8E97C7">${l.repos}</text></g>`).join("\n");
  return frame(W, H, `<g font-family="${SANS}">
<text x="56" y="76" font-family="${MONO}" font-size="13" letter-spacing="4" fill="#8FA2FF">GALAXIE DE DÉPÔTS</text>
<text x="54" y="128" font-size="42" font-weight="700" fill="#FFFFFF">@${esc(LOGIN)}</text>
<text x="56" y="162" font-size="16" fill="#B7BEE0">${fr(stars)} étoiles · ${repos.length} dépôts publics</text>
<text x="56" y="188" font-size="13" fill="#7E87B5">Chaque astre est un dépôt, sa taille suit ses étoiles.</text>
<text x="56" y="296" font-family="${MONO}" font-size="12" letter-spacing="4" fill="#8FA2FF">LANGAGES</text>
${legend}
</g>
<g transform="translate(${cx} ${cy})">
  <g transform="scale(1 ${tilt})">
    <g>
      <animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="${period}s" repeatCount="indefinite"/>
      ${dust.join("")}
    </g>
  </g>
  <ellipse rx="70" ry="30" fill="#FFE7C2" opacity=".18"/>
  <ellipse rx="34" ry="15" fill="#FFF3DC" opacity=".55" filter="url(#glow)"/>
  <circle r="7" fill="#FFFFFF" filter="url(#glow)"/>
  ${bodies.join("\n")}
</g>`);
}

// ---------- 2. Étoiles les plus brillantes ----------
function brightest() {
  const top = [...repos].sort((a, b) => b.stargazerCount - a.stargazerCount || new Date(b.pushedAt) - new Date(a.pushedAt)).slice(0, 4);
  const W = 1280, H = 560, cw = 568, ch = 200;
  const cards = top.map((repo, i) => {
    const x = 56 + (i % 2) * (cw + 32), y = 96 + Math.floor(i / 2) * (ch + 28);
    const main = repo.languages.edges[0];
    const pct = main ? Math.round((main.size / repo.languages.totalSize) * 100) : 0;
    const col = main?.node.color || "#8FA2FF";
    const circ = 2 * Math.PI * 30;
    const desc = wrap(repo.description, 46, 2).map((l, k) => `<text x="22" y="${92 + k * 20}" font-family="${MONO}" font-size="14" fill="#B7BEE0">${esc(l)}</text>`).join("");
    let tx = 22;
    const tags = repo.repositoryTopics.nodes.slice(0, 3).map(({ topic }) => {
      const w = topic.name.length * 7.4 + 20, s = `<g transform="translate(${tx} 138)"><rect width="${w}" height="22" rx="11" fill="#161C3A" stroke="#2E3768"/><text x="${w / 2}" y="15" text-anchor="middle" font-family="${MONO}" font-size="11.5" fill="#A9B4F0">${esc(topic.name)}</text></g>`;
      tx += w + 8; return s;
    }).join("");
    return `<g transform="translate(${x} ${y})">
  <rect width="${cw}" height="${ch}" rx="14" fill="#0E1330" fill-opacity=".85" stroke="#2B3358"/>
  <text x="22" y="30" font-family="${MONO}" font-size="12" fill="#7E87B5">● ${esc(repo.name.toLowerCase())}</text>
  <circle cx="${cw - 24}" cy="26" r="4" fill="#4ADE80"/>
  <text x="22" y="64" font-family="${MONO}" font-size="20" font-weight="700" fill="#FFFFFF">${esc(repo.name)}</text>
  ${desc}${tags}
  <text x="22" y="184" font-family="${MONO}" font-size="12" fill="#7E87B5"><tspan fill="#FFD27A">★</tspan> ${repo.stargazerCount}   ${ago(repo.pushedAt)}</text>
  <g transform="translate(${cw - 70} 96)">
    <circle r="30" fill="none" stroke="#1E2650" stroke-width="7"/>
    <circle r="30" fill="none" stroke="${col}" stroke-width="7" stroke-linecap="round" stroke-dasharray="${((circ * pct) / 100).toFixed(1)} ${circ.toFixed(1)}" transform="rotate(-90)"/>
    <text y="5" text-anchor="middle" font-family="${MONO}" font-size="14" font-weight="700" fill="#FFFFFF">${pct}%</text>
    <text y="54" text-anchor="middle" font-family="${MONO}" font-size="11" fill="#8E97C7">${esc(main?.node.name || "")}</text>
  </g>
</g>`;
  }).join("\n");
  return frame(W, H, `<text x="56" y="58" font-family="${MONO}" font-size="13" letter-spacing="3" fill="#8FA2FF">PROJETS.LOG</text>
<text x="250" y="58" font-family="${MONO}" font-size="13" fill="#7E87B5">./projets.sh --tous</text>
<text x="${W - 56}" y="58" text-anchor="end" font-family="${MONO}" font-size="13" fill="#7E87B5">${repos.length} projets</text>
<line x1="56" y1="74" x2="${W - 56}" y2="74" stroke="#2B3358"/>
${cards}`);
}

// ---------- 3. Pile de langages ----------
function languages() {
  const rows = langList.slice(0, 6);
  const W = 1280, H = 150 + rows.length * 44;
  const body = rows.map((l, i) => {
    const y = 140 + i * 44, p = (l.size / langTotal) * 100;
    return `<circle cx="64" cy="${y - 5}" r="6" fill="${l.color}"/>
<text x="82" y="${y}" font-family="${SANS}" font-size="17" font-weight="600" fill="#E6E9FF">${esc(l.name)}</text>
<text x="330" y="${y}" text-anchor="end" font-family="${MONO}" font-size="15" fill="${l.color}">${p.toFixed(0)}%</text>
<rect x="360" y="${y - 12}" width="${W - 416}" height="10" rx="5" fill="#1A2046"/>
<rect x="360" y="${y - 12}" width="${Math.max(8, ((W - 416) * p) / 100).toFixed(1)}" height="10" rx="5" fill="${l.color}"/>`;
  }).join("\n");
  return frame(W, H, `<text x="56" y="66" font-family="${SANS}" font-size="30" font-weight="700" fill="#FFFFFF">Pile de langages</text>
<text x="56" y="94" font-family="${SANS}" font-size="15" font-weight="600" fill="#A9B4F0">Pondérée par le code des dépôts publics</text>
<text x="${W - 56}" y="66" text-anchor="end" font-family="${MONO}" font-size="15" fill="#8FA2FF">&gt; stack.scan <tspan>_<animate attributeName="opacity" values="1;0;1" dur="1.1s" repeatCount="indefinite"/></tspan></text>
${body}`);
}

// ---------- 4. Transmission ----------
function transmission() {
  const W = 1280, H = 140;
  return frame(W, H, `<g transform="translate(${W / 2 - 120} 40)">
  <rect width="240" height="60" rx="30" fill="#0E1330" stroke="#3A4380"/>
  <circle cx="34" cy="30" r="17" fill="#FFFFFF"/>
  <path transform="translate(22 18) scale(1.5)" fill="#0E1330" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/>
  <text x="64" y="25" font-family="${MONO}" font-size="12" fill="#8E97C7">GitHub</text>
  <text x="64" y="45" font-family="${SANS}" font-size="17" font-weight="700" fill="#FFFFFF">@${esc(LOGIN)}</text>
</g>`);
}

mkdirSync("assets", { recursive: true });
writeFileSync("assets/galaxy.svg", galaxy());
writeFileSync("assets/brightest.svg", brightest());
writeFileSync("assets/languages.svg", languages());
writeFileSync("assets/transmission.svg", transmission());

const P = `https://github.com/${LOGIN}`;
writeFileSync("README.md", `<h1 align="center">${LOGIN}</h1>

<p align="center">Applis libres, privées et hors ligne · Android, Windows, Raspberry Pi</p>

---

<p align="center"><img src="assets/galaxy.svg" alt="Galaxie de dépôts : chaque astre est un dépôt public" width="100%"></p>

<p align="center"><b>${repos.length}</b> dépôts publics, <b>${fr(stars)}</b> étoiles, <b>${fr(cal.totalContributions)}</b> contributions sur les 12 derniers mois, une série record de <b>${streak}</b> jours et <b>${fr(user.followers.totalCount)}</b> abonnés.</p>

## Étoiles les plus brillantes

<p align="center"><a href="${P}?tab=repositories"><img src="assets/brightest.svg" alt="Les quatre dépôts les plus étoilés" width="100%"></a></p>

## Éléments

<p align="center"><img src="assets/languages.svg" alt="Pile de langages des dépôts publics" width="100%"></p>

## Transmission

<p align="center"><a href="${P}"><img src="assets/transmission.svg" alt="GitHub @${LOGIN}" width="100%"></a></p>

<p align="center"><sub><a href="${P}">GitHub</a> · régénéré chaque nuit</sub></p>
`);
console.log(`${repos.length} dépôts, ${stars} étoiles, ${cal.totalContributions} contributions, série ${streak} j, ${langList.length} langages`);
