#!/usr/bin/env node
/**
 * Generates animated sharp-cornered brick-breaker dot-matrix hero SVGs (dark & light)
 * styled after docs/system-interface-7-DESIGN.md.
 *
 * Features:
 *  - Physics-simulated ball, smart paddle, and 5x7 dot-matrix bricks
 *  - Brick impact flash + 3-fragment pixel shatter sparks
 *  - Real-time HUD SCORE & BRICKS counter synced to collision timestamps
 *  - Paddle core & wall edge bounce pulses
 *  - Catchable [+W] power-up drop that widens the paddle mid-round
 *
 * Zero dependencies. Edit HERO_NAME below (or pass HERO_NAME env var) and run:
 *   node scripts/generate-hero.mjs
 */

import fs from "node:fs";
import path from "node:path";

const HERO_NAME = (process.env.HERO_NAME || "ADITYA").toUpperCase();

const CANVAS_W = 900;
const CANVAS_H = 300;

const FIELD = {
  x: 24,
  y: 44,
  w: 852,
  h: 238,
};

const PADDLE = {
  w: 100,
  wideW: 148,
  h: 8,
  y: 260,
};

const BALL_R = 5.5;
const T_PLAY = 11.4;
const T_FADEOUT = 11.9;
const T_REBUILD_START = 12.05;
const T_REBUILD_END = 12.8;
const T_TOTAL = 13.6;

