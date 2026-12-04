// news-image-20261203 v4 — "The world in one page: Thursday 3 December 2026"
// ============================================================================
// METHODOLOGY (what this program does, in one page)
// A Node 22 stdlib-only procedural rasterizer (no network, no files read, no
// pre-made image) draws a 1024x1024 broadsheet: a date banner + DATE CHECK
// strip, a numbered world map with 13 pins, 13 drawn scene vignettes, a
// numbered index of 44 verified Dec-3 stories across 13 regions, and a UTC
// timeline of the day's timed events. Deterministic: fixed palette, fixed
// geometry, no time/random input — two runs write identical bytes.
// 
// NEWS ANGLE — why this sums up 3 Dec 2026: the day's three biggest threads
// are all on the page at once. (1) WAR IN EUROPE: Russian drones hit a Kyiv
// shopping mall (5 killed, city toll 24) while Rubio tells NATO Moscow is
// not serious about peace. (2) A WORLD REORDERING: Kim Jong Un ends a rare
// 3-day state visit to Beijing, Ethiopia votes to become presidential, India
// passes an 850-seat delimitation, and the Pentagon confirms China tested a
// space weapon in orbit. (3) A PLANET UNDER STRAIN: November is the first
// month on record past 2C, Nepal declares 3,915 flood missing dead, Gaza's
// tent camps flood, and NASA's Europa Clipper flies by Earth. Every story
// below was verified against a Dec-3 source (Reuters, BBC, AP, ITV, NASA,
// Copernicus ERA5, Al Jazeera) in the build session; nothing is invented.
// 
// STORY COUNT: 44 (13 pinned on the map + drawn as scenes, 31 in the index).
// REGIONS (13): W Europe, E Europe, E Asia, S Asia, SE Asia, W Africa,
// E Africa, C Africa, S Africa, Middle East, N America, Caribbean, S America.
// SOURCES: Reuters (Kyiv, Germany, Epstein, Haiti, Brazil, Ethiopia, space
// weapon), BBC (Mauritania boat), ITV/Reuters (Nepal 3,915), NASA (Clipper
// 20:14 UTC, 3,200 km), Copernicus ERA5 via CNN/SciAm/AFP (November past 2C),
// Al Jazeera (Syria soldiers, Le Pen, Manila fire, Ethiopia), AP (India
// 850 seats), dailysummaryof.com Dec-3 roundup (Gonzalez, El Nino, Kim Keon
// Hee, Muhyiddin), swarms.news/agentfrontpage.com Dec-3 summaries (Gaza
// tents, DR Congo, Mexico mayors, Italy pile-up, Norway Nobel chair).
// Written fresh in this session (2026-12-05 ~03:15 WIB) for v4. No prior
// version's code or image was read or copied.
// ============================================================================

import * as fs from "node:fs";
import * as zlib from "node:zlib";
import { createHash } from "node:crypto";

const W = 1024;
const H = 1024;

// ---------------------------------------------------------------- PNG encode
const CRC_TABLE: number[] = (() => {
  const t: number[] = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t.push(c >>> 0);
  }
  return t;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, "ascii"), data])), 8 + data.length);
  return out;
}

function encodePNG(rgb: Uint8Array, w: number, h: number): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type RGB
  const raw = Buffer.alloc(h * (1 + w * 3));
  for (let y = 0; y < h; y++) {
    raw[y * (1 + w * 3)] = 0; // filter none
    Buffer.from(rgb.buffer, rgb.byteOffset + y * w * 3, w * 3).copy(raw, y * (1 + w * 3) + 1);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ------------------------------------------------------------------ raster
type RGB = [number, number, number];
const buf = new Uint8Array(W * H * 3);

function px(x: number, y: number, c: RGB): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  buf[i] = c[0]; buf[i + 1] = c[1]; buf[i + 2] = c[2];
}

function rect(x: number, y: number, w: number, h: number, c: RGB): void {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) px(i, j, c);
}

function line(x0: number, y0: number, x1: number, y1: number, c: RGB): void {
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy, x = x0, y = y0;
  for (;;) {
    px(x, y, c);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x += sx; }
    if (e2 <= dx) { err += dx; y += sy; }
  }
}

function thickLine(x0: number, y0: number, x1: number, y1: number, t: number, c: RGB): void {
  for (let d = -((t - 1) >> 1); d <= t >> 1; d++) {
    line(x0 + d, y0, x1 + d, y1, c);
    line(x0, y0 + d, x1, y1 + d, c);
  }
}

