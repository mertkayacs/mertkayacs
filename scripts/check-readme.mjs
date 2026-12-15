import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { loadData, renderReadme } from "./build-profile.mjs";

const readme = await readFile(new URL("../README.md", import.meta.url), "utf8");

// README.md is generated. A hand edit fails here: change scripts/profile-data.json and run npm run build.
assert.equal(readme, renderReadme(loadData()), "README.md is not the output of scripts/build-profile.mjs. Edit scripts/profile-data.json, then run npm run build.");

// Header, in the order of the project READMEs: logo, tagline, subtitle, badge row, link row, then the Now block.
const header = readme.match(
  /^<p align="center">\n  <picture>\n    <source media="\(prefers-color-scheme: dark\)" srcset="docs\/brand\/svg\/mertkaya-logo-on-dark\.svg">\n    <img src="docs\/brand\/svg\/mertkaya-logo-on-light\.svg" alt="Mert Kaya" width="260">\n  <\/picture>\n<\/p>\n\n<h1 align="center">([^<]+)<\/h1>\n\n<p align="center">\n  ([^<]+)<br>\n  <b>([^<]+)<\/b>\n<\/p>\n\n<p align="center">\n([\s\S]+?)\n<\/p>\n\n<p align="center">\n([\s\S]+?)\n<\/p>\n\n## Now\n/,
);
assert.ok(header, "Header blocks are missing or out of order: logo, tagline, subtitle, badge row, link row, then the Now block.");
const [, tagline, role, lab, badgeRow, linkRow] = header;
assert.ok([1, 2].includes(tagline.match(/[.!?](?= |$)/g)?.length), "The tagline must be one or two short sentences.");
assert.match(role, /Enocta/, "The subtitle must name the role at Enocta.");
assert.equal(lab, "Founder of Eschatia Labs, an independent, non-profit, international open-source AI research lab based in Türkiye.", "The subtitle must describe Eschatia Labs in its fixed words.");

// Now: the localdive launch block under the header, banner first, then the product lines and its two links.
const now = readme.match(
  /## Now\n\n<p align="center">\n  <a href="https:\/\/github\.com\/EschatiaLabs\/localdive"><img alt="[^"]+" src="[^"]+" width="\d+"><\/a>\n<\/p>\n\n<p align="center">\n  Open source alternative to OpenAI Skydive: talk to your computer and it listens, answers and does the task on Mac, Windows and Linux\.\n<\/p>\n\n<p align="center">\n  Start it once\. It stays running in the background and keeps listening, like Skydive\. Mute it any time\. A tray or menu bar icon opens the bar, and localdive can start at login\.\n<\/p>\n\n<p align="center">\n  <a href="https:\/\/github\.com\/EschatiaLabs\/localdive"><img alt="localdive source on GitHub" src="https:\/\/img\.shields\.io\/badge\/Source-1E2A38\?style=flat-square&logo=github&logoColor=white"><\/a>\n  <a href="https:\/\/localdive\.mertkayacs\.com\/\?utm_source=github&utm_medium=readme&utm_campaign=mertkayacs-repo&utm_content=localdive-now-site-badge"><img alt="localdive website" src="https:\/\/img\.shields\.io\/badge\/Website-1E2A38\?style=flat-square"><\/a>\n<\/p>\n\n## Models\n/,
);
assert.ok(now, "The Now block (localdive banner, product lines, source and site links) is missing or changed.");
assert.equal(now?.[0].match(/style=flat-square/g)?.length, 2, "The Now block needs two flat-square badges.");