// 5x7 dot-matrix glyphs ('#' = lit, '.' = unlit)
const GLYPHS = {
  A: ["..#..", ".#.#.", "#...#", "#####", "#...#", "#...#", "#...#"],
  B: ["####.", "#...#", "#...#", "####.", "#...#", "#...#", "####."],
  C: [".####", "#....", "#....", "#....", "#....", "#....", ".####"],
  D: ["####.", "#...#", "#...#", "#...#", "#...#", "#...#", "####."],
  E: ["#####", "#....", "#....", "####.", "#....", "#....", "#####"],
  F: ["#####", "#....", "#....", "####.", "#....", "#....", "#...."],
  G: [".####", "#....", "#....", "#.###", "#...#", "#...#", ".####"],
  H: ["#...#", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  I: ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "#####"],
  J: ["..###", "...#.", "...#.", "...#.", "#..#.", "#..#.", ".##.."],
  K: ["#...#", "#..#.", "#.#..", "##...", "#.#..", "#..#.", "#...#"],
  L: ["#....", "#....", "#....", "#....", "#....", "#....", "#####"],
  M: ["#...#", "##.##", "#.#.#", "#...#", "#...#", "#...#", "#...#"],
  N: ["#...#", "##..#", "#.#.#", "#..##", "#...#", "#...#", "#...#"],
  O: [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  P: ["####.", "#...#", "#...#", "####.", "#....", "#....", "#...."],
  Q: [".###.", "#...#", "#...#", "#...#", "#.#.#", "#..#.", ".##.#"],
  R: ["####.", "#...#", "#...#", "####.", "#.#..", "#..#.", "#...#"],
  S: [".####", "#....", "#....", ".###.", "....#", "....#", "####."],
  T: ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "..#.."],
  U: ["#...#", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  V: ["#...#", "#...#", "#...#", "#...#", ".#.#.", ".#.#.", "..#.."],
  W: ["#...#", "#...#", "#...#", "#...#", "#.#.#", "##.##", "#...#"],
  X: ["#...#", ".#.#.", "..#..", "..#..", "..#..", ".#.#.", "#...#"],
  Y: ["#...#", ".#.#.", "..#..", "..#..", "..#..", "..#..", "..#.."],
  Z: ["#####", "....#", "...#.", "..#..", ".#...", "#....", "#####"],
  "0": [".###.", "#..##", "#.#.#", "#.#.#", "##..#", "#...#", ".###."],
  "1": ["..#..", ".##..", "..#..", "..#..", "..#..", "..#..", ".###."],
  "2": [".###.", "#...#", "....#", "..##.", ".#...", "#....", "#####"],
  "3": ["####.", "....#", "....#", ".###.", "....#", "....#", "####."],
  "4": ["#...#", "#...#", "#...#", "#####", "....#", "....#", "....#"],
  "5": ["#####", "#....", "####.", "....#", "....#", "#...#", ".###."],
  "6": [".###.", "#....", "####.", "#...#", "#...#", "#...#", ".###."],
  "7": ["#####", "....#", "...#.", "..#..", ".#...", ".#...", ".#..."],
  "8": [".###.", "#...#", "#...#", ".###.", "#...#", "#...#", ".###."],
  "9": [".###.", "#...#", "#...#", ".####", "....#", "...#.", ".##.."],
  " ": [".....", ".....", ".....", ".....", ".....", ".....", "....."],
  "-": [".....", ".....", ".....", "#####", ".....", ".....", "....."],
  "_": [".....", ".....", ".....", ".....", ".....", ".....", "#####"],
  ".": [".....", ".....", ".....", ".....", ".....", ".##..", ".##.."],
  ":": [".....", ".##..", ".##..", ".....", ".##..", ".##..", "....."],
  "/": ["....#", "...#.", "...#.", "..#..", ".#...", ".#...", "#...."],
  "!": ["..#..", "..#..", "..#..", "..#..", "..#..", ".....", "..#.."],
  "+": [".....", "..#..", "..#..", "#####", "..#..", "..#..", "....."],
};

const THEMES = {
  dark: {
    bg: "#0A0A0C",
    panelBg: "#0F0F13",
    hudBg: "#131612",
    border: "#27272A",
    primary: "#7A9F65",
    secondary: "#756A9F",
    flash: "#FFFFFF",
    textPrimary: "#FFFFFF",
    textSecondary: "#A1A1AA",
    unlitDot: "#7A9F65",
    unlitOpacity: 0.08,
    ball: "#FFFFFF",
    ballGlow: "#756A9F",
    paddle: "#756A9F",
    paddleCore: "#7A9F65",
    gridDot: "#7A9F65",
    gridOpacity: 0.055,
  },
  light: {
    bg: "#FAFAFB",
    panelBg: "#FFFFFF",
    hudBg: "#F1F5EE",
    border: "#E4E4E7",
    primary: "#4E733B",
    secondary: "#5B5086",
    flash: "#18181B",
    textPrimary: "#18181B",
    textSecondary: "#52525B",
    unlitDot: "#18181B",
    unlitOpacity: 0.07,
    ball: "#18181B",
    ballGlow: "#5B5086",
    paddle: "#5B5086",
    paddleCore: "#4E733B",
    gridDot: "#18181B",
    gridOpacity: 0.04,
  },
};

function buildMatrix(name) {
  const chars = [...name].map((ch) => GLYPHS[ch] || GLYPHS[" "]);
  const totalCols = Math.max(1, chars.length * 5 + Math.max(0, chars.length - 1));
  const rows = 7;

  const maxGridW = FIELD.w - 110;
  const maxGridH = 112;

  const pitchX = maxGridW / totalCols;
  const pitchY = maxGridH / rows;
  const pitch = Math.min(pitchX, pitchY, 17);
  const gap = Math.max(2.5, pitch * 0.24);
  const dotSize = pitch - gap;

  const gridW = totalCols * pitch - gap;
  const gridH = rows * pitch - gap;
  const startX = FIELD.x + (FIELD.w - gridW) / 2;
  const startY = FIELD.y + 24;

  const cells = [];
  for (let cIdx = 0; cIdx < chars.length; cIdx++) {
    const glyph = chars[cIdx];
    const colOffset = cIdx * 6;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < 5; c++) {
        const col = colOffset + c;
        const x = startX + col * pitch;
        const y = startY + r * pitch;
        const lit = glyph[r][c] === "#";
        cells.push({
          id: cells.length,
          col,
          row: r,
          x,
          y,
          w: dotSize,
          h: dotSize,
          cx: x + dotSize / 2,
          cy: y + dotSize / 2,
          lit,
        });
      }
    }
  }
  return { cells, gridW, gridH, startX, startY, dotSize, pitch, totalCols, rows };
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function simulateAttempt(bricks, speed, angleDeg) {
  const rad = (angleDeg * Math.PI) / 180;
  const startX = FIELD.x + FIELD.w / 2;
  const startY = PADDLE.y - BALL_R - 1;

  let bx = startX;
  let by = startY;
  let vx = Math.sin(rad) * speed;
  let vy = -Math.cos(rad) * speed;

  const alive = bricks.map(() => true);
  const hitTimes = new Array(bricks.length).fill(null);
  const brickHits = [];
  const paddleHits = [];
  const wallHits = []; // { side: 'left'|'right'|'top', t, pos }
  let powerUp = null; // { spawnT, spawnX, spawnY, catchT, endT }

  let broken = 0;
  const dt = 0.003;
  const steps = Math.floor(T_PLAY / dt);

  const leftWall = FIELD.x + BALL_R + 2;
  const rightWall = FIELD.x + FIELD.w - BALL_R - 2;
  const topWall = FIELD.y + BALL_R + 2;
  const paddleTop = PADDLE.y - BALL_R;

  let curPaddleW = PADDLE.w;
  let px = clamp(bx - curPaddleW / 2, FIELD.x + 8, FIELD.x + FIELD.w - curPaddleW - 8);
  const vertices = [{ t: 0, x: bx, y: by, px, pw: curPaddleW }];
  let lastSampleT = 0;

  for (let s = 1; s <= steps; s++) {
    const t = s * dt;
    bx += vx * dt;
    by += vy * dt;

    // Power-up expiry
    if (powerUp && powerUp.catchT !== null && t >= powerUp.endT && curPaddleW !== PADDLE.w) {
      const center = px + curPaddleW / 2;
      curPaddleW = PADDLE.w;
      px = clamp(center - curPaddleW / 2, FIELD.x + 8, FIELD.x + FIELD.w - curPaddleW - 8);
    }

    // Power-up falling check
    if (powerUp && powerUp.catchT === null) {
      const puY = powerUp.spawnY + (t - powerUp.spawnT) * 165;
      if (puY >= PADDLE.y - 6) {
        powerUp.catchT = t;
        powerUp.endT = Math.min(T_PLAY - 0.3, t + 4.0);
        const center = px + curPaddleW / 2;
        curPaddleW = PADDLE.wideW;
        px = clamp(center - curPaddleW / 2, FIELD.x + 8, FIELD.x + FIELD.w - curPaddleW - 8);
      }
    }

    // Paddle tracks ball smoothly and aims offset toward remaining bricks (or falling power-up)
    let aimTargetX = bx;
    let aimOffset = 0;
    if (powerUp && powerUp.catchT === null && by < PADDLE.y - 70) {
      // Drift subtly toward falling power-up when ball is high
      aimTargetX = powerUp.spawnX;
    } else if (vy > 0 && by > PADDLE.y - 65) {
      let targetBrick = null;
      let minDist = Infinity;
      for (let i = 0; i < bricks.length; i++) {
        if (!alive[i]) continue;
        const d = Math.abs(bricks[i].cx - bx) + bricks[i].cy * 0.25;
        if (d < minDist) {
          minDist = d;
          targetBrick = bricks[i];
        }
      }
      if (targetBrick) {
        const desiredAngle = clamp(Math.atan2(targetBrick.cx - bx, PADDLE.y - targetBrick.cy), -0.9, 0.9);
        aimOffset = -clamp(desiredAngle / 0.85, -0.75, 0.75) * (curPaddleW * 0.42);
      }
    }
    const targetPx = clamp(aimTargetX - curPaddleW / 2 + aimOffset, FIELD.x + 8, FIELD.x + FIELD.w - curPaddleW - 8);
    px += (targetPx - px) * Math.min(1, dt * 18);

    let bounced = false;

    // Wall collisions
    if (bx <= leftWall) {
      bx = leftWall;
      vx = Math.abs(vx);
      wallHits.push({ side: "left", t, pos: by });
      bounced = true;
    } else if (bx >= rightWall) {
      bx = rightWall;
      vx = -Math.abs(vx);
      wallHits.push({ side: "right", t, pos: by });
      bounced = true;
    }

    if (by <= topWall) {
      by = topWall;
      vy = Math.abs(vy);
      wallHits.push({ side: "top", t, pos: bx });
      bounced = true;
    }

    // Paddle bounce
    if (vy > 0 && by >= paddleTop) {
      by = paddleTop;
      const rel = clamp((bx - (px + curPaddleW / 2)) / (curPaddleW / 2), -1, 1);
      const jitter = Math.sin(t * 3.7) * 0.25;
      const bounceAngle = clamp(rel * 0.65 + jitter, -0.95, 0.95);
      const curSpeed = Math.hypot(vx, vy);
      vx = Math.sin(bounceAngle) * curSpeed;
      vy = -Math.cos(bounceAngle) * curSpeed;
      if (Math.abs(vx) < 90) vx = (vx >= 0 ? 1 : -1) * 90;
      paddleHits.push(t);
      bounced = true;
    }

    // Brick collisions
    for (let i = 0; i < bricks.length; i++) {
      if (!alive[i]) continue;
      const b = bricks[i];
      const closestX = clamp(bx, b.x, b.x + b.w);
      const closestY = clamp(by, b.y, b.y + b.h);
      const dx = bx - closestX;
      const dy = by - closestY;
      if (dx * dx + dy * dy <= BALL_R * BALL_R) {
        alive[i] = false;
        hitTimes[i] = t;
        brickHits.push({ idx: i, t, cx: b.cx, cy: b.cy });
        broken++;

        // Spawn power-up from the first brick hit after 2.1s
        if (!powerUp && t >= 2.1 && t <= T_PLAY - 4.0) {
          powerUp = {
            spawnT: t,
            spawnX: b.cx,
            spawnY: b.cy,
            catchT: null,
            endT: null,
          };
        }

        const overlapX = b.w / 2 + BALL_R - Math.abs(bx - b.cx);
        const overlapY = b.h / 2 + BALL_R - Math.abs(by - b.cy);
        if (overlapX < overlapY) {
          vx = -vx;
        } else {
          vy = -vy;
        }
        if (Math.abs(vy) < 160) {
          vy = (vy >= 0 ? 1 : -1) * 160;
        }
        bounced = true;
        break;
      }
    }

    if (bounced || t - lastSampleT >= 0.09) {
      vertices.push({ t, x: bx, y: by, px, pw: curPaddleW });
      lastSampleT = t;
    }
  }

  return {
    broken,
    total: bricks.length,
    hitTimes,
    brickHits,
    paddleHits,
    wallHits,
    powerUp,
    vertices,
  };
}