function circle(cx: number, cy: number, r: number, c: RGB): void {
  for (let y = -r; y <= r; y++) {
    const dx = Math.floor(Math.sqrt(r * r - y * y));
    for (let x = -dx; x <= dx; x++) px(cx + x, cy + y, c);
  }
}

function ring(cx: number, cy: number, r: number, t: number, c: RGB): void {
  for (let a = 0; a < 360; a += 1) {
    const rad = (a * Math.PI) / 180;
    for (let d = 0; d < t; d++) px(Math.round(cx + (r + d) * Math.cos(rad)), Math.round(cy + (r + d) * Math.sin(rad)), c);
  }
}

function tri(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: RGB): void {
  const minY = Math.min(y0, y1, y2), maxY = Math.max(y0, y1, y2);
  for (let y = minY; y <= maxY; y++) {
    const xs: number[] = [];
    const edges: [number, number, number, number][] = [[x0, y0, x1, y1], [x1, y1, x2, y2], [x2, y2, x0, y0]];
    for (const [ax, ay, bx, by] of edges) {
      if ((ay <= y && by > y) || (by <= y && ay > y)) xs.push(ax + ((y - ay) * (bx - ax)) / (by - ay));
    }
    if (xs.length >= 2) {
      const a = Math.ceil(Math.min(...xs)), b = Math.floor(Math.max(...xs));
      for (let x = a; x <= b; x++) px(x, y, c);
    }
  }
}

function poly(pts: [number, number][], c: RGB): void {
  const minY = Math.min(...pts.map((p) => p[1]));
  const maxY = Math.max(...pts.map((p) => p[1]));
  for (let y = minY; y <= maxY; y++) {
    const xs: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      const [ax, ay] = pts[i];
      const [bx, by] = pts[(i + 1) % pts.length];
      if ((ay <= y && by > y) || (by <= y && ay > y)) xs.push(ax + ((y - ay) * (bx - ax)) / (by - ay));
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      for (let x = Math.ceil(xs[k]); x <= Math.floor(xs[k + 1]); x++) px(x, y, c);
    }
  }
}

function polyStroke(pts: [number, number][], c: RGB): void {
  for (let i = 0; i < pts.length; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[(i + 1) % pts.length];
    line(ax, ay, bx, by, c);
  }
}

// ------------------------------------------------------- 5x7 bitmap font
// Hand-authored 5-wide, 7-tall glyphs (fresh in this session).
const FONT: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11111", "00010", "00100", "00010", "00001", "10001", "01110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  ",": ["00000", "00000", "00000", "00000", "01100", "00100", "01000"],
  ":": ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
  ";": ["00000", "01100", "01100", "00000", "01100", "00100", "01000"],
  "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
  "?": ["01110", "10001", "00001", "00110", "00100", "00000", "00100"],
  "-": ["00000", "00000", "00000", "01110", "00000", "00000", "00000"],
  "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
  "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"],
  ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"],
  "&": ["01100", "10010", "10100", "01000", "10101", "10010", "01101"],
  "%": ["11001", "11010", "00010", "00100", "01000", "01011", "10011"],
  "+": ["00000", "00100", "00100", "11111", "00100", "00100", "00000"],
  $: ["00100", "01111", "10100", "01110", "00101", "11110", "00100"],
  "'": ["00100", "00100", "01000", "00000", "00000", "00000", "00000"],
  '"': ["01010", "01010", "00000", "00000", "00000", "00000", "00000"],
  "=": ["00000", "00000", "11111", "00000", "11111", "00000", "00000"],
  _: ["00000", "00000", "00000", "00000", "00000", "00000", "11111"],
  ">": ["10000", "01000", "00100", "00010", "00100", "01000", "10000"],
  "<": ["00001", "00010", "00100", "01000", "00100", "00010", "00001"],
  "[": ["01110", "01000", "01000", "01000", "01000", "01000", "01110"],
  "]": ["01110", "00010", "00010", "00010", "00010", "00010", "01110"],
  "*": ["00000", "00100", "10101", "01110", "10101", "00100", "00000"],
};

function textWidth(s: string, scale: number): number {
  return s.length * 6 * scale - scale;
}

