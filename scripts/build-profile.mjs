// build-profile.mjs: renders the profile README from scripts/profile-data.json in the
// header format of the project READMEs (logo, tagline, subtitle, a flat-square badge row,
// a for-the-badge link row), then a two-column project grid,
// closed details for
// career, education and stack, the open-source groups, the activity cards and the views
// badge. The stack row strips come from scripts/build-skill-tiles.mjs; this script only
// points at them. Button icons come from lucide-static, pinned in package.json at the
// README kit's version and encoded the way the kit encodes them.
// Run: npm run build (writes README.md). npm run check compares README.md with renderReadme().
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { pxWidth } from "./skill-geometry.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const OWNER = "mertkayacs";
const REACH_TOTALS_URL = process.env.REACH_TOTALS_URL
  ?? "https://raw.githubusercontent.com/EschatiaLabs/reach-totals/main/totals.json";
const REACH_TOTALS_REPO = "https://github.com/EschatiaLabs/reach-totals";
// Live badges always read the published feed, whatever REACH_TOTALS_URL the build used.
const REACH_TOTALS_FEED = "https://raw.githubusercontent.com/EschatiaLabs/reach-totals/main/totals.json";
const reachTotalsPath = join(root, "scripts/reach-totals.json");
// Links to these sites (and their subdomains) carry the README UTM tags.
const OWN_SITES = ["mertkayacs.com", "eschatialabs.com"];

export function loadData() {
  return JSON.parse(readFileSync(join(root, "scripts/profile-data.json"), "utf8"));
}

function isPositiveCount(value) {
  return Number.isFinite(value) && value > 0;
}

function validReachTotals(value) {
  const summary = value?.summary;
  const split = summary?.byPlatform;
  return /^\d{4}-\d{2}-\d{2}$/.test(summary?.asOf)
    && Number.isFinite(summary.downloads)
    && summary.downloads > 0
    && Number.isFinite(summary.stars)
    && summary.stars > 0
    && ["huggingFace", "npm", "ollama", "dockerHub", "modelScope", "kaggle"]
      .every((platform) => isPositiveCount(split?.[platform]));
}

function loadReachTotalsSnapshot() {
  try {
    const snapshot = JSON.parse(readFileSync(reachTotalsPath, "utf8"));
    return validReachTotals(snapshot) ? snapshot : null;
  } catch {
    return null;
  }
}

