/**
 * Shared System Interface design tokens and sharp-cornered SVG frame helpers
 * derived from docs/system-interface-7-DESIGN.md.
 */

export const SYS_THEMES = {
  dark: {
    bg: "#0A0A0C",
    panelBg: "#111115",
    insetBg: "#0D0D11",
    hudBg: "#131612",
    border: "#27272A",
    primary: "#7A9F65",
    secondary: "#756A9F",
    hard: "#C97A63",
    amber: "#D1A158",
    cyan: "#5B9AA0",
    textPrimary: "#FFFFFF",
    textSecondary: "#A1A1AA",
    track: "#1C1C22",
    heat: ["#18181E", "#283623", "#445D3A", "#5F7E50", "#7A9F65"],
  },
  light: {
    bg: "#FAFAFB",
    panelBg: "#FFFFFF",
    insetBg: "#F7F7F9",
    hudBg: "#F1F5EE",
    border: "#E4E4E7",
    primary: "#4E733B",
    secondary: "#5B5086",
    hard: "#B55D47",
    amber: "#A87424",
    cyan: "#3B747A",
    textPrimary: "#18181B",
    textSecondary: "#52525B",
    track: "#F4F4F5",
    heat: ["#F4F4F5", "#D7E4CE", "#A7C496", "#789F63", "#4E733B"],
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