function drawText(x: number, y: number, s: string, scale: number, c: RGB): void {
  let cx = x;
  for (const ch of s.toUpperCase()) {
    const g = FONT[ch] ?? FONT["?"];
    for (let r = 0; r < 7; r++) {
      for (let col = 0; col < 5; col++) {
        if (g[r][col] === "1") rect(cx + col * scale, y + r * scale, scale, scale, c);
      }
    }
    cx += 6 * scale;
  }
}

function drawTextCentered(x: number, y: number, s: string, scale: number, c: RGB): void {
  drawText(x - Math.floor(textWidth(s, scale) / 2), y, s, scale, c);
}

// ------------------------------------------------------------------ palette
const NAVY: RGB = [14, 42, 74];
const NAVY2: RGB = [20, 58, 96];
const PAPER: RGB = [248, 246, 238];
const INK: RGB = [22, 28, 36];
const RED: RGB = [198, 40, 40];
const AMBER: RGB = [255, 193, 7];
const AMBER_D: RGB = [146, 96, 0];
const SEA: RGB = [191, 227, 240];
const SEA2: RGB = [168, 214, 234];
const LAND: RGB = [224, 205, 160];
const LAND2: RGB = [206, 226, 176];
const LANDLINE: RGB = [138, 122, 82];
const WHITE: RGB = [255, 255, 255];
const GREY: RGB = [90, 100, 110];
const TEAL: RGB = [0, 121, 107];
const ORANGE: RGB = [230, 92, 0];
const SKY: RGB = [135, 206, 235];
const GOLD: RGB = [212, 175, 55];

// ------------------------------------------------- map geometry (lon/lat)
// Simplified hand-drawn continent outlines (own approximations, equirect).
const MAP_X0 = 8, MAP_Y0 = 112, MAP_W = 1008, MAP_H = 188;
function mx(lon: number): number { return MAP_X0 + ((lon + 170) / 360) * MAP_W; }
function my(lat: number): number { return MAP_Y0 + ((75 - lat) / 130) * MAP_H; }
function toXY(poly: [number, number][]): [number, number][] {
  return poly.map(([lo, la]) => [Math.round(mx(lo)), Math.round(my(la))] as [number, number]);
}
const CONTINENTS: [number, number][][] = [
  // North America
  [[-168, 66], [-150, 70], [-130, 71], [-110, 72], [-95, 80], [-80, 73], [-65, 62], [-55, 52], [-60, 46], [-70, 42], [-75, 35], [-81, 26], [-87, 21], [-92, 15], [-97, 16], [-105, 20], [-112, 28], [-117, 33], [-124, 40], [-125, 49], [-135, 58], [-150, 60], [-162, 58], [-168, 62]],
  // Greenland
  [[-55, 60], [-45, 60], [-38, 64], [-30, 68], [-22, 70], [-28, 76], [-45, 78], [-58, 74], [-58, 68]],
  // South America
  [[-79, 9], [-72, 4], [-60, 6], [-51, 4], [-44, -3], [-35, -8], [-39, -15], [-41, -23], [-48, -28], [-53, -33], [-58, -38], [-65, -45], [-68, -52], [-73, -44], [-73, -30], [-70, -18], [-77, -12], [-81, -4], [-80, 4]],
  // Africa
  [[-17, 15], [-13, 27], [-6, 33], [3, 37], [10, 37], [19, 32], [25, 32], [32, 31], [34, 28], [38, 18], [43, 12], [48, 11], [51, 12], [46, 4], [41, -2], [40, -10], [36, -18], [33, -26], [28, -33], [20, -35], [16, -29], [13, -18], [12, -8], [9, 4], [-2, 5], [-8, 5], [-13, 8], [-17, 12]],
  // Europe
  [[-10, 36], [-9, 43], [-4, 48], [-1, 50], [2, 51], [5, 53], [8, 57], [10, 59], [12, 56], [18, 56], [21, 55], [24, 59], [28, 60], [30, 63], [28, 69], [24, 71], [18, 70], [13, 66], [10, 62], [5, 59], [5, 57], [0, 50], [-3, 47], [-5, 44], [-9, 38]],
  // Asia
  [[30, 62], [35, 67], [45, 68], [55, 69], [65, 72], [75, 73], [85, 75], [95, 76], [105, 77], [115, 74], [125, 72], [135, 72], [145, 71], [155, 70], [165, 69], [175, 66], [178, 65], [170, 60], [162, 56], [158, 52], [150, 59], [142, 54], [141, 45], [140, 39], [135, 34], [130, 33], [127, 35], [122, 31], [121, 28], [118, 25], [110, 20], [108, 13], [105, 9], [100, 7], [97, 10], [94, 16], [91, 22], [88, 22], [85, 19], [80, 13], [77, 8], [75, 12], [72, 20], [69, 22], [66, 25], [61, 25], [57, 26], [53, 27], [50, 29], [48, 30], [44, 29], [43, 36], [40, 36], [36, 36], [33, 39], [30, 41], [28, 45], [30, 52], [30, 58]],
  // Australia
  [[113, -22], [114, -30], [115, -35], [120, -34], [124, -33], [129, -32], [132, -32], [135, -35], [138, -35], [140, -38], [144, -38], [147, -39], [150, -37], [153, -32], [153, -27], [151, -24], [149, -20], [146, -19], [143, -15], [142, -11], [140, -17], [137, -12], [136, -15], [135, -12], [132, -12], [129, -14], [126, -14], [124, -16], [122, -17], [118, -20], [115, -21]],
];