async function resolveReachTotals() {
  const snapshot = loadReachTotalsSnapshot();
  try {
    const response = await fetch(REACH_TOTALS_URL, { signal: AbortSignal.timeout(10_000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const fetched = await response.json();
    if (!validReachTotals(fetched)) {
      console.log("reach totals: using committed snapshot because the fetched feed is invalid");
      return snapshot;
    }
    if (snapshot && fetched.summary.downloads < snapshot.summary.downloads) {
      console.log("reach totals: using committed snapshot because fetched downloads are lower");
      return snapshot;
    }
    writeFileSync(reachTotalsPath, `${JSON.stringify(fetched, null, 2)}\n`);
    return fetched;
  } catch {
    console.log("reach totals: using committed snapshot because the feed fetch failed");
    return snapshot;
  }
}

function escapeAttr(value) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeText(value) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

// Python's urllib.parse.quote(value, safe=""), so badge URLs match the README kit's output.
function quote(value) {
  return Array.from(new TextEncoder().encode(String(value)), (byte) => {
    const char = String.fromCharCode(byte);
    return /[A-Za-z0-9_.~-]/.test(char) ? char : `%${byte.toString(16).toUpperCase().padStart(2, "0")}`;
  }).join("");
}

// Shields static-badge text: a dash is written as two dashes, an underscore as two underscores.
function shieldText(value) {
  return quote(String(value).replace(/-/g, "--").replace(/_/g, "__"));
}

function hex(color) {
  return color.replace(/^#/, "");
}

function withUtm(href, campaign, slot) {
  const url = new URL(href);
  const host = url.hostname.toLowerCase();
  if (!OWN_SITES.some((site) => host === site || host.endsWith(`.${site}`))) return href;
  const tags = [["utm_source", "github"], ["utm_medium", "readme"], ["utm_campaign", campaign], ["utm_content", slot]];
  for (const [key, value] of tags) {
    if (!url.searchParams.has(key)) url.searchParams.set(key, value);
  }
  return url.toString();
}

// A Lucide icon as a white 24 by 24 outline, base64-encoded into a data URI for Shields' logo= value.
function lucideLogo(name) {
  const source = readFileSync(join(root, "node_modules/lucide-static/icons", `${name}.svg`), "utf8");
  const children = [...source.matchAll(/<(path|circle|ellipse|line|polyline|polygon|rect)\b([^>]*?)\s*\/>/g)].map(
    ([, tag, attrs]) => `<${tag} ${[...attrs.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, key, value]) => `${key}="${value}"`).join(" ")}/>`,
  );
  if (!children.length) throw new Error(`Lucide icon ${name} has no shapes`);
  const shared = 'fill="none" stroke="#ffffff" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"';
  const body = children.length === 1 ? children[0].replace(/^<([a-z]+) /, `<$1 ${shared} `) : `<g ${shared}>${children.join("")}</g>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24">${body}</svg>`;
  return quote(`data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`);
}

// A LobeHub brand icon normalized to a white 24 by 24 SVG for Shields' logo= value.
function lobeLogo(name) {
  const source = readFileSync(join(root, "node_modules/@lobehub/icons-static-svg/icons", `${name}.svg`), "utf8");
  const svg = source
    .replace(/<title>.*?<\/title>/, "")
    .replace('height="1em"', 'height="24"')
    .replace('width="1em"', 'width="24"')
    .replaceAll("currentColor", "#ffffff");
  return quote(`data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`);
}

// The square Kaggle K stays legible at Shields' 14 pixel logo size.
function kaggleLogo() {
  const path = "M12.03 12.22 23.279 0h-6.426L5.562 12.21V0H.721v24h4.841V12.22L17.23 24h6.43L12.03 12.22z";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24"><path fill="#ffffff" d="${path}"/></svg>`;
  return quote(`data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`);
}

function badgeLogo(badge) {
  if (badge.kaggleIcon) return kaggleLogo();
  if (badge.icon) return lucideLogo(badge.icon);
  if (badge.lobeIcon) return lobeLogo(badge.lobeIcon);
  return badge.logo;
}

function staticBadge(badge, color) {
  const text = badge.message ? `${shieldText(badge.label)}-${shieldText(badge.message)}` : shieldText(badge.label);
  const logoName = badgeLogo(badge);
  const logo = logoName ? `&logo=${logoName}&logoColor=white` : "";
  return `https://img.shields.io/badge/${text}-${hex(color)}?style=flat-square${logo}`;
}

function starsBadge(path, color) {
  return `https://img.shields.io/github/stars/${path}?style=flat-square&logo=github&color=${hex(color)}`;
}

// URLs go into attributes as they are, like the README kit writes them (no quotes or spaces in them).
function linkedImage(href, alt, src) {
  return `<a href="${href}"><img alt="${escapeAttr(alt)}" src="${src}"></a>`;
}

// Inline copy: plain strings, or { link, text, slot } tokens for links.
function inlineHtml(tokens, campaign) {
  return tokens
    .map((token) => (typeof token === "string"
      ? escapeText(token)
      : `<a href="${withUtm(token.link, campaign, token.slot)}">${escapeText(token.text)}</a>`))
    .join("");
}

function inlineMarkdown(tokens, campaign) {
  return tokens
    .map((token) => (typeof token === "string" ? token : `[${token.text}](${withUtm(token.link, campaign, token.slot)})`))
    .join("");
}

function picture(darkSrc, lightSrc, alt, width) {
  return `<picture><source media="(prefers-color-scheme: dark)" srcset="${darkSrc}"><img alt="${escapeAttr(alt)}" src="${lightSrc}" width="${width}"></picture>`;
}

function header(r, campaign) {
  const badges = r.badges.map((badge) => {
    const src = badge.src ?? (badge.stars ? starsBadge(badge.stars, r.colors.stars) : staticBadge(badge, badge.color ?? r.colors.accent));
    return `  ${linkedImage(withUtm(badge.link, campaign, badge.slot ?? "readme-link"), badge.alt, src)}`;
  });
  const links = r.links.map((link) => {
    const color = hex(link.primary ? r.colors.accent : r.colors.ink);
    const logo = badgeLogo(link);
    const src = `https://img.shields.io/badge/${shieldText(link.label)}-${color}?style=for-the-badge&logo=${logo}&logoColor=white`;
    return `  ${linkedImage(withUtm(link.link, campaign, link.slot ?? "readme-link"), link.alt, src)}`;
  });
  return `<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="${r.logo.dark}">
    <img src="${r.logo.light}" alt="${escapeAttr(r.logo.alt)}" width="${r.logo.width}">
  </picture>
</p>

<h1 align="center">${escapeText(r.tagline)}</h1>

<p align="center">
  ${escapeText(r.subtitle.line)}<br>
  <b>${escapeText(r.subtitle.highlight)}</b>
</p>

<p align="center">
${badges.join("\n")}
</p>

<p align="center">
${links.join("\n")}
</p>`;
}

// The launch block under the header: banner, product lines, source and site badges.
function nowBlock(r, campaign) {
  const n = r.now;
  const badges = n.badges.map((badge) =>
    `  ${linkedImage(withUtm(badge.link, campaign, badge.slot ?? "readme-link"), badge.alt, staticBadge(badge, r.colors.accent))}`,
  );
  return `## Now

<p align="center">
  <a href="${n.banner.link}"><img alt="${escapeAttr(n.banner.alt)}" src="${n.banner.src}" width="${n.banner.width}"></a>
</p>

<p align="center">
  ${escapeText(n.line)}
</p>

<p align="center">
  ${escapeText(n.running)}
</p>

<p align="center">
${badges.join("\n")}
</p>`;
}

function modelCard(model, r) {
  const modelUrl = `https://huggingface.co/eschatialabs/${model.repo}`;
  const logo = typeof model.logo === "string"
    ? `<img alt="${escapeAttr(model.name)}" src="${model.logo}" width="${model.logoWidth}">`
    : picture(model.logo.dark, model.logo.light, model.name, model.logoWidth);
  const platforms = [
    { label: "Hugging Face", logo: "huggingface", link: modelUrl },
    { label: "Ollama", logo: "ollama", link: `https://ollama.com/mertkayacs/${model.slug}` },
    { label: "LM Studio", lobeIcon: "lmstudio", link: `https://lmstudio.ai/mertkayaai/${model.slug}` },
    { label: "Docker Hub", logo: "docker", link: `https://hub.docker.com/r/mertkayacs/${model.slug}` },
    { label: "ModelScope", lobeIcon: "modelscope", link: `https://www.modelscope.ai/models/mertkayaai/${model.repo}` },
  ];
  if (model.kaggle) platforms.push({ label: "Kaggle", kaggleIcon: true, link: model.kaggle });
  const badges = platforms.map((platform) =>
    `      ${linkedImage(platform.link, `${model.name} on ${platform.label}`, staticBadge(platform, r.colors.accent))}`,
  );
  return `    <td width="50%" valign="top">
      <a href="${modelUrl}">${logo}</a>
      <p><a href="${modelUrl}"><b>${escapeText(model.name)}</b></a>: ${escapeText(model.text)}</p>
${badges.join("\n")}
    </td>`;
}

function modelGrid(r) {
  const rows = [];
  for (let i = 0; i < r.models.length; i += 2) {
    const cards = r.models.slice(i, i + 2).map((model) => modelCard(model, r));
    rows.push(`  <tr>\n${cards.join("\n")}\n  </tr>`);
  }
  return `<table>\n${rows.join("\n")}\n</table>`;
}

// One card: the project's logo from its own repo (light and dark), one sentence, stars and a
// live download badge read from the feed, where the project has downloads.
function projectDownloadsBadge(p, r, reachTotals) {
  const downloads = reachTotals?.projects?.[p.downloadsProject]?.downloads;
  if (!Number.isFinite(downloads) || downloads <= 0) return null;
  const query = encodeURIComponent(`$.projects.${p.downloadsProject}.downloads`);
  const src = `https://img.shields.io/badge/dynamic/json?url=${encodeURIComponent(REACH_TOTALS_FEED)}&query=${query}&label=downloads&style=flat-square&color=${hex(r.colors.accent)}`;
  return `      ${linkedImage(REACH_TOTALS_REPO, `${p.name} downloads across all platforms`, src)}`;
}

function projectCard(p, r, campaign, reachTotals) {
  const owner = p.owner ?? OWNER;
  const repoUrl = `https://github.com/${owner}/${p.repo}`;
  const raw = (variant) => `https://raw.githubusercontent.com/${owner}/${p.repo}/${p.branch}/docs/brand/svg/${p.slug}-logo-on-${variant}.svg`;
  const logo = typeof p.logo === "string"
    ? `<img alt="${escapeAttr(p.name)}" src="${p.logo}" width="${p.logoWidth}">`
    : picture(raw("dark"), raw("light"), p.name, p.logoWidth);
  const badges = [`      ${linkedImage(repoUrl, `${p.name} GitHub stars`, starsBadge(`${owner}/${p.repo}`, r.colors.stars))}`];
  const downloadsBadge = projectDownloadsBadge(p, r, reachTotals);
  if (downloadsBadge) badges.push(downloadsBadge);
  for (const badge of p.badges ?? []) {
    badges.push(`      ${linkedImage(withUtm(badge.link, campaign, badge.slot ?? "readme-link"), badge.alt, staticBadge(badge, r.colors.accent))}`);
  }
  const href = withUtm(p.link ?? repoUrl, campaign, p.linkSlot ?? "readme-link");
  const text = p.link
    ? `<a href="${href}"><b>${escapeText(p.name)}</b></a>: ${inlineHtml(p.text, campaign)}`
    : inlineHtml(p.text, campaign);
  return `    <td width="50%" valign="top">
      <a href="${href}">${logo}</a>
      <p>${text}</p>
${badges.join("\n")}
    </td>`;
}

function featuredProjectCard(p, r, campaign, reachTotals) {
  const badges = [];
  for (const badge of p.badges) {
    const src = badge.stars ? starsBadge(badge.stars, r.colors.stars) : staticBadge(badge, r.colors.accent);
    badges.push(`      ${linkedImage(withUtm(badge.link, campaign, badge.slot ?? "readme-link"), badge.alt, src)}`);
    if (badge.stars) {
      const downloadsBadge = projectDownloadsBadge(p, r, reachTotals);
      if (downloadsBadge) badges.push(downloadsBadge);
    }
  }
  const href = withUtm(p.link, campaign, p.slot ?? "readme-link");
  const logo = p.logo ? `      <a href="${href}"><img alt="${escapeAttr(p.name)}" src="${p.logo}" width="${p.logoWidth}"></a>\n` : "";
  return `  <tr>
    <td colspan="2" valign="top">
${logo}      <p><a href="${href}"><b>${escapeText(p.name)}</b></a>: ${escapeText(p.text)}</p>
${badges.join("\n")}
    </td>
  </tr>`;
}

const SOURCE_NAMES = {
  huggingFace: "Hugging Face",
  community: "community quantizations",
  ollama: "Ollama",
  dockerHub: "Docker Hub",
  modelScope: "ModelScope",
  kaggle: "Kaggle",
  lmStudio: "LM Studio",
  npm: "npm",
  pypi: "PyPI",
  githubReleases: "GitHub releases",
};

// "N for models (Hugging Face, ... and LM Studio)": names only the sources that counted a download.
function downloadsPart(number, part, noun) {
  const names = Object.entries(part.byPlatform ?? {}).filter(([, count]) => count > 0).map(([key]) => SOURCE_NAMES[key] ?? key);
  const list = names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : (names[0] ?? "");
  return `${number.format(part.downloads)} for ${noun}${list ? ` (${list})` : ""}`;
}

function formatReachTotals(reachTotals) {
  if (!validReachTotals(reachTotals)) return "";
  const number = new Intl.NumberFormat("en-US");
  const date = new Date(`${reachTotals.summary.asOf}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  const { models, programs, datasets } = reachTotals.summary;
  if (![models, programs, datasets].every((part) => Number.isFinite(part?.downloads))) return "";
  const text = `${number.format(reachTotals.summary.downloads)} downloads and ${number.format(reachTotals.summary.stars)} GitHub stars, counting Mert Kaya's and Eschatia Labs' accounts: ${downloadsPart(number, models, "models")}, ${downloadsPart(number, programs, "programs")} and ${downloadsPart(number, datasets, "datasets")}. Updated ${date}.`;
  return `<p align="center"><sub><a href="${REACH_TOTALS_REPO}">${escapeText(text)}</a></sub></p>`;
}

function projectGrid(r, campaign, reachTotals) {
  const rows = [featuredProjectCard(r.projects.featured, r, campaign, reachTotals)];
  for (let i = 0; i < r.projects.items.length; i += 2) {
    const cards = r.projects.items.slice(i, i + 2).map((p) => projectCard(p, r, campaign, reachTotals));
    rows.push(`  <tr>\n${cards.join("\n")}\n  </tr>`);
  }
  const totals = formatReachTotals(reachTotals);
  return `<table>\n${rows.join("\n")}\n</table>${totals ? `\n\n${totals}` : ""}`;
}

function details(summary, body) {
  return `<details>\n<summary><b>${summary}</b></summary>\n\n${body}\n\n</details>`;
}

function skillGroupMarkdown(row) {
  const key = row.label.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const alt = row.items.map((item) => item.name).join(", ");
  return `**${row.label}**\n\n${picture(`assets/skills/rows/${key}-dark.svg`, `assets/skills/rows/${key}-light.svg`, alt, pxWidth)}`;
}

// The compact contribution line: linked logo and name, state, kind, the sentence about the
// project, then the evidence links. check-readme.mjs holds these lines to a hash contract.
function contributionLine(item) {
  const img = `<img src="assets/logos/${item.logo}" height="16" alt="" align="absmiddle">`;
  const logo = item.logoDark
    ? `<picture><source media="(prefers-color-scheme: dark)" srcset="assets/logos/${item.logoDark}">${img}</picture>`
    : img;
  const evidence = item.evidence?.length ? ` (${item.evidence.map((e) => `[${e.text}](${e.href})`).join(", ")})` : "";
  return `- <a href="${item.href}">${logo} <b>${item.name}</b></a> · ${item.state} · ${item.kind} · ${item.about}${evidence}`;
}

function activity(a) {
  const contrib = `<picture>\n  <source media="(prefers-color-scheme: dark)" srcset="${a.contrib.dark}">\n  <img alt="${escapeAttr(a.contrib.alt)}" src="${a.contrib.light}" width="${a.contrib.width}">\n</picture>`;
  const cards = a.cards
    .map((card) => `  <picture>\n    <source media="(prefers-color-scheme: dark)" srcset="${card.dark}">\n    <img alt="${escapeAttr(card.alt)}" src="${card.light}">\n  </picture>`)
    .join("\n");
  return `${contrib}\n\n<p align="center">\n${cards}\n</p>`;
}

function viewsBadge(r, campaign) {
  const query = `view=today-total&style=flat-square&label=views&color=${hex(r.colors.accent)}&labelColor=${hex(r.colors.ink)}`;
  return `[![views](https://hits.sh/github.com/${OWNER}.svg?${query})](${withUtm(r.views.link, campaign, "views-badge")})`;
}

export function renderReadme(data, reachTotals = loadReachTotalsSnapshot()) {
  const r = data.readme;
  const campaign = `${r.repo}-repo`;
  const career = r.career.map((c) => `- ${c.text}`).join("\n");
  const education = r.education.map((e) => `- **${e.title}**, ${e.text}`).join("\n");
  const stack = r.skills.rows.map(skillGroupMarkdown).join("\n\n");
  const also = r.skills.also.length ? `\n\nAlso: ${r.skills.also.join(", ")}.` : "";
  const groups = r.openSource.groups
    .map((group) => details(group.label, group.items.map(contributionLine).join("\n")))
    .join("\n\n");

  return `${header(r, campaign)}

${nowBlock(r, campaign)}

## Models

${modelGrid(r)}

## Projects

${projectGrid(r, campaign, reachTotals)}

## Contribute

${r.contribute}

## About

${details("Career", career)}

${details("Education and research", education)}

${details("Stack", `${stack}${also}`)}

## Open source Contributions of mine

${groups}

${inlineMarkdown(r.openSource.more, campaign)}

## Activity

${details(r.activity.summary, activity(r.activity))}

${viewsBadge(r, campaign)}
`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const reachTotals = await resolveReachTotals();
  writeFileSync(join(root, "README.md"), renderReadme(loadData(), reachTotals));
  console.log("wrote README.md");
}