function runBestSimulation(litBricks) {
  let best = null;
  const speeds = [500, 560, 620];
  const angles = [-38, -29, -21, -14, 14, 21, 29, 38, -44, 44];
  for (const speed of speeds) {
    for (const angle of angles) {
      const sim = simulateAttempt(litBricks, speed, angle);
      if (!best || sim.broken > best.broken) {
        best = sim;
      }
      if (best.broken === best.total) break;
    }
    if (best && best.broken === best.total) break;
  }
  return best;
}

function fmt(n) {
  return Number(n).toFixed(1);
}

function fmtKey(t) {
  return clamp(t / T_TOTAL, 0, 1).toFixed(4);
}

/**
 * Ensures keyTimes are strictly increasing with matching values.
 */
function sanitizeKeyframes(pairs) {
  const sorted = [...pairs].sort((a, b) => a[0] - b[0]);
  const outKt = [];
  const outVal = [];
  let prev = -1;
  for (const [rawKt, val] of sorted) {
    let kt = Number(clamp(rawKt, 0, 1).toFixed(4));
    if (kt <= prev) {
      kt = Number(Math.min(1, prev + 0.0002).toFixed(4));
    }
    if (kt <= prev) continue;
    prev = kt;
    outKt.push(kt.toFixed(4));
    outVal.push(val);
  }
  if (outKt[outKt.length - 1] !== "1.0000") {
    outKt[outKt.length - 1] = "1.0000";
  }
  return { keyTimes: outKt.join(";"), values: outVal.join(";") };
}