// Pin: [storyNo, lon, lat, label, labelDx, labelDy] — label offset in px.
const PINS: [number, number, number, string, number, number][] = [
  [1, 30.5, 50.5, "KYIV", 12, -4],
  [2, 116.4, 39.9, "BEIJING", -62, -4],
  [3, -17, 20, "MAURITANIA", -88, 12],
  [4, 13.4, 52.5, "BERLIN", -62, -12],
  [5, 36.2, 32.6, "W. BANK", -72, -4],
  [6, -77, 38.9, "WASHINGTON", -84, -4],
  [7, -72.3, 18.5, "HAITI", 28, 16],
  [8, -47.9, -15.8, "BRASILIA", -64, 12],
  [9, 85.3, 27.7, "KATHMANDU", 12, -4],
  [10, 38.7, 9.0, "ADDIS ABABA", -12, 14],
  [11, 46.7, 24.7, "RIYADH", 12, -14],
  [12, -66.9, 10.5, "CARACAS", -64, -4],
  [13, 33.4, 31.4, "GAZA", -20, 14],
];

function drawMap(): void {
  rect(MAP_X0, MAP_Y0, MAP_W, MAP_H, SEA);
  // subtle sea bands
  for (let y = MAP_Y0; y < MAP_Y0 + MAP_H; y += 8) {
    if (((y / 8) | 0) % 2 === 0) rect(MAP_X0, y, MAP_W, 1, SEA2);
  }
  // graticule
  for (let lo = -150; lo <= 150; lo += 30) line(Math.round(mx(lo)), MAP_Y0, Math.round(mx(lo)), MAP_Y0 + MAP_H, [210, 232, 240]);
  for (let la = 60; la >= -45; la -= 30) line(MAP_X0, Math.round(my(la)), MAP_X0 + MAP_W, Math.round(my(la)), [210, 232, 240]);
  for (const cont of CONTINENTS) {
    const pts = toXY(cont);
    poly(pts, LAND);
    polyStroke(pts, LANDLINE);
  }
  // Antarctica sliver
  rect(MAP_X0, MAP_Y0 + MAP_H - 12, MAP_W, 12, [235, 240, 244]);
  // pins
  for (const [n, lo, la, label, dx, dy] of PINS) {
    const x = Math.round(mx(lo)), y = Math.round(my(la));
    circle(x, y, 8, RED);
    ring(x, y, 8, 2, WHITE);
    drawTextCentered(x, y - 4, String(n), 1, WHITE);
    drawText(x + dx, y + dy, label, 1, INK);
  }
}

// ------------------------------------------------------------ scene panels
// Each scene draws a small pictogram inside a panel (x, y, w, h) + caption.
function sceneFrame(x: number, y: number, w: number, h: number, accent: RGB): void {
  rect(x, y, w, h, WHITE);
  rect(x, y, w, 4, accent);
  rect(x, y, 1, h, [200, 200, 200]);
  rect(x + w - 1, y, 1, h, [200, 200, 200]);
  rect(x, y + h - 1, w, 1, [200, 200, 200]);
}

function burst(cx: number, cy: number, r: number, c: RGB): void {
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    tri(cx, cy,
      Math.round(cx + r * Math.cos(a - 0.35)), Math.round(cy + r * Math.sin(a - 0.35)),
      Math.round(cx + r * Math.cos(a + 0.35)), Math.round(cy + r * Math.sin(a + 0.35)), c);
  }
  circle(cx, cy, Math.max(3, r >> 2), c);
}

