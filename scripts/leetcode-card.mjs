#!/usr/bin/env node
/**
 * Generates System Interface styled LeetCode stats & heatmap SVGs (dark & light).
 *
 * Replace LEETCODE_USERNAME below (or pass LEETCODE_USERNAME env var) and run:
 *   node scripts/leetcode-card.mjs
 *
 * When LEETCODE_USERNAME is still the "<LEETCODE_USERNAME>" placeholder,
 * generates clearly marked placeholder SVGs without inventing user stats.
 */

import fs from "node:fs";
import path from "node:path";
import { SYS_THEMES as THEMES, escapeXml, sharedFontCss, renderHudHeader } from "./ui-theme.mjs";

const LEETCODE_USERNAME = process.env.LEETCODE_USERNAME || "adityapraja";
const GRAPHQL_URL = "https://leetcode.com/graphql";

function isPlaceholder(username) {
  return !username || username.includes("<") || username.includes(">");
}

async function fetchLeetCodeData(username) {
  const query = `
    query getUserProfile($username: String!) {
      matchedUser(username: $username) {
        username
        submitStatsGlobal {
          acSubmissionNum {
            difficulty
            count
          }
        }
        userCalendar {
          streak
          totalActiveDays
          submissionCalendar
        }
      }
    }
  `;

  const res = await fetch(GRAPHQL_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Referer": "https://leetcode.com",
      "User-Agent": "github-profile-readme-leetcode-card",
    },
    body: JSON.stringify({ query, variables: { username } }),
  });

  if (!res.ok) {
    throw new Error(`LeetCode GraphQL HTTP ${res.status}`);
  }
  const json = await res.json();
  if (json.errors) {
    throw new Error(`LeetCode GraphQL errors: ${JSON.stringify(json.errors)}`);
  }
  const user = json?.data?.matchedUser;
  if (!user) {
    throw new Error(`LeetCode user "${username}" not found`);
  }

  const acList = user.submitStatsGlobal?.acSubmissionNum || [];
  const byDiff = Object.fromEntries(acList.map((x) => [x.difficulty, x.count]));

  const rawCal = user.userCalendar?.submissionCalendar || "{}";
  const calParsed = typeof rawCal === "string" ? JSON.parse(rawCal) : rawCal;

  // Map UTC YYYY-MM-DD -> submission count
  const dayCounts = new Map();
  for (const [tsSec, count] of Object.entries(calParsed)) {
    const d = new Date(Number(tsSec) * 1000);
    const key = d.toISOString().slice(0, 10);
    dayCounts.set(key, (dayCounts.get(key) || 0) + Number(count));
  }

  const today = new Date();
  const todayUtc = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));

  // Build 365-day series (oldest -> today)
  const last365 = [];
  let activeDaysYear = 0;
  for (let i = 364; i >= 0; i--) {
    const d = new Date(todayUtc);
    d.setUTCDate(todayUtc.getUTCDate() - i);
    const key = d.toISOString().slice(0, 10);
    const count = dayCounts.get(key) || 0;
    if (count > 0) activeDaysYear++;
    last365.push({ date: key, dow: d.getUTCDay(), count });
  }

  // Compute longest streak across all known days + current streak ending today/yesterday
  const allDatesSorted = [...dayCounts.keys()].sort();
  let longestStreak = 0;
  let run = 0;
  let prevDayMs = null;
  for (const key of allDatesSorted) {
    if ((dayCounts.get(key) || 0) <= 0) continue;
    const ms = Date.parse(`${key}T00:00:00Z`);
    if (prevDayMs !== null && ms - prevDayMs === 86400000) {
      run++;
    } else {
      run = 1;
    }
    if (run > longestStreak) longestStreak = run;
    prevDayMs = ms;
  }

  let currentStreak = 0;
  for (let i = last365.length - 1; i >= 0; i--) {
    if (last365[i].count > 0) {
      currentStreak++;
    } else if (i === last365.length - 1) {
      // Today might not have a submission yet
      continue;
    } else {
      break;
    }
  }

  return {
    placeholder: false,
    username: user.username,
    total: byDiff.All ?? (byDiff.Easy || 0) + (byDiff.Medium || 0) + (byDiff.Hard || 0),
    easy: byDiff.Easy ?? 0,
    medium: byDiff.Medium ?? 0,
    hard: byDiff.Hard ?? 0,
    currentStreak,
    longestStreak: Math.max(longestStreak, user.userCalendar?.streak || 0),
    activeDaysYear,
    last365,
    updatedAt: new Date().toISOString().slice(0, 10),
  };
}