function buildTrackAttributes(sim) {
  const startX = FIELD.x + FIELD.w / 2;
  const startY = PADDLE.y - BALL_R - 1;
  const startPx = clamp(startX - PADDLE.w / 2, FIELD.x + 8, FIELD.x + FIELD.w - PADDLE.w - 8);

  const keyTimes = [];
  const cxVals = [];
  const cyVals = [];
  const pxVals = [];

  let prevKt = -1;
  for (const v of sim.vertices) {
    const kt = Number(fmtKey(v.t));
    if (kt <= prevKt) continue;
    prevKt = kt;
    keyTimes.push(kt.toFixed(4));
    cxVals.push(fmt(v.x));
    cyVals.push(fmt(v.y));
    pxVals.push(fmt(v.px));
  }

  const parkOutKt = fmtKey(T_FADEOUT);
  const parkResetKt = fmtKey(T_REBUILD_START);

  if (Number(parkOutKt) > prevKt) {
    keyTimes.push(parkOutKt);
    cxVals.push(cxVals[cxVals.length - 1]);
    cyVals.push(cyVals[cyVals.length - 1]);
    pxVals.push(pxVals[pxVals.length - 1]);
  }
  if (Number(parkResetKt) > Number(keyTimes[keyTimes.length - 1])) {
    keyTimes.push(parkResetKt);
    cxVals.push(fmt(startX));
    cyVals.push(fmt(startY));
    pxVals.push(fmt(startPx));
  }
  keyTimes.push("1.0000");
  cxVals.push(fmt(startX));
  cyVals.push(fmt(startY));
  pxVals.push(fmt(startPx));

  const ballOpKeys = [
    "0.0000",
    fmtKey(T_PLAY),
    fmtKey(T_FADEOUT),
    fmtKey(T_REBUILD_START),
    fmtKey(T_REBUILD_END),
    "1.0000",
  ];
  const ballOpVals = ["1", "1", "0", "0", "1", "1"];

  // Paddle width & inner core width animation when power-up is caught
  let paddleWidthTrack = null;
  let coreWidthTrack = null;
  let coreXTrack = null;
  if (sim.powerUp && sim.powerUp.catchT !== null) {
    const cT = sim.powerUp.catchT;
    const eT = sim.powerUp.endT;
    paddleWidthTrack = sanitizeKeyframes([
      [0, PADDLE.w],
      [cT / T_TOTAL, PADDLE.w],
      [(cT + 0.14) / T_TOTAL, PADDLE.wideW],
      [eT / T_TOTAL, PADDLE.wideW],
      [(eT + 0.18) / T_TOTAL, PADDLE.w],
      [1, PADDLE.w],
    ]);
    coreWidthTrack = sanitizeKeyframes([
      [0, PADDLE.w - 48],
      [cT / T_TOTAL, PADDLE.w - 48],
      [(cT + 0.14) / T_TOTAL, PADDLE.wideW - 48],
      [eT / T_TOTAL, PADDLE.wideW - 48],
      [(eT + 0.18) / T_TOTAL, PADDLE.w - 48],
      [1, PADDLE.w - 48],
    ]);
    // Core bar stays offset +24px inside paddle
    coreXTrack = pxVals.map((x) => fmt(Number(x) + 24)).join(";");
  } else {
    coreXTrack = pxVals.map((x) => fmt(Number(x) + 24)).join(";");
  }

  return {
    keyTimes: keyTimes.join(";"),
    cxVals: cxVals.join(";"),
    cyVals: cyVals.join(";"),
    pxVals: pxVals.join(";"),
    coreXTrack,
    paddleWidthTrack,
    coreWidthTrack,
    ballOpKeys: ballOpKeys.join(";"),
    ballOpVals: ballOpVals.join(";"),
  };
}

function brickAnimationXml(hitTime, colRatio, t) {
  const dur = `${T_TOTAL}s`;
  const rebuildStart = T_REBUILD_START + colRatio * 0.35;
  const rebuildEnd = Math.min(T_REBUILD_END + 0.15, rebuildStart + 0.35);

  if (hitTime !== null && hitTime < T_PLAY - 0.15) {
    const tPre = Math.max(0.01, hitTime - 0.005);
    const tFlash = Math.min(T_PLAY - 0.08, hitTime + 0.035);
    const tGone = Math.min(T_PLAY - 0.02, hitTime + 0.09);

    const op = sanitizeKeyframes([
      [0, "1"],
      [tPre / T_TOTAL, "1"],
      [tGone / T_TOTAL, "0"],
      [rebuildStart / T_TOTAL, "0"],
      [rebuildEnd / T_TOTAL, "1"],
      [1, "1"],
    ]);

    const fl = sanitizeKeyframes([
      [0, t.primary],
      [tPre / T_TOTAL, t.primary],
      [tFlash / T_TOTAL, t.flash],
      [tGone / T_TOTAL, t.secondary],
      [rebuildStart / T_TOTAL, t.primary],
      [1, t.primary],
    ]);

    return (
      `<animate attributeName="opacity" dur="${dur}" repeatCount="indefinite" keyTimes="${op.keyTimes}" values="${op.values}"/>` +
      `<animate attributeName="fill" dur="${dur}" repeatCount="indefinite" keyTimes="${fl.keyTimes}" values="${fl.values}"/>`
    );
  }

  const op = sanitizeKeyframes([
    [0, "1"],
    [T_PLAY / T_TOTAL, "1"],
    [T_FADEOUT / T_TOTAL, "0"],
    [rebuildStart / T_TOTAL, "0"],
    [rebuildEnd / T_TOTAL, "1"],
    [1, "1"],
  ]);
  return `<animate attributeName="opacity" dur="${dur}" repeatCount="indefinite" keyTimes="${op.keyTimes}" values="${op.values}"/>`;
}

