#!/usr/bin/env node
/**
 * Generates System Interface styled GitHub Telemetry Bento SVGs (dark & light).
 *
 * Uses GitHub GraphQL when ACCESS_TOKEN or GITHUB_TOKEN is set (e.g. in GitHub Actions),
 * and falls back to public GitHub REST + contributions HTML when run without a token.
 */

import fs from "node:fs";
import path from "node:path";
import { SYS_THEMES, escapeXml, sharedFontCss, renderHudHeader, renderCornerBrackets } from "./ui-theme.mjs";

const GITHUB_USERNAME = process.env.GITHUB_USERNAME || "adityapraja";
const TOKEN = process.env.ACCESS_TOKEN || process.env.GITHUB_TOKEN || "";

async function fetchJson(url, headers = {}) {
  const res = await fetch(url, {
    headers: {
      "User-Agent": "adityapraja-profile-readme-generator",
      ...headers,
    },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} for ${url}`);
  }
  return res.json();
}

async function fetchText(url) {
  const res = await fetch(url, {
    headers: { "User-Agent": "adityapraja-profile-readme-generator" },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} for ${url}`);
  }
  return res.text();
}

function computeStreaks(days) {
  const today = new Date().toISOString().slice(0, 10);
  let longest = 0;
  let run = 0;
  for (const d of days) {
    if (d.date > today) continue;
    run = d.count > 0 ? run + 1 : 0;
    if (run > longest) longest = run;
  }

  let current = 0;
  const past = days.filter((d) => d.date <= today);
  for (let i = past.length - 1; i >= 0; i--) {
    if (past[i].count > 0) {
      current++;
    } else if (i === past.length - 1) {
      continue;
    } else {
      break;
    }
  }
  return { current, longest };
}

async function fetchViaGraphQL(username, token) {
  const headers = {
    Authorization: `bearer ${token}`,
    "Content-Type": "application/json",
  };
  const gql = async (query, variables) => {
    const res = await fetch("https://api.github.com/graphql", {
      method: "POST",
      headers,
      body: JSON.stringify({ query, variables }),
    });
    if (!res.ok) throw new Error(`GraphQL HTTP ${res.status}`);
    const json = await res.json();
    if (json.errors) throw new Error(JSON.stringify(json.errors));
    return json.data;
  };

  const q = `
    query($login: String!) {
      user(login: $login) {
        followers { totalCount }
        repositories(ownerAffiliations: OWNER, isFork: false, first: 100, orderBy: { field: PUSHED_AT, direction: DESC }) {
          totalCount
          nodes {
            name
            stargazerCount
            languages(first: 6, orderBy: { field: SIZE, direction: DESC }) {
              edges {
                size
                node { name }
              }
            }
          }
        }
        contributionsCollection {
          totalCommitContributions
          restrictedContributionsCount
          contributionCalendar {
            totalContributions
            weeks {
              contributionDays {
                date
                contributionCount
              }
            }
          }
        }
      }
    }
  `;

  const data = await gql(q, { login: username });
  const u = data.user;
  const repos = u.repositories.nodes || [];
  const stars = repos.reduce((acc, r) => acc + (r.stargazerCount || 0), 0);

  const langBytes = new Map();
  for (const r of repos) {
    for (const edge of r.languages?.edges || []) {
      const name = edge.node?.name;
      if (!name) continue;
      langBytes.set(name, (langBytes.get(name) || 0) + (edge.size || 0));
    }
  }

  const weeks = u.contributionsCollection.contributionCalendar.weeks || [];
  const days = [];
  const weeklyTotals = [];
  for (const w of weeks) {
    let sum = 0;
    for (const d of w.contributionDays || []) {
      days.push({ date: d.date, count: d.contributionCount });
      sum += d.contributionCount;
    }
    weeklyTotals.push(sum);
  }

  return {
    username,
    latestPushRepo: repos[0]?.name || username,
    followers: u.followers.totalCount,
    publicRepos: u.repositories.totalCount,
    stars,
    totalContributions1Y: u.contributionsCollection.contributionCalendar.totalContributions,
    commits1Y:
      u.contributionsCollection.totalCommitContributions +
      u.contributionsCollection.restrictedContributionsCount,
    days,
    weeklyTotals,
    langBytes,
  };
}