const badges = badgeRow.split("\n");
assert.ok(badges.length >= 4 && badges.length <= 8, "The badge row needs 4 to 8 badges.");
for (const badge of badges) {
  assert.match(badge, /^  <a href="https:\/\/[^"]+"><img alt="[^"]+" src="https:\/\/img\.shields\.io\/[^"]*style=flat-square[^"]*"><\/a>$/, `Badge is not a linked flat-square Shields badge: ${badge}`);
}
assert.deepEqual(
  badges.slice(-3),
  [
    '  <a href="https://github.com/EschatiaLabs"><img alt="GitHub stars across the mertkayacs and EschatiaLabs repositories" src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fmertkayacs%2Fmertkayacs%2Fdata%2Ftotals.json&query=%24.totalStars&label=stars%2C%20mertkayacs%20%2B%20EschatiaLabs&style=flat-square&logo=github&color=8A6D3B"></a>',
    '  <a href="https://huggingface.co/eschatialabs"><img alt="Model downloads across Hugging Face, community quantizations, Ollama, Docker Hub, ModelScope, Kaggle and LM Studio" src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fmertkayacs%2Fmertkayacs%2Fdata%2Ftotals.json&query=%24.summary.models.downloads&label=model%20downloads&style=flat-square&color=8A6D3B"></a>',
    '  <a href="https://www.npmjs.com/~mkcsai"><img alt="Program downloads across npm, PyPI and GitHub releases" src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fmertkayacs%2Fmertkayacs%2Fdata%2Ftotals.json&query=%24.summary.programs.downloads&label=program%20downloads&style=flat-square&color=8A6D3B"></a>',
  ],
  "The combined GitHub stars, model downloads and program downloads badges changed.",
);
const links = [...linkRow.matchAll(/^  <a href="([^"]+)"><img alt="([^"]+)" src="https:\/\/img\.shields\.io\/badge\/[^"]*\?style=for-the-badge&logo=([^&]+)&logoColor=white"><\/a>$/gm)];
assert.deepEqual(
  links.map((link) => link.slice(1, 3)),
  [
    ["https://mertkayacs.com/?utm_source=github&utm_medium=readme&utm_campaign=mertkayacs-repo&utm_content=website-badge", "Mert Kaya's website"],
    ["https://eschatialabs.com/?utm_source=github&utm_medium=readme&utm_campaign=mertkayacs-repo&utm_content=lab-badge", "Eschatia Labs website"],
    ["https://scholar.google.com/citations?user=mVC2KhUAAAAJ", "Mert Kaya on Google Scholar"],
    ["https://github.com/mertkayacs", "Mert Kaya on GitHub"],
    ["https://huggingface.co/mertkayacs", "Mert Kaya on Hugging Face"],
    ["https://huggingface.co/eschatialabs", "Eschatia Labs on Hugging Face"],
    ["https://ollama.com/mertkayacs", "Mert Kaya on Ollama"],
    ["https://lmstudio.ai/mertkayaai", "Mert Kaya on LM Studio"],
    ["https://hub.docker.com/u/mertkayacs", "Mert Kaya on Docker Hub"],
    ["https://www.modelscope.ai/profile/mertkayaai", "Mert Kaya on ModelScope"],
    ["https://www.kaggle.com/mertilovski", "Mert Kaya on Kaggle"],
    ["https://www.linkedin.com/in/mertkayacs", "Mert Kaya on LinkedIn"],
    ["https://x.com/mertkayaai", "Mert Kaya on X"],
  ],
  "The link row must contain the thirteen site, profile and model-platform links in order.",
);
assert.deepEqual(
  [links[2][3], links[3][3], links[4][3], links[5][3], links[6][3], links[8][3], links[11][3], links[12][3]],
  ["googlescholar", "github", "huggingface", "huggingface", "ollama", "docker", "linkedin", "x"],
  "Link badges with Simple Icons changed.",
);
for (const index of [0, 1, 7, 9, 10]) {
  assert.match(links[index][3], /^data%3Aimage%2Fsvg%2Bxml%3Bbase64%2C/, `Link ${index + 1} needs an embedded SVG icon.`);
}
assert.equal(new Set(links.map((link) => link[1])).size, links.length, "The link row contains a duplicate destination.");

// Every link to Mert's own sites carries the README UTM tags.
const ownLinks = [...readme.matchAll(/(?:href="|\]\()(https:\/\/(?:[\w-]+\.)*(?:mertkayacs|eschatialabs)\.com[^")\s]*)/g)].map((match) => match[1]);
assert.ok(ownLinks.length >= 4, "Links to mertkayacs.com and eschatialabs.com are missing.");
for (const link of ownLinks) {
  assert.match(link, /\?utm_source=github&utm_medium=readme&utm_campaign=mertkayacs-repo&utm_content=[\w-]+$/, `Link to an own site without UTM tags: ${link}`);
}

