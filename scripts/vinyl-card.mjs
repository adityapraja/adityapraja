#!/usr/bin/env node
/**
 * Generates clean sharp-cornered System Interface "Now Spinning" Vinyl SVGs (dark & light)
 * featuring Frank Ocean — Pyramids with the original Channel Orange cover inside the vinyl and beside the track info.
 */

import fs from "node:fs";
import path from "node:path";
import { SYS_THEMES, escapeXml, sharedFontCss, renderHudHeader } from "./ui-theme.mjs";

const TRACK_TITLE = "Pyramids";
const ARTIST_LINE = "FRANK OCEAN  •  CHANNEL ORANGE";
const COVER_PATH = path.resolve(process.cwd(), "scripts", "channel-orange-cover.jpg");

function buildEqualizerXml(t, xStart = 296) {
  const baselineY = 148;
  const barW = 8;
  const gap = 6;
  const bars = [
    { minH: 6, maxH: 20, midH: 13, dur: "0.75s", accent: "primary" },
    { minH: 9, maxH: 24, midH: 15, dur: "0.92s", accent: "secondary" },
    { minH: 5, maxH: 17, midH: 11, dur: "0.68s", accent: "primary" },
    { minH: 11, maxH: 26, midH: 18, dur: "1.05s", accent: "primary" },
    { minH: 7, maxH: 22, midH: 12, dur: "0.81s", accent: "secondary" },
    { minH: 9, maxH: 25, midH: 17, dur: "0.88s", accent: "primary" },
    { minH: 4, maxH: 18, midH: 10, dur: "0.72s", accent: "amber" },
    { minH: 10, maxH: 23, midH: 14, dur: "0.96s", accent: "secondary" },
    { minH: 6, maxH: 20, midH: 13, dur: "0.79s", accent: "primary" },
    { minH: 10, maxH: 26, midH: 16, dur: "1.12s", accent: "primary" },
    { minH: 5, maxH: 19, midH: 11, dur: "0.84s", accent: "secondary" },
    { minH: 8, maxH: 22, midH: 14, dur: "0.71s", accent: "primary" },
    { minH: 6, maxH: 20, midH: 11, dur: "0.93s", accent: "cyan" },
    { minH: 10, maxH: 24, midH: 17, dur: "0.86s", accent: "primary" },
    { minH: 7, maxH: 17, midH: 12, dur: "0.77s", accent: "secondary" },
    { minH: 9, maxH: 23, midH: 15, dur: "1.02s", accent: "primary" },
  ];

  return bars
    .map((b, idx) => {
      const x = xStart + idx * (barW + gap);
      const color = t[b.accent] || t.primary;
      const hVals = `${b.minH};${b.maxH};${b.midH};${b.maxH - 3};${b.minH}`;
      const yVals = `${baselineY - b.minH};${baselineY - b.maxH};${baselineY - b.midH};${baselineY - (b.maxH - 3)};${baselineY - b.minH}`;
      return `<rect x="${x}" y="${baselineY - b.minH}" width="${barW}" height="${b.minH}" fill="${color}">
      <animate attributeName="height" values="${hVals}" dur="${b.dur}" repeatCount="indefinite"/>
      <animate attributeName="y" values="${yVals}" dur="${b.dur}" repeatCount="indefinite"/>
    </rect>`;
    })
    .join("\n  ");
}

