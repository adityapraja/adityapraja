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
    hudBg: "#1A110B",
    border: "#27272A",
    primary: "#FF6B2C",
    secondary: "#F59E0B",
    flash: "#FFFFFF",
    textPrimary: "#FFFFFF",
    textSecondary: "#A1A1AA",
    unlitDot: "#FF6B2C",
    unlitOpacity: 0.08,
    ball: "#FFFFFF",
    ballGlow: "#F59E0B",
    paddle: "#F59E0B",
    paddleCore: "#FF6B2C",
    gridDot: "#FF6B2C",
    gridOpacity: 0.055,
  },
  light: {
    bg: "#FAFAFB",
    panelBg: "#FFFFFF",
    hudBg: "#FFF3EC",
    border: "#E4E4E7",
    primary: "#EA580C",
    secondary: "#D97706",
    flash: "#18181B",
    textPrimary: "#18181B",
    textSecondary: "#52525B",
    unlitDot: "#18181B",
    unlitOpacity: 0.07,
    ball: "#18181B",
    ballGlow: "#D97706",
    paddle: "#D97706",
    paddleCore: "#EA580C",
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
          charIdx: cIdx,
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
  return { cells, charCount: chars.length, gridW, gridH, startX, startY, dotSize, pitch, totalCols, rows };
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
  const catBats = []; // { t, x, y }
  const catSamples = []; // { t, x, y, facing }
  let catPounce = null; // { t, x, y }
  let catBlast = null; // { t, x, y }
  const scatterInfo = new Array(bricks.length).fill(null);
  let powerUp = null; // { spawnT, spawnX, spawnY, catchT, endT }

  let broken = 0;
  const dt = 0.003;
  const steps = Math.floor(T_PLAY / dt);

  const leftWall = FIELD.x + BALL_R + 2;
  const rightWall = FIELD.x + FIELD.w - BALL_R - 2;
  const topWall = FIELD.y + BALL_R + 2;
  const paddleTop = PADDLE.y - BALL_R;

  const T_CAT_ENTER = 3.8;
  const T_CAT_READY = 4.5;
  const T_CAT_POUNCE_START = 7.4;
  const T_CAT_POUNCE_PEAK = 7.95;
  const T_CAT_LAND = 8.85;
  const T_CAT_BLAST = 9.75;
  const CAT_W = 48; // 15 * 3.2
  const CAT_BASE_Y = PADDLE.y - 38;
  const MATRIX_MID_Y = FIELD.y + 62;
  let catX = FIELD.x + FIELD.w + 12;
  let catY = CAT_BASE_Y;
  let catFacing = -1; // -1 = left, 1 = right
  let lastCatBatT = -1;
  let lastCatSampleT = -1;
  let pounceTargetX = FIELD.x + FIELD.w / 2;

  let curPaddleW = PADDLE.w;
  let px = clamp(bx - curPaddleW / 2, FIELD.x + 8, FIELD.x + FIELD.w - curPaddleW - 8);
  const vertices = [{ t: 0, x: bx, y: by, px, pw: curPaddleW }];
  let lastSampleT = 0;

  for (let s = 1; s <= steps; s++) {
    const t = s * dt;
    bx += vx * dt;
    by += vy * dt;

    // Cat state machine: trots in -> bats ball on floor -> leaps into matrix to catch ball & scatter bricks -> lands & exits
    if (t >= T_CAT_ENTER && t < T_CAT_READY) {
      const p = (t - T_CAT_ENTER) / (T_CAT_READY - T_CAT_ENTER);
      catX = FIELD.x + FIELD.w + 10 - p * 170;
      catY = CAT_BASE_Y - Math.abs(Math.sin(t * 16)) * 4;
      catFacing = -1;
    } else if (t >= T_CAT_READY && t < T_CAT_POUNCE_START) {
      const targetCatX = clamp(bx - CAT_W / 2, FIELD.x + 24, FIELD.x + FIELD.w - CAT_W - 24);
      const dxCat = targetCatX - catX;
      if (Math.abs(dxCat) > 2) catFacing = dxCat >= 0 ? 1 : -1;
      catX += clamp(dxCat, -320 * dt, 320 * dt);
      const hop = lastCatBatT > 0 && t - lastCatBatT < 0.28 ? Math.sin(((t - lastCatBatT) / 0.28) * Math.PI) * 11 : 0;
      const trot = Math.abs(dxCat) > 6 ? Math.abs(Math.sin(t * 16)) * 3 : 0;
      catY = CAT_BASE_Y - hop - trot;

      if (
        vy > 0 &&
        t - lastCatBatT >= 0.45 &&
        by >= CAT_BASE_Y - 22 &&
        by <= PADDLE.y - BALL_R - 2 &&
        Math.abs(bx - (catX + CAT_W / 2)) <= 38
      ) {
        const curSpeed = Math.hypot(vx, vy);
        const batAngle = clamp(((bx - (catX + CAT_W / 2)) / 38) * 0.75 + Math.sin(t * 5) * 0.2, -0.85, 0.85);
        vx = Math.sin(batAngle) * curSpeed;
        vy = -Math.cos(batAngle) * curSpeed;
        if (Math.abs(vx) < 110) vx = (vx >= 0 ? 1 : -1) * 110;
        lastCatBatT = t;
        catBats.push({ t, x: catX, y: catY });
        vertices.push({ t, x: bx, y: by, px, pw: curPaddleW });
        lastSampleT = t;
      }
      pounceTargetX = clamp(bx - CAT_W / 2, FIELD.x + 120, FIELD.x + FIELD.w - CAT_W - 120);
    } else if (t >= T_CAT_POUNCE_START && t < T_CAT_POUNCE_PEAK) {
      // Leap upward into the dot matrix toward the ball
      const p = (t - T_CAT_POUNCE_START) / (T_CAT_POUNCE_PEAK - T_CAT_POUNCE_START);
      const ease = 1 - Math.pow(1 - p, 2);
      const targetX = clamp(bx - CAT_W / 2, FIELD.x + 100, FIELD.x + FIELD.w - CAT_W - 100);
      catX += clamp(targetX - catX, -380 * dt, 380 * dt);
      catY = CAT_BASE_Y + (MATRIX_MID_Y - CAT_BASE_Y) * ease;
      catFacing = targetX >= catX ? 1 : -1;

      // Trigger pounce catch/deflect once inside the matrix near the ball or at peak (without scattering bricks yet)
      if (!catPounce && (p >= 0.96 || (catY <= MATRIX_MID_Y + 26 && Math.hypot(bx - (catX + CAT_W / 2), by - (catY + 14)) <= 56))) {
        catPounce = { t, x: catX + CAT_W / 2, y: catY + 14 };
        catBats.push({ t, x: catX, y: catY });
        const curSpeed = Math.hypot(vx, vy);
        vx = (catX + CAT_W / 2 > FIELD.x + FIELD.w / 2 ? -0.65 : 0.65) * curSpeed;
        vy = 0.76 * curSpeed;
        vertices.push({ t, x: bx, y: by, px, pw: curPaddleW });
        lastSampleT = t;
      }
    } else if (t >= T_CAT_POUNCE_PEAK && t < T_CAT_LAND) {
      // Drop smoothly back to the floor
      const p = (t - T_CAT_POUNCE_PEAK) / (T_CAT_LAND - T_CAT_POUNCE_PEAK);
      const easeIn = p * p;
      catY = MATRIX_MID_Y + (CAT_BASE_Y - MATRIX_MID_Y) * easeIn;
    } else if (t >= T_CAT_LAND && t < T_CAT_BLAST) {
      // Cat scrambles toward ball, fails to catch it, then detonates
      const missTargetX = clamp(bx + (bx > FIELD.x + FIELD.w / 2 ? -64 : 64) - CAT_W / 2, FIELD.x + 28, FIELD.x + FIELD.w - CAT_W - 28);
      const dxMiss = missTargetX - catX;
      catX += clamp(dxMiss, -290 * dt, 290 * dt);
      catY = CAT_BASE_Y - Math.abs(Math.sin((t - T_CAT_LAND) * 18)) * 4;
      catFacing = dxMiss >= 0 ? 1 : -1;
    } else if (t >= T_CAT_BLAST) {
      if (!catBlast) {
        catBlast = {
          t,
          x: catX + CAT_W / 2,
          y: PADDLE.y,
          bx,
          by,
          px,
          pw: curPaddleW,
        };

        // Disintegrate all remaining unhit matrix bricks outward on nuclear detonation
        for (let i = 0; i < bricks.length; i++) {
          if (!alive[i]) continue;
          alive[i] = false;
          const b = bricks[i];
          const dx = b.cx - catBlast.x;
          const dy = b.cy - catBlast.y;
          const dist = Math.max(12, Math.hypot(dx, dy));
          const delay = Math.min(0.28, (dist / 540) * 0.26);
          const kick = 24 + (i % 6) * 7;
          const st = Math.min(T_PLAY - 0.85, t + delay);
          hitTimes[i] = st;
          scatterInfo[i] = {
            t: st,
            dx: (dx / dist) * kick,
            dy: (dy / dist) * kick - 8,
          };
          brickHits.push({ idx: i, t: st, cx: b.cx, cy: b.cy, scattered: true });
          broken++;
        }
      }
    }

    if (t >= T_CAT_ENTER && t <= T_CAT_BLAST && (t - lastCatSampleT >= 0.085 || t === lastCatBatT || (catPounce && t === catPounce.t))) {
      catSamples.push({ t, x: catX, y: catY, facing: catFacing });
      lastCatSampleT = t;
    }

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
    scatterInfo,
    brickHits,
    paddleHits,
    wallHits,
    catBats,
    catPounce,
    catBlast,
    catSamples,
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
      const normalBroken = sim.brickHits.filter((h) => !h.scattered).length;
      const score = normalBroken + (sim.catPounce ? 25 : 0) + Math.min(3, sim.catBats.length) * 3;
      const bestNormal = best ? best.brickHits.filter((h) => !h.scattered).length : 0;
      const bestScore = best ? bestNormal + (best.catPounce ? 25 : 0) + Math.min(3, best.catBats.length) * 3 : -1;
      if (!best || score > bestScore) {
        best = sim;
      }
    }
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
    let kt = Number(clamp(rawKt, 0, 1).toFixed(3));
    if (kt <= prev) {
      kt = Number(Math.min(1, prev + 0.001).toFixed(3));
    }
    if (kt <= prev) continue;
    prev = kt;
    outKt.push(kt.toFixed(3));
    outVal.push(val);
  }
  if (outKt[outKt.length - 1] !== "1.000") {
    outKt[outKt.length - 1] = "1.000";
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

  const blastT = sim.catBlast ? sim.catBlast.t : T_PLAY;
  const ballOp = sanitizeKeyframes([
    [0, "1"],
    [(blastT - 0.01) / T_TOTAL, "1"],
    [(blastT + 0.16) / T_TOTAL, "0"],
    [T_REBUILD_START / T_TOTAL, "0"],
    [T_REBUILD_END / T_TOTAL, "1"],
    [1, "1"],
  ]);
  const ballGlowOp = sanitizeKeyframes([
    [0, "0.28"],
    [(blastT - 0.01) / T_TOTAL, "0.28"],
    [(blastT + 0.16) / T_TOTAL, "0"],
    [T_REBUILD_START / T_TOTAL, "0"],
    [T_REBUILD_END / T_TOTAL, "0.28"],
    [1, "0.28"],
  ]);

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
    ballOpKeys: ballOp.keyTimes,
    ballOpVals: ballOp.values,
    ballGlowOpKeys: ballGlowOp.keyTimes,
    ballGlowOpVals: ballGlowOp.values,
  };
}