function buildShatterSparksXml(brickHits, t) {
  const dur = `${T_TOTAL}s`;
  const pairs = [
    [
      { dx: -15, dy: -14, color: t.flash },
      { dx: 14, dy: 14, color: t.secondary },
    ],
    [
      { dx: 15, dy: -13, color: t.flash },
      { dx: -13, dy: 15, color: t.primary },
    ],
  ];

  const nodes = [];
  for (let i = 0; i < brickHits.length; i++) {
    const hit = brickHits[i];
    if (hit.t >= T_PLAY - 0.25) continue;
    const t0 = Math.max(0.005, hit.t - 0.005);
    const tEnd = Math.min(T_PLAY, hit.t + 0.28);
    const dirs = pairs[i % pairs.length];

    for (const d of dirs) {
      const x0 = fmt(hit.cx - 1.5);
      const y0 = fmt(hit.cy - 1.5);
      const x1 = fmt(hit.cx + d.dx);
      const y1 = fmt(hit.cy + d.dy);

      const op = sanitizeKeyframes([
        [0, "0"],
        [t0 / T_TOTAL, "0"],
        [(hit.t + 0.01) / T_TOTAL, "1"],
        [tEnd / T_TOTAL, "0"],
        [1, "0"],
      ]);
      const xs = sanitizeKeyframes([
        [0, x0],
        [t0 / T_TOTAL, x0],
        [tEnd / T_TOTAL, x1],
        [1, x0],
      ]);
      const ys = sanitizeKeyframes([
        [0, y0],
        [t0 / T_TOTAL, y0],
        [tEnd / T_TOTAL, y1],
        [1, y0],
      ]);

      nodes.push(
        `<rect x="${x0}" y="${y0}" width="3" height="3" fill="${d.color}" opacity="0">` +
          `<animate attributeName="opacity" dur="${dur}" repeatCount="indefinite" keyTimes="${op.keyTimes}" values="${op.values}"/>` +
          `<animate attributeName="x" dur="${dur}" repeatCount="indefinite" keyTimes="${xs.keyTimes}" values="${xs.values}"/>` +
          `<animate attributeName="y" dur="${dur}" repeatCount="indefinite" keyTimes="${ys.keyTimes}" values="${ys.values}"/>` +
          `</rect>`
      );
    }
  }
  return nodes.join("\n      ");
}

function buildScoreHudXml(brickHits, totalBricks, t) {
  const dur = `${T_TOTAL}s`;
  const hits = brickHits.filter((h) => h.t < T_PLAY - 0.15).sort((a, b) => a.t - b.t);
  const fmtState = (k) => {
    const score = String(k * 10).padStart(4, "0");
    const left = String(totalBricks - k).padStart(2, "0");
    return `SCORE: ${score}  •  BRICKS: ${left}/${totalBricks}  •  LIVE`;
  };

  if (hits.length === 0) {
    return `<text x="852" y="15" text-anchor="end" class="mono" font-size="11" font-weight="600" fill="${t.textSecondary}" letter-spacing="0.06em">${fmtState(0)}</text>`;
  }

  const lines = [];
  // State 0: active before first hit and after rebuild
  const firstKt = hits[0].t / T_TOTAL;
  const resetKt = T_REBUILD_END / T_TOTAL;
  const s0 = sanitizeKeyframes([
    [0, "1"],
    [firstKt, "0"],
    [resetKt, "1"],
    [1, "1"],
  ]);
  lines.push(
    `<text x="852" y="15" text-anchor="end" class="mono" font-size="11" font-weight="600" fill="${t.textSecondary}" letter-spacing="0.06em">` +
      `${fmtState(0)}` +
      `<animate attributeName="opacity" calcMode="discrete" dur="${dur}" repeatCount="indefinite" keyTimes="${s0.keyTimes}" values="${s0.values}"/>` +
      `</text>`
  );

  for (let k = 1; k <= hits.length; k++) {
    const startKt = hits[k - 1].t / T_TOTAL;
    const endKt = k < hits.length ? hits[k].t / T_TOTAL : resetKt;
    if (endKt <= startKt + 0.0001) continue;
    const sk = sanitizeKeyframes([
      [0, "0"],
      [startKt, "1"],
      [endKt, "0"],
      [1, "0"],
    ]);
    lines.push(
      `<text x="852" y="15" text-anchor="end" class="mono" font-size="11" font-weight="600" fill="${t.textSecondary}" letter-spacing="0.06em" opacity="0">` +
        `${fmtState(k)}` +
        `<animate attributeName="opacity" calcMode="discrete" dur="${dur}" repeatCount="indefinite" keyTimes="${sk.keyTimes}" values="${sk.values}"/>` +
        `</text>`
    );
  }

  return lines.join("\n    ");
}