function renderSvg(mode, coverDataUri) {
  const t = SYS_THEMES[mode];
  const W = 900;
  const H = 204;

  const vinylStroke = mode === "dark" ? "#27272A" : "#D4D4D8";
  const vinylBody = mode === "dark" ? "#09090B" : "#18181B";
  const vinylGroove = mode === "dark" ? "#1E1E26" : "#2E2E36";
  const vinylSheen = mode === "dark" ? "#3F3F46" : "#52525B";
  const goldTrim = "#D4AF37";

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-labelledby="vinyl-title vinyl-desc">
  <title id="vinyl-title">Now Spinning — Pyramids (Frank Ocean)</title>
  <desc id="vinyl-desc">Minimal System Interface turntable deck spinning a vinyl record with the original Channel Orange cover, a side album cover, and live equalizer bars.</desc>
  <defs>
    <style>${sharedFontCss()}</style>
    <clipPath id="vinyl-center-clip-${mode}">
      <circle cx="0" cy="0" r="25"/>
    </clipPath>
  </defs>

  <!-- Outer System Interface Container -->
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" fill="${t.bg}" stroke="${t.border}"/>

  ${renderHudHeader(t, W, "[ NOW PLAYING ]", "33⅓ RPM  •  VINYL")}

  <!-- Left Panel: Turntable Deck & Spinning Vinyl -->
  <rect x="24" y="46" width="142" height="142" fill="${t.panelBg}" stroke="${t.border}"/>

  <!-- Spinning Vinyl Record (centered at 95, 117) -->
  <g transform="translate(95, 117)">
    <g>
      <animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="4.2s" repeatCount="indefinite"/>
      <circle cx="0" cy="0" r="57" fill="${vinylBody}" stroke="${vinylStroke}" stroke-width="1.2"/>
      <circle cx="0" cy="0" r="52" fill="none" stroke="${vinylGroove}" stroke-width="0.9"/>
      <circle cx="0" cy="0" r="46" fill="none" stroke="${vinylGroove}" stroke-width="0.9"/>
      <circle cx="0" cy="0" r="40" fill="none" stroke="${vinylGroove}" stroke-width="0.9"/>

      <!-- Subtle Specular Groove Markers -->
      <path d="M -40 -40 L -32 -32 M 40 40 L 32 32" stroke="${vinylSheen}" stroke-width="2" opacity="0.6"/>
      <path d="M 44 -30 L 36 -25 M -44 30 L -36 25" stroke="${t.primary}" stroke-width="1.5" opacity="0.5"/>

      <!-- Original Channel Orange cover label -->
      <circle cx="0" cy="0" r="26.5" fill="#F97316" stroke="${goldTrim}" stroke-width="1.5"/>
      <image href="${coverDataUri}" x="-26" y="-26" width="52" height="52" clip-path="url(#vinyl-center-clip-${mode})" preserveAspectRatio="xMidYMid slice"/>

      <!-- Circular Center Spindle -->
      <circle cx="0" cy="0" r="4.2" fill="${t.bg}" stroke="${goldTrim}" stroke-width="1.2"/>
      <circle cx="0" cy="0" r="1.5" fill="${t.primary}"/>
    </g>
  </g>

  <!-- Sharp Geometric Tonearm -->
  <g transform="translate(152, 63)">
    <rect x="-10" y="-8" width="20" height="20" fill="${t.insetBg}" stroke="${t.border}"/>
    <rect x="-4" y="-2" width="8" height="8" fill="${t.secondary}"/>
    <g>
      <animateTransform attributeName="transform" type="rotate" values="20;21.5;20;18.8;20" dur="3.6s" repeatCount="indefinite"/>
      <rect x="-3" y="-16" width="6" height="10" fill="${t.textSecondary}"/>
      <rect x="-2" y="0" width="4" height="74" fill="${t.textPrimary}"/>
      <rect x="-5" y="70" width="10" height="15" fill="${t.hudBg}" stroke="${t.primary}" stroke-width="1.2"/>
      <rect x="-2" y="83" width="4" height="5" fill="${t.primary}"/>
    </g>
  </g>

  <!-- Middle Panel: Album Cover -->
  <rect x="180" y="46" width="142" height="142" fill="${t.panelBg}" stroke="${t.border}"/>
  <rect x="194" y="60" width="114" height="114" fill="${t.hudBg}" stroke="${t.border}"/>
  <image href="${coverDataUri}" x="197" y="63" width="108" height="108" preserveAspectRatio="xMidYMid slice"/>

  <!-- Right Panel: Music Player Visual -->
  <rect x="336" y="46" width="540" height="142" fill="${t.panelBg}" stroke="${t.border}"/>

  <text x="362" y="82" class="sans" font-size="24" font-weight="600" fill="${t.textPrimary}">${escapeXml(TRACK_TITLE)}</text>
  <text x="362" y="102" class="mono" font-size="11" font-weight="600" fill="${t.secondary}" letter-spacing="0.05em">${escapeXml(ARTIST_LINE)}</text>

  <!-- Live Equalizer -->
  ${buildEqualizerXml(t, 362)}

  <!-- Track Progress Scrubber -->
  <rect x="362" y="162" width="488" height="5" fill="${t.track}"/>
  <rect x="362" y="162" width="158" height="5" fill="${t.primary}">
    <animate attributeName="width" values="24;488;24" keyTimes="0;0.96;1" dur="18s" repeatCount="indefinite"/>
  </rect>
  <rect x="708" y="159.5" width="4" height="10" fill="${t.textPrimary}">
    <animate attributeName="x" values="384;846;384" keyTimes="0;0.96;1" dur="18s" repeatCount="indefinite"/>
  </rect>
  <text x="850" y="150" text-anchor="end" class="mono" font-size="10" font-weight="600" fill="${t.textSecondary}">TRACK_07  •  09:54</text>
</svg>
`;
}

function main() {
  if (!fs.existsSync(COVER_PATH)) {
    throw new Error(`Missing album cover at ${COVER_PATH}`);
  }
  const coverB64 = fs.readFileSync(COVER_PATH).toString("base64");
  const coverDataUri = `data:image/jpeg;base64,${coverB64}`;

  const assetsDir = path.resolve(process.cwd(), "assets");
  fs.mkdirSync(assetsDir, { recursive: true });

  for (const mode of ["dark", "light"]) {
    const svg = renderSvg(mode, coverDataUri);
    const outPath = path.join(assetsDir, `vinyl-${mode}.svg`);
    fs.writeFileSync(outPath, svg, "utf8");
    const sizeKb = (Buffer.byteLength(svg, "utf8") / 1024).toFixed(1);
    console.log(`Wrote ${outPath} (${sizeKb} KB)`);
  }
}

main();