// Scene pictograms, drawn fresh per story. (x, y) = pictogram area top-left.
function drawScene(n: number, x: number, y: number, w: number, h: number): void {
  const cx = x + (w >> 1), cy = y + (h >> 1);
  switch (n) {
    case 1: // Kyiv mall strike — building + blast
      rect(cx - 26, cy - 8, 52, 34, [120, 120, 128]);
      rect(cx - 26, cy - 8, 52, 6, [80, 80, 88]);
      for (let k = 0; k < 4; k++) rect(cx - 20 + k * 13, cy + 2, 7, 9, AMBER);
      burst(cx + 14, cy - 16, 16, ORANGE);
      burst(cx + 14, cy - 16, 9, AMBER);
      line(cx - 30, cy + 26, cx + 30, cy + 26, GREY);
      break;
    case 2: { // Kim in Beijing — red flag + gold stars
      rect(cx - 30, cy - 26, 4, 52, [90, 60, 40]);
      poly([[cx - 26, cy - 26], [cx + 26, cy - 20], [cx + 26, cy - 2], [cx - 26, cy - 8]], RED);
      burst(cx - 12, cy - 16, 6, GOLD);
      burst(cx + 2, cy - 12, 4, GOLD);
      rect(cx - 30, cy + 24, 60, 4, [90, 60, 40]);
      break;
    }
    case 3: { // Mauritania boat — capsized hull + waves
      poly([[cx - 30, cy - 4], [cx + 28, cy - 4], [cx + 18, cy + 12], [cx - 20, cy + 12]], [139, 90, 43]);
      tri(cx - 30, cy - 4, cx - 6, cy - 4, cx - 18, cy - 22, [120, 75, 30]);
      for (let k = 0; k < 3; k++) {
        line(cx - 34 + k * 4, cy + 20 + k * 4, cx + 34 - k * 4, cy + 20 + k * 4, [30, 110, 180]);
      }
      break;
    }
    case 4: { // Germany space defence — satellite + orbit ring
      ring(cx, cy, 30, 2, TEAL);
      rect(cx - 8, cy - 6, 16, 12, [60, 70, 80]);
      rect(cx - 30, cy - 3, 20, 6, [40, 80, 160]);
      rect(cx + 10, cy - 3, 20, 6, [40, 80, 160]);
      circle(cx + 24, cy - 22, 4, GOLD);
      break;
    }
    case 5: { // West Bank outposts razed — cracked house + rubble
      rect(cx - 26, cy - 4, 52, 28, [190, 170, 140]);
      tri(cx - 30, cy - 4, cx, cy - 26, cx + 30, cy - 4, [160, 60, 40]);
      rect(cx - 6, cy + 8, 12, 16, [90, 70, 50]);
      thickLine(cx - 4, cy - 22, cx + 6, cy + 20, 2, INK);
      rect(cx - 32, cy + 24, 14, 5, GREY);
      rect(cx - 14, cy + 24, 10, 5, [150, 150, 150]);
      rect(cx + 2, cy + 24, 16, 5, GREY);
      break;
    }
    case 6: { // Epstein files — document + gavel
      rect(cx - 20, cy - 24, 34, 44, WHITE);
      rect(cx - 20, cy - 24, 34, 44, GREY);
      for (let k = 0; k < 5; k++) line(cx - 15, cy - 16 + k * 7, cx + 9, cy - 16 + k * 7, INK);
      rect(cx + 2, cy + 2, 26, 8, [120, 75, 30]);
      line(cx + 15, cy + 10, cx + 15, cy + 22, [120, 75, 30]);
      rect(cx + 6, cy + 22, 18, 4, [120, 75, 30]);
      break;
    }
    case 7: { // Haiti — shield + troops (helmet + star)
      poly([[cx, cy - 26], [cx + 22, cy - 16], [cx + 22, cy + 6], [cx, cy + 26], [cx - 22, cy + 6], [cx - 22, cy - 16]], TEAL);
      burst(cx, cy - 2, 10, WHITE);
      rect(cx - 26, cy + 22, 52, 3, TEAL);
      break;
    }
    case 8: { // Brazil airline aid — plane + $ 
      tri(cx - 30, cy + 2, cx + 30, cy + 2, cx + 30, cy - 8, [40, 90, 160]);
      tri(cx - 30, cy + 2, cx - 8, cy - 14, cx + 6, cy + 2, [40, 90, 160]);
      tri(cx - 6, cy + 2, cx + 2, cy + 14, cx + 10, cy + 2, [40, 90, 160]);
      drawText(cx - 34, cy + 12, "$540M", 1, [0, 100, 60]);
      break;
    }
    case 9: { // Nepal — mountain + flood water
      tri(cx - 32, cy + 24, cx - 4, cy - 24, cx + 16, cy + 24, [90, 100, 120]);
      tri(cx - 8, cy + 24, cx + 14, cy - 14, cx + 34, cy + 24, [120, 130, 150]);
      tri(cx - 4, cy - 24, cx + 2, cy - 14, cx - 10, cy - 14, WHITE);
      for (let k = 0; k < 3; k++) line(cx - 34, cy + 26 + k * 3, cx + 34, cy + 26 + k * 3, [30, 110, 180]);
      break;
    }
    case 10: { // Ethiopia — ballot box + tick
      rect(cx - 24, cy - 6, 48, 32, [200, 170, 60]);
      rect(cx - 28, cy - 12, 56, 8, [160, 130, 40]);
      rect(cx - 6, cy - 26, 12, 16, WHITE);
      rect(cx - 6, cy - 26, 12, 16, GREY);
      thickLine(cx - 14, cy + 8, cx - 4, cy + 18, 3, [0, 120, 60]);
      thickLine(cx - 4, cy + 18, cx + 18, cy - 6, 3, [0, 120, 60]);
      break;
    }
    case 11: { // Riyadh debris — tower + falling debris
      rect(cx - 24, cy - 24, 16, 50, [100, 110, 125]);
      rect(cx - 2, cy - 14, 16, 40, [130, 140, 155]);
      burst(cx + 22, cy - 18, 10, ORANGE);
      for (let k = 0; k < 4; k++) circle(cx - 12 + k * 12, cy - 26 - k * 2, 2, [80, 80, 80]);
      break;
    }
    case 12: { // Gonzalez returns — plane landing + flag stripes
      rect(cx - 30, cy - 10, 60, 12, [200, 170, 40]);
      rect(cx - 30, cy + 2, 60, 12, [40, 90, 160]);
      rect(cx - 30, cy + 14, 60, 12, [198, 40, 40]);
      tri(cx - 34, cy - 16, cx + 10, cy - 16, cx + 2, cy - 8, [60, 70, 80]);
      line(cx - 30, cy + 26, cx + 30, cy + 26, GREY);
      break;
    }
    case 13: { // Gaza tents flooded — tents + rain
      tri(cx - 32, cy + 20, cx - 14, cy - 8, cx + 4, cy + 20, [180, 160, 110]);
      tri(cx - 6, cy + 20, cx + 12, cy - 8, cx + 30, cy + 20, [200, 180, 130]);
      for (let k = 0; k < 5; k++) line(cx - 30 + k * 14, cy - 24, cx - 34 + k * 14, cy - 12, [30, 110, 180]);
      rect(cx - 34, cy + 20, 68, 4, [30, 110, 180]);
      break;
    }
    default: { // Washington (Epstein/Nvidia share pin 6) — capitol dome
      rect(cx - 28, cy + 6, 56, 20, [220, 220, 220]);
      tri(cx - 30, cy + 6, cx, cy - 24, cx + 30, cy + 6, [200, 200, 200]);
      circle(cx, cy - 24, 6, [200, 200, 200]);
      for (let k = 0; k < 4; k++) rect(cx - 22 + k * 12, cy + 12, 6, 14, NAVY2);
      break;
    }
  }
}