function buildPlaceholderData(username) {
  const today = new Date();
  const todayUtc = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
  const last365 = [];
  for (let i = 364; i >= 0; i--) {
    const d = new Date(todayUtc);
    d.setUTCDate(todayUtc.getUTCDate() - i);
    last365.push({ date: d.toISOString().slice(0, 10), dow: d.getUTCDay(), count: 0 });
  }
  return {
    placeholder: true,
    username,
    total: "--",
    easy: "--",
    medium: "--",
    hard: "--",
    currentStreak: "--",
    longestStreak: "--",
    activeDaysYear: "--",
    last365,
    updatedAt: "PENDING",
  };
}

function heatLevel(count) {
  if (count <= 0) return 0;
  if (count === 1) return 1;
  if (count <= 3) return 2;
  if (count <= 6) return 3;
  return 4;
}

function renderHeatmap(last365, t) {
  // Align into 53 weekly columns starting on Sunday
  const firstDow = last365[0].dow;
  const cells = [];
  const cellSize = 10;
  const gap = 3.2;
  const pitch = cellSize + gap;
  const startX = 42;
  const startY = 192;

  for (let i = 0; i < last365.length; i++) {
    const idx = i + firstDow;
    const col = Math.floor(idx / 7);
    const row = idx % 7;
    if (col >= 53) continue;
    const x = startX + col * pitch;
    const y = startY + row * pitch;
    const lvl = heatLevel(last365[i].count);
    cells.push(
      `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${cellSize}" height="${cellSize}" fill="${t.heat[lvl]}"/>`
    );
  }
  return cells.join("\n    ");
}