function brickAnimationXml(c, hitTime, scatter, colRatio, t) {
  const dur = `${T_TOTAL}s`;
  const rebuildStart = T_REBUILD_START + colRatio * 0.35;
  const rebuildEnd = Math.min(T_REBUILD_END + 0.15, rebuildStart + 0.35);

  if (scatter) {
    const t0 = Math.max(0.01, scatter.t - 0.005);
    const tEnd = Math.min(T_FADEOUT - 0.05, scatter.t + 0.85);
    const tReset = Math.max(tEnd + 0.05, rebuildStart - 0.15);
    const op = sanitizeKeyframes([
      [0, "1"],
      [t0 / T_TOTAL, "1"],
      [tEnd / T_TOTAL, "0"],
      [rebuildStart / T_TOTAL, "0"],
      [rebuildEnd / T_TOTAL, "1"],
      [1, "1"],
    ]);
    const xs = sanitizeKeyframes([
      [0, fmt(c.x)],
      [t0 / T_TOTAL, fmt(c.x)],
      [tEnd / T_TOTAL, fmt(c.x + scatter.dx)],
      [tReset / T_TOTAL, fmt(c.x)],
      [1, fmt(c.x)],
    ]);
    const ys = sanitizeKeyframes([
      [0, fmt(c.y)],
      [t0 / T_TOTAL, fmt(c.y)],
      [tEnd / T_TOTAL, fmt(c.y + scatter.dy)],
      [tReset / T_TOTAL, fmt(c.y)],
      [1, fmt(c.y)],
    ]);
    return (
      `<animate attributeName="opacity" dur="${dur}" repeatCount="indefinite" keyTimes="${op.keyTimes}" values="${op.values}"/>` +
      `<animate attributeName="x" dur="${dur}" repeatCount="indefinite" keyTimes="${xs.keyTimes}" values="${xs.values}"/>` +
      `<animate attributeName="y" dur="${dur}" repeatCount="indefinite" keyTimes="${ys.keyTimes}" values="${ys.values}"/>`
    );
  }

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
  const dirs = [
    { dx: -15, dy: -14, color: t.flash },
    { dx: 14, dy: 14, color: t.secondary },
    { dx: 15, dy: -13, color: t.flash },
    { dx: -13, dy: 15, color: t.primary },
  ];

  const nodes = [];
  const normalHits = brickHits.filter((h) => !h.scattered);
  for (let i = 0; i < normalHits.length; i++) {
    const hit = normalHits[i];
    if (hit.t >= T_PLAY - 0.25) continue;
    const t0 = Math.max(0.005, hit.t - 0.005);
    const tEnd = Math.min(T_PLAY, hit.t + 0.28);
    const d = dirs[i % dirs.length];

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
      `<rect x="${x0}" y="${y0}" width="3.5" height="3.5" fill="${d.color}" opacity="0">` +
        `<animate attributeName="opacity" dur="${dur}" repeatCount="indefinite" keyTimes="${op.keyTimes}" values="${op.values}"/>` +
        `<animate attributeName="x" dur="${dur}" repeatCount="indefinite" keyTimes="${xs.keyTimes}" values="${xs.values}"/>` +
        `<animate attributeName="y" dur="${dur}" repeatCount="indefinite" keyTimes="${ys.keyTimes}" values="${ys.values}"/>` +
        `</rect>`
    );
  }
  return nodes.join("\n");
}