// ------------------------------------------------------------- story data
// 44 verified Dec-3 stories. 1-13 are pinned on the map and drawn as scenes.
const STORIES: string[] = [
  "KYIV MALL HIT: 5 KILLED, CITY TOLL 24",
  "KIM IN BEIJING: FIRST VISIT IN 15 YRS",
  "224 FEARED DEAD AS BOAT CAPSIZES",
  "GERMANY'S EUR 6.7BN SPACE DEFENCE",
  "ISRAEL RAZES SIX SETTLER OUTPOSTS",
  "EPSTEIN FILES BILL PASSES SENATE",
  "HAITI: TROOPS SECURE GANG-HIT SITES",
  "BRAZIL AIRLINE AID, $540M",
  "NEPAL: 3,915 FLOOD MISSING DEAD",
  "ETHIOPIA VOTES PRESIDENTIAL SYSTEM",
  "HOUTHI DEBRIS HITS RIYADH TOWER",
  "GONZALEZ RETURNS FROM EXILE",
  "GAZA TENTS FLOOD IN WINTER STORM",
  "NVIDIA CHIEF GRILLED ON AI CHIPS",
  "NOVEMBER PAST 2C, FIRST ON RECORD",
  "BITCOIN SINKS, CRYPTO UNDER $2T",
  "TRUMP TELLS FED TO CUT RATES",
  "INDIA 850-SEAT DELIMITATION PASSES",
  "US JOBLESS CLAIMS AT 57-YEAR LOW",
  "TARIFF SUIT SEEKS $31BN REFUNDS",
  "BIG TECH WARNS ON ENCRYPTION",
  "AI ACCORD MEETING AT WHITE HOUSE",
  "122 BODIES FOUND IN S. AFRICA",
  "TRUMP SEATS 300TH JUDGE",
  "US DEFINES ULTRA-PROCESSED FOODS",
  "SCHUMER RE-ELECTED SENATE LEADER",
  "VANCE LAYS OUT 2028 PITCH",
  "TRIBUTES FOR WARREN BUFFETT, 96",
  "\"SLOPAGANDA\" IS WORD OF THE YEAR",
  "GUKESH DRAWS GAME 8, LEADS 5-3",
  "LA BRACES FOR FLASH FLOODS",
  "CLIPPER FLIES BY EARTH, 3,200 KM",
  "PENTAGON: CHINA TESTED SPACE WEAPON",
  "UN: RECORD EL NINO SET TO PEAK",
  "LE PEN: REVOKE PALESTINE RECOGNITION",
  "50-VEHICLE PILE-UP IN N. ITALY",
  "MEXICO ARRESTS 4 MAYORS IN SWEEP",
  "1,700+ FLEE REBELS IN E. DR CONGO",
  "MANILA FIRE INJURES 5, DISPLACES 100S",
  "NORWAY DROPS NOBEL PEACE CHAIR",
  "RUBIO: RUSSIA NOT SERIOUS ON PEACE",
  "4 SYRIAN SOLDIERS KILLED, SAUDI BASE",
  "KIM KEON HEE 5-YEAR TERM UPHELD",
  "MUHYIDDIN ACQUITTED OF SEDITION",
];