function renderSvg(mode, data) {
  const t = THEMES[mode];
  const W = 900;
  const H = 304;

  const totalNum = data.placeholder ? 0 : Math.max(1, Number(data.total));
  const easyW = data.placeholder ? 0 : Math.max(4, Math.round((Number(data.easy) / totalNum) * 180));
  const medW = data.placeholder ? 0 : Math.max(4, Math.round((Number(data.medium) / totalNum) * 180));
  const hardW = data.placeholder ? 0 : Math.max(4, Math.round((Number(data.hard) / totalNum) * 180));

  const statusText = data.placeholder
    ? "STATUS: PLACEHOLDER // SET LEETCODE_USERNAME"
    : `SYNC: ${data.updatedAt}  •  ACTIVE: ${data.activeDaysYear}D/1Y`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-labelledby="lc-title lc-desc">
  <title id="lc-title">LeetCode Telemetry — ${escapeXml(data.username)}</title>
  <desc id="lc-desc">LeetCode solved counts, difficulty split, streaks, and 52-week submission heatmap.</desc>
  <defs>
    <style>${sharedFontCss()}</style>
  </defs>

  <!-- Outer System Interface Container -->
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" fill="${t.bg}" stroke="${t.border}"/>

  ${renderHudHeader(t, W, `[ LEETCODE ] // ${data.username}`, statusText, 246)}

  <!-- Bento Row 1: Total Solved -->
  <rect x="24" y="46" width="236" height="106" fill="${t.panelBg}" stroke="${t.border}"/>
  <text x="42" y="68" class="mono" font-size="11" font-weight="600" fill="${t.textSecondary}" letter-spacing="0.08em">TOTAL SOLVED</text>
  <text x="42" y="114" class="sans" font-size="40" font-weight="600" fill="${t.textPrimary}">${escapeXml(data.total)}</text>
  <rect x="42" y="126" width="96" height="16" fill="${t.hudBg}" stroke="${t.primary}" stroke-opacity="0.45"/>
  <text x="90" y="137" text-anchor="middle" class="mono" font-size="10" font-weight="600" fill="${t.primary}">AC_VERIFIED</text>

  <!-- Bento Row 1: Difficulty Split -->
  <rect x="274" y="46" width="332" height="106" fill="${t.panelBg}" stroke="${t.border}"/>
  <text x="292" y="68" class="mono" font-size="11" font-weight="600" fill="${t.textSecondary}" letter-spacing="0.08em">DIFFICULTY SPLIT</text>

  <text x="292" y="90" class="mono" font-size="11" font-weight="600" fill="${t.primary}">EASY</text>
  <rect x="358" y="81" width="180" height="8" fill="${t.track}"/>
  <rect x="358" y="81" width="${easyW}" height="8" fill="${t.primary}"/>
  <text x="588" y="90" text-anchor="end" class="mono" font-size="12" font-weight="600" fill="${t.textPrimary}">${escapeXml(data.easy)}</text>

  <text x="292" y="113" class="mono" font-size="11" font-weight="600" fill="${t.secondary}">MED</text>
  <rect x="358" y="104" width="180" height="8" fill="${t.track}"/>
  <rect x="358" y="104" width="${medW}" height="8" fill="${t.secondary}"/>
  <text x="588" y="113" text-anchor="end" class="mono" font-size="12" font-weight="600" fill="${t.textPrimary}">${escapeXml(data.medium)}</text>

  <text x="292" y="136" class="mono" font-size="11" font-weight="600" fill="${t.hard}">HARD</text>
  <rect x="358" y="127" width="180" height="8" fill="${t.track}"/>
  <rect x="358" y="127" width="${hardW}" height="8" fill="${t.hard}"/>
  <text x="588" y="136" text-anchor="end" class="mono" font-size="12" font-weight="600" fill="${t.textPrimary}">${escapeXml(data.hard)}</text>

  <!-- Bento Row 1: Streaks -->
  <rect x="620" y="46" width="256" height="106" fill="${t.panelBg}" stroke="${t.border}"/>
  <text x="638" y="68" class="mono" font-size="11" font-weight="600" fill="${t.textSecondary}" letter-spacing="0.08em">STREAK TELEMETRY</text>

  <text x="638" y="102" class="sans" font-size="26" font-weight="600" fill="${t.primary}">${escapeXml(data.currentStreak)}${data.placeholder ? "" : "d"}</text>
  <text x="638" y="119" class="mono" font-size="10" font-weight="600" fill="${t.textSecondary}">CURRENT</text>

  <line x1="744" y1="80" x2="744" y2="136" stroke="${t.border}"/>

  <text x="762" y="102" class="sans" font-size="26" font-weight="600" fill="${t.secondary}">${escapeXml(data.longestStreak)}${data.placeholder ? "" : "d"}</text>
  <text x="762" y="119" class="mono" font-size="10" font-weight="600" fill="${t.textSecondary}">LONGEST</text>

  <text x="638" y="140" class="mono" font-size="10" font-weight="600" fill="${t.textSecondary}">ACTIVE_1Y: ${escapeXml(data.activeDaysYear)} DAYS</text>

  <!-- Bento Row 2: 52-Week Activity Heatmap -->
  <rect x="24" y="164" width="852" height="122" fill="${t.panelBg}" stroke="${t.border}"/>
  <text x="42" y="182" class="mono" font-size="11" font-weight="600" fill="${t.textSecondary}" letter-spacing="0.08em">SUBMISSION MATRIX (LAST 52 WEEKS)</text>

  <g transform="translate(766, 173)">
    <text x="-8" y="8" text-anchor="end" class="mono" font-size="10" fill="${t.textSecondary}">LESS</text>
    <rect x="0" y="0" width="9" height="9" fill="${t.heat[0]}"/>
    <rect x="12" y="0" width="9" height="9" fill="${t.heat[1]}"/>
    <rect x="24" y="0" width="9" height="9" fill="${t.heat[2]}"/>
    <rect x="36" y="0" width="9" height="9" fill="${t.heat[3]}"/>
    <rect x="48" y="0" width="9" height="9" fill="${t.heat[4]}"/>
    <text x="64" y="8" class="mono" font-size="10" fill="${t.textSecondary}">MORE</text>
  </g>

  <g>
    ${renderHeatmap(data.last365, t)}
  </g>
</svg>
`;
}

async function main() {
  let data;
  if (isPlaceholder(LEETCODE_USERNAME)) {
    console.log(`LEETCODE_USERNAME is placeholder ("${LEETCODE_USERNAME}"); generating placeholder cards.`);
    data = buildPlaceholderData(LEETCODE_USERNAME);
  } else {
    data = await fetchLeetCodeData(LEETCODE_USERNAME);
    console.log(
      `Fetched LeetCode stats for ${data.username}: total=${data.total} (E:${data.easy}, M:${data.medium}, H:${data.hard}), streak=${data.currentStreak}/${data.longestStreak}`
    );
  }

  const assetsDir = path.resolve(process.cwd(), "assets");
  fs.mkdirSync(assetsDir, { recursive: true });

  for (const mode of ["dark", "light"]) {
    const svg = renderSvg(mode, data);
    const outPath = path.join(assetsDir, `leetcode-${mode}.svg`);
    fs.writeFileSync(outPath, svg, "utf8");
    const sizeKb = (Buffer.byteLength(svg, "utf8") / 1024).toFixed(1);
    console.log(`Wrote ${outPath} (${sizeKb} KB)`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
