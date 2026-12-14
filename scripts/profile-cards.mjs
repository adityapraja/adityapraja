#!/usr/bin/env node
/**
 * Generates sharp-cornered System Interface SVGs for:
 *  - Terminal "whoami" About Panel (assets/about-{dark,light}.svg)
 *  - Tech Stack Matrix (assets/stack-{dark,light}.svg)
 *  - Featured Project Cards (assets/project-{slug}-{dark,light}.svg)
 *  - Social Action Boxes (assets/social-{name}-{dark,light}.svg)
 */

import fs from "node:fs";
import path from "node:path";
import { SYS_THEMES, escapeXml, sharedFontCss, renderHudHeader, renderCornerBrackets } from "./ui-theme.mjs";

const ICON_PATHS = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), "scripts", "stack-icons.json"), "utf8")
);

const STACK_DOMAINS = [
  {
    code: "01",
    domain: "LANGUAGE",
    accent: "primary",
    x: 24,
    y: 46,
    w: 274,
    h: 96,
    items: [
      { slug: "javascript", name: "JavaScript", dark: "#F7DF1E", light: "#CA8A04" },
      { slug: "typescript", name: "TypeScript", dark: "#3178C6", light: "#2563EB" },
      { slug: "python", name: "Python", dark: "#3776AB", light: "#2563EB" },
    ],
  },
  {
    code: "02",
    domain: "FRONTEND",
    accent: "secondary",
    x: 312,
    y: 46,
    w: 275,
    h: 96,
    items: [
      { slug: "react", name: "React", dark: "#61DAFB", light: "#0284C7" },
      { slug: "nextdotjs", name: "Next.js", dark: "#FFFFFF", light: "#18181B" },
      { slug: "html5", name: "HTML5", dark: "#E34F26", light: "#EA580C" },
      { slug: "css", name: "CSS3", dark: "#A855F7", light: "#7E22CE" },
    ],
  },
  {
    code: "03",
    domain: "BACKEND",
    accent: "primary",
    x: 601,
    y: 46,
    w: 275,
    h: 96,
    items: [
      { slug: "nodedotjs", name: "Node.js", dark: "#5FA04E", light: "#15803D" },
      { slug: "express", name: "Express", dark: "#FFFFFF", light: "#18181B" },
    ],
  },
  {
    code: "04",
    domain: "DATABASES",
    accent: "secondary",
    x: 24,
    y: 154,
    w: 419,
    h: 96,
    items: [
      { slug: "mongodb", name: "MongoDB", dark: "#47A248", light: "#15803D" },
      { slug: "postgresql", name: "PostgreSQL", dark: "#60A5FA", light: "#1D4ED8" },
    ],
  },
  {
    code: "05",
    domain: "DEVOPS & TOOLS",
    accent: "cyan",
    x: 457,
    y: 154,
    w: 419,
    h: 96,
    items: [
      { slug: "docker", name: "Docker", dark: "#2496ED", light: "#0369A1" },
      { slug: "linux", name: "Linux", dark: "#FBBF24", light: "#B45309" },
      { slug: "git", name: "Git", dark: "#F05032", light: "#DC2626" },
      { slug: "githubactions", name: "GitHub Actions", dark: "#2088FF", light: "#1D4ED8" },
    ],
  },
];

const PROJECTS = [
  {
    index: "PRJ_01",
    slug: "studyforge",
    repo: "StudyForge",
    owner: "adityapraja",
    summary: "Modern study habit tracker with streaks & analytics.",
    tags: ["REACT", "EXPRESS", "POSTGRESQL", "DOCKER"],
    accent: "primary",
  },
  {
    index: "PRJ_02",
    slug: "capacity-connect",
    repo: "capacity-connect",
    owner: "adityapraja",
    summary: "Digital capacity building & learning management portal.",
    tags: ["MERN", "NEXT.JS", "DOCKER"],
    accent: "secondary",
  },
];