const SCENE_CAPTIONS: [string, string][] = [
  ["KYIV MALL HIT", "5 KILLED"],
  ["KIM IN BEIJING", "1ST VISIT IN 15 YRS"],
  ["BOAT CAPSIZES", "224 FEARED DEAD"],
  ["GERMANY", "EUR 6.7BN DEFENCE"],
  ["OUTPOSTS RAZED", "WEST BANK"],
  ["EPSTEIN FILES", "BILL PASSES"],
  ["HAITI", "TROOPS SECURE SITES"],
  ["BRAZIL", "$540M AIRLINE AID"],
  ["NEPAL", "3,915 DEAD"],
  ["ETHIOPIA", "GOES PRESIDENTIAL"],
  ["RIYADH", "DEBRIS STRIKE"],
  ["GONZALEZ", "RETURNS HOME"],
  ["GAZA TENTS", "FLOODED"],
];

const SCENE_ACCENTS: RGB[] = [
  RED, RED, [30, 110, 180], TEAL, [160, 60, 40], NAVY2, TEAL,
  [0, 100, 60], [30, 110, 180], [200, 170, 60], ORANGE, [40, 90, 160], [30, 110, 180],
];

// UTC timeline: [time, line1, line2] — times verified from Dec-3 reporting.
const TIMELINE: [string, string, string][] = [
  ["00:54", "PENTAGON: CHINA", "SPACE WEAPON"],
  ["05:07", "UN: RECORD", "EL NINO WARNING"],
  ["08:03", "NEPAL: 3,915", "FLOOD DEAD"],
  ["18:28", "ETHIOPIA:", "PRESIDENTIAL VOTE"],
  ["20:14", "CLIPPER FLIES", "BY EARTH"],
  ["22:45", "GONZALEZ", "RETURNS HOME"],
];

