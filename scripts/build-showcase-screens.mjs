// Saves the real Cadence screens as static HTML for the showcase site in
// docs/. Run it against a LOCAL server signed in as the made-up demo
// account (see `seed:demo`), never against real data:
//
//   node scripts/build-showcase-screens.mjs http://localhost:3000 "<cookie header>"
//
// Each page is fetched as the server renders it, scripts are removed (the
// screens are pictures you can click between, not a working app), assets are
// copied next to them, and a dark copy of the stylesheet is made so the
// showcase can switch themes.

import { copyFile, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join, basename } from "node:path";

const [base, cookie] = process.argv.slice(2);
if (!base || !cookie) {
  console.error("usage: build-showcase-screens.mjs <baseUrl> <cookie header>");
  process.exit(1);
}
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(base)) {
  console.error("Only a local server, so no real data ends up in the showcase.");
  process.exit(1);
}

const out = new URL("../docs/screens/", import.meta.url).pathname;
const assets = join(out, "assets");
await rm(out, { recursive: true, force: true });
await mkdir(assets, { recursive: true });

const get = async (path, withCookie = true) => {
  const res = await fetch(base + path, { headers: withCookie ? { cookie } : {}, redirect: "manual" });
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return res;
};

// Pick a past period day with something logged for the "log a day" screen.
const exportJson = await (await get("/api/export")).json();
const current = exportJson.cycles.at(-1);
const logDay = current.days.find((d) => d.symptoms.length && d.flow !== "none")?.date ?? current.start;

const pages = [
  { path: "/", file: "today.html" },
  { path: "/calendar", file: "calendar.html" },
  { path: `/calendar?d=${logDay}`, file: "log.html" },
  { path: "/insights", file: "insights.html" },
  { path: "/settings", file: "settings.html" },
  { path: "/settings/import", file: "import.html" },
  { path: "/login", file: "login.html", anon: true },
];

const LINKS = [
  [/^\/$/, "today.html"],
  [/^\/calendar(\?.*)?$/, "calendar.html"],
  [/^\/insights$/, "insights.html"],
  [/^\/settings#past$/, "settings.html#past"],
  [/^\/settings$/, "settings.html"],
  [/^\/settings\/import$/, "import.html"],
];

const copied = new Map();
async function copyAsset(url) {
  const clean = url.split("?")[0];
  if (copied.has(clean)) return copied.get(clean);
  // The stylesheet gets a stable name, so a cached page never points at a
  // stylesheet that a later rebuild renamed.
  const name = clean.endsWith(".css") ? "app.css" : basename(clean);
  const res = await get(clean, false);
  let body = Buffer.from(await res.arrayBuffer());
  if (name.endsWith(".css")) {
    let css = body.toString("utf8");
    for (const m of css.matchAll(/url\((\/_next\/static\/media\/[^)]+)\)/g)) {
      const font = await copyAsset(m[1]);
      css = css.replaceAll(m[1], font);
    }
    body = Buffer.from(css);
    // Dark copy: apply the dark tokens unconditionally.
    const dark = css.replace(/@media \(prefers-color-scheme:\s*dark\)/g, "@media all");
    await writeFile(join(assets, name.replace(/\.css$/, ".dark.css")), dark);
  }
  await writeFile(join(assets, name), body);
  copied.set(clean, name);
  return name;
}

// Tiny script of our own: ?theme=dark swaps in the dark stylesheet and
// carries the theme across the in-frame links.
const themeScript = `<script>(function(){var d=/[?&]theme=dark/.test(location.search);if(!d)return;document.querySelectorAll('link[rel=stylesheet]').forEach(function(l){l.href=l.href.replace(/\\.css$/,'.dark.css')});document.addEventListener('DOMContentLoaded',function(){document.querySelectorAll('a[href$=".html"],a[href*=".html#"]').forEach(function(a){var h=a.getAttribute('href');a.setAttribute('href',h.replace(/\\.html/,'.html?theme=dark'))})})})();</script>`;

for (const page of pages) {
  const res = await get(page.path, !page.anon);
  let html = await res.text();
  html = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "")
    .replace(/<link[^>]+rel="(?:preload|modulepreload)"[^>]+as="script"[^>]*\/?>/g, "")
    .replace(/<link[^>]+as="script"[^>]+rel="preload"[^>]*\/?>/g, "");
  for (const m of [...html.matchAll(/(?:href|src)="(\/(?:_next\/static\/[^"]+|icon\.svg|apple-icon\.png[^"]*))"/g)]) {
    const name = await copyAsset(m[1].replace(/&amp;/g, "&"));
    html = html.replaceAll(m[1], `assets/${name}`);
  }
  html = html.replace(/href="(\/[^"]*)"/g, (all, href) => {
    const hit = LINKS.find(([re]) => re.test(href.replace(/&amp;/g, "&")));
    return hit ? `href="${hit[1]}"` : 'href="#"';
  });
  html = html.replace(/<form([^>]*)action="[^"]*"/g, "<form$1");
  // Inside a phone frame there's no real notch inset, so stand one in, and
  // hide the scrollbars a desktop browser would draw.
  const frameStyle = `<style>@media (max-width:1023px){main{padding-top:58px!important}}html{scrollbar-width:none}::-webkit-scrollbar{display:none}</style>`;
  html = html
    .replace("<head>", `<head><meta name="robots" content="noindex">${frameStyle}`)
    .replace("</head>", `${themeScript}</head>`);
  await writeFile(join(out, page.file), html);
  console.log("saved", page.file);
}

// Stable names for the two typefaces (latin subset) so the showcase page
// itself can use them too.
const css = (await Promise.all(
  [...copied.values()].filter((f) => f.endsWith(".css")).map((f) => readFile(join(assets, f), "utf8")),
)).join("\n");
for (const m of css.matchAll(/@font-face\{font-family:([^;]+);[^}]*src:url\(([^)]+)\)[^}]*unicode-range:u\+00\?\?/g)) {
  const family = m[1].replace(/['"]/g, "").toLowerCase();
  if (family === "fraunces" || family === "inter") await copyFile(join(assets, m[2]), join(assets, `${family}.woff2`));
}
console.log(`assets: ${[...copied.values()].join(", ")}`);
