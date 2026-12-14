/**
 * Shared System Interface design tokens (Modern Orange palette) and sharp-cornered SVG helpers.
 */

export const SYS_THEMES = {
  dark: {
    bg: "#0A0A0C",
    panelBg: "#111115",
    insetBg: "#0D0D11",
    hudBg: "#1A110B",
    border: "#27272A",
    primary: "#FF6B2C",
    secondary: "#F59E0B",
    hard: "#EF4444",
    amber: "#FBBF24",
    cyan: "#FB923C",
    textPrimary: "#FFFFFF",
    textSecondary: "#A1A1AA",
    track: "#1C1C22",
    heat: ["#18181E", "#431D0E", "#7C3315", "#C24E1E", "#FF6B2C"],
  },
  light: {
    bg: "#FAFAFB",
    panelBg: "#FFFFFF",
    insetBg: "#F7F7F9",
    hudBg: "#FFF3EC",
    border: "#E4E4E7",
    primary: "#EA580C",
    secondary: "#D97706",
    hard: "#DC2626",
    amber: "#B45309",
    cyan: "#C2410C",
    textPrimary: "#18181B",
    textSecondary: "#52525B",
    track: "#F4F4F5",
    heat: ["#F4F4F5", "#FFEDD5", "#FDBA74", "#F97316", "#EA580C"],
  },
};

export function escapeXml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function sharedFontCss() {
  return `
      .sans { font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; }
      .mono { font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }`;
}

export function renderHudHeader(t, width, tagText, rightText, boxWidth = 246) {
  return `
  <g transform="translate(24, 12)">
    <rect x="0" y="0" width="${boxWidth}" height="22" fill="${t.hudBg}" stroke="${t.primary}" stroke-opacity="0.55"/>
    <rect x="10" y="8" width="6" height="6" fill="${t.primary}"/>
    <text x="23" y="15" class="mono" font-size="11" font-weight="600" fill="${t.textPrimary}" letter-spacing="0.06em">${escapeXml(tagText)}</text>
    <text x="${width - 48}" y="15" text-anchor="end" class="mono" font-size="11" font-weight="600" fill="${t.textSecondary}" letter-spacing="0.05em">${escapeXml(rightText)}</text>
  </g>`;
}

export function renderCornerBrackets(t, x, y, w, h, len = 10) {
  return `
  <path d="M ${x} ${y + len} V ${y} H ${x + len}" fill="none" stroke="${t.primary}" stroke-width="1.5"/>
  <path d="M ${x + w - len} ${y} H ${x + w} V ${y + len}" fill="none" stroke="${t.secondary}" stroke-width="1.5"/>
  <path d="M ${x} ${y + h - len} V ${y + h} H ${x + len}" fill="none" stroke="${t.secondary}" stroke-width="1.5"/>
  <path d="M ${x + w - len} ${y + h} H ${x + w} V ${y + h - len}" fill="none" stroke="${t.primary}" stroke-width="1.5"/>`;
}