async function fetchViaPublic(username) {
  const [user, repos, contribHtml] = await Promise.all([
    fetchJson(`https://api.github.com/users/${username}`),
    fetchJson(`https://api.github.com/users/${username}/repos?per_page=100&type=owner`),
    fetchText(`https://github.com/users/${username}/contributions`),
  ]);

  const ownRepos = repos.filter((r) => !r.fork);
  const byPushed = [...ownRepos].sort((a, b) => (b.pushed_at || "").localeCompare(a.pushed_at || ""));
  const stars = ownRepos.reduce((acc, r) => acc + (r.stargazers_count || 0), 0);

  // Sum primary language sizes across own repos (weighted by repo size KB when languages API isn't called per-repo)
  const langBytes = new Map();
  for (const r of ownRepos) {
    if (!r.language) continue;
    langBytes.set(r.language, (langBytes.get(r.language) || 0) + Math.max(1, r.size || 1));
  }

  // Parse tooltips + data-date from contributions HTML
  const tips = new Map();
  const tipRe = /for="(contribution-day-component-[^"]+)"[^>]*>([^<]+)</g;
  for (const m of contribHtml.matchAll(tipRe)) {
    tips.set(m[1], m[2]);
  }

  const days = [];
  const tdRe = /data-date="(\d{4}-\d{2}-\d{2})"\s+id="(contribution-day-component-[^"]+)"\s+data-level="(\d)"/g;
  for (const m of contribHtml.matchAll(tdRe)) {
    const [, date, cid, levelStr] = m;
    const tip = tips.get(cid) || "";
    const countMatch = tip.match(/^(\d+)\s+contribution/);
    const count = countMatch ? Number(countMatch[1]) : Number(levelStr) > 0 ? Number(levelStr) : 0;
    days.push({ date, count });
  }
  days.sort((a, b) => a.date.localeCompare(b.date));

  const totalMatch = contribHtml.match(/([0-9,]+)\s+contributions\s+in\s+the\s+last\s+year/);
  const totalFromHeader = totalMatch ? Number(totalMatch[1].replace(/,/g, "")) : null;
  const totalFromDays = days.reduce((s, d) => s + d.count, 0);

  // Group sorted days into ~52 weekly buckets (7 days each)
  const weeklyTotals = [];
  for (let i = 0; i < days.length; i += 7) {
    const chunk = days.slice(i, i + 7);
    weeklyTotals.push(chunk.reduce((s, d) => s + d.count, 0));
  }

  return {
    username,
    latestPushRepo: byPushed[0]?.name || username,
    followers: user.followers || 0,
    publicRepos: user.public_repos || ownRepos.length,
    stars,
    totalContributions1Y: totalFromHeader ?? totalFromDays,
    commits1Y: totalFromDays,
    days,
    weeklyTotals,
    langBytes,
  };
}

function topLanguages(langBytes, limit = 5) {
  const entries = [...langBytes.entries()].sort((a, b) => b[1] - a[1]);
  const total = entries.reduce((s, [, v]) => s + v, 0) || 1;
  return entries.slice(0, limit).map(([name, val]) => ({
    name,
    pct: ((val / total) * 100).toFixed(1),
    ratio: val / total,
  }));
}