async function fetchRepoMeta(owner, repo) {
  try {
    const res = await fetch(`https://api.github.com/repos/${owner}/${repo}`, {
      headers: { "User-Agent": "adityapraja-profile-readme-generator" },
    });
    if (!res.ok) return null;
    const data = await res.json();
    return {
      stars: data.stargazers_count ?? 0,
      forks: data.forks_count ?? 0,
      language: data.language || "JavaScript",
      updated: (data.pushed_at || "").slice(0, 10) || "ACTIVE",
    };
  } catch {
    return null;
  }
}

function renderAboutTerminalSvg(mode) {
  const t = SYS_THEMES[mode];
  const W = 900;
  const H = 256;

  const reveal = (delay) =>
    `<animate attributeName="opacity" from="0" to="1" begin="${delay}s" dur="0.16s" fill="freeze"/>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-labelledby="about-title about-desc">
  <title id="about-title">adityapraja — Terminal whoami</title>
  <desc id="about-desc">Animated boot sequence terminal showing whoami and sys.profile for Aditya Prajapati on Arch Linux.</desc>
  <defs>
    <style>${sharedFontCss()}</style>
  </defs>

  <!-- Outer Sharp Frame -->
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" fill="${t.bg}" stroke="${t.border}"/>

  <!-- Sharp Terminal Titlebar -->
  <rect x="0.5" y="0.5" width="${W - 1}" height="32" fill="${t.panelBg}" stroke="${t.border}"/>
  <rect x="16" y="12" width="8" height="8" fill="${t.primary}"/>
  <rect x="30" y="12" width="8" height="8" fill="${t.secondary}"/>
  <rect x="44" y="12" width="8" height="8" fill="${t.border}"/>
  <text x="66" y="20" class="mono" font-size="11" font-weight="600" fill="${t.textPrimary}" letter-spacing="0.06em">aditya@adityaarch:~ — zsh</text>

  <!-- Subtle STATUS: ONLINE Pulse -->
  <g transform="translate(658, 9)">
    <rect x="0" y="0" width="118" height="15" fill="${t.hudBg}" stroke="${t.primary}" stroke-opacity="0.45"/>
    <rect x="6" y="4.5" width="6" height="6" fill="${t.primary}">
      <animate attributeName="opacity" values="1;0.3;1" dur="2.2s" repeatCount="indefinite"/>
    </rect>
    <text x="17" y="11" class="mono" font-size="9.5" font-weight="600" fill="${t.primary}" letter-spacing="0.05em">STATUS: ONLINE</text>
  </g>
  <text x="876" y="20" text-anchor="end" class="mono" font-size="11" font-weight="600" fill="${t.textSecondary}" letter-spacing="0.05em">TTY: PTS/0</text>

  <!-- Terminal Body Box -->
  <rect x="16" y="44" width="868" height="196" fill="${t.insetBg}" stroke="${t.border}"/>
  ${renderCornerBrackets(t, 16, 44, 868, 196, 10)}

  <!-- Line 1: whoami command -->
  <g opacity="0">
    ${reveal("0.15")}
    <text x="34" y="70" class="mono" font-size="12.5" font-weight="600" fill="${t.primary}">aditya@adityaarch:~$</text>
    <text x="200" y="70" class="mono" font-size="12.5" font-weight="600" fill="${t.textPrimary}">whoami</text>
  </g>

  <!-- Line 2: whoami output -->
  <g opacity="0">
    ${reveal("0.40")}
    <text x="34" y="92" class="mono" font-size="13" font-weight="600" fill="${t.textPrimary}">aditya prajapati</text>
    <text x="172" y="92" class="mono" font-size="12.5" fill="${t.secondary}">//</text>
    <text x="194" y="92" class="sans" font-size="13" fill="${t.textSecondary}">Full-stack by day, sudo by night. 🐧</text>
  </g>

  <!-- Line 3: sys.profile command -->
  <g opacity="0">
    ${reveal("0.65")}
    <text x="34" y="120" class="mono" font-size="12.5" font-weight="600" fill="${t.primary}">aditya@adityaarch:~$</text>
    <text x="200" y="120" class="mono" font-size="12.5" font-weight="600" fill="${t.textPrimary}">cat sys.profile</text>
  </g>

  <!-- Line 4: OS -->
  <g opacity="0">
    ${reveal("0.90")}
    <text x="34" y="143" class="mono" font-size="12" font-weight="600" fill="${t.secondary}">OS</text>
    <text x="128" y="143" class="mono" font-size="12" fill="${t.textSecondary}">::</text>
    <text x="150" y="143" class="mono" font-size="12" fill="${t.textPrimary}">Arch Linux</text>
    <text x="236" y="143" class="mono" font-size="11.5" fill="${t.textSecondary}"># i use arch btw</text>
  </g>

  <!-- Line 5: FOCUS -->
  <g opacity="0">
    ${reveal("1.08")}
    <text x="34" y="163" class="mono" font-size="12" font-weight="600" fill="${t.primary}">FOCUS</text>
    <text x="128" y="163" class="mono" font-size="12" fill="${t.textSecondary}">::</text>
    <text x="150" y="163" class="mono" font-size="12" fill="${t.textPrimary}">Full-stack web apps &amp; DevOps</text>
  </g>

  <!-- Line 6: LEARNING -->
  <g opacity="0">
    ${reveal("1.26")}
    <text x="34" y="183" class="mono" font-size="12" font-weight="600" fill="${t.secondary}">LEARNING</text>
    <text x="128" y="183" class="mono" font-size="12" fill="${t.textSecondary}">::</text>
    <text x="150" y="183" class="mono" font-size="12" fill="${t.textPrimary}">Next.js</text>
  </g>

  <!-- Line 7: STACK -->
  <g opacity="0">
    ${reveal("1.44")}
    <text x="34" y="203" class="mono" font-size="12" font-weight="600" fill="${t.primary}">STACK</text>
    <text x="128" y="203" class="mono" font-size="12" fill="${t.textSecondary}">::</text>
    <text x="150" y="203" class="mono" font-size="12" fill="${t.textPrimary}">MERN, Next.js, JavaScript, TypeScript, Python, React, Node.js</text>
  </g>

  <!-- Line 8: Bottom Active Prompt + Blinking Sharp Cursor -->
  <g opacity="0">
    ${reveal("1.65")}
    <text x="34" y="226" class="mono" font-size="12.5" font-weight="600" fill="${t.primary}">aditya@adityaarch:~$</text>
    <rect x="200" y="215" width="8" height="13" fill="${t.primary}">
      <animate attributeName="opacity" values="1;1;0;0;1" dur="1.1s" repeatCount="indefinite"/>
    </rect>
  </g>
</svg>
`;
}