function buildPaddlePulseXml(paddleHits, t) {
  const dur = `${T_TOTAL}s`;
  if (!paddleHits.length) return "";
  const pairs = [[0, t.paddleCore]];
  for (const ht of paddleHits) {
    const pre = Math.max(0.01, ht - 0.01);
    const peak = Math.min(T_PLAY, ht + 0.02);
    const post = Math.min(T_PLAY + 0.1, ht + 0.14);
    if (pre / T_TOTAL > pairs[pairs.length - 1][0] + 0.001) {
      pairs.push([pre / T_TOTAL, t.paddleCore]);
      pairs.push([peak / T_TOTAL, t.flash]);
      pairs.push([post / T_TOTAL, t.paddleCore]);
    }
  }
  pairs.push([1, t.paddleCore]);
  const anim = sanitizeKeyframes(pairs);
  return `<animate attributeName="fill" dur="${dur}" repeatCount="indefinite" keyTimes="${anim.keyTimes}" values="${anim.values}"/>`;
}

function buildWallPulsesXml(wallHits, t) {
  const dur = `${T_TOTAL}s`;
  const sides = { left: [], right: [], top: [] };
  for (const wh of wallHits) {
    if (wh.t >= T_PLAY - 0.1) continue;
    const list = sides[wh.side];
    if (!list.length || wh.t - list[list.length - 1].t > 0.2) {
      list.push(wh);
    }
  }

  const makePulseOpacity = (hits) => {
    if (!hits.length) return null;
    const pairs = [[0, "0"]];
    for (const h of hits) {
      const pre = Math.max(0.01, h.t - 0.01);
      const peak = h.t + 0.02;
      const post = Math.min(T_PLAY + 0.1, h.t + 0.22);
      if (pre / T_TOTAL > pairs[pairs.length - 1][0] + 0.001) {
        pairs.push([pre / T_TOTAL, "0"]);
        pairs.push([peak / T_TOTAL, "0.95"]);
        pairs.push([post / T_TOTAL, "0"]);
      }
    }
    pairs.push([1, "0"]);
    return sanitizeKeyframes(pairs);
  };

  const parts = [];
  const leftOp = makePulseOpacity(sides.left);
  if (leftOp) {
    parts.push(
      `<rect x="${FIELD.x}" y="${FIELD.y + 12}" width="2" height="${FIELD.h - 24}" fill="${t.primary}" opacity="0">` +
        `<animate attributeName="opacity" dur="${dur}" repeatCount="indefinite" keyTimes="${leftOp.keyTimes}" values="${leftOp.values}"/>` +
        `</rect>`
    );
  }
  const rightOp = makePulseOpacity(sides.right);
  if (rightOp) {
    parts.push(
      `<rect x="${FIELD.x + FIELD.w - 2}" y="${FIELD.y + 12}" width="2" height="${FIELD.h - 24}" fill="${t.secondary}" opacity="0">` +
        `<animate attributeName="opacity" dur="${dur}" repeatCount="indefinite" keyTimes="${rightOp.keyTimes}" values="${rightOp.values}"/>` +
        `</rect>`
    );
  }
  const topOp = makePulseOpacity(sides.top);
  if (topOp) {
    parts.push(
      `<rect x="${FIELD.x + 12}" y="${FIELD.y}" width="${FIELD.w - 24}" height="2" fill="${t.primary}" opacity="0">` +
        `<animate attributeName="opacity" dur="${dur}" repeatCount="indefinite" keyTimes="${topOp.keyTimes}" values="${topOp.values}"/>` +
        `</rect>`
    );
  }
  return parts.join("\n  ");
}

function buildPowerUpXml(powerUp, t) {
  if (!powerUp || powerUp.catchT === null) return "";
  const dur = `${T_TOTAL}s`;
  const boxW = 24;
  const boxH = 12;
  const x = fmt(powerUp.spawnX - boxW / 2);
  const yStart = fmt(powerUp.spawnY - boxH / 2);
  const yEnd = fmt(PADDLE.y - boxH);

  const yAnim = sanitizeKeyframes([
    [0, yStart],
    [powerUp.spawnT / T_TOTAL, yStart],
    [powerUp.catchT / T_TOTAL, yEnd],
    [1, yStart],
  ]);

  const opAnim = sanitizeKeyframes([
    [0, "0"],
    [(powerUp.spawnT - 0.01) / T_TOTAL, "0"],
    [(powerUp.spawnT + 0.02) / T_TOTAL, "1"],
    [(powerUp.catchT - 0.01) / T_TOTAL, "1"],
    [(powerUp.catchT + 0.04) / T_TOTAL, "0"],
    [1, "0"],
  ]);

  return `<g opacity="0">
    <animate attributeName="opacity" dur="${dur}" repeatCount="indefinite" keyTimes="${opAnim.keyTimes}" values="${opAnim.values}"/>
    <g>
      <rect x="${x}" y="${yStart}" width="${boxW}" height="${boxH}" fill="${t.hudBg}" stroke="${t.secondary}" stroke-width="1.2">
        <animate attributeName="y" dur="${dur}" repeatCount="indefinite" keyTimes="${yAnim.keyTimes}" values="${yAnim.values}"/>
      </rect>
      <text x="${fmt(powerUp.spawnX)}" y="${fmt(Number(yStart) + 9)}" text-anchor="middle" class="mono" font-size="8" font-weight="600" fill="${t.primary}">+W
        <animate attributeName="y" dur="${dur}" repeatCount="indefinite" keyTimes="${yAnim.keyTimes}" values="${yAnim.values.split(";").map((y) => fmt(Number(y) + 9)).join(";")}"/>
      </text>
    </g>
  </g>`;
}