function buildWaveformPath(weeklyTotals, x, y, w, h) {
  const pts = weeklyTotals.slice(-52);
  const maxVal = Math.max(1, ...pts);
  const stepX = w / Math.max(1, pts.length - 1);

  const coords = pts.map((v, idx) => {
    const px = x + idx * stepX;
    const py = y + h - (v / maxVal) * (h - 10);
    return { x: px, y: py, v };
  });

  // Smooth quadratic / polyline path
  let line = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  for (let i = 1; i < coords.length; i++) {
    const prev = coords[i - 1];
    const cur = coords[i];
    const midX = ((prev.x + cur.x) / 2).toFixed(1);
    line += ` Q ${prev.x.toFixed(1)} ${prev.y.toFixed(1)}, ${midX} ${((prev.y + cur.y) / 2).toFixed(1)}`;
  }
  const last = coords[coords.length - 1];
  line += ` T ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;

  const area = `${line} L ${last.x.toFixed(1)} ${(y + h).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(y + h).toFixed(1)} Z`;

  // Pick up to 3 well-spaced top peaks so numeric callouts never collide
  const sorted = [...coords].filter((p) => p.v > 0).sort((a, b) => b.v - a.v);
  const peaks = [];
  for (const p of sorted) {
    if (peaks.every((q) => Math.abs(p.x - q.x) >= 48)) {
      peaks.push(p);
      if (peaks.length === 3) break;
    }
  }

  return { line, area, peaks, maxVal };
}

function renderSvg(mode, stats) {
  const t = SYS_THEMES[mode];
  const W = 900;
  const H = 370;

  const { current, longest } = computeStreaks(stats.days);
  const activeDays = stats.days.filter((d) => d.count > 0).length;
  const langs = topLanguages(stats.langBytes, 5);
  const langColors = [t.primary, t.secondary, t.amber, t.cyan, t.hard];
  const wave = buildWaveformPath(stats.weeklyTotals, 42, 240, 816, 92);
  const updatedAt = new Date().toISOString().slice(0, 10);

  // Stacked language bar segments (width 266)
  const barW = 266;
  let barCursor = 592;
  const langSegments = langs
    .map((l, idx) => {
      const segW = Math.max(4, Math.round(l.ratio * barW));
      const x = barCursor;
      barCursor += segW;
      const clampedW = Math.min(segW, 592 + barW - x);
      if (clampedW <= 0) return "";
      return `<rect x="${x}" y="82" width="${clampedW}" height="8" fill="${langColors[idx % langColors.length]}"/>`;
    })
    .join("\n  ");

  const langLegend = langs
    .map((l, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const lx = 592 + col * 136;
      const ly = 110 + row * 19;
      return `<rect x="${lx}" y="${ly - 8}" width="7" height="7" fill="${langColors[idx % langColors.length]}"/>
  <text x="${lx + 13}" y="${ly}" class="mono" font-size="11" font-weight="600" fill="${t.textPrimary}">${escapeXml(l.name.slice(0, 10))}</text>
  <text x="${lx + 124}" y="${ly}" text-anchor="end" class="mono" font-size="11" fill="${t.textSecondary}">${l.pct}%</text>`;
    })
    .join("\n  ");

  const peakDots = wave.peaks
    .map((p) => {
      const anchor = p.x > 836 ? "end" : p.x < 62 ? "start" : "middle";
      const labelY = Math.max(228, p.y - 9);
      return `<rect x="${(p.x - 3).toFixed(1)}" y="${(p.y - 3).toFixed(1)}" width="6" height="6" fill="${t.secondary}" stroke="${t.panelBg}" stroke-width="1.5"/>
  <text x="${p.x.toFixed(1)}" y="${labelY.toFixed(1)}" text-anchor="${anchor}" class="mono" font-size="10" font-weight="600" fill="${t.textPrimary}">${p.v}</text>`;
    })
    .join("\n  ");

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-labelledby="gh-title gh-desc">
  <title id="gh-title">GitHub Telemetry — ${escapeXml(stats.username)}</title>
  <desc id="gh-desc">Contributions, streaks, repository metrics, top languages, and 52-week commit waveform for ${escapeXml(stats.username)}.</desc>
  <defs>
    <style>${sharedFontCss()}</style>
    <linearGradient id="gh-wave-grad-${mode}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${t.primary}" stop-opacity="${mode === "dark" ? "0.35" : "0.28"}"/>
      <stop offset="100%" stop-color="${t.primary}" stop-opacity="0.02"/>
    </linearGradient>
  </defs>

  <!-- Outer System Interface Container -->
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" fill="${t.bg}" stroke="${t.border}"/>

  ${renderHudHeader(t, W, `[ GITHUB ] // ${stats.username}`, `LATEST_PUSH: ${stats.latestPushRepo}  •  SYNC: ${updatedAt}  •  ONLINE`, 238)}

  <!-- Bento Row 1, Card 1: Contributions & Streaks -->
  <rect x="24" y="46" width="248" height="122" fill="${t.panelBg}" stroke="${t.border}"/>
  ${renderCornerBrackets(t, 24, 46, 248, 122, 8)}
  <text x="42" y="68" class="mono" font-size="11" font-weight="600" fill="${t.textSecondary}" letter-spacing="0.08em">CONTRIBUTIONS (1Y)</text>
  <text x="42" y="108" class="sans" font-size="36" font-weight="600" fill="${t.textPrimary}">${stats.totalContributions1Y.toLocaleString("en-US")}</text>

  <line x1="42" y1="120" x2="254" y2="120" stroke="${t.border}"/>
  <text x="42" y="138" class="mono" font-size="10" font-weight="600" fill="${t.textSecondary}">STREAK_CUR</text>
  <text x="42" y="155" class="mono" font-size="14" font-weight="600" fill="${t.primary}">${current} DAYS</text>
  <text x="154" y="138" class="mono" font-size="10" font-weight="600" fill="${t.textSecondary}">STREAK_MAX</text>
  <text x="154" y="155" class="mono" font-size="14" font-weight="600" fill="${t.secondary}">${longest} DAYS</text>

  <!-- Bento Row 1, Card 2: Repository Metrics -->
  <rect x="286" y="46" width="274" height="122" fill="${t.panelBg}" stroke="${t.border}"/>
  <text x="304" y="68" class="mono" font-size="11" font-weight="600" fill="${t.textSecondary}" letter-spacing="0.08em">NODE METRICS</text>

  <text x="304" y="92" class="mono" font-size="11" fill="${t.textSecondary}">REPOSITORIES</text>
  <text x="542" y="92" text-anchor="end" class="mono" font-size="12" font-weight="600" fill="${t.textPrimary}">${stats.publicRepos}</text>

  <text x="304" y="113" class="mono" font-size="11" fill="${t.textSecondary}">STARS_EARNED</text>
  <text x="542" y="113" text-anchor="end" class="mono" font-size="12" font-weight="600" fill="${t.primary}">${stats.stars}</text>

  <text x="304" y="134" class="mono" font-size="11" fill="${t.textSecondary}">FOLLOWERS</text>
  <text x="542" y="134" text-anchor="end" class="mono" font-size="12" font-weight="600" fill="${t.textPrimary}">${stats.followers}</text>

  <text x="304" y="155" class="mono" font-size="11" fill="${t.textSecondary}">ACTIVE_DAYS_1Y</text>
  <text x="542" y="155" text-anchor="end" class="mono" font-size="12" font-weight="600" fill="${t.secondary}">${activeDays}D</text>

  <!-- Bento Row 1, Card 3: Language Matrix -->
  <rect x="574" y="46" width="302" height="122" fill="${t.panelBg}" stroke="${t.border}"/>
  <text x="592" y="68" class="mono" font-size="11" font-weight="600" fill="${t.textSecondary}" letter-spacing="0.08em">LANGUAGE MATRIX</text>
  <rect x="592" y="82" width="266" height="8" fill="${t.track}"/>
  ${langSegments}
  ${langLegend}

  <!-- Bento Row 2: 52-Week Activity Waveform -->
  <rect x="24" y="182" width="852" height="168" fill="${t.panelBg}" stroke="${t.border}"/>
  <text x="42" y="204" class="mono" font-size="11" font-weight="600" fill="${t.textSecondary}" letter-spacing="0.08em">CONTRIBUTION WAVEFORM (LAST 52 WEEKS)</text>
  <rect x="748" y="191" width="110" height="18" fill="${t.hudBg}" stroke="${t.primary}" stroke-opacity="0.45"/>
  <text x="803" y="203" text-anchor="middle" class="mono" font-size="10" font-weight="600" fill="${t.primary}">PEAK: ${wave.maxVal}/WK</text>

  <!-- Horizontal Reference Gridlines -->
  <line x1="42" y1="240" x2="858" y2="240" stroke="${t.border}" stroke-dasharray="3 4"/>
  <line x1="42" y1="286" x2="858" y2="286" stroke="${t.border}" stroke-dasharray="3 4"/>
  <line x1="42" y1="332" x2="858" y2="332" stroke="${t.border}"/>

  <!-- Area + Waveform Line -->
  <path d="${wave.area}" fill="url(#gh-wave-grad-${mode})"/>
  <path d="${wave.line}" fill="none" stroke="${t.primary}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
  ${peakDots}
</svg>
`;
}

async function main() {
  const stats = TOKEN
    ? await fetchViaGraphQL(GITHUB_USERNAME, TOKEN)
    : await fetchViaPublic(GITHUB_USERNAME);

  console.log(
    `GitHub stats for ${stats.username}: repos=${stats.publicRepos}, stars=${stats.stars}, followers=${stats.followers}, 1Y=${stats.totalContributions1Y}`
  );

  const assetsDir = path.resolve(process.cwd(), "assets");
  fs.mkdirSync(assetsDir, { recursive: true });

  for (const mode of ["dark", "light"]) {
    const svg = renderSvg(mode, stats);
    const outPath = path.join(assetsDir, `github-stats-${mode}.svg`);
    fs.writeFileSync(outPath, svg, "utf8");
    const sizeKb = (Buffer.byteLength(svg, "utf8") / 1024).toFixed(1);
    console.log(`Wrote ${outPath} (${sizeKb} KB)`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
