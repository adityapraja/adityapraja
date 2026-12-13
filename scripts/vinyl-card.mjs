#!/usr/bin/env node
/**
 * Generates sharp-cornered System Interface "Now Spinning" Vinyl Turntable SVGs (dark & light)
 * featuring Kanye West — My Beautiful Dark Twisted Fantasy album cover inside the spinning vinyl.
 *
 * Zero external runtime network requests (embeds MBDTF cover as inline data URI).
 */

import fs from "node:fs";
import path from "node:path";
import { SYS_THEMES, escapeXml, sharedFontCss, renderHudHeader, renderCornerBrackets } from "./ui-theme.mjs";

const TRACK_TITLE = "Devil in a New Dress";
const ARTIST_LINE = "KANYE WEST  •  MY BEAUTIFUL DARK TWISTED FANTASY";
const COVER_PATH = path.resolve(process.cwd(), "scripts", "mbdtf-cover.jpg");

function buildEqualizerXml(t) {
  const baselineY = 152;
  const xStart = 410;
  const barW = 8;
  const gap = 5;
  const bars = [
    { minH: 6, maxH: 22, midH: 14, dur: "0.75s", accent: "primary" },
    { minH: 10, maxH: 26, midH: 16, dur: "0.92s", accent: "secondary" },
    { minH: 5, maxH: 18, midH: 12, dur: "0.68s", accent: "primary" },
    { minH: 12, maxH: 28, midH: 19, dur: "1.05s", accent: "primary" },
    { minH: 7, maxH: 24, midH: 13, dur: "0.81s", accent: "secondary" },
    { minH: 9, maxH: 27, midH: 18, dur: "0.88s", accent: "primary" },
    { minH: 4, maxH: 19, midH: 11, dur: "0.72s", accent: "amber" },
    { minH: 11, maxH: 25, midH: 15, dur: "0.96s", accent: "secondary" },
    { minH: 6, maxH: 22, midH: 14, dur: "0.79s", accent: "primary" },
    { minH: 10, maxH: 28, midH: 17, dur: "1.12s", accent: "primary" },
    { minH: 5, maxH: 20, midH: 12, dur: "0.84s", accent: "secondary" },
    { minH: 8, maxH: 24, midH: 15, dur: "0.71s", accent: "primary" },
    { minH: 6, maxH: 21, midH: 11, dur: "0.93s", accent: "cyan" },
    { minH: 11, maxH: 26, midH: 18, dur: "0.86s", accent: "primary" },
    { minH: 7, maxH: 18, midH: 13, dur: "0.77s", accent: "secondary" },
    { minH: 9, maxH: 25, midH: 16, dur: "1.02s", accent: "primary" },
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
  const H = 214;

  const vinylStroke = mode === "dark" ? "#27272A" : "#D4D4D8";
  const vinylBody = mode === "dark" ? "#09090B" : "#18181B";
  const vinylGroove = mode === "dark" ? "#1E1E26" : "#2E2E36";
  const vinylSheen = mode === "dark" ? "#3F3F46" : "#52525B";
  const goldTrim = "#D4AF37";

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-labelledby="vinyl-title vinyl-desc">
  <title id="vinyl-title">Now Spinning — Devil in a New Dress (Kanye West)</title>
  <desc id="vinyl-desc">Sharp-cornered System Interface turntable deck spinning a vinyl record with circular My Beautiful Dark Twisted Fantasy album art and live equalizer bars.</desc>
  <defs>
    <style>${sharedFontCss()}</style>
    <clipPath id="vinyl-center-clip-${mode}">
      <circle cx="0" cy="0" r="25"/>
    </clipPath>
  </defs>

  <!-- Outer System Interface Container -->
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" fill="${t.bg}" stroke="${t.border}"/>

  ${renderHudHeader(t, W, "[ AUDIO ] // NOW SPINNING", "DECK: MK-II  •  33⅓ RPM  •  VINYL_LP", 232)}

  <!-- Left Panel: Turntable Deck & Spinning Vinyl -->
  <rect x="24" y="46" width="232" height="152" fill="${t.panelBg}" stroke="${t.border}"/>
  ${renderCornerBrackets(t, 24, 46, 232, 152, 9)}

  <!-- Platter Recessed Square Housing -->
  <rect x="36" y="56" width="132" height="132" fill="${t.insetBg}" stroke="${t.border}"/>
  <rect x="40" y="60" width="4" height="4" fill="${t.primary}"/>
  <rect x="160" y="60" width="4" height="4" fill="${t.secondary}"/>
  <rect x="40" y="180" width="4" height="4" fill="${t.secondary}"/>
  <rect x="160" y="180" width="4" height="4" fill="${t.primary}"/>

  <!-- Spinning Vinyl Record (centered at 102, 122) -->
  <g transform="translate(102, 122)">
    <g>
      <animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="4.2s" repeatCount="indefinite"/>
      <!-- Vinyl Disc & Concentric Grooves -->
      <circle cx="0" cy="0" r="59" fill="${vinylBody}" stroke="${vinylStroke}" stroke-width="1.2"/>
      <circle cx="0" cy="0" r="54" fill="none" stroke="${vinylGroove}" stroke-width="0.9"/>
      <circle cx="0" cy="0" r="49" fill="none" stroke="${vinylGroove}" stroke-width="0.9"/>
      <circle cx="0" cy="0" r="44" fill="none" stroke="${vinylGroove}" stroke-width="0.9"/>
      <circle cx="0" cy="0" r="39" fill="none" stroke="${vinylGroove}" stroke-width="0.9"/>

      <!-- Specular Groove Markers (makes rotation unmistakably visible) -->
      <path d="M -42 -42 L -34 -34 M 42 42 L 34 34" stroke="${vinylSheen}" stroke-width="2" opacity="0.65"/>
      <path d="M 46 -32 L 37 -26 M -46 32 L -37 26" stroke="${t.primary}" stroke-width="1.5" opacity="0.5"/>

      <!-- Circular MBDTF Album Cover Inside Vinyl Center -->
      <circle cx="0" cy="0" r="26.5" fill="#A61C28" stroke="${goldTrim}" stroke-width="1.5"/>
      <image href="${coverDataUri}" x="-26" y="-26" width="52" height="52" clip-path="url(#vinyl-center-clip-${mode})" preserveAspectRatio="xMidYMid slice"/>

      <!-- Circular Center Spindle -->
      <circle cx="0" cy="0" r="4.2" fill="${t.bg}" stroke="${goldTrim}" stroke-width="1.2"/>
      <circle cx="0" cy="0" r="1.5" fill="${t.primary}"/>
    </g>
  </g>

  <!-- Sharp Geometric Tonearm Assembly (pivot 198,66 -> stylus lands on groove at ~149,139) -->
  <g transform="translate(198, 66)">
    <!-- Pivot Base Box -->
    <rect x="-11" y="-9" width="22" height="22" fill="${t.insetBg}" stroke="${t.border}"/>
    <rect x="-4" y="-2" width="8" height="8" fill="${t.secondary}"/>
    <!-- Tracking Arm (gentle micro-sway on groove) -->
    <g>
      <animateTransform attributeName="transform" type="rotate" values="34;35.5;34;32.8;34" dur="3.6s" repeatCount="indefinite"/>
      <rect x="-3" y="-18" width="6" height="11" fill="${t.textSecondary}"/>
      <rect x="-2" y="0" width="4" height="76" fill="${t.textPrimary}"/>
      <!-- Sharp Headshell & Cartridge -->
      <rect x="-5" y="72" width="10" height="16" fill="${t.hudBg}" stroke="${t.primary}" stroke-width="1.2"/>
      <rect x="-2" y="86" width="4" height="5" fill="${t.primary}"/>
    </g>
  </g>

  <!-- Turntable Pitch / Status Readout -->
  <rect x="178" y="168" width="66" height="20" fill="${t.insetBg}" stroke="${t.border}"/>
  <rect x="184" y="175" width="6" height="6" fill="${t.primary}">
    <animate attributeName="opacity" values="1;0.3;1" dur="1.6s" repeatCount="indefinite"/>
  </rect>
  <text x="195" y="182" class="mono" font-size="9.5" font-weight="600" fill="${t.textPrimary}">ACTIVE</text>

  <!-- Right Panel: Album Sleeve, Track Telemetry & Equalizer -->
  <rect x="270" y="46" width="606" height="152" fill="${t.panelBg}" stroke="${t.border}"/>
  ${renderCornerBrackets(t, 270, 46, 606, 152, 9)}

  <!-- Sharp MBDTF Sleeve Card -->
  <rect x="288" y="62" width="104" height="104" fill="#A61C28" stroke="${goldTrim}" stroke-width="1.5"/>
  <image href="${coverDataUri}" x="290" y="64" width="100" height="100" preserveAspectRatio="xMidYMid slice"/>
  <rect x="288" y="172" width="104" height="16" fill="${t.insetBg}" stroke="${t.border}"/>
  <text x="340" y="183.5" text-anchor="middle" class="mono" font-size="9.5" font-weight="600" fill="${t.textSecondary}" letter-spacing="0.06em">LP // MBDTF_10</text>

  <!-- Now Playing Tag & Metadata -->
  <rect x="410" y="62" width="114" height="18" fill="${t.hudBg}" stroke="${t.primary}" stroke-opacity="0.55"/>
  <rect x="418" y="68" width="6" height="6" fill="${t.primary}">
    <animate attributeName="opacity" values="1;0.35;1" dur="1.8s" repeatCount="indefinite"/>
  </rect>
  <text x="429" y="74.5" class="mono" font-size="10" font-weight="600" fill="${t.textPrimary}" letter-spacing="0.06em">NOW_PLAYING</text>
  <text x="858" y="74.5" text-anchor="end" class="mono" font-size="10" font-weight="600" fill="${t.textSecondary}" letter-spacing="0.05em">CH: STEREO  •  24-BIT / 96KHZ</text>

  <text x="410" y="102" class="sans" font-size="22" font-weight="600" fill="${t.textPrimary}">${escapeXml(TRACK_TITLE)}</text>
  <text x="410" y="119" class="mono" font-size="10.5" font-weight="600" fill="${t.secondary}" letter-spacing="0.05em">${escapeXml(ARTIST_LINE)}</text>

  <!-- 16-Bar Live Equalizer -->
  ${buildEqualizerXml(t)}

  <!-- Sharp Track Progress Scrubber -->
  <rect x="410" y="164" width="448" height="6" fill="${t.track}"/>
  <rect x="410" y="164" width="180" height="6" fill="${t.primary}">
    <animate attributeName="width" values="24;448;24" keyTimes="0;0.96;1" dur="18s" repeatCount="indefinite"/>
  </rect>
  <rect x="588" y="162" width="4" height="10" fill="${t.textPrimary}">
    <animate attributeName="x" values="432;854;432" keyTimes="0;0.96;1" dur="18s" repeatCount="indefinite"/>
  </rect>

  <text x="410" y="185" class="mono" font-size="9.5" font-weight="600" fill="${t.textSecondary}">TRACK_08  •  05:52</text>
  <text x="858" y="185" text-anchor="end" class="mono" font-size="9.5" font-weight="600" fill="${t.primary}">HI-FI ANALOG</text>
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