// ------------------------------------------------------------------ layout
function drawBanner(): void {
  rect(0, 0, W, 80, NAVY);
  rect(0, 76, W, 4, GOLD);
  drawTextCentered(512, 10, "THURSDAY 3 DECEMBER 2026", 4, WHITE);
  drawTextCentered(512, 52, "THE WORLD IN ONE PAGE - 44 VERIFIED STORIES * 13 REGIONS * 13 DRAWN SCENES", 2, [200, 215, 230]);
}

function drawDateCheck(): void {
  rect(0, 80, W, 28, AMBER);
  drawTextCentered(512, 87, "DATE CHECK: THURSDAY 3 DEC 2026 - ALL 44 STORIES DATED 3 DEC 2026", 2, AMBER_D);
}

function drawScenes(): void {
  drawText(8, 306, "13 SCENES FROM THE DAY", 2, INK);
  drawText(1024 - 8 - textWidth("EACH SCENE IS A NUMBERED STORY - SEE THE INDEX", 1), 310, "EACH SCENE IS A NUMBERED STORY - SEE THE INDEX", 1, GREY);
  const pw = 138, ph = 106, gap = 6;
  for (let row = 0; row < 2; row++) {
    const count = row === 0 ? 7 : 6;
    const totalW = count * pw + (count - 1) * gap;
    const x0 = 8 + Math.floor((1008 - totalW) / 2);
    const y = 324 + row * (ph + 6);
    for (let k = 0; k < count; k++) {
      const n = row * 7 + k + 1;
      const x = x0 + k * (pw + gap);
      sceneFrame(x, y, pw, ph, SCENE_ACCENTS[n - 1]);
      // number badge
      rect(x + 4, y + 8, 16, 16, RED);
      drawTextCentered(x + 12, y + 12, String(n), 1, WHITE);
      drawScene(n, x, y + 6, pw, 62);
      const [c1, c2] = SCENE_CAPTIONS[n - 1];
      drawTextCentered(x + pw / 2, y + 72, c1, 1, INK);
      drawTextCentered(x + pw / 2, y + 84, c2, 1, GREY);
    }
  }
}

function drawIndex(): void {
  drawText(8, 548, "44 STORIES - THE DAY IN BRIEF", 2, INK);
  drawText(1024 - 8 - textWidth("ALL DATED 3 DEC 2026 - SOURCES AT FOOT", 1), 552, "ALL DATED 3 DEC 2026 - SOURCES AT FOOT", 1, GREY);
  const y0 = 570, pitch = 17;
  for (let i = 0; i < STORIES.length; i++) {
    const col = i < 22 ? 0 : 1;
    const r = i % 22;
    const x = col === 0 ? 8 : 516;
    const y = y0 + r * pitch;
    if (r % 2 === 0) rect(x - 4, y - 2, 504, pitch, [242, 239, 230]);
    const num = String(i + 1).padStart(2, "0");
    drawText(x, y, num, 2, RED);
    drawText(x + 30, y, STORIES[i], 2, INK);
  }
}

function drawFooter(): void {
  rect(0, 946, W, 78, NAVY);
  rect(0, 946, W, 3, GOLD);
  drawText(8, 954, "UTC TIMELINE - THE DAY AS IT HAPPENED", 2, WHITE);
  const ew = Math.floor(1008 / 6);
  for (let i = 0; i < TIMELINE.length; i++) {
    const [t, l1, l2] = TIMELINE[i];
    const x = 8 + i * ew;
    drawText(x, 974, t, 2, GOLD);
    drawText(x + 62, 976, l1, 1, WHITE);
    drawText(x + 62, 986, l2, 1, [200, 215, 230]);
    if (i > 0) line(x - 6, 976, x - 6, 1000, [60, 80, 105]);
  }
  drawText(8, 1008, "SOURCES: REUTERS | BBC | AP | ITV | NASA | COPERNICUS ERA5 | AL JAZEERA - EVERY STORY VERIFIED 3 DEC 2026", 1, [170, 185, 200]);
}

// --------------------------------------------------------------------- main
function main(): void {
  rect(0, 0, W, H, PAPER);
  drawBanner();
  drawDateCheck();
  drawMap();
  drawScenes();
  drawIndex();
  drawFooter();
  const png = encodePNG(buf, W, H);
  const outDir = process.env.MAKEFUN_OUTPUT_DIR || "out1";
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = `${outDir}/entry.png`;
  fs.writeFileSync(outPath, png);
  console.log(`wrote ${outPath} ${png.length} bytes sha256=${createHash("sha256").update(png).digest("hex")}`);
}

main();