function buildScoreHudXml(brickHits, totalBricks, t) {
  const dur = `${T_TOTAL}s`;
  const rawHits = brickHits.filter((h) => h.t < T_PLAY - 0.15).sort((a, b) => a.t - b.t);
  // Thin out rapid scatter ticks (>= 0.04s apart) while always keeping the final cleared total
  const states = [];
  let lastT = -1;
  for (let i = 0; i < rawHits.length; i++) {
    const h = rawHits[i];
    const isLast = i === rawHits.length - 1;
    if (isLast || h.t - lastT >= 0.045) {
      states.push({ t: h.t, count: i + 1 });
      lastT = h.t;
    }
  }

  const fmtState = (k) => {
    const score = String(k * 10).padStart(4, "0");
    const left = String(totalBricks - k).padStart(2, "0");
    return `SCORE: ${score}  •  BRICKS: ${left}/${totalBricks}  •  LIVE`;
  };

  if (states.length === 0) {
    return `<text x="852" y="15" text-anchor="end" class="mono" font-size="11" font-weight="600" fill="${t.textSecondary}" letter-spacing="0.06em">${fmtState(0)}</text>`;
  }

  const lines = [];
  const firstKt = states[0].t / T_TOTAL;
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

  for (let i = 0; i < states.length; i++) {
    const startKt = states[i].t / T_TOTAL;
    const endKt = i + 1 < states.length ? states[i + 1].t / T_TOTAL : resetKt;
    if (endKt <= startKt + 0.0001) continue;
    const sk = sanitizeKeyframes([
      [0, "0"],
      [startKt, "1"],
      [endKt, "0"],
      [1, "0"],
    ]);
    lines.push(
      `<text x="852" y="15" text-anchor="end" class="mono" font-size="11" font-weight="600" fill="${t.textSecondary}" letter-spacing="0.06em" opacity="0">` +
        `${fmtState(states[i].count)}` +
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

function buildPixelCatXml(sim, t) {
  if (!sim.catSamples.length) return "";
  const dur = `${T_TOTAL}s`;
  const ps = 3.2; // pixel size -> 48 x 35.2 (slightly bigger cat)

  const CAT_GRID = [
    ".B.....B.......",
    ".BS...SB.......",
    ".BBBBBBB.......",
    ".BBEBEBB.......",
    ".BBBBBBB.......",
    "..SSSSS........",
    "..BBBBBBBB.....",
    "..BBBBBBBBBB...",
    "..BBBBBBBBB....",
    "..BB....BB.....",
    "..PP....PP.....",
  ];

  const buildBodyRects = (cMap) => {
    const rects = [];
    for (let r = 0; r < CAT_GRID.length; r++) {
      const row = CAT_GRID[r];
      let c = 0;
      while (c < row.length) {
        const ch = row[c];
        if (ch === ".") {
          c++;
          continue;
        }
        let end = c + 1;
        while (end < row.length && row[end] === ch) end++;
        rects.push(
          `<rect x="${fmt(c * ps)}" y="${fmt(r * ps)}" width="${fmt((end - c) * ps)}" height="${fmt(ps)}" fill="${cMap[ch]}"/>`
        );
        c = end;
      }
    }
    return rects;
  };

  const bodyRects = buildBodyRects({
    B: t.ball,
    S: t.secondary,
    E: t.primary,
    P: t.primary,
  });
  const angryRects = buildBodyRects({
    B: "#EF4444",
    S: "#991B1B",
    E: "#FEF08A",
    P: "#DC2626",
  });

  // Translation track across entire loop (parked offscreen before 3.8s and held at blast spot until reset)
  const offX = fmt(FIELD.x + FIELD.w + 18);
  const baseCatY = fmt(PADDLE.y - 38);
  const transPairs = [
    [0, `${offX},${baseCatY}`],
    [(sim.catSamples[0].t - 0.02) / T_TOTAL, `${offX},${baseCatY}`],
  ];
  for (const s of sim.catSamples) {
    transPairs.push([s.t / T_TOTAL, `${fmt(s.x)},${fmt(s.y)}`]);
  }
  const blastT = sim.catBlast ? sim.catBlast.t : 9.75;
  const lastS = sim.catSamples[sim.catSamples.length - 1];
  transPairs.push([Math.min(0.99, (blastT + 0.08) / T_TOTAL), `${fmt(lastS.x)},${fmt(lastS.y)}`]);
  transPairs.push([1, `${offX},${baseCatY}`]);
  const transTrack = sanitizeKeyframes(transPairs);

  // Opacity envelope: visible 3.8s until nuclear blast at 9.75s
  const opTrack = sanitizeKeyframes([
    [0, "0"],
    [3.78 / T_TOTAL, "0"],
    [3.85 / T_TOTAL, "1"],
    [(blastT - 0.01) / T_TOTAL, "1"],
    [(blastT + 0.03) / T_TOTAL, "0"],
    [1, "0"],
  ]);

  // Swatting paw animation synced to catBats
  const pawPairs = [[0, fmt(6 * ps)]];
  const popPairs = [[0, "0"]];
  for (const bat of sim.catBats) {
    const pre = Math.max(4.05, bat.t - 0.05);
    const peak = bat.t + 0.04;
    const post = Math.min(blastT - 0.1, bat.t + 0.24);
    if (pre / T_TOTAL > pawPairs[pawPairs.length - 1][0] + 0.002) {
      pawPairs.push([pre / T_TOTAL, fmt(6 * ps)]);
      pawPairs.push([peak / T_TOTAL, fmt(1.5 * ps)]);
      pawPairs.push([post / T_TOTAL, fmt(6 * ps)]);
    }
    const popEnd = Math.min(blastT - 0.35, bat.t + 0.65);
    if (bat.t / T_TOTAL > popPairs[popPairs.length - 1][0] + 0.002 && popEnd > bat.t + 0.05) {
      popPairs.push([Math.max(4.05, bat.t - 0.01) / T_TOTAL, "0"]);
      popPairs.push([(bat.t + 0.03) / T_TOTAL, "1"]);
      popPairs.push([popEnd / T_TOTAL, "0"]);
    }
  }
  pawPairs.push([1, fmt(6 * ps)]);
  popPairs.push([1, "0"]);
  const pawYTrack = sanitizeKeyframes(pawPairs);
  const popOpTrack = sanitizeKeyframes(popPairs);

  // Angry red cat + badge right before the nuclear blast after missing the ball
  const angryOp = sanitizeKeyframes([
    [0, "0"],
    [(blastT - 0.62) / T_TOTAL, "0"],
    [(blastT - 0.56) / T_TOTAL, "1"],
    [(blastT - 0.42) / T_TOTAL, "0.75"],
    [(blastT - 0.28) / T_TOTAL, "1"],
    [(blastT - 0.14) / T_TOTAL, "0.75"],
    [(blastT - 0.02) / T_TOTAL, "1"],
    [(blastT + 0.02) / T_TOTAL, "0"],
    [1, "0"],
  ]);

  return `<g opacity="0">
    <animate attributeName="opacity" dur="${dur}" repeatCount="indefinite" keyTimes="${opTrack.keyTimes}" values="${opTrack.values}"/>
    <g transform="translate(${offX},${baseCatY})">
      <animateTransform attributeName="transform" type="translate" dur="${dur}" repeatCount="indefinite" keyTimes="${transTrack.keyTimes}" values="${transTrack.values}"/>
      <!-- Cat Pixel Body -->
      ${bodyRects.join("")}
      <!-- Wagging Tail Frame A / B -->
      <g>
        <rect x="${fmt(12 * ps)}" y="${fmt(5 * ps)}" width="${fmt(2 * ps)}" height="${fmt(2 * ps)}" fill="${t.ball}"/>
        <rect x="${fmt(13 * ps)}" y="${fmt(4 * ps)}" width="${fmt(2 * ps)}" height="${fmt(1 * ps)}" fill="${t.secondary}"/>
        <animate attributeName="opacity" calcMode="discrete" values="1;0;1" dur="0.48s" repeatCount="indefinite"/>
      </g>
      <g opacity="0">
        <rect x="${fmt(11 * ps)}" y="${fmt(4 * ps)}" width="${fmt(2 * ps)}" height="${fmt(3 * ps)}" fill="${t.ball}"/>
        <rect x="${fmt(10 * ps)}" y="${fmt(3 * ps)}" width="${fmt(2 * ps)}" height="${fmt(1 * ps)}" fill="${t.secondary}"/>
        <animate attributeName="opacity" calcMode="discrete" values="0;1;0" dur="0.48s" repeatCount="indefinite"/>
      </g>
      <!-- Swatting Front Paw -->
      <rect x="${fmt(0 * ps)}" y="${fmt(6 * ps)}" width="${fmt(2 * ps)}" height="${fmt(2 * ps)}" fill="${t.primary}">
        <animate attributeName="y" dur="${dur}" repeatCount="indefinite" keyTimes="${pawYTrack.keyTimes}" values="${pawYTrack.values}"/>
      </rect>
      <!-- Reaction Badge on Swat -->
      <g opacity="0" transform="translate(-4, -18)">
        <animate attributeName="opacity" dur="${dur}" repeatCount="indefinite" keyTimes="${popOpTrack.keyTimes}" values="${popOpTrack.values}"/>
        <rect x="0" y="0" width="44" height="14" fill="${t.hudBg}" stroke="${t.primary}" stroke-width="1"/>
        <text x="22" y="10" text-anchor="middle" class="mono" font-size="8.5" font-weight="600" fill="${t.textPrimary}">^._.^</text>
      </g>
      <!-- Angry Red Cat Overlay + Badge Before Blast -->
      <g opacity="0">
        <animate attributeName="opacity" dur="${dur}" repeatCount="indefinite" keyTimes="${angryOp.keyTimes}" values="${angryOp.values}"/>
        ${angryRects.join("")}
        <rect x="${fmt(12 * ps)}" y="${fmt(5 * ps)}" width="${fmt(2 * ps)}" height="${fmt(2 * ps)}" fill="#EF4444"/>
        <rect x="${fmt(13 * ps)}" y="${fmt(4 * ps)}" width="${fmt(2 * ps)}" height="${fmt(1 * ps)}" fill="#FEF08A"/>
        <rect x="${fmt(0 * ps)}" y="${fmt(6 * ps)}" width="${fmt(2 * ps)}" height="${fmt(2 * ps)}" fill="#DC2626"/>
        <g transform="translate(-8, -19)">
          <rect x="0" y="0" width="54" height="15" fill="#1F0909" stroke="#EF4444" stroke-width="1.2"/>
          <text x="27" y="10.5" text-anchor="middle" class="mono" font-size="8.5" font-weight="600" fill="#FEF08A">&gt;:[ !!!</text>
        </g>
      </g>
    </g>
  </g>`;
}

function buildNuclearBlastXml(sim, t, mode) {
  if (!sim.catBlast) return "";
  const dur = `${T_TOTAL}s`;
  const bt = sim.catBlast.t;
  const bx = clamp(sim.catBlast.x, FIELD.x + 80, FIELD.x + FIELD.w - 80);
  const by = PADDLE.y - 4;
  const tEnd = T_FADEOUT + 0.1; // clears cleanly by ~12.0s before rebuild

  // 1. Playfield flash pulse
  const flashOp = sanitizeKeyframes([
    [0, "0"],
    [(bt - 0.01) / T_TOTAL, "0"],
    [(bt + 0.04) / T_TOTAL, "0.82"],
    [(bt + 0.16) / T_TOTAL, "0.22"],
    [(bt + 0.36) / T_TOTAL, "0"],
    [1, "0"],
  ]);

  // 2. Two expanding sharp square shockwaves
  const makeShock = (delay, maxW, maxH, color) => {
    const sT = bt + delay;
    const eT = Math.min(tEnd, sT + 0.72);
    const op = sanitizeKeyframes([
      [0, "0"],
      [(sT - 0.01) / T_TOTAL, "0"],
      [(sT + 0.03) / T_TOTAL, "0.95"],
      [eT / T_TOTAL, "0"],
      [1, "0"],
    ]);
    const ws = sanitizeKeyframes([
      [0, "16"],
      [sT / T_TOTAL, "16"],
      [eT / T_TOTAL, String(maxW)],
      [1, "16"],
    ]);
    const hs = sanitizeKeyframes([
      [0, "10"],
      [sT / T_TOTAL, "10"],
      [eT / T_TOTAL, String(maxH)],
      [1, "10"],
    ]);
    const xs = sanitizeKeyframes([
      [0, fmt(bx - 8)],
      [sT / T_TOTAL, fmt(bx - 8)],
      [eT / T_TOTAL, fmt(bx - maxW / 2)],
      [1, fmt(bx - 8)],
    ]);
    const ys = sanitizeKeyframes([
      [0, fmt(by - 5)],
      [sT / T_TOTAL, fmt(by - 5)],
      [eT / T_TOTAL, fmt(by - maxH * 0.75)],
      [1, fmt(by - 5)],
    ]);
    return `<rect x="${fmt(bx - 8)}" y="${fmt(by - 5)}" width="16" height="10" fill="none" stroke="${color}" stroke-width="2" opacity="0">` +
      `<animate attributeName="opacity" dur="${dur}" repeatCount="indefinite" keyTimes="${op.keyTimes}" values="${op.values}"/>` +
      `<animate attributeName="width" dur="${dur}" repeatCount="indefinite" keyTimes="${ws.keyTimes}" values="${ws.values}"/>` +
      `<animate attributeName="height" dur="${dur}" repeatCount="indefinite" keyTimes="${hs.keyTimes}" values="${hs.values}"/>` +
      `<animate attributeName="x" dur="${dur}" repeatCount="indefinite" keyTimes="${xs.keyTimes}" values="${xs.values}"/>` +
      `<animate attributeName="y" dur="${dur}" repeatCount="indefinite" keyTimes="${ys.keyTimes}" values="${ys.values}"/>` +
      `</rect>`;
  };

  // 3. Realistic multi-layered pixel nuclear mushroom cloud + ground surge
  const cloudOp = sanitizeKeyframes([
    [0, "0"],
    [(bt - 0.01) / T_TOTAL, "0"],
    [(bt + 0.05) / T_TOTAL, "1"],
    [(bt + 1.25) / T_TOTAL, "1"],
    [(tEnd - 0.04) / T_TOTAL, "0"],
    [1, "0"],
  ]);
  const cloudRise = sanitizeKeyframes([
    [0, `${fmt(bx)},${fmt(by)}`],
    [bt / T_TOTAL, `${fmt(bx)},${fmt(by)}`],
    [(bt + 0.35) / T_TOTAL, `${fmt(bx)},${fmt(by - 78)}`],
    [(bt + 1.35) / T_TOTAL, `${fmt(bx)},${fmt(by - 96)}`],
    [1, `${fmt(bx)},${fmt(by)}`],
  ]);
  const cloudScale = sanitizeKeyframes([
    [0, "0.45 0.45"],
    [bt / T_TOTAL, "0.45 0.45"],
    [(bt + 0.32) / T_TOTAL, "0.95 0.95"],
    [(bt + 1.25) / T_TOTAL, "1.14 1.08"],
    [1, "0.45 0.45"],
  ]);
  const surgeScale = sanitizeKeyframes([
    [0, "0.5 1"],
    [bt / T_TOTAL, "0.5 1"],
    [(bt + 0.45) / T_TOTAL, "1.15 1"],
    [(bt + 1.25) / T_TOTAL, "1.45 0.85"],
    [1, "0.5 1"],
  ]);
  const wilsonW = sanitizeKeyframes([
    [0, "28"],
    [(bt + 0.1) / T_TOTAL, "28"],
    [(bt + 0.65) / T_TOTAL, "82"],
    [(bt + 1.2) / T_TOTAL, "96"],
    [1, "28"],
  ]);
  const wilsonX = sanitizeKeyframes([
    [0, "-14"],
    [(bt + 0.1) / T_TOTAL, "-14"],
    [(bt + 0.65) / T_TOTAL, "-41"],
    [(bt + 1.2) / T_TOTAL, "-48"],
    [1, "-14"],
  ]);
  const ashDark = mode === "dark" ? "#3F3F46" : "#52525B";
  const ashMid = mode === "dark" ? "#52525B" : "#71717A";
  const emberRed = "#EF4444";
  const hotCore = "#FEF08A";

  // 4. Four bold flying debris pixels
  const debrisDirs = [
    { dx: -95, dy: -115, c: t.flash },
    { dx: 105, dy: -108, c: t.secondary },
    { dx: -60, dy: -145, c: t.primary },
    { dx: 68, dy: -138, c: hotCore },
  ];
  const debrisXml = debrisDirs
    .map((d) => {
      const eT = Math.min(tEnd, bt + 0.85);
      const op = sanitizeKeyframes([
        [0, "0"],
        [(bt - 0.01) / T_TOTAL, "0"],
        [(bt + 0.02) / T_TOTAL, "1"],
        [eT / T_TOTAL, "0"],
        [1, "0"],
      ]);
      const xs = sanitizeKeyframes([
        [0, fmt(bx)],
        [bt / T_TOTAL, fmt(bx)],
        [eT / T_TOTAL, fmt(bx + d.dx)],
        [1, fmt(bx)],
      ]);
      const ys = sanitizeKeyframes([
        [0, fmt(by - 8)],
        [bt / T_TOTAL, fmt(by - 8)],
        [eT / T_TOTAL, fmt(by + d.dy)],
        [1, fmt(by - 8)],
      ]);
      return `<rect x="${fmt(bx)}" y="${fmt(by - 8)}" width="5" height="5" fill="${d.c}" opacity="0">` +
        `<animate attributeName="opacity" dur="${dur}" repeatCount="indefinite" keyTimes="${op.keyTimes}" values="${op.values}"/>` +
        `<animate attributeName="x" dur="${dur}" repeatCount="indefinite" keyTimes="${xs.keyTimes}" values="${xs.values}"/>` +
        `<animate attributeName="y" dur="${dur}" repeatCount="indefinite" keyTimes="${ys.keyTimes}" values="${ys.values}"/>` +
        `</rect>`;
    })
    .join("\n    ");

  return `<g>
    <!-- Full Playfield Nuclear Flash -->
    <rect x="${FIELD.x}" y="${FIELD.y}" width="${FIELD.w}" height="${FIELD.h}" fill="${t.flash}" opacity="0">
      <animate attributeName="opacity" dur="${dur}" repeatCount="indefinite" keyTimes="${flashOp.keyTimes}" values="${flashOp.values}"/>
    </rect>

    <!-- Expanding Sharp Square Shockwaves -->
    ${makeShock(0, 340, 210, t.flash)}
    ${makeShock(0.12, 260, 160, t.secondary)}

    <!-- Flying Blast Debris -->
    ${debrisXml}

    <!-- Ground Base Surge Ring -->
    <g opacity="0">
      <animate attributeName="opacity" dur="${dur}" repeatCount="indefinite" keyTimes="${cloudOp.keyTimes}" values="${cloudOp.values}"/>
      <g transform="translate(${fmt(bx)},${fmt(by)})">
        <g transform="scale(0.5 1)">
          <animateTransform attributeName="transform" type="scale" dur="${dur}" repeatCount="indefinite" keyTimes="${surgeScale.keyTimes}" values="${surgeScale.values}"/>
          <rect x="-52" y="-8" width="104" height="10" fill="${ashDark}"/>
          <rect x="-42" y="-12" width="84" height="6" fill="${ashMid}"/>
          <rect x="-32" y="-6" width="64" height="6" fill="${emberRed}"/>
          <rect x="-18" y="-8" width="36" height="6" fill="${t.primary}"/>
          <rect x="-10" y="-6" width="20" height="4" fill="${hotCore}"/>
        </g>
      </g>
    </g>

    <!-- Rising Volumetric Pixel Mushroom Cloud -->
    <g opacity="0">
      <animate attributeName="opacity" dur="${dur}" repeatCount="indefinite" keyTimes="${cloudOp.keyTimes}" values="${cloudOp.values}"/>
      <g transform="translate(${fmt(bx)},${fmt(by)})">
        <animateTransform attributeName="transform" type="translate" dur="${dur}" repeatCount="indefinite" keyTimes="${cloudRise.keyTimes}" values="${cloudRise.values}"/>
        <g transform="scale(0.45 0.45)">
          <animateTransform attributeName="transform" type="scale" dur="${dur}" repeatCount="indefinite" keyTimes="${cloudScale.keyTimes}" values="${cloudScale.values}"/>
          <!-- Tapered Stem (soot shadow -> fiery orange -> plasma core) -->
          <rect x="-16" y="54" width="32" height="22" fill="${ashDark}"/>
          <rect x="-13" y="14" width="26" height="58" fill="${ashMid}"/>
          <rect x="-10" y="14" width="20" height="56" fill="${emberRed}"/>
          <rect x="-7" y="16" width="14" height="54" fill="${t.primary}"/>
          <rect x="-3" y="16" width="6" height="52" fill="${hotCore}"/>
          <!-- Wilson Condensation Vapor Collar -->
          <rect x="-14" y="28" width="28" height="4" fill="${t.flash}" opacity="0.85">
            <animate attributeName="width" dur="${dur}" repeatCount="indefinite" keyTimes="${wilsonW.keyTimes}" values="${wilsonW.values}"/>
            <animate attributeName="x" dur="${dur}" repeatCount="indefinite" keyTimes="${wilsonX.keyTimes}" values="${wilsonX.values}"/>
          </rect>
          <!-- Cap Outer Soot & Cauliflower Lobes -->
          <rect x="-56" y="-18" width="112" height="28" fill="${ashDark}"/>
          <rect x="-64" y="-12" width="128" height="16" fill="${ashMid}"/>
          <rect x="-48" y="-34" width="96" height="20" fill="${ashDark}"/>
          <rect x="-30" y="-44" width="60" height="14" fill="${ashMid}"/>
          <!-- Glowing Underbelly & Torus Roll -->
          <rect x="-46" y="4" width="92" height="12" fill="${emberRed}"/>
          <rect x="-38" y="8" width="76" height="10" fill="${t.primary}"/>
          <rect x="-52" y="-14" width="104" height="20" fill="${emberRed}"/>
          <rect x="-44" y="-24" width="88" height="22" fill="${t.primary}"/>
          <!-- Incandescent Amber & White-Hot Crown -->
          <rect x="-36" y="-28" width="72" height="18" fill="${t.secondary}"/>
          <rect x="-24" y="-36" width="48" height="18" fill="${hotCore}"/>
          <rect x="-14" y="-40" width="28" height="10" fill="#FFFFFF"/>
          <!-- Asymmetric Billowing Smoke Highlights -->
          <rect x="-60" y="-22" width="14" height="10" fill="${ashMid}"/>
          <rect x="46" y="-24" width="16" height="12" fill="${ashMid}"/>
          <rect x="-26" y="10" width="12" height="8" fill="${ashDark}"/>
          <rect x="14" y="10" width="12" height="8" fill="${ashDark}"/>
        </g>
        <!-- Telemetry Tag -->
        <rect x="-46" y="-64" width="92" height="15" fill="${t.hudBg}" stroke="${t.primary}" stroke-width="1"/>
        <text x="0" y="-53.5" text-anchor="middle" class="mono" font-size="8.5" font-weight="600" fill="${t.textPrimary}">CAT_NUKE // 404</text>
      </g>
    </g>
  </g>`;
}

function buildDisintegrationXml(sim, t) {
  if (!sim.catBlast) return "";
  const dur = `${T_TOTAL}s`;
  const bt = sim.catBlast.t;
  const endT = T_REBUILD_START - 0.15;

  const nodes = [];
  const emitParticle = (x0, y0, dx, dy, sz, color, delay) => {
    const sT = bt + delay;
    const eT = Math.min(endT, sT + 1.25);
    const op = sanitizeKeyframes([
      [0, "0"],
      [(sT - 0.01) / T_TOTAL, "0"],
      [(sT + 0.03) / T_TOTAL, "0.95"],
      [eT / T_TOTAL, "0"],
      [1, "0"],
    ]);
    const xs = sanitizeKeyframes([
      [0, fmt(x0)],
      [sT / T_TOTAL, fmt(x0)],
      [eT / T_TOTAL, fmt(x0 + dx)],
      [1, fmt(x0)],
    ]);
    const ys = sanitizeKeyframes([
      [0, fmt(y0)],
      [sT / T_TOTAL, fmt(y0)],
      [eT / T_TOTAL, fmt(y0 + dy)],
      [1, fmt(y0)],
    ]);
    nodes.push(
      `<rect x="${fmt(x0)}" y="${fmt(y0)}" width="${sz}" height="${sz}" fill="${color}" opacity="0">` +
        `<animate attributeName="opacity" dur="${dur}" repeatCount="indefinite" keyTimes="${op.keyTimes}" values="${op.values}"/>` +
        `<animate attributeName="x" dur="${dur}" repeatCount="indefinite" keyTimes="${xs.keyTimes}" values="${xs.values}"/>` +
        `<animate attributeName="y" dur="${dur}" repeatCount="indefinite" keyTimes="${ys.keyTimes}" values="${ys.values}"/>` +
        `</rect>`
    );
  };

  // 1. Paddle disintegration shards
  const { px, pw, bx, by } = sim.catBlast;
  const pOffsets = [
    { frac: 0.08, dx: -38, dy: -26, c: t.paddle },
    { frac: 0.25, dx: -18, dy: -42, c: t.paddleCore },
    { frac: 0.45, dx: -6, dy: -55, c: t.flash },
    { frac: 0.62, dx: 14, dy: -48, c: t.paddleCore },
    { frac: 0.80, dx: 28, dy: -32, c: t.paddle },
    { frac: 0.94, dx: 44, dy: -20, c: t.paddle },
  ];
  for (let i = 0; i < pOffsets.length; i++) {
    const p = pOffsets[i];
    emitParticle(px + pw * p.frac, PADDLE.y, p.dx, p.dy, 4, p.c, 0.02 + i * 0.02);
  }

  // 2. Ball disintegration shards
  emitParticle(bx, by, -24, -30, 4, t.ball, 0.01);
  emitParticle(bx, by, 26, -24, 4, t.ballGlow, 0.03);
  emitParticle(bx, by, 6, 18, 3, t.ball, 0.04);

  // 3. Playfield vaporization dust across the entire section
  for (let i = 0; i < 16; i++) {
    const pxDust = FIELD.x + 48 + ((i * 53) % (FIELD.w - 96));
    const pyDust = FIELD.y + 34 + ((i * 37) % (FIELD.h - 68));
    const dx = (pxDust < sim.catBlast.x ? -1 : 1) * (18 + (i % 4) * 10);
    const dy = -16 - (i % 5) * 9;
    const col = i % 3 === 0 ? t.primary : i % 3 === 1 ? t.secondary : t.textSecondary;
    emitParticle(pxDust, pyDust, dx, dy, i % 2 === 0 ? 3 : 2, col, 0.05 + (i % 6) * 0.04);
  }

  return nodes.join("\n");
}

function renderSvg(mode, matrix, sim, track) {
  const t = THEMES[mode];
  const dur = `${T_TOTAL}s`;
  const blastT = sim.catBlast ? sim.catBlast.t : T_PLAY;

  // Playfield frame / ambient grid dissolves into particles after blast, then rebuilds
  const frameOp = sanitizeKeyframes([
    [0, "1"],
    [(blastT + 0.04) / T_TOTAL, "1"],
    [(blastT + 0.32) / T_TOTAL, "0.35"],
    [(blastT + 0.85) / T_TOTAL, "0"],
    [(T_REBUILD_START - 0.1) / T_TOTAL, "0"],
    [T_REBUILD_END / T_TOTAL, "1"],
    [1, "1"],
  ]);

  const bgDots = [];
  for (let gx = FIELD.x + 22; gx < FIELD.x + FIELD.w - 10; gx += 28) {
    for (let gy = FIELD.y + 18; gy < FIELD.y + FIELD.h - 10; gy += 28) {
      bgDots.push(`<rect x="${gx}" y="${gy}" width="2" height="2" fill="${t.gridDot}" opacity="${t.gridOpacity}"/>`);
    }
  }

  // Group unlit LED cells by character so each letter panel drifts & disintegrates on blast
  const unlitByChar = Array.from({ length: matrix.charCount }, () => []);
  for (const c of matrix.cells) {
    unlitByChar[c.charIdx].push(
      `<rect x="${fmt(c.x)}" y="${fmt(c.y)}" width="${fmt(c.w)}" height="${fmt(c.h)}"/>`
    );
  }
  const unlitXml = unlitByChar
    .map((rects, idx) => {
      const sT = blastT + 0.05 + idx * 0.03;
      const eT = Math.min(T_REBUILD_START - 0.15, sT + 1.05);
      const dx = Math.round((idx - (matrix.charCount - 1) / 2) * 14);
      const dy = idx % 2 === 0 ? -18 : 20;
      const op = sanitizeKeyframes([
        [0, "1"],
        [sT / T_TOTAL, "1"],
        [eT / T_TOTAL, "0"],
        [T_REBUILD_START / T_TOTAL, "0"],
        [T_REBUILD_END / T_TOTAL, "1"],
        [1, "1"],
      ]);
      const tr = sanitizeKeyframes([
        [0, "0,0"],
        [sT / T_TOTAL, "0,0"],
        [eT / T_TOTAL, `${dx},${dy}`],
        [(T_REBUILD_START - 0.05) / T_TOTAL, "0,0"],
        [1, "0,0"],
      ]);
      return `<g><animate attributeName="opacity" dur="${dur}" repeatCount="indefinite" keyTimes="${op.keyTimes}" values="${op.values}"/><animateTransform attributeName="transform" type="translate" dur="${dur}" repeatCount="indefinite" keyTimes="${tr.keyTimes}" values="${tr.values}"/>${rects.join("")}</g>`;
    })
    .join("\n");

  const litBricks = matrix.cells.filter((c) => c.lit);
  const litXml = litBricks
    .map((c, idx) => {
      const hitTime = sim.hitTimes[idx];
      const scatter = sim.scatterInfo[idx];
      const colRatio = c.col / Math.max(1, matrix.totalCols - 1);
      const anim = brickAnimationXml(c, hitTime, scatter, colRatio, t);
      return `<rect x="${fmt(c.x)}" y="${fmt(c.y)}" width="${fmt(c.w)}" height="${fmt(c.h)}">${anim}</rect>`;
    })
    .join("\n");

  const sparksXml = buildShatterSparksXml(sim.brickHits, t);
  const hudScoreXml = buildScoreHudXml(sim.brickHits, litBricks.length, t);
  const paddlePulseXml = buildPaddlePulseXml(sim.paddleHits, t);
  const wallPulsesXml = buildWallPulsesXml(sim.wallHits, t);
  const powerUpXml = buildPowerUpXml(sim.powerUp, t);
  const catXml = buildPixelCatXml(sim, t);
  const blastXml = buildNuclearBlastXml(sim, t, mode);
  const disintXml = buildDisintegrationXml(sim, t);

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
    <clipPath id="field-clip-${mode}">
      <rect x="${FIELD.x + 1}" y="${FIELD.y + 1}" width="${FIELD.w - 2}" height="${FIELD.h - 2}"/>
    </clipPath>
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

  <!-- Inner Playfield Frame & Brackets (disintegrate on nuke, then rebuild) -->
  <g>
    <animate attributeName="opacity" dur="${dur}" repeatCount="indefinite" keyTimes="${frameOp.keyTimes}" values="${frameOp.values}"/>
    <rect x="${FIELD.x}" y="${FIELD.y}" width="${FIELD.w}" height="${FIELD.h}" fill="${t.panelBg}" stroke="${t.border}"/>
    <rect x="${FIELD.x}" y="${FIELD.y}" width="${FIELD.w}" height="${FIELD.h}" fill="url(#playfield-glow-${mode})"/>
    ${wallPulsesXml}
    <path d="M ${FIELD.x} ${FIELD.y + 12} V ${FIELD.y} H ${FIELD.x + 12}" fill="none" stroke="${t.primary}" stroke-width="1.5"/>
    <path d="M ${FIELD.x + FIELD.w - 12} ${FIELD.y} H ${FIELD.x + FIELD.w} V ${FIELD.y + 12}" fill="none" stroke="${t.secondary}" stroke-width="1.5"/>
    <path d="M ${FIELD.x} ${FIELD.y + FIELD.h - 12} V ${FIELD.y + FIELD.h} H ${FIELD.x + 12}" fill="none" stroke="${t.secondary}" stroke-width="1.5"/>
    <path d="M ${FIELD.x + FIELD.w - 12} ${FIELD.y + FIELD.h} H ${FIELD.x + FIELD.w} V ${FIELD.y + FIELD.h - 12}" fill="none" stroke="${t.primary}" stroke-width="1.5"/>
    <g>${bgDots.join("")}</g>
  </g>

  <!-- Unlit LED Grid (disintegrates by letter on blast) -->
  <g clip-path="url(#field-clip-${mode})" fill="${t.unlitDot}" fill-opacity="${t.unlitOpacity}">${unlitXml}</g>

  <!-- Lit Dot-Matrix Bricks -->
  <g fill="${t.primary}">${litXml}</g>

  <!-- Brick Pixel Shatter Sparks -->
  <g>${sparksXml}</g>

  <!-- Falling [+W] Power-Up -->
  ${powerUpXml}

  <!-- Pixel Cat, Nuclear Blast & Playfield Disintegration Particles -->
  <g clip-path="url(#field-clip-${mode})">
    ${catXml}
    ${blastXml}
    ${disintXml}
  </g>

  <!-- Sharp Paddle (dissolves into particles on blast) -->
  <g>
    <animate attributeName="opacity" dur="${dur}" repeatCount="indefinite" keyTimes="${track.ballOpKeys}" values="${track.ballOpVals}"/>
    <rect x="${fmt(startPx)}" y="${PADDLE.y}" width="${PADDLE.w}" height="${PADDLE.h}" fill="${t.paddle}">
      <animate attributeName="x" dur="${dur}" repeatCount="indefinite" keyTimes="${track.keyTimes}" values="${track.pxVals}"/>
      ${paddleWAnim}
    </rect>
    <rect x="${fmt(startPx + 24)}" y="${PADDLE.y + 2}" width="${PADDLE.w - 48}" height="4" fill="${t.paddleCore}">
      <animate attributeName="x" dur="${dur}" repeatCount="indefinite" keyTimes="${track.keyTimes}" values="${track.coreXTrack}"/>
      ${coreWAnim}
      ${paddlePulseXml}
    </rect>
  </g>

  <!-- Sharp Square Ball Halo & Core -->
  <rect x="${fmt(startX - BALL_R - 3)}" y="${fmt(startY - BALL_R - 3)}" width="${haloSize}" height="${haloSize}" fill="${t.ballGlow}" opacity="0.28">
    <animate attributeName="x" dur="${dur}" repeatCount="indefinite" keyTimes="${track.keyTimes}" values="${haloXList}"/>
    <animate attributeName="y" dur="${dur}" repeatCount="indefinite" keyTimes="${track.keyTimes}" values="${haloYList}"/>
    <animate attributeName="opacity" dur="${dur}" repeatCount="indefinite" keyTimes="${track.ballGlowOpKeys}" values="${track.ballGlowOpVals}"/>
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
    `Simulated "${HERO_NAME}": ${sim.broken}/${sim.total} bricks broken in ${T_PLAY}s (${sim.vertices.length} keyframes, catBats=${sim.catBats.length}, pounce=${sim.catPounce ? sim.catPounce.t.toFixed(2) + "s" : "none"}, blast=${sim.catBlast ? sim.catBlast.t.toFixed(2) + "s" : "none"}, powerUp=${sim.powerUp?.catchT ? `caught@${sim.powerUp.catchT.toFixed(2)}s` : "none"})`
  );
}

main();
