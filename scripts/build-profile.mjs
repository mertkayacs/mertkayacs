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
// The totals feed, published on this repository's data branch. Live badges always read it,
// whatever TOTALS_URL the build used.
const TOTALS_FEED = "https://raw.githubusercontent.com/mertkayacs/mertkayacs/data/totals.json";
const TOTALS_URL = process.env.TOTALS_URL ?? TOTALS_FEED;
const totalsPath = join(root, "scripts/totals.json");
// Links to these sites (and their subdomains) carry the README UTM tags.
const OWN_SITES = ["mertkayacs.com", "eschatialabs.com", "reevesagents.com", "localdive.info"];

export function loadData() {
  return JSON.parse(readFileSync(join(root, "scripts/profile-data.json"), "utf8"));
}

function isPositiveCount(value) {
  return Number.isFinite(value) && value > 0;
}

function validTotals(value) {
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

function loadTotalsSnapshot() {
  try {
    const snapshot = JSON.parse(readFileSync(totalsPath, "utf8"));
    return validTotals(snapshot) ? snapshot : null;
  } catch {
    return null;
  }
}

async function resolveTotals() {
  const snapshot = loadTotalsSnapshot();
  try {
    const response = await fetch(TOTALS_URL, { signal: AbortSignal.timeout(10_000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const fetched = await response.json();
    if (!validTotals(fetched)) {
      console.log("totals: using committed snapshot because the fetched feed is invalid");
      return snapshot;
    }
    if (snapshot && fetched.summary.downloads < snapshot.summary.downloads) {
      console.log("totals: using committed snapshot because fetched downloads are lower");
      return snapshot;
    }
    writeFileSync(totalsPath, `${JSON.stringify(fetched, null, 2)}\n`);
    console.log("totals: using the published feed");
    return fetched;
  } catch {
    console.log("totals: using committed snapshot because the feed fetch failed");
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
  <b>${escapeText(r.subtitle.highlight)}</b><br>
  ${escapeText(r.subtitle.lead)}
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
  const repoUrl = `https://github.com/${model.github}`;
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
  return {
    logo: `<a href="${repoUrl}">${logo}</a>`,
    body: `<p><a href="${repoUrl}"><b>${escapeText(model.name)}</b></a>: ${escapeText(model.text)}</p>
${badges.join("\n")}`,
  };
}

function modelCardHtml(model, r) {
  const card = modelCard(model, r);
  return `    <td width="50%" valign="top">
      ${card.logo}
      ${card.body}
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
// live download badge read from the feed and linked to the project's main download page,
// where the project has downloads.
function projectDownloadsBadge(p, r, totals) {
  const downloads = totals?.projects?.[p.downloadsProject]?.downloads;
  if (!Number.isFinite(downloads) || downloads <= 0) return null;
  const query = encodeURIComponent(`$.projects.${p.downloadsProject}.downloads`);
  const src = `https://img.shields.io/badge/dynamic/json?url=${encodeURIComponent(TOTALS_FEED)}&query=${query}&label=downloads&style=flat-square&color=${hex(r.colors.accent)}`;
  return `      ${linkedImage(p.downloadsLink, `${p.name} downloads across all platforms`, src)}`;
}

function projectCard(p, r, campaign, totals) {
  const owner = p.owner ?? OWNER;
  const repoUrl = `https://github.com/${owner}/${p.repo}`;
  const raw = (variant) => `https://raw.githubusercontent.com/${owner}/${p.repo}/${p.branch}/docs/brand/svg/${p.slug}-logo-on-${variant}.svg`;
  const logo = typeof p.logo === "string"
    ? `<img alt="${escapeAttr(p.name)}" src="${p.logo}" width="${p.logoWidth}">`
    : picture(raw("dark"), raw("light"), p.name, p.logoWidth);
  const badges = [`      ${linkedImage(repoUrl, `${p.name} GitHub stars`, starsBadge(`${owner}/${p.repo}`, r.colors.stars))}`];
  const downloadsBadge = projectDownloadsBadge(p, r, totals);
  if (downloadsBadge) badges.push(downloadsBadge);
  for (const badge of p.badges ?? []) {
    badges.push(`      ${linkedImage(withUtm(badge.link, campaign, badge.slot ?? "readme-link"), badge.alt, staticBadge(badge, r.colors.accent))}`);
  }
  return {
    logo: `<a href="${repoUrl}">${logo}</a>`,
    body: `<p><a href="${repoUrl}"><b>${escapeText(p.name)}</b></a>: ${inlineHtml(p.text, campaign)}</p>
${badges.join("\n")}`,
  };
}

function projectCardHtml(p, r, campaign, totals) {
  const card = projectCard(p, r, campaign, totals);
  return `    <td width="50%" valign="top">
      ${card.logo}
      ${card.body}
    </td>`;
}

// Models and projects share one section, laid out as a few grouped blocks of plain markdown:
// a bold group line with the group logo, then the project line with its badges, then one line
// per model with its platforms as inline links. Single-column blocks stay readable on phones.
function projectLogoTag(p, width) {
  const owner = p.owner ?? OWNER;
  if (typeof p.logo === "string") return '<img alt="' + escapeAttr(p.name) + '" src="' + p.logo + '" width="' + width + '">';
  const raw = (variant) => 'https://raw.githubusercontent.com/' + owner + '/' + p.repo + '/' + p.branch + '/docs/brand/svg/' + p.slug + '-logo-on-' + variant + '.svg';
  return picture(raw("dark"), raw("light"), p.name, width);
}

let featuredRef = null;

function projectBadges(p, r, campaign, totals) {
  if (p === featuredRef) {
    const badges = [];
    for (const badge of p.badges) {
      const src = badge.stars ? starsBadge(badge.stars, r.colors.stars) : staticBadge(badge, r.colors.accent);
      badges.push(linkedImage(withUtm(badge.link, campaign, badge.slot ?? "readme-link"), badge.alt, src));
      if (badge.stars) {
        const extra = projectDownloadsBadge(p, r, totals);
        if (extra) badges.push(extra.trim());
      }
    }
    return badges.join("\n");
  }
  const owner = p.owner ?? OWNER;
  const badges = [linkedImage('https://github.com/' + owner + '/' + p.repo, p.name + ' GitHub stars', starsBadge(owner + '/' + p.repo, r.colors.stars))];
  const downloadsBadge = projectDownloadsBadge(p, r, totals);
  if (downloadsBadge) badges.push(downloadsBadge.trim());
  for (const badge of p.badges ?? []) {
    badges.push(linkedImage(withUtm(badge.link, campaign, badge.slot ?? "readme-link"), badge.alt, staticBadge(badge, r.colors.accent)));
  }
  return badges.join("\n");
}

function projectBlock(p, r, campaign, totals) {
  const owner = p.owner ?? OWNER;
  const owner2 = p.owner ?? OWNER;
  const logo = '<a href="https://github.com/' + owner2 + '/' + p.repo + '">' + projectLogoTag(p, 32) + '</a> ';
  const text = Array.isArray(p.text) ? inlineMarkdown(p.text, campaign) : escapeText(p.text);
  return logo + '**[' + p.name + '](https://github.com/' + owner + '/' + p.repo + ')**: ' + text + '\n\n' + projectBadges(p, r, campaign, totals);
}

const PLATFORM_NAMES = { "Hugging Face": "HF", "Docker Hub": "Docker" };

function modelLine(model) {
  const modelUrl = 'https://huggingface.co/eschatialabs/' + model.repo;
  const repoUrl = 'https://github.com/' + model.github;
  const links = [
    ["Hugging Face", modelUrl],
    ["Ollama", 'https://ollama.com/mertkayacs/' + model.slug],
    ["LM Studio", 'https://lmstudio.ai/mertkayaai/' + model.slug],
    ["Docker Hub", 'https://hub.docker.com/r/mertkayacs/' + model.slug],
    ["ModelScope", 'https://www.modelscope.ai/models/mertkayaai/' + model.repo],
  ];
  if (model.kaggle) links.push(["Kaggle", model.kaggle]);
  return '- **[' + model.name + '](' + repoUrl + ')**: ' + escapeText(model.text) + ' ' + links.map(([label, href]) => '[' + (PLATFORM_NAMES[label] ?? label) + '](' + href + ')').join(" · ");
}

const CATALOG_GROUPS = [
  { title: "Agents and tools", logo: "localdive", items: ["localdive", "ReevesAgents", "Ultra Mod"] },
  { title: "Deixis: screenshot grounding models", logo: "Deixis", items: ["Deixis", "Deixis-0.8B", "Deixis-4B", "Deixis-0.8B-Games", "Deixis-4B-Games"] },
  { title: "JevAlt: decision models and evaluation", logo: "JevAlt", items: ["JevAlt", "Deem-4B", "Karar-4B", "Wähler-4B", "JevOss"] },
  { title: "Safety and research", logo: "xdfdet", items: ["xdfdet", "Tholos", "Tholos-2B"] },
];

function catalogGrid(r, campaign, totals) {
  featuredRef = r.projects.featured;
  const projects = new Map([r.projects.featured, ...r.projects.items].map((p) => [p.name, p]));
  const models = new Map(r.models.map((m) => [m.name, m]));
  const blocks = CATALOG_GROUPS.map((group) => {
    const lines = ['### ' + group.title, ""];
    const modelLines = [];
    for (const name of group.items) {
      if (projects.has(name)) {
        if (modelLines.length) { lines.push(modelLines.join("\n"), ""); modelLines.length = 0; }
        lines.push(projectBlock(projects.get(name), r, campaign, totals), "");
      } else {
        modelLines.push(modelLine(models.get(name)));
      }
    }
    if (modelLines.length) lines.push(modelLines.join("\n"), "");
    return lines.join("\n").trimEnd();
  });
  const placed = new Set(CATALOG_GROUPS.flatMap((g) => g.items));
  const missing = [...projects.keys(), ...models.keys()].filter((n) => !placed.has(n));
  if (missing.length) throw new Error("Models and projects not placed in a group: " + missing.join(", "));
  const platforms = platformRow(r, totals);
  return blocks.join("\n\n") + (platforms ? "\n\n" + platforms : "");
}

function featuredProjectCard(p, r, campaign, totals) {
  const owner = p.owner ?? OWNER;
  const repoUrl = `https://github.com/${owner}/${p.repo}`;
  const badges = [];
  for (const badge of p.badges) {
    const src = badge.stars ? starsBadge(badge.stars, r.colors.stars) : staticBadge(badge, r.colors.accent);
    badges.push(`      ${linkedImage(withUtm(badge.link, campaign, badge.slot ?? "readme-link"), badge.alt, src)}`);
    if (badge.stars) {
      const downloadsBadge = projectDownloadsBadge(p, r, totals);
      if (downloadsBadge) badges.push(downloadsBadge);
    }
  }
  const logo = p.logo ? `      <a href="${repoUrl}"><img alt="${escapeAttr(p.name)}" src="${p.logo}" width="${p.logoWidth}"></a>\n` : "";
  return `  <tr>
    <td colspan="2" valign="top">
${logo}      <p><a href="${repoUrl}"><b>${escapeText(p.name)}</b></a>: ${escapeText(p.text)}</p>
${badges.join("\n")}
    </td>
  </tr>`;
}

// The downloads and stars behind the header totals: one live badge per platform that has counted
// any, each linked to our page on that platform. Which badges show is decided from the snapshot.
function platformRow(r, totals) {
  const badges = r.platforms
    .filter((platform) => {
      if (platform.message) return true;
      const count = platform.query.slice(2).split(".").reduce((value, key) => value?.[key], totals);
      return Number.isFinite(count) && count > 0;
    })
    .map((platform) => {
      const logo = badgeLogo(platform);
      const src = platform.message
        ? staticBadge(platform, r.colors.accent)
        : `https://img.shields.io/badge/dynamic/json?url=${encodeURIComponent(TOTALS_FEED)}&query=${encodeURIComponent(platform.query)}&label=${encodeURIComponent(platform.label)}&suffix=${encodeURIComponent(platform.suffix)}&style=flat-square&color=${hex(r.colors.accent)}${logo ? `&logo=${logo}&logoColor=white` : ""}`;
      return `  ${linkedImage(platform.link, platform.alt, src)}`;
    });
  return badges.length ? `<p align="center">\n${badges.join("\n")}\n</p>` : "";
}

function projectGrid(r, campaign, totals) {
  const rows = [featuredProjectCard(r.projects.featured, r, campaign, totals)];
  for (let i = 0; i < r.projects.items.length; i += 2) {
    const cards = r.projects.items.slice(i, i + 2).map((p) => projectCard(p, r, campaign, totals));
    rows.push(`  <tr>\n${cards.join("\n")}\n  </tr>`);
  }
  const platforms = platformRow(r, totals);
  return `<table>\n${rows.join("\n")}\n</table>${platforms ? `\n\n${platforms}` : ""}`;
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

export function renderReadme(data, totals = loadTotalsSnapshot()) {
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

> Want to support us? For sponsorship inquiries: **[founders@eschatialabs.com](mailto:founders@eschatialabs.com?subject=Sponsorship%20inquiry%3A%20Mert%20Kaya%20open%20source)**. We also accept GPU sponsorships.

${nowBlock(r, campaign)}

## Models and projects

${catalogGrid(r, campaign, totals)}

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

---

<sub>Like this project? [Become a sponsor](mailto:founders@eschatialabs.com?subject=Sponsorship%20inquiry%3A%20Mert%20Kaya%20open%20source) and see your company or product here.</sub>

${viewsBadge(r, campaign)}
`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const totals = await resolveTotals();
  writeFileSync(join(root, "README.md"), renderReadme(loadData(), totals));
  console.log("wrote README.md");
}
