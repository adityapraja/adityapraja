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
import { SYS_THEMES as THEMES, escapeXml, sharedFontCss, renderHudHeader, renderCornerBrackets } from "./ui-theme.mjs";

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

function renderRecentHeatmap(last365, t) {
  // Recent half only: last 26 weeks aligned Sunday (row 0) to Saturday (row 6)
  const today = last365[last365.length - 1];
  const recentCount = 25 * 7 + today.dow + 1;
  const recentDays = last365.slice(-recentCount);

  const cellW = 11;
  const cellH = 11;
  const gapX = 3.8;
  const gapY = 2.8;
  const pitchX = cellW + gapX;
  const pitchY = cellH + gapY;
  const startX = 475;
  const startY = 81;

  const cells = [];
  for (let i = 0; i < recentDays.length; i++) {
    const col = Math.floor(i / 7);
    const row = i % 7;
    if (col >= 26) continue;
    const x = startX + col * pitchX;
    const y = startY + row * pitchY;
    const lvl = heatLevel(recentDays[i].count);
    cells.push(
      `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${cellW}" height="${cellH}" fill="${t.heat[lvl]}"/>`
    );
  }
  return cells.join("\n    ");
}

function renderSvg(mode, data) {
  const t = THEMES[mode];
  const W = 900;
  const H = 202;

  const totalNum = data.placeholder ? 0 : Math.max(1, Number(data.total));
  const easyW = data.placeholder ? 0 : Math.max(4, Math.round((Number(data.easy) / totalNum) * 112));
  const medW = data.placeholder ? 0 : Math.max(4, Math.round((Number(data.medium) / totalNum) * 112));
  const hardW = data.placeholder ? 0 : Math.max(4, Math.round((Number(data.hard) / totalNum) * 116));

  const statusText = data.placeholder
    ? "STATUS: PLACEHOLDER // SET LEETCODE_USERNAME"
    : `SYNC: ${data.updatedAt}  •  ACTIVE: ${data.activeDaysYear}D/1Y`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-labelledby="lc-title lc-desc">
  <title id="lc-title">LeetCode Telemetry — ${escapeXml(data.username)}</title>
  <desc id="lc-desc">LeetCode solved counts, difficulty split, streaks, and recent 26-week submission heatmap.</desc>
  <defs>
    <style>${sharedFontCss()}</style>
  </defs>

  <!-- Outer System Interface Container -->
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" fill="${t.bg}" stroke="${t.border}"/>

  ${renderHudHeader(t, W, `[ LEETCODE ] // ${data.username}`, statusText, 246)}

  <!-- Left Half: Stats & Difficulty Details -->
  <rect x="24" y="46" width="419" height="140" fill="${t.panelBg}" stroke="${t.border}"/>
  ${renderCornerBrackets(t, 24, 46, 419, 140, 9)}

  <text x="42" y="66" class="mono" font-size="10.5" font-weight="600" fill="${t.textSecondary}" letter-spacing="0.06em">TOTAL SOLVED</text>
  <text x="42" y="102" class="sans" font-size="34" font-weight="600" fill="${t.textPrimary}">${escapeXml(data.total)}</text>

  <line x1="160" y1="58" x2="160" y2="108" stroke="${t.border}"/>

  <text x="176" y="66" class="mono" font-size="10.5" font-weight="600" fill="${t.textSecondary}" letter-spacing="0.06em">CUR_STREAK</text>
  <text x="176" y="100" class="sans" font-size="26" font-weight="600" fill="${t.primary}">${escapeXml(data.currentStreak)}${data.placeholder ? "" : "d"}</text>

  <line x1="302" y1="58" x2="302" y2="108" stroke="${t.border}"/>

  <text x="318" y="66" class="mono" font-size="10.5" font-weight="600" fill="${t.textSecondary}" letter-spacing="0.06em">MAX_STREAK</text>
  <text x="318" y="100" class="sans" font-size="26" font-weight="600" fill="${t.secondary}">${escapeXml(data.longestStreak)}${data.placeholder ? "" : "d"}</text>

  <line x1="42" y1="118" x2="425" y2="118" stroke="${t.border}"/>

  <!-- Difficulty Split (3 compact columns) -->
  <text x="42" y="140" class="mono" font-size="10.5" font-weight="600" fill="${t.primary}">EASY</text>
  <text x="154" y="140" text-anchor="end" class="mono" font-size="11.5" font-weight="600" fill="${t.textPrimary}">${escapeXml(data.easy)}</text>
  <rect x="42" y="150" width="112" height="7" fill="${t.track}"/>
  <rect x="42" y="150" width="${easyW}" height="7" fill="${t.primary}"/>

  <text x="176" y="140" class="mono" font-size="10.5" font-weight="600" fill="${t.secondary}">MED</text>
  <text x="288" y="140" text-anchor="end" class="mono" font-size="11.5" font-weight="600" fill="${t.textPrimary}">${escapeXml(data.medium)}</text>
  <rect x="176" y="150" width="112" height="7" fill="${t.track}"/>
  <rect x="176" y="150" width="${medW}" height="7" fill="${t.secondary}"/>

  <text x="310" y="140" class="mono" font-size="10.5" font-weight="600" fill="${t.hard}">HARD</text>
  <text x="426" y="140" text-anchor="end" class="mono" font-size="11.5" font-weight="600" fill="${t.textPrimary}">${escapeXml(data.hard)}</text>
  <rect x="310" y="150" width="116" height="7" fill="${t.track}"/>
  <rect x="310" y="150" width="${hardW}" height="7" fill="${t.hard}"/>

  <text x="42" y="175" class="mono" font-size="9.5" font-weight="600" fill="${t.textSecondary}" letter-spacing="0.05em">DIFFICULTY_SPLIT  •  AC_VERIFIED</text>

  <!-- Right Half: Recent 26-Week Heatmap -->
  <rect x="457" y="46" width="419" height="140" fill="${t.panelBg}" stroke="${t.border}"/>
  ${renderCornerBrackets(t, 457, 46, 419, 140, 9)}

  <text x="475" y="66" class="mono" font-size="10.5" font-weight="600" fill="${t.textSecondary}" letter-spacing="0.06em">MATRIX (RECENT 26W)</text>

  <g transform="translate(765, 57)">
    <text x="-6" y="8" text-anchor="end" class="mono" font-size="9.5" fill="${t.textSecondary}">LESS</text>
    <rect x="0" y="0" width="8" height="8" fill="${t.heat[0]}"/>
    <rect x="11" y="0" width="8" height="8" fill="${t.heat[1]}"/>
    <rect x="22" y="0" width="8" height="8" fill="${t.heat[2]}"/>
    <rect x="33" y="0" width="8" height="8" fill="${t.heat[3]}"/>
    <rect x="44" y="0" width="8" height="8" fill="${t.heat[4]}"/>
    <text x="58" y="8" class="mono" font-size="9.5" fill="${t.textSecondary}">MORE</text>
  </g>

  <g>
    ${renderRecentHeatmap(data.last365, t)}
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