function renderStackSvg(mode) {
  const t = SYS_THEMES[mode];
  const W = 900;
  const H = 264;
  const tile = 42;
  const gap = 12;

  const cardsXml = STACK_DOMAINS.map((dom) => {
    const { x: cx, y: cy, w: cardW, h: cardH } = dom;
    const color = t[dom.accent] || t.primary;

    const iconsXml = dom.items
      .map((item, idx) => {
        const ix = cx + 16 + idx * (tile + gap);
        const iy = cy + 40;
        const pathData = ICON_PATHS[item.slug] || "";
        const iconFill = item[mode] || t.textPrimary;
        return `<g transform="translate(${ix}, ${iy})">
      <title>${escapeXml(item.name)}</title>
      <rect x="0" y="0" width="${tile}" height="${tile}" fill="${t.insetBg}" stroke="${t.border}"/>
      <rect x="0" y="0" width="4" height="4" fill="${color}"/>
      <g transform="translate(10, 10) scale(0.9167)">
        <path d="${pathData}" fill="${iconFill}"/>
      </g>
    </g>`;
      })
      .join("\n  ");

    return `<g>
    <rect x="${cx}" y="${cy}" width="${cardW}" height="${cardH}" fill="${t.panelBg}" stroke="${t.border}"/>
    <path d="M ${cx} ${cy + 9} V ${cy} H ${cx + 9}" fill="none" stroke="${color}" stroke-width="1.5"/>
    <path d="M ${cx + cardW - 9} ${cy + cardH} H ${cx + cardW} V ${cy + cardH - 9}" fill="none" stroke="${color}" stroke-width="1.5"/>
    <rect x="${cx + 16}" y="${cy + 14}" width="4" height="12" fill="${color}"/>
    <text x="${cx + 26}" y="${cy + 24}" class="mono" font-size="11.5" font-weight="600" fill="${t.textPrimary}" letter-spacing="0.07em">${escapeXml(dom.code)} // ${escapeXml(dom.domain)}</text>
    <text x="${cx + cardW - 16}" y="${cy + 24}" text-anchor="end" class="mono" font-size="10" font-weight="600" fill="${t.textSecondary}" letter-spacing="0.05em">[0${dom.items.length}]</text>
    ${iconsXml}
  </g>`;
  }).join("\n  ");

  const allLabels = STACK_DOMAINS.flatMap((d) => d.items.map((i) => i.name)).join(", ");

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-labelledby="stack-title stack-desc">
  <title id="stack-title">System Interface Domain Stack Matrix</title>
  <desc id="stack-desc">Icon-only technology stack divided into Language, Frontend, Backend, Databases, and DevOps &amp; Tools: ${escapeXml(allLabels)}</desc>
  <defs>
    <style>${sharedFontCss()}</style>
  </defs>

  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" fill="${t.bg}" stroke="${t.border}"/>
  ${renderHudHeader(t, W, "[ STACK ] // DOMAIN MATRIX", "05 DOMAINS  •  FULL-STACK & DEVOPS", 224)}
  ${cardsXml}
</svg>
`;
}

function renderProjectSvg(mode, proj, meta) {
  const t = SYS_THEMES[mode];
  const W = 440;
  const H = 172;
  const accent = t[proj.accent] || t.primary;
  const stars = meta ? meta.stars : 0;
  const lang = meta ? meta.language : "JavaScript";
  const updated = meta ? meta.updated : "LIVE";

  let tx = 22;
  const tagsXml = proj.tags
    .map((tag) => {
      const tw = Math.max(54, tag.length * 7.2 + 20);
      const x = tx;
      tx += tw + 7;
      return `<g transform="translate(${x.toFixed(1)}, 122)">
      <rect x="0" y="0" width="${tw.toFixed(1)}" height="22" fill="${t.insetBg}" stroke="${t.border}"/>
      <text x="${(tw / 2).toFixed(1)}" y="14.5" text-anchor="middle" class="mono" font-size="10" font-weight="600" fill="${t.textSecondary}" letter-spacing="0.04em">${escapeXml(tag)}</text>
    </g>`;
    })
    .join("\n  ");

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-labelledby="prj-${proj.slug}-t prj-${proj.slug}-d">
  <title id="prj-${proj.slug}-t">${escapeXml(proj.repo)}</title>
  <desc id="prj-${proj.slug}-d">${escapeXml(proj.summary)}</desc>
  <defs>
    <style>${sharedFontCss()}</style>
  </defs>

  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" fill="${t.bg}" stroke="${t.border}"/>
  ${renderCornerBrackets(t, 0.5, 0.5, W - 1, H - 1, 10)}

  <!-- Top Card Header -->
  <rect x="20" y="16" width="84" height="20" fill="${t.hudBg}" stroke="${accent}" stroke-opacity="0.55"/>
  <rect x="29" y="23" width="6" height="6" fill="${accent}"/>
  <text x="41" y="29.5" class="mono" font-size="10.5" font-weight="600" fill="${t.textPrimary}" letter-spacing="0.06em">${escapeXml(proj.index)}</text>

  <text x="418" y="29.5" text-anchor="end" class="mono" font-size="10.5" font-weight="600" fill="${t.textSecondary}">${escapeXml(lang.toUpperCase())}  •  ★ ${stars}</text>

  <!-- Repo Title & Summary -->
  <text x="22" y="66" class="sans" font-size="22" font-weight="600" fill="${t.textPrimary}">${escapeXml(proj.repo)}</text>
  <text x="22" y="92" class="sans" font-size="13" fill="${t.textSecondary}">${escapeXml(proj.summary)}</text>

  <!-- Tech Tags -->
  ${tagsXml}

  <!-- Footer Action -->
  <text x="418" y="137" text-anchor="end" class="mono" font-size="10.5" font-weight="600" fill="${accent}">OPEN_REPO →</text>
  <text x="22" y="159" class="mono" font-size="9.5" fill="${t.textSecondary}" opacity="0.75">GITHUB.COM/${escapeXml(proj.owner.toUpperCase())}/${escapeXml(proj.repo.toUpperCase())}  •  SYNC: ${escapeXml(updated)}</text>
</svg>
`;
}