function renderSvg(mode, matrix, sim, track) {
  const t = THEMES[mode];
  const dur = `${T_TOTAL}s`;

  const bgDots = [];
  for (let gx = FIELD.x + 22; gx < FIELD.x + FIELD.w - 10; gx += 28) {
    for (let gy = FIELD.y + 18; gy < FIELD.y + FIELD.h - 10; gy += 28) {
      bgDots.push(`<rect x="${gx}" y="${gy}" width="2" height="2" fill="${t.gridDot}" opacity="${t.gridOpacity}"/>`);
    }
  }

  const unlitXml = matrix.cells
    .map(
      (c) =>
        `<rect x="${fmt(c.x)}" y="${fmt(c.y)}" width="${fmt(c.w)}" height="${fmt(c.h)}" fill="${t.unlitDot}" opacity="${t.unlitOpacity}"/>`
    )
    .join("\n      ");

  const litBricks = matrix.cells.filter((c) => c.lit);
  const litXml = litBricks
    .map((c, idx) => {
      const hitTime = sim.hitTimes[idx];
      const colRatio = c.col / Math.max(1, matrix.totalCols - 1);
      const anim = brickAnimationXml(hitTime, colRatio, t);
      return `<rect x="${fmt(c.x)}" y="${fmt(c.y)}" width="${fmt(c.w)}" height="${fmt(c.h)}" fill="${t.primary}">${anim}</rect>`;
    })
    .join("\n      ");

  const sparksXml = buildShatterSparksXml(sim.brickHits, t);
  const hudScoreXml = buildScoreHudXml(sim.brickHits, litBricks.length, t);
  const paddlePulseXml = buildPaddlePulseXml(sim.paddleHits, t);
  const wallPulsesXml = buildWallPulsesXml(sim.wallHits, t);
  const powerUpXml = buildPowerUpXml(sim.powerUp, t);

  const startX = FIELD.x + FIELD.w / 2;
  const startY = PADDLE.y - BALL_R - 1;
  const startPx = clamp(startX - PADDLE.w / 2, FIELD.x + 8, FIELD.x + FIELD.w - PADDLE.w - 8);
  const ballSize = BALL_R * 2;
  const haloSize = (BALL_R + 3) * 2;
  const ballXList = track.cxVals.split(";").map((x) => fmt(Number(x) - BALL_R)).join(";");
  const ballYList = track.cyVals.split(";").map((y) => fmt(Number(y) - BALL_R)).join(";");
  const haloXList = track.cxVals.split(";").map((x) => fmt(Number(x) - BALL_R - 3)).join(";");
  const haloYList = track.cyVals.split(";").map((y) => fmt(Number(y) - BALL_R - 3)).join(";");

  const paddleWAnim = track.paddleWidthTrack
    ? `<animate attributeName="width" dur="${dur}" repeatCount="indefinite" keyTimes="${track.paddleWidthTrack.keyTimes}" values="${track.paddleWidthTrack.values}"/>`
    : "";
  const coreWAnim = track.coreWidthTrack
    ? `<animate attributeName="width" dur="${dur}" repeatCount="indefinite" keyTimes="${track.coreWidthTrack.keyTimes}" values="${track.coreWidthTrack.values}"/>`
    : "";

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CANVAS_W} ${CANVAS_H}" width="100%" role="img" aria-labelledby="hero-title hero-desc">
  <title id="hero-title">${HERO_NAME} — System Interface Brick Breaker</title>
  <desc id="hero-desc">Animated dot-matrix display spelling ${HERO_NAME} with pixel shatter, live score counter, bounce pulses, and power-up drop.</desc>
  <defs>
    <style>
      .mono { font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
    </style>
    <radialGradient id="playfield-glow-${mode}" cx="50%" cy="42%" r="60%">
      <stop offset="0%" stop-color="${t.primary}" stop-opacity="${mode === "dark" ? "0.08" : "0.05"}"/>
      <stop offset="70%" stop-color="${t.secondary}" stop-opacity="${mode === "dark" ? "0.04" : "0.02"}"/>
      <stop offset="100%" stop-color="${t.panelBg}" stop-opacity="0"/>
    </radialGradient>
  </defs>

  <!-- Outer System Interface Card -->
  <rect x="0.5" y="0.5" width="${CANVAS_W - 1}" height="${CANVAS_H - 1}" fill="${t.bg}" stroke="${t.border}"/>

  <!-- Top Operational HUD Bar -->
  <g transform="translate(24, 12)">
    <rect x="0" y="0" width="258" height="22" fill="${t.hudBg}" stroke="${t.primary}" stroke-opacity="0.55"/>
    <rect x="10" y="8" width="6" height="6" fill="${t.primary}">
      <animate attributeName="opacity" values="1;0.35;1" dur="2.4s" repeatCount="indefinite"/>
    </rect>
    <text x="23" y="15" class="mono" font-size="11" font-weight="600" fill="${t.textPrimary}" letter-spacing="0.06em">[ ADITYAARCH ] // SYS.INTERFACE</text>

    ${hudScoreXml}
  </g>

  <!-- Inner Playfield Frame -->
  <rect x="${FIELD.x}" y="${FIELD.y}" width="${FIELD.w}" height="${FIELD.h}" fill="${t.panelBg}" stroke="${t.border}"/>
  <rect x="${FIELD.x}" y="${FIELD.y}" width="${FIELD.w}" height="${FIELD.h}" fill="url(#playfield-glow-${mode})"/>

  <!-- Wall Bounce Edge Pulses -->
  ${wallPulsesXml}

  <!-- Sharp Corner HUD Brackets -->
  <path d="M ${FIELD.x} ${FIELD.y + 12} V ${FIELD.y} H ${FIELD.x + 12}" fill="none" stroke="${t.primary}" stroke-width="1.5"/>
  <path d="M ${FIELD.x + FIELD.w - 12} ${FIELD.y} H ${FIELD.x + FIELD.w} V ${FIELD.y + 12}" fill="none" stroke="${t.secondary}" stroke-width="1.5"/>
  <path d="M ${FIELD.x} ${FIELD.y + FIELD.h - 12} V ${FIELD.y + FIELD.h} H ${FIELD.x + 12}" fill="none" stroke="${t.secondary}" stroke-width="1.5"/>
  <path d="M ${FIELD.x + FIELD.w - 12} ${FIELD.y + FIELD.h} H ${FIELD.x + FIELD.w} V ${FIELD.y + FIELD.h - 12}" fill="none" stroke="${t.primary}" stroke-width="1.5"/>

  <!-- Subtle Ambient Matrix Grid -->
  <g>
    ${bgDots.join("\n    ")}
  </g>

  <!-- Unlit LED Grid -->
  <g>
      ${unlitXml}
  </g>

  <!-- Lit Dot-Matrix Bricks -->
  <g>
      ${litXml}
  </g>

  <!-- Brick Pixel Shatter Sparks -->
  <g>
      ${sparksXml}
  </g>

  <!-- Falling [+W] Power-Up -->
  ${powerUpXml}

  <!-- Sharp Paddle with Bounce Pulse & Power-Up Widen -->
  <rect x="${fmt(startPx)}" y="${PADDLE.y}" width="${PADDLE.w}" height="${PADDLE.h}" fill="${t.paddle}">
    <animate attributeName="x" dur="${dur}" repeatCount="indefinite" keyTimes="${track.keyTimes}" values="${track.pxVals}"/>
    ${paddleWAnim}
  </rect>
  <rect x="${fmt(startPx + 24)}" y="${PADDLE.y + 2}" width="${PADDLE.w - 48}" height="4" fill="${t.paddleCore}">
    <animate attributeName="x" dur="${dur}" repeatCount="indefinite" keyTimes="${track.keyTimes}" values="${track.coreXTrack}"/>
    ${coreWAnim}
    ${paddlePulseXml}
  </rect>

  <!-- Sharp Square Ball Halo & Core -->
  <rect x="${fmt(startX - BALL_R - 3)}" y="${fmt(startY - BALL_R - 3)}" width="${haloSize}" height="${haloSize}" fill="${t.ballGlow}" opacity="0.28">
    <animate attributeName="x" dur="${dur}" repeatCount="indefinite" keyTimes="${track.keyTimes}" values="${haloXList}"/>
    <animate attributeName="y" dur="${dur}" repeatCount="indefinite" keyTimes="${track.keyTimes}" values="${haloYList}"/>
    <animate attributeName="opacity" dur="${dur}" repeatCount="indefinite" keyTimes="${track.ballOpKeys}" values="0.28;0.28;0;0;0.28;0.28"/>
  </rect>
  <rect x="${fmt(startX - BALL_R)}" y="${fmt(startY - BALL_R)}" width="${ballSize}" height="${ballSize}" fill="${t.ball}">
    <animate attributeName="x" dur="${dur}" repeatCount="indefinite" keyTimes="${track.keyTimes}" values="${ballXList}"/>
    <animate attributeName="y" dur="${dur}" repeatCount="indefinite" keyTimes="${track.keyTimes}" values="${ballYList}"/>
    <animate attributeName="opacity" dur="${dur}" repeatCount="indefinite" keyTimes="${track.ballOpKeys}" values="${track.ballOpVals}"/>
  </rect>
</svg>
`;
}

function main() {
  const matrix = buildMatrix(HERO_NAME);
  const litBricks = matrix.cells.filter((c) => c.lit);
  const sim = runBestSimulation(litBricks);
  const track = buildTrackAttributes(sim);

  const assetsDir = path.resolve(process.cwd(), "assets");
  fs.mkdirSync(assetsDir, { recursive: true });

  for (const mode of ["dark", "light"]) {
    const svg = renderSvg(mode, matrix, sim, track);
    const outPath = path.join(assetsDir, `hero-${mode}.svg`);
    fs.writeFileSync(outPath, svg, "utf8");
    const sizeKb = (Buffer.byteLength(svg, "utf8") / 1024).toFixed(1);
    console.log(`Wrote ${outPath} (${sizeKb} KB)`);
  }
  console.log(
    `Simulated "${HERO_NAME}": ${sim.broken}/${sim.total} bricks broken in ${T_PLAY}s (${sim.vertices.length} keyframes, powerUp=${sim.powerUp?.catchT ? `caught@${sim.powerUp.catchT.toFixed(2)}s` : "none"})`
  );
}

main();