// Models: four two-card rows between the header and Projects; every card has all known platform links.
const modelGrid = readme.match(/## Models\n\n<table>\n([\s\S]+?)\n<\/table>\n\n## Projects\n/);
assert.ok(modelGrid, "The model grid is missing or is not immediately before Projects.");
assert.equal(modelGrid[1].match(/<tr>/g)?.length, 4, "The model grid needs four rows.");
const modelCards = [...modelGrid[1].matchAll(/    <td width="50%" valign="top">\n([\s\S]+?)\n    <\/td>/g)].map((match) => match[1]);
const models = [
  ["Deixis-0.8B", "Deixis-0.8B", "deixis-0.8b"],
  ["Deixis-4B", "Deixis-4B", "deixis-4b"],
  ["Deixis-0.8B-Games", "Deixis-0.8B-Games", "deixis-0.8b-games"],
  ["Deixis-4B-Games", "Deixis-4B-Games", "deixis-4b-games"],
  ["Tholos-2B", "Tholos-2B", "tholos-2b", "https://www.kaggle.com/models/mertilovski/tholos-2b"],
  ["Deem-4B", "Deem-4B", "deem-4b", "https://www.kaggle.com/models/mertilovski/jevalt"],
  ["Karar-4B", "Karar-4B", "karar-4b", "https://www.kaggle.com/models/mertilovski/jevalt"],
  ["Wähler-4B", "Wahler-4B", "wahler-4b", "https://www.kaggle.com/models/mertilovski/jevalt"],
];
assert.equal(modelCards.length, models.length, "The model grid needs eight cards.");
modelCards.forEach((card, index) => {
  const [name, repo, slug, kaggle] = models[index];
  assert.ok(card.includes(`<p><a href="https://huggingface.co/eschatialabs/${repo}"><b>${name}</b></a>:`), `${name}: linked model name missing.`);
  const sentence = card.match(/<\/a>: ([^<]+)<\/p>/)?.[1];
  assert.ok(sentence && sentence.endsWith(".") && !/\.\s/.test(sentence), `${name}: the card needs exactly one sentence.`);
  const links = [
    `https://huggingface.co/eschatialabs/${repo}`,
    `https://ollama.com/mertkayacs/${slug}`,
    `https://lmstudio.ai/mertkayaai/${slug}`,
    `https://hub.docker.com/r/mertkayacs/${slug}`,
    `https://www.modelscope.ai/models/mertkayaai/${repo}`,
  ];
  if (kaggle) links.push(kaggle);
  for (const link of links) {
    assert.ok(card.includes(`href="${link}"`), `${name}: platform link missing: ${link}`);
  }
  const badgeCount = kaggle ? 6 : 5;
  assert.equal(card.match(/style=flat-square/g)?.length, badgeCount, `${name}: ${badgeCount} flat-square badges required.`);
  assert.equal(card.match(/-1E2A38\?style=flat-square/g)?.length, badgeCount, `${name}: every platform badge must use navy.`);
  if (kaggle) assert.ok(card.includes("badge/Kaggle-1E2A38?style=flat-square&logo=data%3Aimage%2Fsvg%2Bxml%3Bbase64%2C"), `${name}: square Kaggle badge icon missing.`);
});
for (const index of [0, 1, 2, 3]) {
  assert.ok(modelCards[index].includes("mertkayacs/master/docs/brand/svg/deixis-logo.svg"), `${models[index][0]}: Deixis logo missing.`);
}
assert.ok(modelCards[4].includes("tholos-logo-on-dark.svg") && modelCards[4].includes("tholos-logo-on-light.svg"), "Tholos-2B: Tholos logos missing.");
for (const index of [5, 6, 7]) {
  assert.ok(modelCards[index].includes("jevalt-logo-on-dark.svg") && modelCards[index].includes("jevalt-logo-on-light.svg"), `${models[index][0]}: JevAlt logos missing.`);
}

// Projects: the featured localdive card, then two cards per row; each regular card shows the project's logo kit from its own repo.
const grid = readme.match(/## Projects\n\n<table>\n([\s\S]+?)\n<\/table>\n\n<p align="center">\n([\s\S]+?)\n<\/p>\n\n## Contribute\n/);
assert.ok(grid, "The project grid or the platform row under it is missing.");
// Under the grid: one live badge per platform with downloads or stars, each linked to our page there.
const platformBadges = grid[2].split("\n").map((line) => line.match(/^  <a href="(https:\/\/[^"]+)"><img alt="[^"]+" src="https:\/\/img\.shields\.io\/badge\/dynamic\/json\?url=https%3A%2F%2Fraw\.githubusercontent\.com%2Fmertkayacs%2Fmertkayacs%2Fdata%2Ftotals\.json&query=[^&"]+&label=([^&"]+)&suffix=%20(?:downloads|stars)&style=flat-square&color=1E2A38&logo=[^&"]+&logoColor=white"><\/a>$/));
assert.ok(platformBadges.every(Boolean), "Every platform badge must be a linked, live flat-square badge with a logo that reads the data branch feed.");
const platformOrder = ["Hugging Face", "community quantizations", "Ollama", "Docker Hub", "ModelScope", "Kaggle", "npm", "GitHub releases", "GitHub"];
const platformLabels = platformBadges.map((match) => decodeURIComponent(match[2]));
assert.deepEqual(platformLabels, platformOrder.filter((label) => platformLabels.includes(label)), "The platform badges are out of order or unknown.");
assert.ok(platformLabels.includes("Hugging Face") && platformLabels.includes("npm") && platformLabels.includes("GitHub"), "The platform row needs at least Hugging Face, npm and GitHub stars.");
const featuredCard = grid[1].match(/^  <tr>\n    <td colspan="2" valign="top">\n([\s\S]+?)\n    <\/td>\n  <\/tr>/)?.[1];
assert.ok(featuredCard, "The featured localdive card is missing.");
assert.ok(featuredCard.includes('<img alt="localdive" src="https://raw.githubusercontent.com/mertkayacs/mertkayacs/master/docs/brand/svg/localdive-logo.svg" width="64">'), "The featured localdive logo is missing.");
assert.ok(featuredCard.includes('<p><a href="https://localdive.mertkayacs.com/?utm_source=github&utm_medium=readme&utm_campaign=mertkayacs-repo&utm_content=localdive-card"><b>localdive</b></a>: The open source alternative to OpenAI Skydive. Local models see your screen, point, click, type, listen and talk back, on Windows, macOS and Linux.</p>'), "The featured localdive text changed.");
for (const link of [
  "https://github.com/EschatiaLabs/localdive",
  "https://localdive.mertkayacs.com/?utm_source=github&utm_medium=readme&utm_campaign=mertkayacs-repo&utm_content=localdive-site-badge",
]) {
  assert.ok(featuredCard.includes(`href="${link}"`), `localdive link missing: ${link}`);
}
assert.match(
  featuredCard,
  /<a href="https:\/\/github\.com\/EschatiaLabs\/localdive"><img alt="localdive GitHub stars"[^\n]+<\/a>\n      <a href="https:\/\/github\.com\/EschatiaLabs\/localdive\/releases"><img alt="localdive downloads across all platforms"[^\n]+<\/a>\n      <a href="https:\/\/github\.com\/EschatiaLabs\/localdive"><img alt="localdive on GitHub"/,
  "The localdive stars badge must come first, followed by its downloads badge and the GitHub badge.",
);
assert.equal(featuredCard.match(/style=flat-square/g)?.length, 4, "The featured localdive card needs four flat-square badges.");
assert.equal(featuredCard.match(/-1E2A38\?style=flat-square/g)?.length, 2, "Every featured localdive platform and site badge must use navy.");
assert.ok(featuredCard.includes("&query=%24.projects.localdive.downloads&label=downloads&style=flat-square&color=1E2A38"), "The featured localdive card needs its live downloads badge.");
const cards = [...grid[1].matchAll(/    <td width="50%" valign="top">\n([\s\S]+?)\n    <\/td>/g)].map((match) => match[1]);
const projects = [
  ["Deixis", "EschatiaLabs", "main", "deixis"],
  ["reevesagents", "EschatiaLabs", "master", "reevesagents"],
  ["jevalt", "mertkayacs", "main", "jevalt"],
  ["xdfdet", "mertkayacs", "main", "xdfdet"],
  ["tholos", "mertkayacs", "main", "tholos"],
  ["ultramod", "mertkayacs", "main", "ultramod"],
  ["jevoss", "mertkayacs", "main", "jevoss"],
];
assert.equal(cards.length, projects.length, "The project grid needs seven cards.");
const projectLinks = [
  ["https://github.com/EschatiaLabs/Deixis", "https://huggingface.co/collections/eschatialabs/deixis-6b179a00cb06ec3bde1181fc", "https://huggingface.co/eschatialabs/Deixis-0.8B-GGUF", "https://ollama.com/mertkayacs/deixis-4b", "https://lmstudio.ai/mertkayaai/deixis-4b", "https://hub.docker.com/r/mertkayacs/deixis-4b", "https://www.modelscope.ai/models/mertkayaai/Deixis-4B", "https://deixisai.com"],
  ["https://www.npmjs.com/package/reevesagents"],
  ["https://huggingface.co/collections/mertkayacs/jevalt-decision-models", "https://www.kaggle.com/models/mertilovski/jevalt", "https://ollama.com/mertkayacs/deem-4b", "https://lmstudio.ai/mertkayaai/deem-4b", "https://hub.docker.com/r/mertkayacs/deem-4b", "https://www.modelscope.ai/models/mertkayaai/Deem-4B", "https://emberwick.mertkayacs.com/?utm_source=github&utm_medium=readme&utm_campaign=mertkayacs-repo&utm_content=jevalt-site-badge"],
  ["https://huggingface.co/eschatialabs/xdfdet", "https://www.kaggle.com/models/mertilovski/xdfdet"],
  ["https://huggingface.co/eschatialabs/Tholos-2B", "https://www.kaggle.com/models/mertilovski/tholos-2b", "https://ollama.com/mertkayacs/tholos-2b", "https://lmstudio.ai/mertkayaai/tholos-2b", "https://hub.docker.com/r/mertkayacs/tholos-2b", "https://www.modelscope.ai/models/mertkayaai/Tholos-2B"],
  ["https://www.npmjs.com/package/ultramod"],
  [],
];
cards.forEach((card, index) => {
  const [name, owner, branch, slug] = projects[index];
  if (name === "Deixis") {
    assert.ok(card.includes('<a href="https://deixisai.com"><img alt="Deixis" src="https://raw.githubusercontent.com/mertkayacs/mertkayacs/master/docs/brand/svg/deixis-logo.svg" width="64"></a>'), "Deixis: logo missing.");
    assert.ok(card.includes('<p><a href="https://deixisai.com"><b>Deixis</b></a>: Deixis-0.8B and Deixis-4B read a screenshot and answer with a click, a box, a drag or "not found", in six languages.</p>'), "Deixis: linked title or text changed.");
    assert.match(
      card,
      /<a href="https:\/\/github\.com\/EschatiaLabs\/Deixis"><img alt="Deixis GitHub stars"[^\n]+<\/a>\n      <a href="https:\/\/huggingface\.co\/collections\/eschatialabs\/deixis-6b179a00cb06ec3bde1181fc"><img alt="Deixis downloads across all platforms" src="https:\/\/img\.shields\.io\/badge\/dynamic\/json\?/,
      "The Deixis all-platform downloads badge must follow its stars badge.",
    );
    assert.equal(card.match(/style=flat-square/g)?.length, 9, "The Deixis card needs nine flat-square badges.");
    assert.equal(card.match(/-1E2A38\?style=flat-square/g)?.length, 7, "Every Deixis platform badge must use navy.");
  } else {
    const logo = `https://raw.githubusercontent.com/${owner}/${name}/${branch}/docs/brand/svg/${slug}-logo-on-`;
    assert.ok(card.includes(`<source media="(prefers-color-scheme: dark)" srcset="${logo}dark.svg">`), `${name}: dark logo missing.`);
    assert.ok(card.includes(` src="${logo}light.svg" width="`), `${name}: light logo missing.`);
    assert.ok(card.includes(`<a href="https://github.com/${owner}/${name}">`), `${name}: logo must link to the repository.`);
  }
  const sentence = card.match(/\n      <p>(.+)<\/p>\n/)?.[1].replace(/<[^>]+>/g, "");
  assert.ok(sentence && sentence.endsWith(".") && !/\.\s/.test(sentence), `${name}: the card needs exactly one sentence.`);
  assert.ok(card.includes(`https://img.shields.io/github/stars/${owner}/${name}?style=flat-square`), `${name}: stars badge missing.`);
  for (const link of projectLinks[index]) {
    assert.ok(card.includes(`href="${link}"`), `${name}: project link missing: ${link}`);
  }
  if (index < 6) {
    assert.ok(card.includes(`&query=%24.projects.${slug}.downloads&label=downloads&style=flat-square&color=1E2A38`), `${name}: live all-platform downloads badge missing.`);
  }
});
assert.match(cards[2], /Emberwick/, "The JevAlt card must say that Emberwick runs on it.");

const contribute = readme.match(/\n## Contribute\n\n([\s\S]+?)\n\n## About\n/);
assert.equal(
  contribute?.[1],
  "Issues and pull requests are welcome in all of these projects. To find a place to start, search for [good first issues](https://github.com/search?q=user%3Amertkayacs+org%3AEschatiaLabs+label%3A%22good+first+issue%22+state%3Aopen+is%3Aissue&type=issues) or [help wanted](https://github.com/search?q=user%3Amertkayacs+org%3AEschatiaLabs+label%3A%22help+wanted%22+state%3Aopen+is%3Aissue&type=issues) across my repositories. Each repository has a CONTRIBUTING.md with the setup and the checks a pull request has to pass. Also from me: [postkitty](https://github.com/mertkayacs/postkitty), a Hermes Agent plugin that prepares one draft, photo or video for eight platforms.",
  "The Contribute section changed.",
);

// Career, education and stack sit in closed details with bold summaries, as do the open-source groups and the activity cards.
const about = readme.match(/\n## About\n\n([\s\S]+?)\n\n## Open source Contributions of mine\n/);
assert.ok(about, "The About section is missing or out of order.");
assert.deepEqual([...about[1].matchAll(/^<details>\n<summary><b>(.+)<\/b><\/summary>$/gm)].map((match) => match[1]), ["Career", "Education and research", "Stack"], "About details changed.");
assert.ok(!/<details open/.test(readme), "Every details element starts closed.");

assert.ok(
  readme.includes("[Augmentation and Cutout in Deepfake Detection: A Comparative Study of Accuracy, Calibration, and Attention](https://ieeexplore.ieee.org/document/11745298), with Venera Adanova. Presented at UBMK 2026 in Istanbul and published in IEEE Xplore."),
  "The UBMK 2026 paper line must link IEEE Xplore and say it is published there.",
);
assert.ok(!/to appear|will appear|accepted at|in press/i.test(readme), "Old paper status wording is back.");

const openSource = readme.match(/## Open source Contributions of mine\n\n([\s\S]+?)\nThe full list is on \[mertkayacs\.com\/open-source\]\(https:\/\/mertkayacs\.com\/open-source\/\?[^)]+\)\.\n/);

assert.ok(openSource, "README open-source block is missing.");
const groups = [...openSource[1].matchAll(/^<details>\n<summary><b>(.+)<\/b><\/summary>\n\n([\s\S]+?)\n\n<\/details>$/gm)];
assert.deepEqual(
  groups.map((match) => match[1]),
  ["Used by millions", "Widely used developer tools", "Smaller projects"],
  "Contribution group headings changed.",
);
assert.deepEqual(
  groups.map((match) => match[2].split("\n").filter((line) => line.startsWith("- <a ")).length),
  [15, 22, 6],
  "Contributions moved between groups.",
);

const lines = openSource[1].split("\n").filter((line) => line.startsWith("- <a "));
const expectedLabels = [
  "Bug fixes", "Official plugin and bug fixes", "Bug fix and tests", "Bug fixes", "Bug fix", "Bug fixes", "Bug fix",
  "Bug report", "Bug fix", "Bug report", "Bug fix", "Bug fixes", "Bug fixes", "Bug fix",
  "Bug fixes", "Bug fixes", "Bug fixes", "Bug fix", "Bug fixes", "Bug fix", "Bug fix",
  "Bug fix", "Bug fix", "Bug fixes", "Bug fix", "Bug fix", "Bug fixes", "Bug fix",
  "Bug fix", "Bug fix", "New feature", "Bug fixes", "Bug fixes", "Bug fix", "Bug fix",
  "Bug fix", "Bug fix", "Bug fix", "Bug fixes", "Bug fix", "Bug report", "Bug fixes",
  "Bug fixes",
];

assert.equal(lines.length, expectedLabels.length, "Contribution count changed.");

const rows = lines.map((line, index) => {
  const fields = line.slice(2).split(" · ");
  assert.equal(fields.length, 4, `Contribution ${index + 1} does not use the compact four-field form.`);

  const [link, state, label, tail] = fields;
  const linkedName = link.match(/^<a href="([^"]+)">(.+) <b>(.+)<\/b><\/a>$/);
  assert.ok(linkedName, `Contribution ${index + 1} changed its linked-name markup.`);
  assert.ok(linkedName[2].includes("<img "), `Contribution ${index + 1} is missing its logo.`);

  const evidenceAt = tail.lastIndexOf(" ([");
  const about = evidenceAt >= 0 ? tail.slice(0, evidenceAt) : tail;
  const evidence = evidenceAt >= 0 ? tail.slice(evidenceAt + 1) : "";
  assert.ok(about.endsWith("."), `Contribution ${index + 1} about sentence is incomplete.`);
  assert.equal(label, expectedLabels[index], `Contribution ${index + 1} has the wrong kind label.`);

  return {
    name: linkedName[3],
    href: linkedName[1],
    logo: linkedName[2],
    state,
    label,
    about,
    evidence,
  };
});

const hash = (values) => createHash("sha256").update(JSON.stringify(values)).digest("hex");
const contracts = {
  name: "c188f08fb1a651b06ee184901188dac4fdd652ed01f939746a0e66b7ba80fb60",
  href: "7a83050d50d234db0f5b94b7fa8b2f11e24897b3a79295c41c3fd92523f785b7",
  logo: "d806cba0d09a774bee6de53cc9a8fbbc4117cbaf469cfef2a14b18a9d3348dd4",
  state: "2f2f7ce9b8842b15e7e896a9c90b7152be3bf3f04ae54cb813901421bf1c89a5",
  about: "b7c8f55910352909797c9ccb78df1e6da0f4155ecfdcaad372a60b840d060921",
  evidence: "0125d9167aa72fd3bdadfa6388c3c376a7eb9c76e4ae0f06b5b8df179e18b6c3",
};

for (const [field, expected] of Object.entries(contracts)) {
  assert.equal(hash(rows.map((row) => row[field])), expected, `Contribution ${field} contract changed.`);
}

// Activity: the generated cards from the cards branch, then the views badge as the last line.
const activity = readme.match(/\n## Activity\n\n<details>\n<summary><b>[^<]+<\/b><\/summary>\n\n([\s\S]+?)\n\n<\/details>\n\n/);
assert.ok(activity, "The Activity section is missing.");
for (const card of ["contrib", "stats", "languages"]) {
  for (const theme of ["light", "dark"]) {
    assert.ok(activity[1].includes(`https://raw.githubusercontent.com/mertkayacs/mertkayacs/cards/${card}-${theme}.svg`), `Activity card ${card}-${theme} is missing.`);
  }
}
assert.match(
  readme.trimEnd().split("\n").at(-1),
  /^\[!\[views\]\(https:\/\/hits\.sh\/github\.com\/mertkayacs\.svg\?view=today-total&style=flat-square&label=views&color=[0-9A-F]{6}&labelColor=[0-9A-F]{6}\)\]\(https:\/\/mertkayacs\.com\/\?utm_source=github&utm_medium=readme&utm_campaign=mertkayacs-repo&utm_content=views-badge\)$/,
  "The hits.sh views badge must be the last line.",
);

// Every live figure reads the feed on this repository's data branch; the private totals repository is never named.
assert.ok(!/reach.?totals/i.test(readme), "The README names or links the private totals repository.");
assert.ok(
  [...readme.matchAll(/img\.shields\.io\/badge\/dynamic\/json\?url=([^&"]+)/g)].every((match) => match[1] === "https%3A%2F%2Fraw.githubusercontent.com%2Fmertkayacs%2Fmertkayacs%2Fdata%2Ftotals.json"),
  "A live badge reads a feed other than the data branch.",
);

// Writing and image rules: no em or en dashes, no emoji, no photos of Mert.
assert.ok(!/[–—]/.test(readme), "Em or en dash found.");
assert.ok(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}]/u.test(readme), "Emoji found.");
assert.ok(!/avatars\.githubusercontent\.com|gravatar\.com/i.test(readme), "A profile photo is linked.");

console.log("README contract: generated from profile-data.json; header link row, localdive Now block, platform row, 7 project cards, closed details, paper line, activity cards and views badge in place; 43 contribution lines (15, 22, 6); order, states, labels, about sentences, logos, links and evidence match.");