function renderSocialSvg(mode, cfg) {
  const t = SYS_THEMES[mode];
  const W = 228;
  const H = 44;
  const accent = t[cfg.accent] || t.primary;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${escapeXml(cfg.ariaLabel)}">
  <defs>
    <style>${sharedFontCss()}</style>
  </defs>
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" fill="${t.bg}" stroke="${t.border}"/>
  <rect x="8" y="8" width="28" height="28" fill="${t.hudBg}" stroke="${accent}" stroke-opacity="0.55"/>
  ${cfg.icon(accent)}
  <text x="46" y="20" class="mono" font-size="11" font-weight="600" fill="${t.textPrimary}" letter-spacing="0.06em">${escapeXml(cfg.title)}</text>
  <text x="46" y="33" class="mono" font-size="9.5" fill="${t.textSecondary}" letter-spacing="0.04em">${escapeXml(cfg.subtitle)}</text>
  <rect x="207" y="19" width="6" height="6" fill="${accent}"/>
</svg>
`;
}

const SOCIALS = [
  {
    name: "linkedin",
    title: "LINKEDIN // CONNECT",
    subtitle: "ADITYA PRAJAPATI",
    ariaLabel: "LinkedIn Profile",
    accent: "primary",
    icon: (c) =>
      `<path d="M16.5 18.5h2.2v7h-2.2v-7zm1.1-3.3h2.2v2.2h-2.2v-2.2zm3.3 3.3H23v1c.5-.7 1.3-1.2 2.4-1.2 1.8 0 2.6 1.1 2.6 3v4.2h-2.2v-3.7c0-.9-.3-1.5-1.2-1.5-.8 0-1.4.6-1.4 1.5v3.7h-2.3v-7z" fill="${c}"/>`,
  },
  {
    name: "email",
    title: "EMAIL // DIRECT",
    subtitle: "ADITYAPRAJA07@GMAIL",
    ariaLabel: "Send Email",
    accent: "secondary",
    icon: (c) =>
      `<rect x="14.5" y="16.5" width="15" height="11" fill="none" stroke="${c}" stroke-width="1.6"/><path d="M15 17.2L22 22.6l7-5.4" fill="none" stroke="${c}" stroke-width="1.6"/>`,
  },
];

async function main() {
  const assetsDir = path.resolve(process.cwd(), "assets");
  fs.mkdirSync(assetsDir, { recursive: true });

  for (const mode of ["dark", "light"]) {
    fs.writeFileSync(path.join(assetsDir, `about-${mode}.svg`), renderAboutTerminalSvg(mode), "utf8");
    fs.writeFileSync(path.join(assetsDir, `stack-${mode}.svg`), renderStackSvg(mode), "utf8");
  }
  console.log("Wrote about-{dark,light}.svg and stack-{dark,light}.svg");

  for (const proj of PROJECTS) {
    const meta = await fetchRepoMeta(proj.owner, proj.repo);
    for (const mode of ["dark", "light"]) {
      const svg = renderProjectSvg(mode, proj, meta);
      fs.writeFileSync(path.join(assetsDir, `project-${proj.slug}-${mode}.svg`), svg, "utf8");
    }
    console.log(`Wrote project-${proj.slug}-{dark,light}.svg (stars=${meta?.stars ?? "n/a"}, lang=${meta?.language ?? "n/a"})`);
  }

  for (const soc of SOCIALS) {
    for (const mode of ["dark", "light"]) {
      const svg = renderSocialSvg(mode, soc);
      fs.writeFileSync(path.join(assetsDir, `social-${soc.name}-${mode}.svg`), svg, "utf8");
    }
    console.log(`Wrote social-${soc.name}-{dark,light}.svg`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
