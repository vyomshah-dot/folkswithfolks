/* Folk with Folks site editor: cursor editing, vector tools, picture and video editors, 50 presets per tool.
   Loaded by editor.html after its core script, and talks to it only through window.FWF. */
(() => {
"use strict";
const F = window.FWF;
const $ = s => document.querySelector(s);
const SVGNS = "http://www.w3.org/2000/svg";
// Mirror of brand-core/tokens.css. Used only as the fallback inside var(), so standalone SVG files still get brand colours.
const HEX = { ink: "#2A241F", paper: "#F4ECDD", "paper-deep": "#EADDC6", card: "#FBF6EB", terracotta: "#C24E3A", marigold: "#E8A33D", indigo: "#2E3A59", neem: "#5C7A4A", maroon: "#7A2E2E" };
const tv = t => `var(--${t}, ${HEX[t]})`;
const tmix = (t, p, b = "paper") => `color-mix(in srgb, ${tv(t)} ${p}%, ${tv(b)})`;
const cap = s => s[0].toUpperCase() + s.slice(1);
const r2 = n => Math.round(n * 100) / 100;
const esc = F.esc;
const styleStr = o => Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== "").map(([k, v]) => `${k}:${v}`).join(";");

// =====================================================================================================
// PRESETS: 50 per tool. Built from small lists so every one stays on-brand and has a plain name.
// =====================================================================================================
const P = {};

// ---- Select: transforms
P.select = [];
[-15, -10, -8, -6, -4, -3, -2, -1, 1, 2, 3, 4, 6, 8, 10, 15, 30, 45, 90, 180].forEach(a => P.select.push({ name: `Rotate ${a > 0 ? "+" : ""}${a}°`, css: { rotate: a + "deg" } }));
[0.5, 0.6, 0.75, 0.8, 0.9, 1.1, 1.2, 1.25, 1.5, 2].forEach(s => P.select.push({ name: `Scale ${Math.round(s * 100)}%`, css: { scale: String(s) } }));
P.select.push({ name: "Flip horizontal", css: { scale: "-1 1" } }, { name: "Flip vertical", css: { scale: "1 -1" } }, { name: "Flip both ways", css: { scale: "-1 -1" } });
[[-2, 1.02], [1.5, 0.98], [-1, 1], [2.5, 1.03], [-3, 1.05], [1, 1.04], [-1.5, 0.97], [3, 1], [-4, 1.02], [2, 0.96]].forEach(([a, s], i) => P.select.push({ name: `Hand-placed tilt ${i + 1}`, css: { rotate: a + "deg", scale: String(s) } }));
[-10, -5, 5, 10].forEach(k => P.select.push({ name: `Slant ${k > 0 ? "+" : ""}${k}°`, css: { transform: `skewX(${k}deg)` } }));
P.select.push({ name: "Lift 8 px", css: { translate: "0px -8px" } }, { name: "Drop 8 px", css: { translate: "0px 8px" } }, { name: "Reset transform", css: { rotate: "", scale: "", translate: "", transform: "" } });

// ---- Shared shape looks
const LOOKS10 = [
  ["Card", { fill: tv("card"), stroke: tv("ink"), "stroke-width": 2 }],
  ["Terracotta", { fill: tv("terracotta"), stroke: tv("ink"), "stroke-width": 2 }],
  ["Marigold", { fill: tv("marigold"), stroke: tv("ink"), "stroke-width": 2 }],
  ["Indigo", { fill: tv("indigo"), stroke: "none" }],
  ["Neem", { fill: tv("neem"), stroke: "none" }],
  ["Maroon seal", { fill: tv("maroon"), stroke: tv("marigold"), "stroke-width": 3 }],
  ["Ink block", { fill: tv("ink"), stroke: "none" }],
  ["Paper", { fill: tv("paper-deep"), stroke: tv("ink"), "stroke-width": 2 }],
  ["Outline", { fill: "none", stroke: tv("ink"), "stroke-width": 2 }],
  ["Stamp", { fill: "none", stroke: tv("terracotta"), "stroke-width": 3, "stroke-dasharray": "8 5" }],
];
const STROKES10 = [
  ["Ink", { stroke: tv("ink") }], ["Terracotta", { stroke: tv("terracotta") }], ["Marigold", { stroke: tv("marigold") }],
  ["Indigo", { stroke: tv("indigo") }], ["Neem", { stroke: tv("neem") }], ["Maroon", { stroke: tv("maroon") }],
  ["Ink dashed", { stroke: tv("ink"), "stroke-dasharray": "6 4" }], ["Ink dotted", { stroke: tv("ink"), "stroke-dasharray": "0.1 6" }],
  ["Ink long dash", { stroke: tv("ink"), "stroke-dasharray": "14 6" }], ["Paper", { stroke: tv("paper") }],
];

// ---- Direct selection: graphic styles (fill + outline) for a picked shape
P.direct = [];
["ink", "terracotta", "marigold", "indigo", "neem", "maroon", "paper", "paper-deep"].forEach(t => {
  const n = cap(t.replace("-", " "));
  P.direct.push(
    { name: `${n} fill`, style: { fill: tv(t), stroke: "none" } },
    { name: `${n} fill, ink outline 2`, style: { fill: tv(t), stroke: tv("ink"), "stroke-width": 2 } },
    { name: `${n} fill, ink outline 4`, style: { fill: tv(t), stroke: tv("ink"), "stroke-width": 4 } },
    { name: `${n} fill, paper outline`, style: { fill: tv(t), stroke: tv("paper"), "stroke-width": 2 } },
    { name: `${n} fill, dashed outline`, style: { fill: tv(t), stroke: tv("ink"), "stroke-width": 2, "stroke-dasharray": "6 4" } },
    { name: `${n} outline only`, style: { fill: "none", stroke: tv(t), "stroke-width": 3 } });
});
P.direct.push({ name: "Ink hairline", style: { fill: "none", stroke: tv("ink"), "stroke-width": 1 } }, { name: "Ghost (40%)", style: { opacity: 0.4 } });

// ---- Pen: brush strokes
P.pen = [];
[1, 2, 3, 5, 8].forEach(w => STROKES10.forEach(([n, s]) => P.pen.push({ name: `${n} ${w} px`, style: { fill: "none", "stroke-width": w, "stroke-linecap": "round", "stroke-linejoin": "round", ...s } })));

// ---- Rectangle, ellipse, polygon, star, line
P.rect = [];
[["Small", 120, 80, 8], ["Medium", 200, 120, 14], ["Large", 320, 200, 14], ["Banner", 480, 120, 14], ["Square", 160, 160, 14]]
  .forEach(([sn, w, h, rx]) => LOOKS10.forEach(([n, s]) => P.rect.push({ name: `${n} · ${sn}`, style: s, w, h, rx: n === "Ink block" ? 0 : rx })));
P.ellipse = [];
[["Dot", 24, 24], ["Small circle", 80, 80], ["Large circle", 200, 200], ["Oval", 200, 120], ["Tall oval", 120, 200]]
  .forEach(([sn, w, h]) => LOOKS10.forEach(([n, s]) => P.ellipse.push({ name: `${n} · ${sn}`, style: s, w, h })));
const SIDES = { 3: "Triangle", 4: "Diamond", 5: "Pentagon", 6: "Hexagon", 7: "Heptagon", 8: "Octagon", 9: "Nonagon", 10: "Decagon", 11: "11-sided", 12: "12-sided" };
P.polygon = [];
Object.entries(SIDES).forEach(([n, sn]) => LOOKS10.filter((_, i) => [0, 1, 2, 3, 8].includes(i)).forEach(([ln, s]) => P.polygon.push({ name: `${sn} · ${ln}`, style: s, sides: +n, size: 160 })));
// No 24-point burst on purpose: it can read as the Ashoka chakra (State Emblem Act, 2005).
P.star = [];
[4, 5, 6, 7, 8, 9, 10, 11, 12, 14].forEach(n => [["Classic", 0.45, LOOKS10[2][1]], ["Burst", 0.7, LOOKS10[1][1]], ["Sharp", 0.3, LOOKS10[6][1]], ["Soft", 0.6, LOOKS10[0][1]], ["Outline", 0.45, LOOKS10[8][1]]]
  .forEach(([vn, ratio, s]) => P.star.push({ name: `${n}-point · ${vn}`, style: s, points: n, ratio, size: 160 })));
P.line = [];
[["Horizontal 200", 200, 0], ["Horizontal 400", 400, 0], ["Vertical 160", 0, 160], ["Diagonal", 140, 140], ["Short 80", 80, 0]]
  .forEach(([gn, dx, dy]) => STROKES10.forEach(([n, s]) => P.line.push({ name: `${n} · ${gn}`, style: { "stroke-width": 3, "stroke-linecap": "round", ...s }, dx, dy })));

// ---- Type
P.text = [];
const ROLES = [
  ["Display XL", "display", 64, 800, 1.0, "-0.02em"], ["Display L", "display", 48, 800, 1.05, "-0.02em"], ["Display M", "display", 36, 800, 1.1, "-0.01em"],
  ["Heading", "display", 28, 700, 1.15, "0"], ["Subhead", "display", 22, 700, 1.2, "0"], ["Body large", "body", 18, 400, 1.55, "0"],
  ["Body", "body", 16, 400, 1.6, "0"], ["Small", "body", 14, 400, 1.5, "0"], ["Caption", "body", 12, 500, 1.4, "0.01em"],
  ["Eyebrow", "body", 12, 700, 1.2, "0.14em", "uppercase"], ["Story large", "story", 28, 400, 1.25, "0", "", "italic"],
  ["Story", "story", 20, 400, 1.4, "0", "", "italic"], ["Pull quote", "story", 32, 400, 1.2, "0", "", "italic"],
  ["Label", "body", 13, 700, 1.2, "0.04em"], ["Button", "body", 15, 700, 1, "0"],
];
const textPreset = (name, [, fam, size, weight, lh, ls, tt = "", fs = ""], color) => ({ name, font: { "font-family": `var(--font-${fam})`, "font-size": size + "px", "font-weight": weight, "line-height": lh, "letter-spacing": ls, "text-transform": tt, "font-style": fs }, color });
ROLES.forEach(r => ["ink", "terracotta", "indigo"].forEach(c => P.text.push(textPreset(`${r[0]} · ${cap(c)}`, r, tv(c)))));
P.text.push(textPreset("Paper on dark", ROLES[2], tv("paper")), textPreset("Marigold eyebrow", ROLES[9], tv("marigold")),
  textPreset("Maroon warning", ROLES[13], tv("maroon")), textPreset("Neem note", ROLES[7], tv("neem")), textPreset("Muted body", ROLES[6], tmix("ink", 70)));

// ---- Picture looks (25 looks, each also as a stronger version)
const FDEF = { br: 100, co: 100, sa: 100, hu: 0, se: 0, gr: 0, bl: 0, in: 0 };
const LOOKS = [
  ["Natural", {}], ["Warm tungsten", { br: 103, sa: 110, se: 22, hu: -6 }], ["Golden hour", { br: 106, co: 105, sa: 120, se: 30, hu: -10 }],
  ["Clay studio", { br: 102, co: 108, sa: 90, se: 18 }], ["Block-print mono", { co: 150, gr: 100, br: 105 }], ["Ink wash", { gr: 100, co: 120, br: 95 }],
  ["Faded paper", { co: 85, sa: 80, br: 108, se: 15 }], ["Sun-bleached", { br: 115, co: 90, sa: 75 }], ["Monsoon cool", { sa: 85, hu: 15, br: 98, co: 105 }],
  ["Indigo night", { br: 85, sa: 90, hu: 25, co: 110 }], ["Neem garden", { sa: 120, hu: 12, co: 103 }], ["Marigold glow", { sa: 135, se: 15, hu: -12, br: 104 }],
  ["Terracotta earth", { se: 35, sa: 115, hu: -15, co: 106 }], ["Old photograph", { se: 60, co: 90, br: 105 }], ["Sepia archive", { se: 100, co: 95 }],
  ["High contrast", { co: 145 }], ["Soft matte", { co: 82, br: 106 }], ["Crisp", { co: 118, sa: 108 }], ["Pop", { sa: 160, co: 115 }], ["Muted", { sa: 55 }],
  ["Dreamy", { bl: 1.5, br: 108, sa: 110 }], ["Lantern", { br: 96, se: 40, sa: 130, hu: -18, co: 112 }], ["Dusk", { br: 88, hu: -20, sa: 110, co: 108 }],
  ["Chalk", { gr: 60, br: 115, co: 85 }], ["Negative", { in: 100 }],
];
const clampF = (k, v) => k === "hu" ? v : Math.max(0, Math.min(k === "bl" ? 10 : ["se", "gr", "in"].includes(k) ? 100 : 250, v));
P.image = [];
LOOKS.forEach(([n, f]) => P.image.push({ name: n, f: { ...FDEF, ...f } }));
LOOKS.forEach(([n, f]) => {
  const s = { ...FDEF };
  Object.entries(f).forEach(([k, v]) => { s[k] = k === "in" ? v : r2(clampF(k, FDEF[k] + (v - FDEF[k]) * 1.6)); });
  if (n === "Natural") Object.assign(s, { br: 104, co: 104 });
  P.image.push({ name: n === "Natural" ? "Natural, lifted" : `${n}, strong`, f: s });
});
const filterOf = f => [f.br !== 100 && `brightness(${f.br}%)`, f.co !== 100 && `contrast(${f.co}%)`, f.sa !== 100 && `saturate(${f.sa}%)`, f.hu && `hue-rotate(${f.hu}deg)`,
  f.se && `sepia(${f.se}%)`, f.gr && `grayscale(${f.gr}%)`, f.bl && `blur(${f.bl}px)`, f.in && `invert(${f.in}%)`].filter(Boolean).join(" ") || "none";

// ---- Video outputs
P.video = [];
[["Reel 9:16", [9, 16], 1080, 1920], ["Feed 4:5", [4, 5], 1080, 1350], ["Square 1:1", [1, 1], 1080, 1080], ["Wide 16:9", [16, 9], 1920, 1080], ["Original shape", null, 0, 0]].forEach(([an, aspect, w, h]) =>
  [["full, best", { crf: 20 }], ["full, small file", { crf: 30 }], ["15 s", { dur: 15 }], ["30 s", { dur: 30 }], ["6 s silent loop", { dur: 6, mute: true, crf: 26 }],
   ["silent", { mute: true }], ["slow motion 0.5×", { speed: 0.5 }], ["fast 2×", { speed: 2 }], ["720p light", { small: true, crf: 26 }], ["4 s hero loop", { dur: 4, mute: true, crf: 28, small: true }]]
    .forEach(([vn, o]) => {
      const k = o.small ? 2 / 3 : 1;
      P.video.push({ name: `${an}, ${vn}`, aspect, width: w ? Math.round(w * k / 2) * 2 : (o.small ? 1280 : 0), height: h ? Math.round(h * k / 2) * 2 : 0, crf: o.crf || 23, dur: o.dur || 0, mute: !!o.mute, speed: o.speed || 1 });
    }));

// ---- Colours, shadows, layouts (inspector presets for any element)
P.color = ["ink", "paper", "paper-deep", "card", "terracotta", "marigold", "indigo", "neem", "maroon"].map(t => ({ name: cap(t.replace("-", " ")), value: tv(t) }));
["ink", "terracotta", "marigold", "indigo", "neem", "maroon"].forEach(t => [80, 60, 40, 25, 12].forEach(p => P.color.push({ name: `${cap(t)} ${p}% on paper`, value: tmix(t, p) })));
["terracotta", "marigold", "indigo", "neem", "maroon"].forEach(t => [75, 55].forEach(p => P.color.push({ name: `${cap(t)} ${p}% on ink`, value: tmix(t, p, "ink") })));
P.color.push({ name: "Transparent", value: "transparent" });
P.shadow = [];
[2, 3, 5, 8, 12].forEach(px => ["ink", "terracotta", "marigold", "indigo", "neem", "maroon"].forEach(t => P.shadow.push({ name: `${cap(t)} ${px} px`, value: `${px}px ${px}px 0 ${tv(t)}` })));
[3, 5, 8, 12, 16].forEach(px => ["ink", "terracotta"].forEach(t => P.shadow.push({ name: `${cap(t)} ${px} px, cast left`, value: `-${px}px ${px}px 0 ${tv(t)}` })));
[["Marigold then ink", "marigold", "ink"], ["Terracotta then ink", "terracotta", "ink"], ["Paper then ink", "paper", "ink"], ["Neem then marigold", "neem", "marigold"], ["Indigo then terracotta", "indigo", "terracotta"]]
  .forEach(([n, a, b]) => P.shadow.push({ name: n, value: `4px 4px 0 ${tv(a)}, 8px 8px 0 ${tv(b)}` }));
P.shadow.push({ name: "Pressed in, ink", value: `inset 3px 3px 0 ${tv("ink")}` }, { name: "Pressed in, terracotta", value: `inset 3px 3px 0 ${tv("terracotta")}` },
  { name: "Pressed in, top left", value: `inset -3px -3px 0 ${tv("ink")}` }, { name: "Pressed in, marigold", value: `inset 4px 4px 0 ${tv("marigold")}` }, { name: "No shadow", value: "none" });
P.layout = [];
["row", "column"].forEach(dir => ["flex-start", "center", "flex-end", "space-between", "space-around"].forEach(j => [8, 16, 24].forEach(g =>
  P.layout.push({ name: `${cap(dir)}, ${j.replace("flex-", "")}, gap ${g}`, css: { display: "flex", "flex-direction": dir, "justify-content": j, "align-items": dir === "row" ? "center" : "stretch", gap: g + "px", "flex-wrap": "wrap" } }))));
[2, 3, 4, 5, 6].forEach(n => [12, 24].forEach(g => P.layout.push({ name: `${n} columns, gap ${g}`, css: { display: "grid", "grid-template-columns": `repeat(${n}, 1fr)`, gap: g + "px" } })));
[160, 200, 240, 280, 320].forEach(m => P.layout.push({ name: `Auto grid, ${m} px cards`, css: { display: "grid", "grid-template-columns": `repeat(auto-fit, minmax(${m}px, 1fr))`, gap: "20px" } }));
[["Split 1 : 2", "1fr 2fr"], ["Split 2 : 1", "2fr 1fr"], ["Split 1 : 1 : 2", "1fr 1fr 2fr"], ["Split 3 : 2", "3fr 2fr"], ["Split 1 : 3", "1fr 3fr"]]
  .forEach(([n, c]) => P.layout.push({ name: n, css: { display: "grid", "grid-template-columns": c, gap: "24px", "align-items": "center" } }));

// self-check: the promise is at least 50 presets for every tool, each with a unique name
for (const [k, list] of Object.entries(P)) {
  if (list.length < 50) throw new Error(`Preset set "${k}" has ${list.length}, needs 50`);
  if (new Set(list.map(p => p.name)).size !== list.length) throw new Error(`Preset set "${k}" repeats a name`);
}

// =====================================================================================================
// GEOMETRY helpers
// =====================================================================================================
const isSvg = el => el && el.namespaceURI === SVGNS;
const isSvgChild = el => isSvg(el) && el.tagName.toLowerCase() !== "svg";
const W = () => F.live.defaultView;
const vecToUser = (node, dx, dy) => { const m = node.getScreenCTM().inverse(); return { x: m.a * dx + m.c * dy, y: m.b * dx + m.d * dy }; };
const toUser = (node, x, y) => { const m = node.getScreenCTM().inverse(); return { x: m.a * x + m.c * y + m.e, y: m.b * x + m.d * y + m.f }; };
const toScreen = (node, x, y) => { const m = node.getScreenCTM(); return { x: m.a * x + m.c * y + m.e, y: m.b * x + m.d * y + m.f }; };
const readTranslate = el => { const t = (el.style.translate || "").trim(); if (!t || t === "none") return [0, 0]; const [x, y = "0"] = t.split(/\s+/); return [parseFloat(x) || 0, parseFloat(y) || 0]; };
const setT = (el, s) => { s = s.trim(); if (s) el.setAttribute("transform", s); else el.removeAttribute("transform"); };
const polyPts = (n, cx, cy, R, r = 0, rot = -90) => Array.from({ length: r ? n * 2 : n }, (_, i) => {
  const a = (rot + i * 360 / (r ? n * 2 : n)) * Math.PI / 180, rad = r && i % 2 ? r : R;
  return `${r2(cx + rad * Math.cos(a))},${r2(cy + rad * Math.sin(a))}`;
}).join(" ");
const union = rects => rects.reduce((u, r) => ({ left: Math.min(u.left, r.left), top: Math.min(u.top, r.top), right: Math.max(u.right, r.right), bottom: Math.max(u.bottom, r.bottom) }),
  { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity });

// ---- SVG path model: every command made absolute; H/V become L, S becomes C, T becomes Q.
// shortcut: arc flags written without spaces ("a1 1 0 01 10 10") are misread; fine for the hand-written and generated SVGs here.
function parsePath(d) {
  const tk = String(d || "").match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/g) || [];
  let i = 0, cmd = "", cx = 0, cy = 0, sx = 0, sy = 0;
  const segs = [], n = () => { const v = parseFloat(tk[i++]); if (Number.isNaN(v)) throw new Error("Unreadable path"); return v; };
  while (i < tk.length) {
    if (/[a-zA-Z]/.test(tk[i])) cmd = tk[i++];
    else if (!cmd) throw new Error("Unreadable path");
    const rel = cmd !== cmd.toUpperCase(), C = cmd.toUpperCase(), ox = rel ? cx : 0, oy = rel ? cy : 0, prev = segs[segs.length - 1];
    if (C === "M") { const x = n() + ox, y = n() + oy; segs.push({ c: "M", p: [x, y] }); cx = sx = x; cy = sy = y; cmd = rel ? "l" : "L"; }
    else if (C === "L") { const x = n() + ox, y = n() + oy; segs.push({ c: "L", p: [x, y] }); cx = x; cy = y; }
    else if (C === "H") { cx = n() + ox; segs.push({ c: "L", p: [cx, cy] }); }
    else if (C === "V") { cy = n() + oy; segs.push({ c: "L", p: [cx, cy] }); }
    else if (C === "C") { const p = [n() + ox, n() + oy, n() + ox, n() + oy, n() + ox, n() + oy]; segs.push({ c: "C", p }); cx = p[4]; cy = p[5]; }
    else if (C === "S") { const r = prev && prev.c === "C" ? [2 * cx - prev.p[2], 2 * cy - prev.p[3]] : [cx, cy]; const p = [...r, n() + ox, n() + oy, n() + ox, n() + oy]; segs.push({ c: "C", p }); cx = p[4]; cy = p[5]; }
    else if (C === "Q") { const p = [n() + ox, n() + oy, n() + ox, n() + oy]; segs.push({ c: "Q", p }); cx = p[2]; cy = p[3]; }
    else if (C === "T") { const r = prev && prev.c === "Q" ? [2 * cx - prev.p[0], 2 * cy - prev.p[1]] : [cx, cy]; const p = [...r, n() + ox, n() + oy]; segs.push({ c: "Q", p }); cx = p[2]; cy = p[3]; }
    else if (C === "A") { const p = [n(), n(), n(), n(), n(), n() + ox, n() + oy]; segs.push({ c: "A", p }); cx = p[5]; cy = p[6]; }
    else if (C === "Z") { segs.push({ c: "Z", p: [] }); cx = sx; cy = sy; cmd = ""; }
    else throw new Error("Unknown path command " + cmd);
  }
  return segs;
}
const pathStr = segs => segs.map(s => s.c + s.p.map(r2).join(" ")).join(" ");
const endOf = s => s.c === "C" ? [s.p[4], s.p[5]] : s.c === "Q" ? [s.p[2], s.p[3]] : s.c === "A" ? [s.p[5], s.p[6]] : [s.p[0], s.p[1]];
// self-check of the parser on relative, shorthand and closed paths
(() => {
  const eq = (a, b) => { if (a !== b) throw new Error(`Path parser self-check: got "${a}", expected "${b}"`); };
  eq(pathStr(parsePath("M10 10 h20 v20 z")), "M10 10 L30 10 L30 30 Z");
  eq(pathStr(parsePath("m0 0 c10 0 10 10 0 10 s-10 10 0 20")), "M0 0 C10 0 10 10 0 10 C-10 10 -10 20 0 30");
  eq(pathStr(parsePath("M0 0 Q5 5 10 0 T20 0")), "M0 0 Q5 5 10 0 Q15 -5 20 0");
  eq(pathStr(parsePath("M1,2L3,4 5,6")), "M1 2 L3 4 L5 6");
})();

function shapeToPath(el) {
  const g = a => parseFloat(el.getAttribute(a)) || 0, t = el.tagName.toLowerCase(), K = 0.5523;
  if (t === "rect") { const x = g("x"), y = g("y"), w = g("width"), h = g("height"); return `M${x} ${y} L${x + w} ${y} L${x + w} ${y + h} L${x} ${y + h} Z`; }
  if (t === "circle" || t === "ellipse") {
    const cx = g("cx"), cy = g("cy"), rx = t === "circle" ? g("r") : g("rx"), ry = t === "circle" ? g("r") : g("ry"), kx = rx * K, ky = ry * K;
    return pathStr([{ c: "M", p: [cx + rx, cy] }, { c: "C", p: [cx + rx, cy + ky, cx + kx, cy + ry, cx, cy + ry] }, { c: "C", p: [cx - kx, cy + ry, cx - rx, cy + ky, cx - rx, cy] },
      { c: "C", p: [cx - rx, cy - ky, cx - kx, cy - ry, cx, cy - ry] }, { c: "C", p: [cx + kx, cy - ry, cx + rx, cy - ky, cx + rx, cy] }, { c: "Z", p: [] }]);
  }
  if (t === "line") return `M${g("x1")} ${g("y1")} L${g("x2")} ${g("y2")}`;
  if (t === "polygon" || t === "polyline") {
    const n = (el.getAttribute("points") || "").trim().split(/[\s,]+/).map(Number);
    let d = ""; for (let i = 0; i + 1 < n.length; i += 2) d += `${i ? " L" : "M"}${n[i]} ${n[i + 1]}`;
    return d + (t === "polygon" ? " Z" : "");
  }
  return null;
}

// =====================================================================================================
// EDIT primitives: every change lands on the live page and the source copy in one undo step
// =====================================================================================================
const edit = (els, fn, opts) => { els = [].concat(els).filter(Boolean); F.change(() => els.forEach(el => [el, F.srcOf(el)].forEach(t => t && fn(t))), opts); };
const setStyles = (t, obj) => { Object.entries(obj).forEach(([k, v]) => v === "" || v == null ? t.style.removeProperty(k) : t.style.setProperty(k, String(v))); if (!t.getAttribute("style")) t.removeAttribute("style"); };
function insertBoth(refLive, markup, where = "append") {
  const parentLive = where === "append" ? refLive : refLive.parentElement;
  const srcRef = F.srcOf(refLive); if (!srcRef || !parentLive) return null;
  const tpl = F.srcDoc.createElement("template");
  const inSvg = isSvg(parentLive);
  tpl.innerHTML = inSvg ? `<svg xmlns="${SVGNS}">${markup}</svg>` : markup;   // SVG children must be parsed inside an <svg> to get the SVG namespace
  const node = inSvg ? tpl.content.firstElementChild.firstElementChild : tpl.content.firstElementChild;
  F.tag(node);
  const liveNode = F.live.importNode(node, true);
  F.change(() => {
    if (where === "append") { srcRef.append(node); refLive.append(liveNode); }
    else if (where === "before") { srcRef.before(node); refLive.before(liveNode); }
    else { srcRef.after(node); refLive.after(liveNode); }
  });
  return liveNode;
}

// =====================================================================================================
// UI: tool palette, control bar, presets popover
// =====================================================================================================
const ICON = {
  select: '<path d="M4 2l10 7-5 1-2 5z" fill="currentColor"/>',
  direct: '<path d="M4 2l10 7-5 1-2 5z" fill="none" stroke="currentColor" stroke-width="1.5"/>',
  pen: '<path d="M3 15l2-6 5-6 3 3-5 6zM8 5l3 3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>',
  rect: '<rect x="2.5" y="4.5" width="13" height="9" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.5"/>',
  ellipse: '<ellipse cx="9" cy="9" rx="6.5" ry="5" fill="none" stroke="currentColor" stroke-width="1.5"/>',
  polygon: `<polygon points="${polyPts(6, 9, 9, 6.5)}" fill="none" stroke="currentColor" stroke-width="1.5"/>`,
  star: `<polygon points="${polyPts(5, 9, 9.5, 7, 3)}" fill="none" stroke="currentColor" stroke-width="1.4"/>`,
  line: '<path d="M3 15L15 3" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
  text: '<path d="M4 4h10M9 4v11" stroke="currentColor" stroke-width="1.8"/>',
  eyedropper: '<path d="M12 2l4 4-2 2-4-4zM10 4l-6 6-1 4 4-1 6-6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>',
  hand: '<path d="M6 15c-2-2-3-4-3-6l1-1 2 2V4h1.5v5M7.5 9V3H9v6M9 9V3.5h1.5V9M10.5 9V5H12v6c0 2-1 4-3 4z" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/>',
};
const TOOLS = [
  ["select", "v", "Select: click, drag to move, handles to resize and rotate. Click again to go inside a drawing. Shift+click adds to the selection."],
  ["direct", "a", "Direct selection: pick single shapes and edit the points and curve handles of a path"],
  ["pen", "p", "Pen: click for corners, drag for curves, click the first point to close, Enter to finish"],
  ["rect", "m", "Rectangle: drag to draw (Shift = square, Alt = from the centre), or click for the preset size"],
  ["ellipse", "l", "Ellipse: drag to draw (Shift = circle)"],
  ["polygon", "y", "Polygon: drag to draw; the preset sets the number of sides"],
  ["star", "s", "Star: drag to draw; the preset sets points and depth"],
  ["line", "\\", "Line: drag to draw (Shift = 45° steps)"],
  ["text", "t", "Type: click in a drawing for SVG text, or on the page for a new paragraph"],
  ["eyedropper", "i", "Eyedropper: pick any colour on screen for the selection"],
  ["hand", "h", "Hand: drag to scroll the page (or hold Space)"],
];
const PRESET_TOOLS = ["select", "direct", "pen", "rect", "ellipse", "polygon", "star", "line", "text"];
let tool = "select", tempHand = false;
const cur = Object.fromEntries(Object.keys(P).map(k => [k, 0]));
cur.rect = 1; cur.pen = 10; cur.text = 9;   // sensible starting picks: medium card, 2 px ink, heading in ink

const css = document.createElement("style");
css.textContent = `
body{display:flex;flex-direction:column}
.main{flex:1;min-height:0;height:auto!important}
.toolbar{width:44px;flex:none;border-right:2px solid var(--ink);background:var(--card,#FBF6EB);display:flex;flex-direction:column;align-items:center;padding:6px 0;gap:3px;overflow-y:auto}
.toolbar button{width:34px;height:32px;border:1.5px solid transparent;border-radius:8px;background:none;cursor:pointer;color:var(--ink);display:flex;align-items:center;justify-content:center;padding:0}
.toolbar button:hover{border-color:rgba(42,36,31,.35)}
.toolbar button[aria-pressed="true"]{background:var(--marigold);border-color:var(--ink)}
.toolbar svg{width:18px;height:18px}
.toolbar hr{width:24px;border:none;border-top:1px solid rgba(42,36,31,.25);margin:3px 0}
.ctl{height:40px;flex:none;display:flex;align-items:center;gap:8px;padding:0 10px;border-bottom:2px solid var(--ink);background:var(--paper);overflow-x:auto;white-space:nowrap;font-size:12.5px}
.ctl b{font-family:var(--font-display)}
.ctl .cur{color:rgba(42,36,31,.7);max-width:260px;overflow:hidden;text-overflow:ellipsis}
.ab{flex:none;display:flex;align-items:center;gap:10px;padding:6px 12px;background:var(--indigo);color:var(--paper);font-weight:600;font-size:13px}
.ab .btn{background:var(--paper);color:var(--ink)}
.pop{position:fixed;z-index:25;width:min(560px,92vw);max-height:70vh;display:flex;flex-direction:column;background:var(--card,#FBF6EB);border:2px solid var(--ink);border-radius:12px;box-shadow:5px 5px 0 var(--ink);padding:10px}
.pop input{margin-bottom:8px}
.pgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(84px,1fr));gap:6px;overflow:auto;padding:2px}
.ptile{border:1.5px solid rgba(42,36,31,.3);border-radius:8px;background:var(--paper);cursor:pointer;padding:4px;display:flex;flex-direction:column;align-items:center;gap:3px;font-size:10px;line-height:1.15;text-align:center;min-height:74px;color:var(--ink)}
.ptile:hover{border-color:var(--ink)}
.ptile.on{outline:3px solid var(--terracotta);outline-offset:-1px}
.ptile .pv{width:52px;height:40px;display:flex;align-items:center;justify-content:center;overflow:hidden}
.ptile .pv svg{width:44px;height:38px;overflow:visible}
.ptile .pv img{width:52px;height:40px;object-fit:cover;border-radius:4px}
.pv-box{width:22px;height:22px;border:2px solid var(--ink);background:var(--marigold);display:block}
.pv-sw{width:34px;height:26px;border:1.5px solid var(--ink);border-radius:6px;display:block}
.pv-grad{width:52px;height:38px;border-radius:4px;background:linear-gradient(135deg,#C24E3A,#E8A33D 45%,#5C7A4A 75%,#2E3A59)}
.pv-txt{font-weight:700;font-size:11px}
.pgrid.small{max-height:190px}
.cmd-list{max-height:52vh;overflow:auto;margin-top:6px}
.cmd{padding:6px 8px;border-radius:6px;cursor:pointer;font-size:13px;display:flex;justify-content:space-between;gap:10px}
.cmd small{color:rgba(42,36,31,.5)}
.cmd.on,.cmd:hover{background:var(--marigold)}
.finding{padding:7px 8px;border-bottom:1px solid rgba(42,36,31,.15);cursor:pointer;font-size:12.5px}
.finding:hover{background:var(--paper-deep)}
.finding b{color:var(--maroon)}
.ed-wrap{display:grid;grid-template-columns:1fr 250px;gap:14px}
.ed-wrap canvas,.ed-wrap video{max-width:100%;border:2px solid var(--ink);border-radius:8px;background:repeating-conic-gradient(#ddd 0 25%,#fff 0 50%) 0 0/16px 16px;display:block}
.ed-side{display:flex;flex-direction:column;gap:6px;max-height:64vh;overflow:auto;padding-right:4px}
.ed-side .f input[type=range]{padding:0}
.modal .box.wide{width:min(1060px,96vw)}
@media (max-width:860px){.ed-wrap{grid-template-columns:1fr}}
`;
document.head.append(css);

// tool palette, control bar and artboard bar go into the existing layout
$(".main").insertAdjacentHTML("afterbegin", `<nav class="toolbar" id="toolbar" aria-label="Tools">${TOOLS.map(([id, key, tip], i) =>
  `${i === 1 || i === 3 || i === 8 || i === 9 ? "<hr>" : ""}<button data-tool="${id}" aria-pressed="${id === tool}" title="${esc(tip)} (${key.toUpperCase()})" aria-label="${esc(tip)}"><svg viewBox="0 0 18 18">${ICON[id]}</svg></button>`).join("")}</nav>`);
$(".bar").insertAdjacentHTML("afterend", `<div class="ab" id="ab-bar" hidden><span id="ab-label"></span><span style="flex:1"></span><button class="btn sm" id="ab-save">Save drawing</button><button class="btn sm" id="ab-exit">Back to the page</button></div>
<div class="ctl" id="ctl"><b id="ctl-tool">Select</b><button class="btn sm" id="ctl-presets">Presets ▾</button><span class="cur" id="ctl-cur"></span>
  <span style="flex:1"></span><button class="btn sm" id="z-out" title="Zoom out (Ctrl -)">−</button><button class="btn sm" id="z-val" title="Back to 100% (Ctrl 0)">100%</button><button class="btn sm" id="z-in" title="Zoom in (Ctrl +)">+</button>
  <button class="btn sm" id="cmd-open" title="Every command (Ctrl K)">Commands <kbd>Ctrl K</kbd></button></div>`);
document.querySelector(".tabs").insertAdjacentHTML("beforeend", `<button aria-selected="false" data-tab="check">Check</button>`);
document.querySelector(".panel").insertAdjacentHTML("beforeend", `<div class="tabpane" id="tab-check"><p class="muted">Looks over the page for things a visitor or Google would trip on, and for anything off-brand. Click a line to jump to it.</p><button class="btn" id="check-run">Check this page</button><div id="check-out" style="margin-top:8px"></div></div>`);
document.querySelector('[data-tab="check"]').onclick = () => { F.showTab("check"); runCheck(); };
$("#check-run").onclick = runCheck;

function setTool(id) {
  if (tool === "pen" && id !== "pen") penFinish();
  tool = id;
  document.querySelectorAll("[data-tool]").forEach(b => b.setAttribute("aria-pressed", b.dataset.tool === id));
  $("#ctl-tool").textContent = cap(id === "rect" ? "rectangle" : id);
  $("#ctl-presets").hidden = !PRESET_TOOLS.includes(id);
  updateCtl();
  if (F.live) F.live.documentElement.style.cursor = { select: "", direct: "", hand: "grab", eyedropper: "crosshair", text: "text" }[id] ?? "crosshair";
  if (id === "eyedropper") eyedrop();
}
function updateCtl() { const set = PRESET_TOOLS.includes(tool) ? P[tool] : null; $("#ctl-cur").textContent = set ? set[cur[tool]].name : ""; }
document.querySelectorAll("[data-tool]").forEach(b => b.onclick = () => setTool(b.dataset.tool));

// ---- preset tiles
function shapeSvg(kind, p) {
  const s = styleStr({ ...p.style, "stroke-width": p.style && p.style["stroke-width"] ? Math.min(p.style["stroke-width"], 5) : undefined });
  if (kind === "direct") return `<rect x="6" y="7" width="32" height="24" rx="4" style="${s}"/>`;
  if (kind === "pen") return `<path d="M3 28 C12 4 20 36 28 16 S38 10 42 8" style="${s}"/>`;
  if (kind === "rect") { const k = 34 / Math.max(p.w, p.h); return `<rect x="${22 - p.w * k / 2}" y="${19 - p.h * k / 2}" width="${p.w * k}" height="${p.h * k}" rx="${p.rx * k}" style="${s}"/>`; }
  if (kind === "ellipse") { const k = 17 / Math.max(p.w, p.h); return `<ellipse cx="22" cy="19" rx="${Math.max(2, p.w * k)}" ry="${Math.max(2, p.h * k)}" style="${s}"/>`; }
  if (kind === "polygon") return `<polygon points="${polyPts(p.sides, 22, 19, 16)}" style="${s}"/>`;
  if (kind === "star") return `<polygon points="${polyPts(p.points, 22, 19, 17, 17 * p.ratio)}" style="${s}"/>`;
  if (kind === "line") { const k = 36 / Math.max(p.dx, p.dy); return `<line x1="${22 - p.dx * k / 2}" y1="${19 - p.dy * k / 2}" x2="${22 + p.dx * k / 2}" y2="${19 + p.dy * k / 2}" style="${s}"/>`; }
  return "";
}
let imgThumb = null;
function tile(kind, p, i, on) {
  let pv;
  if (["direct", "pen", "rect", "ellipse", "polygon", "star", "line"].includes(kind)) pv = `<svg viewBox="0 0 44 38">${shapeSvg(kind, p)}</svg>`;
  else if (kind === "select") pv = `<span class="pv-box" style="${styleStr(p.css)}"></span>`;
  else if (kind === "text") pv = `<span style="${styleStr({ ...p.font, "font-size": Math.min(22, parseInt(p.font["font-size"])) + "px", "line-height": 1, color: p.color })}">Aa</span>`;
  else if (kind === "image") pv = imgThumb ? `<img src="${esc(imgThumb)}" alt="" style="filter:${filterOf(p.f)}">` : `<span class="pv-grad" style="filter:${filterOf(p.f)}"></span>`;
  else if (kind === "color") pv = `<span class="pv-sw" style="background:${p.value}"></span>`;
  else if (kind === "shadow") pv = `<span class="pv-box" style="box-shadow:${p.value};background:var(--card)"></span>`;
  else pv = `<span class="pv-txt">${kind === "video" ? "▶" : "▦"}</span>`;
  return `<button class="ptile ${on ? "on" : ""}" data-k="${kind}" data-i="${i}" title="${esc(p.name)}"><span class="pv">${pv}</span>${esc(p.name)}</button>`;
}
function grid(kind, onPick, small) {
  const g = document.createElement("div"); g.className = "pgrid" + (small ? " small" : "");
  g.innerHTML = P[kind].map((p, i) => tile(kind, p, i, cur[kind] === i)).join("");
  g.onclick = e => { const b = e.target.closest(".ptile"); if (!b) return; g.querySelectorAll(".ptile.on").forEach(x => x.classList.remove("on")); b.classList.add("on"); onPick(+b.dataset.i); };
  return g;
}
function openPresetPop(kind, anchor, onPick) {
  closePop();
  const pop = document.createElement("div"); pop.className = "pop"; pop.id = "preset-pop";
  pop.innerHTML = `<div class="row" style="justify-content:space-between;margin-bottom:6px"><b>${esc(cap(kind === "rect" ? "rectangle" : kind))} presets · ${P[kind].length}</b><button class="btn sm" data-x>Close</button></div><input class="txt" placeholder="Filter presets…" />`;
  const g = grid(kind, i => { onPick(i); }); pop.append(g);
  document.body.append(pop);
  const r = anchor.getBoundingClientRect(); pop.style.left = Math.min(r.left, innerWidth - pop.offsetWidth - 10) + "px"; pop.style.top = (r.bottom + 6) + "px";
  const inp = pop.querySelector("input"); inp.focus();
  inp.oninput = () => g.querySelectorAll(".ptile").forEach(t => t.hidden = !t.title.toLowerCase().includes(inp.value.toLowerCase()));
  pop.querySelector("[data-x]").onclick = closePop;
  setTimeout(() => document.addEventListener("pointerdown", outside), 0);
}
function outside(e) { if (!e.target.closest("#preset-pop")) closePop(); }
function closePop() { document.getElementById("preset-pop")?.remove(); document.removeEventListener("pointerdown", outside); }
$("#ctl-presets").onclick = e => openPresetPop(tool, e.currentTarget, i => { cur[tool] = i; updateCtl(); applyToolPreset(tool, i); });

// apply the current tool's preset to a matching selection (and it becomes the style for the next drawing)
function applyToolPreset(kind, i, el = F.sel) {
  const p = P[kind][i]; if (!el) return;
  const tag = el.tagName.toLowerCase();
  if (kind === "select") return applyTransformPreset(el, p);
  if (kind === "text") {
    if (isSvg(el) && tag === "text") return edit(el, t => setStyles(t, { ...p.font, fill: p.color }));
    if (!isSvg(el)) return edit(el, t => setStyles(t, { ...p.font, color: p.color }));
    return;
  }
  const shapes = { direct: null, pen: ["path", "line", "polyline"], rect: ["rect"], ellipse: ["ellipse", "circle"], polygon: ["polygon"], star: ["polygon"], line: ["line", "polyline", "path"] }[kind];
  if (!isSvgChild(el) || (shapes && !shapes.includes(tag))) return;
  edit(el, t => setStyles(t, p.style));
}
function applyTransformPreset(el, p) {
  edit(el, t => { setStyles(t, p.css); if (isSvgChild(t)) setStyles(t, { "transform-box": "fill-box", "transform-origin": "center" }); });
}

// =====================================================================================================
// OVERLAY inside the page: selection box, handles, snap guides, path points
// =====================================================================================================
let ov = null, multi = [], drag = null, suppressClick = false, pe = null, peSel = -1;
const OVC = { line: "#C24E3A", handle: "#FBF6EB", guide: "#E8A33D", sel: "#C24E3A" };
function buildOverlay() {
  ov = F.live.createElementNS(SVGNS, "svg");
  ov.setAttribute("data-fwf-ui", "");
  ov.setAttribute("style", "position:fixed;left:0;top:0;width:100vw;height:100vh;pointer-events:none;z-index:2147483646;overflow:visible");
  const dirs = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];
  ov.innerHTML = `<g class="multi"></g><rect class="box" fill="none" stroke="${OVC.line}" stroke-width="1.2" stroke-dasharray="4 3"/>
    <line class="rotl" stroke="${OVC.line}" stroke-width="1"/><circle class="rot" r="5.5" fill="${OVC.handle}" stroke="${OVC.line}" stroke-width="1.5" style="pointer-events:auto;cursor:grab"/>
    ${dirs.map(d => `<rect class="hd" data-dir="${d}" width="9" height="9" fill="${OVC.handle}" stroke="${OVC.line}" stroke-width="1.5" style="pointer-events:auto;cursor:${d}-resize"/>`).join("")}
    <g class="guides"></g><g class="pe" style="pointer-events:auto"></g><g class="draw"></g>`;
  F.live.body.append(ov);
  ov.querySelectorAll(".hd").forEach(h => h.addEventListener("pointerdown", e => startHandle(e, "resize", h.dataset.dir)));
  ov.querySelector(".rot").addEventListener("pointerdown", e => startHandle(e, "rotate"));
  ov.querySelector(".pe").addEventListener("pointerdown", pePointerDown);
}
const selection = () => (multi.length ? multi : F.sel ? [F.sel] : []).filter(el => el && el.isConnected);
function drawOverlay() {
  if (!ov || !ov.isConnected) return;
  const els = F.editMode ? selection() : [];
  const show = els.length > 0 && !(pe && tool === "direct");
  const box = ov.querySelector(".box"), hs = ov.querySelectorAll(".hd"), rot = ov.querySelector(".rot"), rotl = ov.querySelector(".rotl");
  [box, rot, rotl, ...hs].forEach(n => n.style.display = show ? "" : "none");
  ov.querySelector(".multi").innerHTML = multi.length > 1 ? multi.filter(e => e.isConnected).map(e => { const r = e.getBoundingClientRect(); return `<rect x="${r.left}" y="${r.top}" width="${r.width}" height="${r.height}" fill="none" stroke="${OVC.guide}" stroke-width="1"/>`; }).join("") : "";
  if (show) {
    const u = union(els.map(e => e.getBoundingClientRect()));
    const w = u.right - u.left, h = u.bottom - u.top, single = els.length === 1;
    box.setAttribute("x", u.left); box.setAttribute("y", u.top); box.setAttribute("width", Math.max(0, w)); box.setAttribute("height", Math.max(0, h));
    const pts = { nw: [u.left, u.top], n: [u.left + w / 2, u.top], ne: [u.right, u.top], e: [u.right, u.top + h / 2], se: [u.right, u.bottom], s: [u.left + w / 2, u.bottom], sw: [u.left, u.bottom], w: [u.left, u.top + h / 2] };
    hs.forEach(hd => { const [x, y] = pts[hd.dataset.dir]; hd.setAttribute("x", x - 4.5); hd.setAttribute("y", y - 4.5); hd.style.display = single ? "" : "none"; });
    rot.setAttribute("cx", u.left + w / 2); rot.setAttribute("cy", u.top - 24); rotl.setAttribute("x1", u.left + w / 2); rotl.setAttribute("x2", u.left + w / 2); rotl.setAttribute("y1", u.top); rotl.setAttribute("y2", u.top - 18);
    rot.style.display = rotl.style.display = single ? "" : "none";
  }
  drawPathEditor();
}
(function loop() { try { if (F.live) drawOverlay(); } catch { /* page reloading */ } requestAnimationFrame(loop); })();

// ---- snapping: edges and centres of the parent and siblings
function snapLines(els) {
  const xs = [], ys = [], skip = new Set(els);
  const parent = els[0].parentElement;
  const add = r => { xs.push(r.left, (r.left + r.right) / 2, r.right); ys.push(r.top, (r.top + r.bottom) / 2, r.bottom); };
  if (parent && parent !== F.live.body) add(parent.getBoundingClientRect());
  if (parent) [...parent.children].forEach(c => { if (!skip.has(c) && c.hasAttribute("data-fwf-id")) { const r = c.getBoundingClientRect(); if (r.width || r.height) add(r); } });
  add({ left: 0, right: W().innerWidth, top: 0, bottom: W().innerHeight });
  return { xs, ys };
}
function snapDelta(box, dx, dy, lines, guides) {
  const T = 6; let bx = null, by = null;
  for (const v of [box.left + dx, (box.left + box.right) / 2 + dx, box.right + dx]) for (const x of lines.xs) { const d = x - v; if (Math.abs(d) < T && (bx === null || Math.abs(d) < Math.abs(bx.d))) bx = { d, x }; }
  for (const v of [box.top + dy, (box.top + box.bottom) / 2 + dy, box.bottom + dy]) for (const y of lines.ys) { const d = y - v; if (Math.abs(d) < T && (by === null || Math.abs(d) < Math.abs(by.d))) by = { d, y }; }
  guides.innerHTML = (bx ? `<line x1="${bx.x}" x2="${bx.x}" y1="0" y2="10000" stroke="${OVC.guide}" stroke-width="1"/>` : "") + (by ? `<line y1="${by.y}" y2="${by.y}" x1="0" x2="10000" stroke="${OVC.guide}" stroke-width="1"/>` : "");
  return [dx + (bx ? bx.d : 0), dy + (by ? by.d : 0)];
}

// ---- move / resize / rotate
function startMove(e, els) {
  drag = { kind: "move", x0: e.clientX, y0: e.clientY, moved: false, lines: snapLines(els), box: union(els.map(el => el.getBoundingClientRect())),
    items: els.map(el => ({ el, t0: isSvgChild(el) ? (el.getAttribute("transform") || "") : readTranslate(el) })) };
}
function startHandle(e, kind, dir) {
  if (!F.sel) return;
  e.preventDefault(); e.stopPropagation();
  try { e.target.setPointerCapture(e.pointerId); } catch {}
  const el = F.sel, r0 = el.getBoundingClientRect();
  drag = { kind, dir, el, r0, x0: e.clientX, y0: e.clientY, moved: false, t0: isSvgChild(el) ? (el.getAttribute("transform") || "") : readTranslate(el),
    rot0: parseFloat(el.style.rotate) || 0, media: /^(img|video|svg|canvas|picture|iframe)$/i.test(el.tagName),
    a0: Math.atan2(e.clientY - (r0.top + r0.height / 2), e.clientX - (r0.left + r0.width / 2)) };
  if (isSvgChild(el)) drag.cu = toUser(el.parentNode, r0.left + r0.width / 2, r0.top + r0.height / 2);
}
function onMove(e) {
  if (hand && hand.on) { W().scrollBy(hand.x - e.clientX, hand.y - e.clientY); return; }
  if (draw) return drawMove(e);
  if (!drag) return;
  const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
  if (!drag.moved && Math.hypot(dx, dy) < 3) return;
  drag.moved = true;
  const guides = ov.querySelector(".guides");
  if (drag.kind === "move") {
    const [sx, sy] = e.altKey ? [dx, dy] : snapDelta(drag.box, dx, dy, drag.lines, guides);
    drag.items.forEach(it => {
      if (isSvgChild(it.el)) { const u = vecToUser(it.el.parentNode, sx, sy); setT(it.el, `translate(${r2(u.x)} ${r2(u.y)}) ${it.t0}`); }
      else it.el.style.translate = `${r2(it.t0[0] + sx)}px ${r2(it.t0[1] + sy)}px`;
    });
  } else if (drag.kind === "resize") resizeTo(dx, dy, e.shiftKey);
  else if (drag.kind === "rotate") {
    const { r0, el } = drag, cx = r0.left + r0.width / 2, cy = r0.top + r0.height / 2;
    let d = (Math.atan2(e.clientY - cy, e.clientX - cx) - drag.a0) * 180 / Math.PI;
    if (isSvgChild(el)) { if (e.shiftKey) d = Math.round(d / 15) * 15; setT(el, `rotate(${r2(d)} ${r2(drag.cu.x)} ${r2(drag.cu.y)}) ${drag.t0}`); }
    else { let a = drag.rot0 + d; if (e.shiftKey) a = Math.round(a / 15) * 15; el.style.rotate = r2(a) + "deg"; }
  } else if (drag.kind === "anchor" || drag.kind === "handle") peDrag(dx, dy, e.altKey);
}
function resizeTo(dx, dy, shift) {
  const { dir, r0, el } = drag;
  let w = r0.width + (dir.includes("e") ? dx : dir.includes("w") ? -dx : 0), h = r0.height + (dir.includes("s") ? dy : dir.includes("n") ? -dy : 0);
  w = Math.max(4, w); h = Math.max(4, h);
  const keep = drag.media ? !shift : shift;   // pictures keep their shape unless Shift is held; boxes only with Shift
  if (keep) { const k = dir === "n" || dir === "s" ? h / r0.height : w / r0.width; w = r0.width * k; h = r0.height * k; }
  if (isSvgChild(el)) {
    const ax = dir.includes("w") ? r0.right : dir.includes("e") ? r0.left : r0.left + r0.width / 2, ay = dir.includes("n") ? r0.bottom : dir.includes("s") ? r0.top : r0.top + r0.height / 2;
    const a = toUser(el.parentNode, ax, ay);
    setT(el, `translate(${r2(a.x)} ${r2(a.y)}) scale(${r2(w / r0.width * 1000) / 1000} ${r2(h / r0.height * 1000) / 1000}) translate(${r2(-a.x)} ${r2(-a.y)}) ${drag.t0}`);
    return;
  }
  const cs = W().getComputedStyle(el);
  const extraW = cs.boxSizing === "content-box" ? parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) + parseFloat(cs.borderLeftWidth) + parseFloat(cs.borderRightWidth) : 0;
  const extraH = cs.boxSizing === "content-box" ? parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) + parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth) : 0;
  if (dir !== "n" && dir !== "s") el.style.width = r2(w - extraW) + "px";
  if (keep && drag.media) el.style.height = "auto";
  else if (dir !== "e" && dir !== "w" || keep) el.style.height = r2(h - extraH) + "px";
  if (el.style.maxWidth === "" && dir !== "n" && dir !== "s") el.style.maxWidth = "100%";
  const tx = drag.t0[0] + (dir.includes("w") ? r0.width - w : 0), ty = drag.t0[1] + (dir.includes("n") ? r0.height - h : 0);
  if (tx || ty) el.style.translate = `${r2(tx)}px ${r2(ty)}px`;
}
function onUp() {
  if (hand) { hand.on = false; }
  if (draw) return drawUp();
  if (!drag) return;
  const d = drag; drag = null;
  ov && (ov.querySelector(".guides").innerHTML = "");
  if (!d.moved) return;
  suppressClick = true; setTimeout(() => suppressClick = false, 50);
  if (d.kind === "anchor" || d.kind === "handle") return peCommit();
  const els = d.kind === "move" ? d.items.map(i => i.el) : [d.el];
  // copy only what the drag touched, so preview-only styles (like a "Try" font) never get saved
  F.change(() => els.forEach(el => {
    const s = F.srcOf(el); if (!s) return;
    if (isSvgChild(el)) setT(s, el.getAttribute("transform") || "");
    else { ["translate", "rotate", "width", "height", "max-width"].forEach(p => { const v = el.style.getPropertyValue(p); if (v) s.style.setProperty(p, v); else s.style.removeProperty(p); }); if (!s.getAttribute("style")) s.removeAttribute("style"); }
  }));
}

// arrow keys nudge (Shift = 10 px)
function nudge(dx, dy) {
  const els = selection(); if (!els.length) return;
  const vals = els.map(el => isSvgChild(el) ? (() => { const u = vecToUser(el.parentNode, dx, dy); return `translate(${r2(u.x)} ${r2(u.y)}) ${el.getAttribute("transform") || ""}`.trim(); })()
    : (() => { const [x, y] = readTranslate(el); return `${r2(x + dx)}px ${r2(y + dy)}px`; })());
  F.change(() => els.forEach((el, i) => [el, F.srcOf(el)].forEach(t => { if (!t) return; if (isSvgChild(el)) setT(t, vals[i]); else t.style.translate = vals[i]; })));
}

// =====================================================================================================
// DIRECT SELECTION: points and curve handles of a path
// =====================================================================================================
function syncPathEditor() {
  pe = null;
  const el = F.sel;
  if (tool === "direct" && el && el.isConnected && el.tagName.toLowerCase() === "path") {
    try { pe = { el, segs: parsePath(el.getAttribute("d")) }; } catch (e) { F.toast(e.message); }
  }
  if (!pe) peSel = -1;
}
function drawPathEditor() {
  const g = ov.querySelector(".pe");
  if (!pe || tool !== "direct" || !pe.el.isConnected || F.sel !== pe.el) { if (g.childElementCount) g.innerHTML = ""; return; }
  const el = pe.el, segs = pe.segs, S = (x, y) => toScreen(el, x, y);
  let h = "", outline = "";
  try { outline = `<path d="${pathStr(segs.map(s => ({ c: s.c, p: s.c === "A" ? s.p.slice(0, 5).concat(Object.values(S(s.p[5], s.p[6]))) : s.p.reduce((a, v, i) => (i % 2 ? a : a.concat(Object.values(S(v, s.p[i + 1])))), []) })))}" fill="none" stroke="#2E3A59" stroke-width="1" style="pointer-events:none"/>`; } catch {}
  segs.forEach((s, i) => {
    if (s.c === "Z") return;
    const [ax, ay] = endOf(s), A = S(ax, ay);
    if (s.c === "C") { const h2 = S(s.p[2], s.p[3]), prevEnd = S(...endOf(segs[i - 1])), h1 = S(s.p[0], s.p[1]);
      h += `<line x1="${A.x}" y1="${A.y}" x2="${h2.x}" y2="${h2.y}" stroke="#2E3A59"/><circle data-h="${i}:in" cx="${h2.x}" cy="${h2.y}" r="4" fill="#fff" stroke="#2E3A59" style="cursor:move"/>`;
      h += `<line x1="${prevEnd.x}" y1="${prevEnd.y}" x2="${h1.x}" y2="${h1.y}" stroke="#2E3A59"/><circle data-h="${i}:out" cx="${h1.x}" cy="${h1.y}" r="4" fill="#fff" stroke="#2E3A59" style="cursor:move"/>`; }
    if (s.c === "Q") { const q = S(s.p[0], s.p[1]); h += `<circle data-h="${i}:q" cx="${q.x}" cy="${q.y}" r="4" fill="#fff" stroke="#2E3A59" style="cursor:move"/>`; }
    h += `<rect data-a="${i}" x="${A.x - 4.5}" y="${A.y - 4.5}" width="9" height="9" fill="${i === peSel ? "#C24E3A" : "#fff"}" stroke="#C24E3A" stroke-width="1.5" style="cursor:move"/>`;
  });
  g.innerHTML = outline + h;
}
function pePointerDown(e) {
  const t = e.target; if (!pe) return;
  e.preventDefault(); e.stopPropagation();
  try { t.setPointerCapture(e.pointerId); } catch {}
  const segs0 = JSON.parse(JSON.stringify(pe.segs));
  if (t.dataset.a !== undefined) { peSel = +t.dataset.a; drag = { kind: "anchor", i: peSel, segs0, x0: e.clientX, y0: e.clientY, moved: false }; F.drawInspector(); }
  else if (t.dataset.h) { const [i, which] = t.dataset.h.split(":"); const s = segs0[+i];
    // a point is smooth if its two handles were in line when the drag began
    let smooth = false;
    if (which !== "q") { const ai = which === "in" ? +i : +i - 1, A = endOf(segs0[ai]), hin = segs0[ai]?.c === "C" ? [segs0[ai].p[2], segs0[ai].p[3]] : null, hout = segs0[ai + 1]?.c === "C" ? [segs0[ai + 1].p[0], segs0[ai + 1].p[1]] : null;
      if (hin && hout) { const a1 = Math.atan2(hin[1] - A[1], hin[0] - A[0]), a2 = Math.atan2(hout[1] - A[1], hout[0] - A[0]); smooth = Math.abs(Math.abs(a1 - a2) - Math.PI) < 0.08; } }
    drag = { kind: "handle", i: +i, which, segs0, x0: e.clientX, y0: e.clientY, moved: false, smooth, s }; }
}
function peDrag(dx, dy, alt) {
  const u = vecToUser(pe.el, dx, dy), s0 = drag.segs0, segs = JSON.parse(JSON.stringify(s0)), i = drag.i;
  if (drag.kind === "anchor") {
    const s = segs[i], off = s.c === "C" ? 4 : s.c === "Q" ? 2 : s.c === "A" ? 5 : 0;
    s.p[off] += u.x; s.p[off + 1] += u.y;
    if (s.c === "C") { s.p[2] += u.x; s.p[3] += u.y; }
    if (segs[i + 1] && segs[i + 1].c === "C") { segs[i + 1].p[0] += u.x; segs[i + 1].p[1] += u.y; }
  } else {
    const s = segs[i];
    if (drag.which === "q") { s.p[0] += u.x; s.p[1] += u.y; }
    else {
      const k = drag.which === "in" ? 2 : 0; s.p[k] += u.x; s.p[k + 1] += u.y;
      if (drag.smooth && !alt) {   // keep the opposite handle in line, at its own length
        const ai = drag.which === "in" ? i : i - 1, A = endOf(segs[ai]), oppSeg = drag.which === "in" ? segs[i + 1] : segs[i - 1], ok = drag.which === "in" ? 0 : 2;
        if (oppSeg && oppSeg.c === "C") { const o0 = drag.which === "in" ? s0[i + 1] : s0[i - 1], len = Math.hypot(o0.p[ok] - A[0], o0.p[ok + 1] - A[1]), vx = s.p[k] - A[0], vy = s.p[k + 1] - A[1], vl = Math.hypot(vx, vy) || 1;
          oppSeg.p[ok] = A[0] - vx / vl * len; oppSeg.p[ok + 1] = A[1] - vy / vl * len; }
      }
    }
  }
  pe.segs = segs; pe.el.setAttribute("d", pathStr(segs));
}
function peCommit() { const d = pe.el.getAttribute("d"); edit(pe.el, t => t.setAttribute("d", d)); }
function peOp(op) {
  if (!pe) return F.toast("Pick a path with the Direct selection tool (A) first.");
  const segs = JSON.parse(JSON.stringify(pe.segs)), i = peSel;
  const need = () => { if (i < 0 || !segs[i] || segs[i].c === "Z") { F.toast("Click a point on the path first."); return false; } return true; };
  if (op === "add") {
    let j = i >= 0 && segs[i + 1] && segs[i + 1].c !== "Z" ? i + 1 : i >= 1 ? i : segs.findIndex((s, k) => k > 0 && s.c !== "Z");
    if (j < 1) return F.toast("This path has no segment to split.");
    const s = segs[j], [x0, y0] = endOf(segs[j - 1]), mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    if (s.c === "L") segs.splice(j, 1, { c: "L", p: mid([x0, y0], s.p) }, s);
    else if (s.c === "C") { const p0 = [x0, y0], p1 = [s.p[0], s.p[1]], p2 = [s.p[2], s.p[3]], p3 = [s.p[4], s.p[5]], a = mid(p0, p1), b = mid(p1, p2), c = mid(p2, p3), d = mid(a, b), e2 = mid(b, c), m = mid(d, e2);
      segs.splice(j, 1, { c: "C", p: [...a, ...d, ...m] }, { c: "C", p: [...e2, ...c, ...p3] }); }
    else if (s.c === "Q") { const p0 = [x0, y0], p1 = [s.p[0], s.p[1]], p2 = [s.p[2], s.p[3]], a = mid(p0, p1), b = mid(p1, p2), m = mid(a, b); segs.splice(j, 1, { c: "Q", p: [...a, ...m] }, { c: "Q", p: [...b, ...p2] }); }
    else return F.toast("Arc segments can't be split here. Use Convert or the Pen tool.");
    peSel = j;
  } else if (op === "delete") {
    if (!need()) return;
    if (segs.filter(s => s.c !== "Z").length <= 2) return F.toast("A path needs at least two points. Delete the whole shape instead.");
    if (segs[i].c === "M") { const nx = segs[i + 1]; if (nx && nx.c !== "Z") segs[i + 1] = { c: "M", p: endOf(nx) }; }
    segs.splice(i, 1); peSel = Math.max(0, i - 1);
  } else if (op === "corner") {
    if (!need()) return;
    const A = endOf(segs[i]);
    if (segs[i].c === "C") { segs[i].p[2] = A[0]; segs[i].p[3] = A[1]; }
    if (segs[i + 1] && segs[i + 1].c === "C") { segs[i + 1].p[0] = A[0]; segs[i + 1].p[1] = A[1]; }
  } else if (op === "smooth") {
    if (!need()) return;
    const A = endOf(segs[i]), Pv = i > 0 ? endOf(segs[i - 1]) : null, nx = segs[i + 1] && segs[i + 1].c !== "Z" ? segs[i + 1] : null, N = nx ? endOf(nx) : null;
    if (!Pv && !N) return;
    const toC = (k, from, to) => { if (segs[k].c === "L") segs[k] = { c: "C", p: [from[0] + (to[0] - from[0]) / 3, from[1] + (to[1] - from[1]) / 3, to[0] - (to[0] - from[0]) / 3, to[1] - (to[1] - from[1]) / 3, to[0], to[1]] }; };
    if (Pv && segs[i].c !== "M") toC(i, Pv, A);
    if (nx) toC(i + 1, A, N);
    const tx = (N || A)[0] - (Pv || A)[0], ty = (N || A)[1] - (Pv || A)[1], tl = Math.hypot(tx, ty) || 1;
    if (Pv && segs[i].c === "C") { const l = Math.hypot(A[0] - Pv[0], A[1] - Pv[1]) / 3; segs[i].p[2] = A[0] - tx / tl * l; segs[i].p[3] = A[1] - ty / tl * l; }
    if (nx && segs[i + 1].c === "C") { const l = Math.hypot(N[0] - A[0], N[1] - A[1]) / 3; segs[i + 1].p[0] = A[0] + tx / tl * l; segs[i + 1].p[1] = A[1] + ty / tl * l; }
  } else if (op === "close") {
    if (segs[segs.length - 1].c === "Z") segs.pop(); else segs.push({ c: "Z", p: [] });
  }
  pe.segs = segs; const d = pathStr(segs); edit(pe.el, t => t.setAttribute("d", d));
}

// =====================================================================================================
// DRAWING: pen, shapes, line, type
// =====================================================================================================
let draw = null, hand = null;
function drawingTarget(e) {
  const hit = e.target.closest && e.target.closest("svg");
  if (hit && hit.hasAttribute("data-fwf-id") && !hit.hasAttribute("data-fwf-ui")) { const r = hit.getBoundingClientRect(); if (r.width > 4 && r.height > 4) return hit; }
  return null;
}
function newDrawingBox(e) {
  const ref = (e.target.closest && e.target.closest("[data-fwf-id]")) || F.sel;
  if (!ref || ref === F.live.body) return F.toast("Click on the page where the drawing should go.");
  const where = /^(BODY|MAIN)$/.test(ref.tagName) ? "append" : "after";
  const svg = insertBoth(ref, `<svg viewBox="0 0 600 400" width="600" height="400" role="img" aria-label="Drawing" style="display:block;max-width:100%;height:auto;overflow:visible;margin:24px auto;outline:1px dashed ${tv("ink")}"></svg>`, where);
  if (svg) { F.select(svg); svg.scrollIntoView({ block: "center" }); F.toast("Drawing box added. Draw inside it. (Remove its dashed outline in Raw style when you're done.)", 5000); }
}
function shapeMarkup(kind, p, a, b, shift, alt) {
  let x0 = a.x, y0 = a.y, x1 = b.x, y1 = b.y;
  if (kind === "line") { if (shift) { const ang = Math.round(Math.atan2(y1 - y0, x1 - x0) / (Math.PI / 4)) * Math.PI / 4, len = Math.hypot(x1 - x0, y1 - y0); x1 = x0 + Math.cos(ang) * len; y1 = y0 + Math.sin(ang) * len; }
    return `<line x1="${r2(x0)}" y1="${r2(y0)}" x2="${r2(x1)}" y2="${r2(y1)}" style="${styleStr(p.style)}"/>`; }
  let w = x1 - x0, h = y1 - y0;
  if (shift) { const m = Math.max(Math.abs(w), Math.abs(h)); w = Math.sign(w || 1) * m; h = Math.sign(h || 1) * m; }
  if (alt) { x0 -= w; y0 -= h; w *= 2; h *= 2; }
  const x = Math.min(x0, x0 + w), y = Math.min(y0, y0 + h), W2 = Math.abs(w), H2 = Math.abs(h), s = styleStr(p.style);
  if (kind === "rect") return `<rect x="${r2(x)}" y="${r2(y)}" width="${r2(W2)}" height="${r2(H2)}" rx="${p.rx}" style="${s}"/>`;
  if (kind === "ellipse") return `<ellipse cx="${r2(x + W2 / 2)}" cy="${r2(y + H2 / 2)}" rx="${r2(W2 / 2)}" ry="${r2(H2 / 2)}" style="${s}"/>`;
  if (kind === "polygon") return `<polygon points="${polyPts(p.sides, x + W2 / 2, y + H2 / 2, Math.min(W2, H2) / 2)}" style="${s}"/>`;
  if (kind === "star") { const R = Math.min(W2, H2) / 2; return `<polygon points="${polyPts(p.points, x + W2 / 2, y + H2 / 2, R, R * p.ratio)}" style="${s}"/>`; }
}
function defaultEnd(kind, p, a) {
  if (kind === "line") return { x: a.x + p.dx, y: a.y + p.dy };
  const w = kind === "rect" || kind === "ellipse" ? p.w : p.size, h = kind === "rect" || kind === "ellipse" ? p.h : p.size;
  return { x: a.x + w, y: a.y + h };
}
function drawDown(e) {
  const svg = drawingTarget(e);
  if (tool === "text") {
    if (svg) { const a = toUser(svg, e.clientX, e.clientY), p = P.text[cur.text];
      const node = insertBoth(svg, `<text x="${r2(a.x)}" y="${r2(a.y)}" style="${styleStr({ ...p.font, fill: p.color })}">Your text</text>`);
      if (node) { F.select(node); setTimeout(() => document.getElementById("vx-text")?.select(), 50); } }
    else { const ref = e.target.closest("[data-fwf-id]"); if (!ref || ref === F.live.body) return;
      const p = P.text[cur.text], node = insertBoth(ref, `<p style="${styleStr({ ...p.font, color: p.color })}">New text. Click to type.</p>`, /^(BODY|MAIN|SECTION|DIV|ARTICLE)$/.test(ref.tagName) && ref.children.length === 0 ? "append" : "after");
      if (node) { setTool("select"); F.select(node); } }
    return;
  }
  if (!svg) return newDrawingBox(e);
  const a = toUser(svg, e.clientX, e.clientY);
  if (tool === "pen") return penDown(svg, a, e);
  const tmp = F.live.createElementNS(SVGNS, "g"); tmp.setAttribute("data-fwf-ui", ""); tmp.style.pointerEvents = "none"; svg.append(tmp);
  draw = { kind: tool, svg, a, tmp, x0: e.clientX, y0: e.clientY, moved: false };
}
function drawMove(e) {
  if (draw.kind === "pen") return penMove(e);
  if (Math.hypot(e.clientX - draw.x0, e.clientY - draw.y0) > 3) draw.moved = true;
  if (!draw.moved) return;
  const b = toUser(draw.svg, e.clientX, e.clientY);
  draw.tmp.innerHTML = shapeMarkup(draw.kind, P[draw.kind][cur[draw.kind]], draw.a, b, e.shiftKey, e.altKey);
  draw.last = { b, shift: e.shiftKey, alt: e.altKey };
}
function drawUp() {
  if (draw.kind === "pen") { draw.down = false; return; }
  const d = draw; draw = null; d.tmp.remove();
  const p = P[d.kind][cur[d.kind]];
  const markup = d.moved && d.last ? shapeMarkup(d.kind, p, d.a, d.last.b, d.last.shift, d.last.alt) : shapeMarkup(d.kind, p, d.a, defaultEnd(d.kind, p, d.a));
  const node = insertBoth(d.svg, markup);
  if (node) F.select(node);
}
// pen
function penDown(svg, a, e) {
  if (!draw || draw.kind !== "pen" || draw.svg !== svg) {
    penFinish();
    // pointer-events:none, or clicking the path's own first point would hit the preview instead of closing it
    const tmp = F.live.createElementNS(SVGNS, "path"); tmp.setAttribute("data-fwf-ui", ""); tmp.setAttribute("style", styleStr({ ...P.pen[cur.pen].style, "pointer-events": "none" })); svg.append(tmp);
    draw = { kind: "pen", svg, tmp, segs: [{ c: "M", p: [a.x, a.y] }], out: null, down: true, first: { x: e.clientX, y: e.clientY } };
    return penRender();
  }
  if (draw.segs.length > 2 && Math.hypot(e.clientX - draw.first.x, e.clientY - draw.first.y) < 9) {   // clicked the first point: close
    const [fx, fy] = draw.segs[0].p;
    if (draw.out) draw.segs.push({ c: "C", p: [draw.out[0], draw.out[1], fx, fy, fx, fy] });
    draw.segs.push({ c: "Z", p: [] }); return penFinish();
  }
  const prev = endOf(draw.segs[draw.segs.length - 1]);
  draw.segs.push(draw.out ? { c: "C", p: [draw.out[0], draw.out[1], a.x, a.y, a.x, a.y] } : { c: "L", p: [a.x, a.y] });
  draw.out = null; draw.down = true; draw.anchor = [a.x, a.y]; draw.prev = prev;
  penRender();
}
function penMove(e) {
  const b = toUser(draw.svg, e.clientX, e.clientY);
  if (draw.down) {   // dragging out a curve handle
    const last = draw.segs[draw.segs.length - 1], A = last.c === "M" ? last.p : endOf(last);
    draw.out = [b.x, b.y];
    if (last.c !== "M") { const c1 = last.c === "C" ? [last.p[0], last.p[1]] : draw.prev; draw.segs[draw.segs.length - 1] = { c: "C", p: [c1[0], c1[1], 2 * A[0] - b.x, 2 * A[1] - b.y, A[0], A[1]] }; }
    penRender();
  } else penRender(b);
}
function penRender(hover) {
  const segs = draw.segs.slice();
  if (hover) { const L = endOf(segs[segs.length - 1]); segs.push(draw.out ? { c: "C", p: [draw.out[0], draw.out[1], hover.x, hover.y, hover.x, hover.y] } : { c: "L", p: [hover.x, hover.y] }); void L; }
  draw.tmp.setAttribute("d", pathStr(segs));
}
function penFinish() {
  if (!draw || draw.kind !== "pen") return;
  const d = draw; draw = null; d.tmp.remove();
  if (d.segs.filter(s => s.c !== "Z").length < 2) return;
  const node = insertBoth(d.svg, `<path d="${pathStr(d.segs)}" style="${styleStr(P.pen[cur.pen].style)}"/>`);
  if (node) F.select(node);
}

// ---- eyedropper (Chrome/Edge EyeDropper API)
async function eyedrop() {
  const ED = (F.live && W().EyeDropper) || window.EyeDropper;
  if (!ED) { F.toast("This browser has no eyedropper. Use Chrome or Edge."); return setTool("select"); }
  try {
    const { sRGBHex } = await new ED().open();
    const el = F.sel;
    if (!el) F.toast(`Picked ${sRGBHex}. Select something first to colour it.`);
    else {
      const prop = isSvgChild(el) ? "fill" : el.tagName === "IMG" ? null : (el.childElementCount === 0 && el.textContent.trim() ? "color" : "background-color");
      if (prop) edit(el, t => t.style.setProperty(prop, sRGBHex));
      const brand = Object.values(HEX).includes(sRGBHex.toUpperCase());
      F.toast(`Picked ${sRGBHex}${brand ? " (a brand colour)" : ". Not a brand colour: the Check tab will flag it."}`, 4000);
    }
  } catch { /* cancelled */ }
  setTool("select");
}

// =====================================================================================================
// HOOKS into the editor core
// =====================================================================================================
F.hooks.pick = e => {
  const t = e.target.closest("[data-fwf-id]"); if (!t) return null;
  if (tool === "select") {   // first click on a drawing picks the whole drawing; the next click goes inside
    const root = t.closest("svg");
    if (root && root !== t && root.hasAttribute("data-fwf-id") && !(F.sel && (F.sel === root || root.contains(F.sel)))) return root;
  }
  return t;
};
F.hooks.pointer = e => {
  if (e.type === "click" && suppressClick) return true;
  if (tool === "hand" || tempHand) { if (e.type === "pointerdown") hand = { on: true, x: e.clientX, y: e.clientY }; return true; }
  if (tool === "eyedropper") { if (e.type === "pointerdown") eyedrop(); return true; }
  if (!["select", "direct"].includes(tool)) { if (e.type === "pointerdown" && e.button === 0) drawDown(e); if (e.type === "dblclick" && tool === "pen") penFinish(); return true; }
  if (e.type === "click" && e.shiftKey) {   // Shift+click builds a multiple selection
    const t = F.hooks.pick(e); if (!t) return true;
    if (!multi.length && F.sel) multi = [F.sel];
    multi = multi.includes(t) ? multi.filter(x => x !== t) : [...multi, t];
    if (multi.length === 1) { F.select(multi[0]); multi = []; } else F.drawInspector();
    return true;
  }
  if (e.type === "pointerdown" && e.button === 0 && !e.shiftKey) {
    const t = F.hooks.pick(e); if (!t || t === F.live.body) return false;
    const els = multi.includes(t) ? multi : [t];
    if (!multi.includes(t)) { multi = []; if (F.sel !== t) F.select(t); }
    try { e.target.setPointerCapture(e.pointerId); } catch {}
    startMove(e, els);
  }
  return false;
};
F.hooks.afterSelect = el => { if (el && !multi.includes(el)) multi = []; syncPathEditor(); };
F.hooks.afterRender = () => {
  buildOverlay(); multi = []; pe = null; draw = null;
  const w = W();
  w.addEventListener("pointermove", onMove); w.addEventListener("pointerup", onUp); w.addEventListener("pointercancel", onUp);
  w.addEventListener("keyup", keyUp, true);
  w.addEventListener("wheel", e => { if (e.ctrlKey) { e.preventDefault(); zoomBy(e.deltaY < 0 ? 1.1 : 1 / 1.1); } }, { passive: false });
  setTool(tool);
  syncPathEditor();
};
const typingNow = e => (F.sel && F.sel.isContentEditable && F.sel.contains(e.target)) || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || "") || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || "");
F.hooks.keys = e => {
  const mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
  if (mod && k === "k") { e.preventDefault(); openPalette(); return true; }
  if (mod && (k === "=" || k === "+")) { e.preventDefault(); zoomBy(1.2); return true; }
  if (mod && k === "-") { e.preventDefault(); zoomBy(1 / 1.2); return true; }
  if (mod && k === "0") { e.preventDefault(); setZoom(1); return true; }
  if (typingNow(e) || !F.editMode) return false;
  if (draw && draw.kind === "pen" && (e.key === "Enter" || e.key === "Escape")) { e.preventDefault(); penFinish(); return true; }
  if (draw && draw.kind === "pen" && e.key === "Backspace") { e.preventDefault(); if (draw.segs.length > 1) { draw.segs.pop(); penRender(); } return true; }
  if (mod && k === "g") { e.preventDefault(); e.shiftKey ? ungroup() : group(); return true; }
  if (mod && (e.key === "]" || e.key === "[")) { e.preventDefault(); arrange(e.key === "]" ? (e.shiftKey ? "front" : "forward") : (e.shiftKey ? "back" : "backward")); return true; }
  if (!mod && !e.altKey && e.key.startsWith("Arrow") && selection().length) {
    e.preventDefault(); const s = e.shiftKey ? 10 : 1;
    nudge(e.key === "ArrowLeft" ? -s : e.key === "ArrowRight" ? s : 0, e.key === "ArrowUp" ? -s : e.key === "ArrowDown" ? s : 0); return true;
  }
  if ((e.key === "Delete" || e.key === "Backspace") && multi.length > 1) {
    e.preventDefault(); const srcs = multi.map(F.srcOf).filter(Boolean); multi = [];
    F.change(() => srcs.forEach(s => s.remove()), { rerender: true, reselect: null }); return true;
  }
  if (e.key === " " && !e.repeat) { tempHand = true; if (F.live) F.live.documentElement.style.cursor = "grab"; return true; }
  if (!mod && !e.altKey) { const t = TOOLS.find(([, key]) => key === k); if (t) { e.preventDefault(); setTool(t[0]); return true; } }
  return false;
};
function keyUp(e) { if (e.key === " ") { tempHand = false; setTool(tool); } }
document.addEventListener("keyup", keyUp);

// ---- zoom (CSS zoom on the page frame: the page inside keeps its own layout width)
let zoom = 1;
function setZoom(z) { zoom = Math.max(0.25, Math.min(4, z)); $("#canvas").style.zoom = zoom; $("#z-val").textContent = Math.round(zoom * 100) + "%"; }
const zoomBy = k => setZoom(zoom * k);
$("#z-in").onclick = () => zoomBy(1.2); $("#z-out").onclick = () => zoomBy(1 / 1.2); $("#z-val").onclick = () => setZoom(1);
$(".stage").addEventListener("wheel", e => { if (e.ctrlKey) { e.preventDefault(); zoomBy(e.deltaY < 0 ? 1.1 : 1 / 1.1); } }, { passive: false });

// =====================================================================================================
// ARRANGE, GROUP, ALIGN, FLIP, PATHFINDER
// =====================================================================================================
function arrange(how) {
  const el = F.sel; if (!el) return;
  const pair = [el, F.srcOf(el)]; if (!pair[1]) return;
  const sibs = t => [...t.parentElement.children].filter(c => c.hasAttribute("data-fwf-id") && !/^(defs|title|desc|style|script)$/i.test(c.tagName));
  F.change(() => pair.forEach(t => {
    const s = sibs(t), i = s.indexOf(t);
    if (how === "front") t.parentElement.append(t);
    else if (how === "back") { if (s[0] && s[0] !== t) s[0].before(t); }
    else if (how === "forward" && s[i + 1]) s[i + 1].after(t);
    else if (how === "backward" && s[i - 1]) s[i - 1].before(t);
  }));
}
function group() {
  const els = selection(); if (els.length < 2) return F.toast("Shift+click two or more things to group them.");
  const parent = els[0].parentElement; if (els.some(e => e.parentElement !== parent)) return F.toast("Grouping works on things that sit in the same box.");
  const srcs = els.map(F.srcOf); if (srcs.some(s => !s)) return;
  const svg = isSvg(els[0]);
  const g = svg ? F.srcDoc.createElementNS(SVGNS, "g") : F.srcDoc.createElement("div");
  multi = [];
  F.change(() => { srcs[0].before(g); srcs.forEach(s => g.append(s)); F.tag(g); }, { rerender: true, reselect: () => g.getAttribute("data-fwf-id") });
}
function ungroup() {
  const el = F.sel; if (!el || !/^(g|div)$/i.test(el.tagName)) return F.toast("Select a group to ungroup.");
  const s = F.srcOf(el); if (!s) return;
  const tf = s.getAttribute("transform") || "";
  F.change(() => { [...s.children].forEach(c => { if (tf && isSvg(c)) c.setAttribute("transform", `${tf} ${c.getAttribute("transform") || ""}`.trim()); s.before(c); }); s.remove(); }, { rerender: true, reselect: null });
}
function align(how) {
  const els = selection(); if (!els.length) return;
  const rs = els.map(e => e.getBoundingClientRect());
  const ref = els.length > 1 ? union(rs) : (els[0].parentElement || F.live.body).getBoundingClientRect();
  let deltas;
  if (how.startsWith("dist")) {
    if (els.length < 3) return F.toast("Distribute needs three or more.");
    const horiz = how === "dist-h", order = els.map((e, i) => i).sort((a, b) => horiz ? rs[a].left - rs[b].left : rs[a].top - rs[b].top);
    const first = rs[order[0]], last = rs[order[order.length - 1]], total = order.reduce((s, i) => s + (horiz ? rs[i].width : rs[i].height), 0);
    const gap = ((horiz ? last.right - first.left : last.bottom - first.top) - total) / (order.length - 1);
    let pos = horiz ? first.left : first.top; deltas = els.map(() => [0, 0]);
    order.forEach(i => { deltas[i] = horiz ? [pos - rs[i].left, 0] : [0, pos - rs[i].top]; pos += (horiz ? rs[i].width : rs[i].height) + gap; });
  } else deltas = rs.map(r => ({
    left: [ref.left - r.left, 0], hcenter: [(ref.left + ref.right) / 2 - (r.left + r.right) / 2, 0], right: [ref.right - r.right, 0],
    top: [0, ref.top - r.top], vcenter: [0, (ref.top + ref.bottom) / 2 - (r.top + r.bottom) / 2], bottom: [0, ref.bottom - r.bottom] })[how]);
  const vals = els.map((el, i) => { const [dx, dy] = deltas[i];
    if (isSvgChild(el)) { const u = vecToUser(el.parentNode, dx, dy); return `translate(${r2(u.x)} ${r2(u.y)}) ${el.getAttribute("transform") || ""}`.trim(); }
    const [x, y] = readTranslate(el); return `${r2(x + dx)}px ${r2(y + dy)}px`; });
  F.change(() => els.forEach((el, i) => [el, F.srcOf(el)].forEach(t => { if (!t) return; if (isSvgChild(el)) setT(t, vals[i]); else t.style.translate = vals[i]; })));
}
function flip(axis) {
  const el = F.sel; if (!el) return;
  if (isSvgChild(el)) {
    const r = el.getBoundingClientRect(), c = toUser(el.parentNode, r.left + r.width / 2, r.top + r.height / 2), t0 = el.getAttribute("transform") || "";
    const v = `translate(${r2(c.x)} ${r2(c.y)}) scale(${axis === "h" ? "-1 1" : "1 -1"}) translate(${r2(-c.x)} ${r2(-c.y)}) ${t0}`.trim();
    return edit(el, t => setT(t, v));
  }
  const [sx = "1", sy = sx] = (el.style.scale || "1 1").split(/\s+/);
  const v = axis === "h" ? `${-parseFloat(sx)} ${parseFloat(sy)}` : `${parseFloat(sx)} ${-parseFloat(sy)}`;
  edit(el, t => setStyles(t, { scale: v === "1 1" ? "" : v }));
}
function convertToPath(el) {
  const d = shapeToPath(el); if (!d) return;
  const s = F.srcOf(el); if (!s) return;
  const keep = ["style", "class", "fill", "stroke", "stroke-width", "stroke-dasharray", "stroke-linecap", "stroke-linejoin", "opacity", "transform", "id"].filter(a => s.hasAttribute(a)).map(a => `${a}="${esc(s.getAttribute(a))}"`).join(" ");
  const tpl = F.srcDoc.createElement("template"); tpl.innerHTML = `<svg xmlns="${SVGNS}"><path d="${d}" ${keep}/></svg>`;
  const node = tpl.content.firstElementChild.firstElementChild; F.tag(node);
  F.change(() => s.replaceWith(node), { rerender: true, reselect: () => node.getAttribute("data-fwf-id") });
  setTool("direct");
}
// boolean shape operations with paper.js, loaded only when first used
let paperP = null;
function paperReady() {
  if (window.paper) return Promise.resolve();
  return paperP ||= new Promise((res, rej) => { const s = document.createElement("script"); s.src = "https://cdn.jsdelivr.net/npm/paper@0.12.18/dist/paper-core.min.js";
    s.onload = () => { window.paper.setup(new window.paper.Size(10, 10)); res(); }; s.onerror = () => { paperP = null; rej(new Error("Couldn't load the shape library (it needs the internet once).")); }; document.head.append(s); });
}
function toPaperPath(el) {
  const clean = el.cloneNode(true); clean.removeAttribute("data-fwf-id"); clean.removeAttribute("data-fwf-sel"); clean.removeAttribute("data-fwf-hover");
  const g = window.paper.project.importSVG(`<svg xmlns="${SVGNS}">${clean.outerHTML}</svg>`, { insert: false, expandShapes: true });
  const parts = g.getItems({ class: window.paper.PathItem }).filter(p => !p.parent || !(p.parent instanceof window.paper.CompoundPath));
  let out = null;
  parts.forEach(p => { const q = p.clone({ insert: false }); q.matrix = new window.paper.Matrix(); q.transform(p.globalMatrix); out = out ? out.unite(q, { insert: false }) : q; });
  return out;
}
async function pathfinder(op) {
  const els = selection();
  try {
    await paperReady();
    if (op === "simplify" || op === "smooth") {
      const el = F.sel; if (!el || !isSvgChild(el)) return F.toast("Select one vector shape.");
      const p = toPaperPath(el); if (!p) return;
      if (op === "simplify") p.simplify(2.5); else p.smooth({ type: "continuous" });
      return replaceWithPath([el], p.pathData);
    }
    if (els.length < 2 || els.some(e => !isSvgChild(e))) return F.toast("Shift+click two or more vector shapes first.");
    if (els.some(e => e.parentNode !== els[0].parentNode)) return F.toast("The shapes need to be in the same group.");
    const order = els.slice().sort((a, b) => a.compareDocumentPosition(b) & 4 ? -1 : 1);   // back to front
    const paths = order.map(toPaperPath);
    let res = paths[0];
    for (const p of paths.slice(1)) res = op === "unite" ? res.unite(p, { insert: false }) : op === "subtract" ? res.subtract(p, { insert: false }) : op === "intersect" ? res.intersect(p, { insert: false }) : res.exclude(p, { insert: false });
    replaceWithPath(order, res.pathData);
  } catch (e) { F.toast(e.message, 5000); }
}
function replaceWithPath(els, d) {
  if (!d) return F.toast("Nothing is left after that operation.");
  const srcs = els.map(F.srcOf); if (srcs.some(s => !s)) return;
  const keep = srcs[0].getAttribute("style") || "";
  const node = F.srcDoc.createElementNS(SVGNS, "path"); node.setAttribute("d", d); if (keep) node.setAttribute("style", keep);
  ["fill", "stroke", "stroke-width", "class"].forEach(a => srcs[0].hasAttribute(a) && node.setAttribute(a, srcs[0].getAttribute(a)));
  F.tag(node); multi = [];
  F.change(() => { srcs[0].before(node); srcs.forEach(s => s.remove()); }, { rerender: true, reselect: () => node.getAttribute("data-fwf-id") });
}

// ---- symbols: <use href="#m-sun"> points at a shared drawing
const useTarget = el => { const h = el.getAttribute("href") || el.getAttribute("xlink:href") || ""; return h.startsWith("#") ? F.srcDoc.getElementById(h.slice(1)) : null; };
function breakSymbol(el) {
  const sym = useTarget(el), s = F.srcOf(el); if (!sym || !s) return F.toast("Can't find the shared drawing this points to.");
  const svg = s.ownerSVGElement || s.closest("svg");
  F.change(() => {
    if (svg && !svg.getAttribute("viewBox") && sym.getAttribute("viewBox")) svg.setAttribute("viewBox", sym.getAttribute("viewBox"));
    const g = F.srcDoc.createElementNS(SVGNS, "g"); [...sym.children].forEach(c => g.append(c.cloneNode(true)));
    g.querySelectorAll("[data-fwf-id]").forEach(x => x.removeAttribute("data-fwf-id")); F.tag(g); s.replaceWith(g);
  }, { rerender: true, reselect: null });
}
function editSymbol(el) {
  const sym = useTarget(el); if (!sym) return F.toast("Can't find the shared drawing this points to.");
  const color = W().getComputedStyle(el).color, vb = sym.getAttribute("viewBox") || "0 0 40 40", id = sym.id;
  const inner = sym.cloneNode(true); inner.querySelectorAll("[data-fwf-id]").forEach(x => x.removeAttribute("data-fwf-id"));
  F.enterArtboard(artboardHtml(`<svg xmlns="${SVGNS}" viewBox="${vb}" width="480" height="480" style="color:${color};overflow:visible">${inner.innerHTML}</svg>`), {
    label: `Shared drawing #${id}: every place that uses it on ${F.page} changes`,
    save: svgText => {
      const doc = new DOMParser().parseFromString(svgText, "image/svg+xml");
      F.exitArtboard(true);
      const target = F.srcDoc.getElementById(id); if (!target) return F.toast("The shared drawing has gone from the page.");
      F.change(() => { target.innerHTML = doc.documentElement.innerHTML; F.tag(target); }, { rerender: true });
      F.toast("Shared drawing updated on the page. Save the page to keep it.");
    },
  });
}
const artboardHtml = svg => `<!DOCTYPE html><html><head><link rel="stylesheet" href="/colors_and_type.css"><style>html,body{margin:0;min-height:100%}body{min-height:100vh;display:grid;place-items:center;padding:60px;box-sizing:border-box;background:repeating-conic-gradient(#e9e3d8 0 25%,#f6f1e7 0 50%) 0 0/24px 24px}body>svg:not([data-fwf-ui]){background:#fff;box-shadow:0 0 0 1px #2A241F}</style></head><body>${svg}</body></html>`;
async function openSvgFile(sitePath) {
  const r = await fetch("/" + sitePath + "?_=" + Date.now(), { cache: "no-store" }); if (!r.ok) return F.toast("Couldn't open " + sitePath);
  const text = await r.text();
  const doc = new DOMParser().parseFromString(text, "image/svg+xml");
  if (doc.querySelector("parsererror") || doc.documentElement.tagName.toLowerCase() !== "svg") return F.toast("That file isn't a readable SVG.");
  const svg = doc.documentElement; if (!svg.getAttribute("width") && svg.getAttribute("viewBox")) { svg.setAttribute("width", "640"); svg.removeAttribute("height"); }
  F.enterArtboard(artboardHtml(new XMLSerializer().serializeToString(svg)), {
    label: "Drawing: site/" + sitePath,
    save: async svgText => { await F.api("/__api/save-asset", { method: "POST", json: { path: sitePath, text: svgText } }); F.toast("Saved site/" + sitePath); },
  });
}
async function exportSvg(el) {
  const name = prompt("Save this drawing as a file in site/assets/svg/. Name:", "drawing"); if (!name) return;
  const clean = F.srcOf(el).cloneNode(true);
  clean.querySelectorAll("[data-fwf-id]").forEach(x => x.removeAttribute("data-fwf-id")); clean.removeAttribute("data-fwf-id");
  // shared drawings (<use>) are copied in, so the file stands on its own
  clean.querySelectorAll("use").forEach(u => { const sym = useTarget(u); if (!sym) return; const g = document.createElementNS(SVGNS, "g"); [...sym.children].forEach(c => g.append(c.cloneNode(true))); u.replaceWith(g); });
  clean.setAttribute("xmlns", SVGNS);
  const path = `assets/svg/${name.replace(/[^A-Za-z0-9_-]+/g, "-")}.svg`;
  try { await F.api("/__api/save-asset", { method: "POST", json: { path, text: new XMLSerializer().serializeToString(clean) } }); F.toast("Saved site/" + path + ". It opens in Illustrator too."); }
  catch (e) { F.toast(e.message, 5000); }
}
$("#ab-save").onclick = () => F.save();
$("#ab-exit").onclick = () => F.exitArtboard();

// =====================================================================================================
// INSPECTOR additions
// =====================================================================================================
const openSecs = new Set(["Vector", "Picture tools", "Video tools", "Arrange & align", "Points"]);
const sec = (title, body) => `<details data-tsec="${title}" ${openSecs.has(title) ? "open" : ""}><summary>${title}</summary><div class="dbody">${body}</div></details>`;
const btn = (act, label, title = "") => `<button class="btn sm" data-tact="${act}" ${title ? `title="${esc(title)}"` : ""}>${label}</button>`;
const swatchRow = prop => `<div class="swatches"><button class="sw none" title="None" data-vset="${prop}" data-val="none"></button>${Object.keys(HEX).map(t => `<button class="sw" title="${cap(t)}" style="background:${tv(t)}" data-vset="${prop}" data-val="${esc(tv(t))}"></button>`).join("")}<input type="color" data-vcolor="${prop}" title="Any colour (not a brand colour)"></div>`;
const GEO = { rect: ["x", "y", "width", "height", "rx"], circle: ["cx", "cy", "r"], ellipse: ["cx", "cy", "rx", "ry"], line: ["x1", "y1", "x2", "y2"], text: ["x", "y"], polygon: ["points"], polyline: ["points"], path: ["d"], svg: ["viewBox", "width", "height"], use: ["href", "x", "y", "width", "height"], image: ["href", "x", "y", "width", "height"] };
const vget = (el, p) => el.style.getPropertyValue(p) || el.getAttribute(p) || "";
function vectorHtml(el) {
  const t = el.tagName.toLowerCase(), child = t !== "svg";
  let h = "";
  if (child && t !== "g" && t !== "use") h += `<div class="f"><label>Fill</label>${swatchRow("fill")}</div><div class="f" style="margin-top:6px"><label>Stroke</label>${swatchRow("stroke")}</div>
    <div class="grid2" style="margin-top:6px"><div class="f"><label>Stroke width</label><input data-vstyle="stroke-width" value="${esc(vget(el, "stroke-width"))}"></div>
    <div class="f"><label>Dashes</label><select data-vstyle="stroke-dasharray">${[["", "Solid"], ["6 4", "Dashed"], ["0.1 6", "Dotted"], ["14 6", "Long dash"], ["2 4", "Fine dash"]].map(([v, n]) => `<option value="${v}" ${vget(el, "stroke-dasharray") === v ? "selected" : ""}>${n}</option>`).join("")}</select></div>
    <div class="f"><label>Ends</label><select data-vstyle="stroke-linecap">${["", "butt", "round", "square"].map(v => `<option ${vget(el, "stroke-linecap") === v ? "selected" : ""}>${v}</option>`).join("")}</select></div>
    <div class="f"><label>Corners</label><select data-vstyle="stroke-linejoin">${["", "miter", "round", "bevel"].map(v => `<option ${vget(el, "stroke-linejoin") === v ? "selected" : ""}>${v}</option>`).join("")}</select></div>
    <div class="f"><label>Opacity</label><input type="range" min="0" max="1" step="0.05" data-vstyle="opacity" value="${vget(el, "opacity") || 1}"></div></div>`;
  if (t === "text") h += `<div class="f" style="margin-top:6px"><label>Text</label><textarea class="txt" id="vx-text" rows="2">${esc(F.srcOf(el)?.textContent || "")}</textarea></div>`;
  if (GEO[t]) h += `<div class="grid2" style="margin-top:6px">${GEO[t].map(a => `<div class="f" ${a === "d" || a === "points" ? 'style="grid-column:1/-1"' : ""}><label>${a}</label>${a === "d" ? `<textarea class="txt code" rows="3" data-vattr="d">${esc(el.getAttribute("d") || "")}</textarea>` : `<input data-vattr="${a}" value="${esc(el.getAttribute(a) || "")}">`}</div>`).join("")}</div>`;
  h += `<div class="acts" style="margin-top:8px">`;
  if (child) h += btn("front", "To front", "Ctrl+Shift+]") + btn("forward", "Forward", "Ctrl+]") + btn("backward", "Backward", "Ctrl+[") + btn("back", "To back", "Ctrl+Shift+[");
  h += btn("fliph", "Flip ↔") + btn("flipv", "Flip ↕");
  if (["rect", "circle", "ellipse", "line", "polygon", "polyline"].includes(t)) h += btn("topath", "Convert to path", "So its points can be edited");
  if (t === "path") h += btn("points", "Edit points", "Direct selection (A)") + btn("simplify", "Simplify") + btn("smooth", "Smooth");
  if (t === "g") h += btn("ungroup", "Ungroup", "Ctrl+Shift+G");
  if (t === "use") h += btn("break", "Make editable here", "Copies the shared drawing in place, so only this one changes") + btn("editsym", "Edit everywhere", "Edits the shared drawing: every place using it changes");
  if (t === "svg") h += btn("exportsvg", "Save as SVG file", "Also opens in Illustrator");
  h += `</div>`;
  return h;
}
function pointsHtml() {
  const s = pe && peSel >= 0 ? pe.segs[peSel] : null;
  return `<p class="muted">${s ? `Point ${peSel + 1} of ${pe.segs.filter(x => x.c !== "Z").length} · ${s.c === "C" ? "curve" : s.c === "M" ? "start" : s.c === "Q" ? "curve" : "corner"}` : "Click a square to pick a point. Drag points and the round curve handles. Alt+drag a handle to break a smooth point."}</p>
    <div class="acts">${btn("pt-add", "Add point")}${btn("pt-del", "Delete point")}${btn("pt-smooth", "Make smooth")}${btn("pt-corner", "Make corner")}${btn("pt-close", "Close / open")}</div>`;
}
function alignHtml() {
  const n = selection().length;
  return `<p class="muted">${n > 1 ? `${n} things selected. Aligning uses their shared box.` : "Aligns to the box it sits in."}</p>
    <div class="acts">${btn("al-left", "Left")}${btn("al-hcenter", "Centre")}${btn("al-right", "Right")}${btn("al-top", "Top")}${btn("al-vcenter", "Middle")}${btn("al-bottom", "Bottom")}</div>
    ${n > 2 ? `<div class="acts">${btn("dist-h", "Space evenly ↔")}${btn("dist-v", "Space evenly ↕")}</div>` : ""}
    ${n > 1 ? `<div class="acts">${btn("group", "Group", "Ctrl+G")}${selection().every(isSvgChild) ? btn("pf-unite", "Unite") + btn("pf-subtract", "Subtract front") + btn("pf-intersect", "Intersect") + btn("pf-exclude", "Exclude") : ""}</div>` : ""}`;
}
const bgUrl = el => { const m = (W().getComputedStyle(el).backgroundImage || "").match(/url\(["']?(.*?)["']?\)/); return m ? m[1] : null; };
function imageHtml(el) {
  const isSvgFile = /\.svg(\?|$)/i.test(el.getAttribute("src") || "");
  return `<div class="acts">${btn("img-edit", "Edit picture…", "Crop, rotate, colour, resize, compress")}${isSvgFile ? btn("svg-open", "Edit drawing…", "Opens the SVG file with the vector tools") : ""}${btn("fliph", "Flip ↔")}${btn("flipv", "Flip ↕")}</div>
    <div class="f"><label>Quick look (a CSS filter, no new file)</label><select id="img-look"><option value="">(none)</option>${P.image.map((p, i) => `<option value="${i}">${esc(p.name)}</option>`).join("")}</select></div>`;
}
const videoHtml = () => `<div class="acts">${btn("vid-edit", "Edit video…", "Trim, crop to Reel/Feed/Square, resize, mute, speed, poster frame")}</div>
  <div class="f"><label>Start from a preset</label><select id="vid-preset"><option value="">(choose)</option>${P.video.map((p, i) => `<option value="${i}">${esc(p.name)}</option>`).join("")}</select></div>`;
let colorTarget = null;
function presetsHtml(el) {
  const svgChild = isSvgChild(el);
  const targets = svgChild ? [["fill", "Fill"], ["stroke", "Stroke"]] : [["color", "Text"], ["background-color", "Background"], ["border-color", "Border"]];
  if (!colorTarget || !targets.some(t => t[0] === colorTarget)) colorTarget = targets[svgChild ? 0 : (el.childElementCount === 0 && el.textContent.trim() ? 0 : 1)][0];
  return `<div class="f"><label>Colour, applied to</label><div class="row">${targets.map(([v, n]) => `<button class="btn sm" data-ctarget="${v}" aria-pressed="${v === colorTarget}">${n}</button>`).join("")}</div></div>
    <div data-pgrid="color"></div><div class="f" style="margin-top:8px"><label>Shadow</label></div><div data-pgrid="shadow"></div>
    ${!svgChild ? `<div class="f" style="margin-top:8px"><label>Layout of what's inside</label></div><div data-pgrid="layout"></div>` : ""}
    <div class="f" style="margin-top:8px"><label>Transform</label></div><div data-pgrid="select"></div>
    ${!svgChild || el.tagName.toLowerCase() === "text" ? `<div class="f" style="margin-top:8px"><label>Type style</label></div><div data-pgrid="text"></div>` : ""}
    ${svgChild ? `<div class="f" style="margin-top:8px"><label>Graphic style</label></div><div data-pgrid="direct"></div>` : ""}`;
}
const splitShadows = v => v.split(/,(?![^(]*\))/).map(s => s.trim());
function applyPanelPreset(kind, i, el) {
  const p = P[kind][i];
  if (kind === "color") return edit(el, t => t.style.setProperty(colorTarget, p.value));
  if (kind === "shadow") {
    if (isSvg(el) || el.tagName === "IMG") {   // shapes and pictures: shadow follows the outline (drop-shadow), inset ones can't
      const f = p.value === "none" ? "" : splitShadows(p.value).filter(s => !s.startsWith("inset")).map(s => `drop-shadow(${s.replace(/\s0\s/, " 0 ")})`).join(" ");
      if (p.value.startsWith("inset")) return F.toast("Pressed-in shadows only work on boxes, not on shapes or pictures.");
      return edit(el, t => setStyles(t, { filter: f }));
    }
    return edit(el, t => setStyles(t, { "box-shadow": p.value === "none" ? "none" : p.value }));
  }
  if (kind === "layout") return edit(el, t => setStyles(t, p.css));
  return applyToolPreset(kind, i, el);
}
F.hooks.afterInspector = (pane, el) => {
  if (!el) return;
  let h = "";
  if (multi.length > 1 || el) h += sec("Arrange & align", alignHtml());
  if (isSvg(el)) h += sec("Vector", vectorHtml(el));
  if (pe && tool === "direct" && pe.el === el) h += sec("Points", pointsHtml());
  if (el.tagName === "IMG" || (!isSvg(el) && bgUrl(el))) h += sec("Picture tools", el.tagName === "IMG" ? imageHtml(el) : `<div class="acts">${btn("img-edit", "Edit background picture…")}</div>`);
  if (el.tagName === "VIDEO") h += sec("Video tools", videoHtml());
  h += sec("Presets", presetsHtml(el));
  const wrap = document.createElement("div"); wrap.innerHTML = h;
  const acts = pane.querySelector(".acts"); acts ? acts.after(wrap) : pane.prepend(wrap);
  wrap.querySelectorAll("details[data-tsec]").forEach(d => d.ontoggle = () => d.open ? openSecs.add(d.dataset.tsec) : openSecs.delete(d.dataset.tsec));
  wrap.querySelectorAll("[data-pgrid]").forEach(slot => slot.replaceWith(grid(slot.dataset.pgrid, i => applyPanelPreset(slot.dataset.pgrid, i, F.sel), true)));
  wrap.querySelectorAll("[data-ctarget]").forEach(b => b.onclick = () => { colorTarget = b.dataset.ctarget; wrap.querySelectorAll("[data-ctarget]").forEach(x => x.setAttribute("aria-pressed", x === b)); });
  wrap.querySelectorAll("[data-vset]").forEach(b => b.onclick = () => edit(el, t => t.style.setProperty(b.dataset.vset, b.dataset.val)));
  wrap.querySelectorAll("[data-vcolor]").forEach(i => { i.oninput = () => el.style.setProperty(i.dataset.vcolor, i.value); i.onchange = () => edit(el, t => t.style.setProperty(i.dataset.vcolor, i.value)); });
  wrap.querySelectorAll("[data-vstyle]").forEach(i => { if (i.type === "range") i.oninput = () => el.style.setProperty(i.dataset.vstyle, i.value);
    i.onchange = () => edit(el, t => { if (i.value) t.style.setProperty(i.dataset.vstyle, i.value); else t.style.removeProperty(i.dataset.vstyle); }); });
  wrap.querySelectorAll("[data-vattr]").forEach(i => i.onchange = () => { const a = i.dataset.vattr, v = i.value.trim();
    if (a === "d") { try { parsePath(v); } catch (e) { return F.toast("That path doesn't read: " + e.message); } }
    edit(el, t => v ? t.setAttribute(a, v) : t.removeAttribute(a)); syncPathEditor(); });
  const vt = wrap.querySelector("#vx-text"); if (vt) vt.onchange = () => edit(el, t => { t.textContent = vt.value; });
  const look = wrap.querySelector("#img-look"); if (look) look.onchange = () => { const p = P.image[+look.value]; edit(el, t => setStyles(t, { filter: look.value === "" ? "" : filterOf(p.f) })); };
  const vp = wrap.querySelector("#vid-preset"); if (vp) vp.onchange = () => vp.value !== "" && editVideo(el, +vp.value);
  wrap.querySelectorAll("[data-tact]").forEach(b => b.onclick = () => TACT[b.dataset.tact]?.(el));
};
const TACT = {
  front: () => arrange("front"), forward: () => arrange("forward"), backward: () => arrange("backward"), back: () => arrange("back"),
  fliph: () => flip("h"), flipv: () => flip("v"), topath: el => convertToPath(el), points: () => { setTool("direct"); syncPathEditor(); F.drawInspector(); },
  simplify: () => pathfinder("simplify"), smooth: () => pathfinder("smooth"), ungroup, group, break: el => breakSymbol(el), editsym: el => editSymbol(el), exportsvg: el => exportSvg(el),
  "pt-add": () => peOp("add"), "pt-del": () => peOp("delete"), "pt-smooth": () => peOp("smooth"), "pt-corner": () => peOp("corner"), "pt-close": () => peOp("close"),
  "al-left": () => align("left"), "al-hcenter": () => align("hcenter"), "al-right": () => align("right"), "al-top": () => align("top"), "al-vcenter": () => align("vcenter"), "al-bottom": () => align("bottom"),
  "dist-h": () => align("dist-h"), "dist-v": () => align("dist-v"),
  "pf-unite": () => pathfinder("unite"), "pf-subtract": () => pathfinder("subtract"), "pf-intersect": () => pathfinder("intersect"), "pf-exclude": () => pathfinder("exclude"),
  "img-edit": el => editImage(el), "svg-open": el => openSvgFile(sitePathOf(el.getAttribute("src"))), "vid-edit": el => editVideo(el),
};
const sitePathOf = rel => decodeURIComponent(new URL(rel, F.live.baseURI).pathname.replace(/^\//, ""));

// =====================================================================================================
// PICTURE EDITOR: crop, rotate, flip, colour, resize, compress → a new file in site/assets/library/
// =====================================================================================================
async function editImage(el) {
  const url = el.tagName === "IMG" ? (el.currentSrc || el.src) : bgUrl(el);
  if (!url) return F.toast("There's no picture here to edit.");
  const im = new Image(); im.src = url;
  try { await im.decode(); } catch { return F.toast("That picture couldn't be opened."); }
  imgThumb = url;
  const st = { rot: 0, fx: 1, fy: 1, crop: { x: 0, y: 0, w: 1, h: 1 }, aspect: 0, f: { ...FDEF }, maxW: Math.min(im.naturalWidth, 1600), fmt: "webp", q: 0.82, look: -1 };
  const SL = [["br", "Brightness", 0, 200], ["co", "Contrast", 0, 200], ["sa", "Saturation", 0, 250], ["hu", "Hue", -180, 180], ["se", "Warmth (sepia)", 0, 100], ["gr", "Grey", 0, 100], ["bl", "Blur", 0, 10], ["in", "Invert", 0, 100]];
  F.modal(`<h2>Edit picture</h2><div class="ed-wrap"><div><canvas id="ie-cv" width="640" height="420"></canvas>
      <p class="muted">Drag on the picture to crop (drag inside the box to move it, its bottom-right corner to resize). ${im.naturalWidth} × ${im.naturalHeight} px.</p>
      <div class="acts"><b style="align-self:center">Crop</b>${[["Free", 0], ["1:1", 1], ["4:5", 4 / 5], ["3:4", 3 / 4], ["16:9", 16 / 9], ["9:16", 9 / 16], ["4:3", 4 / 3]].map(([n, a]) => `<button class="btn sm" data-asp="${a}">${n}</button>`).join("")}<button class="btn sm" id="ie-nocrop">No crop</button></div>
      <div class="acts">${btn("ie-rl", "Rotate ⟲")}${btn("ie-rr", "Rotate ⟳")}${btn("ie-fh", "Flip ↔")}${btn("ie-fv", "Flip ↕")}${btn("ie-reset", "Reset colour")}</div>
      <div class="f"><label>Looks · ${P.image.length}</label></div><div id="ie-looks"></div></div>
    <div class="ed-side">${SL.map(([k, n, a, b]) => `<div class="f"><label>${n} <span id="ie-v-${k}"></span></label><input type="range" min="${a}" max="${b}" step="${k === "bl" ? 0.1 : 1}" data-ie="${k}" value="${st.f[k]}"></div>`).join("")}
      <div class="f"><label>Width of the new file</label><select id="ie-w">${[0, 2400, 1920, 1600, 1200, 900, 600, 400].filter(w => !w || w < im.naturalWidth).map(w => `<option value="${w}" ${w === st.maxW || (!w && st.maxW === im.naturalWidth) ? "selected" : ""}>${w ? w + " px" : "Original (" + im.naturalWidth + " px)"}</option>`).join("")}</select></div>
      <div class="f"><label>Format</label><select id="ie-fmt"><option value="webp">WebP (smallest, for the web)</option><option value="jpeg">JPEG (photos)</option><option value="png">PNG (keeps transparency)</option></select></div>
      <div class="f"><label>Quality <span id="ie-qv"></span></label><input type="range" id="ie-q" min="0.4" max="1" step="0.02" value="${st.q}"></div>
      <p class="muted" id="ie-size">Size after saving: …</p>
      <button class="btn terra" id="ie-save">Save as new file &amp; use it</button>
      <button class="btn" id="ie-css">Use only the colour look (no new file)</button>
      <button class="btn" data-close>Cancel</button></div></div>`);
  $("#modal-box").classList.add("wide");
  const cv = $("#ie-cv"), ctx = cv.getContext("2d");
  $("#ie-looks").append(grid("image", i => { st.look = i; st.f = { ...P.image[i].f }; syncSliders(); paint(); }, true));
  const oriented = () => {   // the picture after rotate and flip, at full size
    const sw = st.rot % 180 ? im.naturalHeight : im.naturalWidth, sh = st.rot % 180 ? im.naturalWidth : im.naturalHeight;
    const c = document.createElement("canvas"); c.width = sw; c.height = sh; const x = c.getContext("2d");
    x.translate(sw / 2, sh / 2); x.rotate(st.rot * Math.PI / 180); x.scale(st.fx, st.fy); x.drawImage(im, -im.naturalWidth / 2, -im.naturalHeight / 2);
    return c;
  };
  let O = oriented(), view = null;
  function paint() {
    const k = Math.min(cv.width / O.width, cv.height / O.height), w = O.width * k, h = O.height * k, x0 = (cv.width - w) / 2, y0 = (cv.height - h) / 2;
    view = { k, x0, y0, w, h };
    ctx.clearRect(0, 0, cv.width, cv.height); ctx.filter = filterOf(st.f); ctx.drawImage(O, x0, y0, w, h); ctx.filter = "none";
    const c = st.crop, cx = x0 + c.x * w, cy = y0 + c.y * h, cw = c.w * w, ch = c.h * h;
    ctx.fillStyle = "rgba(42,36,31,.55)"; ctx.beginPath(); ctx.rect(x0, y0, w, h); ctx.rect(cx, cy, cw, ch); ctx.fill("evenodd");
    ctx.strokeStyle = "#E8A33D"; ctx.lineWidth = 2; ctx.strokeRect(cx, cy, cw, ch); ctx.fillStyle = "#E8A33D"; ctx.fillRect(cx + cw - 7, cy + ch - 7, 10, 10);
    estimate();
  }
  let estT = 0;
  function estimate() { clearTimeout(estT); estT = setTimeout(async () => { const b = await render(); $("#ie-size") && ($("#ie-size").textContent = `Size after saving: ${(b.size / 1024).toFixed(0)} KB · ${outW()} × ${outH()} px${b.size > 600 * 1024 ? " (heavy for a web page)" : ""}`); }, 300); }
  const cropPx = () => ({ x: st.crop.x * O.width, y: st.crop.y * O.height, w: st.crop.w * O.width, h: st.crop.h * O.height });
  const outW = () => { const c = cropPx(), mw = +$("#ie-w").value || c.w; return Math.round(Math.min(mw, c.w)); };
  const outH = () => { const c = cropPx(); return Math.round(c.h * outW() / c.w); };
  function render() {
    const c = cropPx(), w = outW(), h = outH(), out = document.createElement("canvas"); out.width = w; out.height = h;
    const x = out.getContext("2d"); x.filter = filterOf(st.f); x.imageSmoothingQuality = "high"; x.drawImage(O, c.x, c.y, c.w, c.h, 0, 0, w, h);
    const fmt = $("#ie-fmt").value;
    return new Promise(res => out.toBlob(res, "image/" + fmt, fmt === "png" ? undefined : +$("#ie-q").value));
  }
  function syncSliders() { document.querySelectorAll("[data-ie]").forEach(s => { s.value = st.f[s.dataset.ie]; $("#ie-v-" + s.dataset.ie).textContent = st.f[s.dataset.ie]; }); $("#ie-qv").textContent = Math.round(+$("#ie-q").value * 100) + "%"; }
  document.querySelectorAll("[data-ie]").forEach(s => s.oninput = () => { st.f[s.dataset.ie] = +s.value; syncSliders(); paint(); });
  $("#ie-q").oninput = () => { syncSliders(); estimate(); }; $("#ie-w").onchange = estimate; $("#ie-fmt").onchange = estimate;
  const fitAspect = () => { if (!st.aspect) return; const a = st.aspect * O.height / O.width; let { x, y, w, h } = st.crop; if (w / h > a) w = h * a; else h = w / a; st.crop = { x: Math.min(x, 1 - w), y: Math.min(y, 1 - h), w, h }; };
  document.querySelectorAll("[data-asp]").forEach(b => b.onclick = () => { st.aspect = +b.dataset.asp; if (st.aspect) { st.crop = { x: 0, y: 0, w: 1, h: 1 }; fitAspect(); st.crop.x = (1 - st.crop.w) / 2; st.crop.y = (1 - st.crop.h) / 2; } paint(); });
  $("#ie-nocrop").onclick = () => { st.aspect = 0; st.crop = { x: 0, y: 0, w: 1, h: 1 }; paint(); };
  const reorient = () => { O = oriented(); st.crop = { x: 0, y: 0, w: 1, h: 1 }; fitAspect(); paint(); };
  document.querySelector('[data-tact="ie-rl"]').onclick = () => { st.rot = (st.rot + 270) % 360; reorient(); };
  document.querySelector('[data-tact="ie-rr"]').onclick = () => { st.rot = (st.rot + 90) % 360; reorient(); };
  document.querySelector('[data-tact="ie-fh"]').onclick = () => { st.fx *= -1; reorient(); };
  document.querySelector('[data-tact="ie-fv"]').onclick = () => { st.fy *= -1; reorient(); };
  document.querySelector('[data-tact="ie-reset"]').onclick = () => { st.f = { ...FDEF }; syncSliders(); paint(); };
  // crop dragging on the preview
  let cd = null;
  cv.onpointerdown = e => {
    const r = cv.getBoundingClientRect(), px = (e.clientX - r.left) * cv.width / r.width, py = (e.clientY - r.top) * cv.height / r.height;
    const nx = (px - view.x0) / view.w, ny = (py - view.y0) / view.h, c = st.crop;
    if (nx < -0.02 || ny < -0.02 || nx > 1.02 || ny > 1.02) return;
    const corner = Math.abs(nx - (c.x + c.w)) < 0.04 && Math.abs(ny - (c.y + c.h)) < 0.04, inside = nx > c.x && nx < c.x + c.w && ny > c.y && ny < c.y + c.h;
    cd = { mode: corner ? "size" : inside ? "move" : "new", nx, ny, c0: { ...c } }; cv.setPointerCapture(e.pointerId);
  };
  cv.onpointermove = e => {
    if (!cd) return;
    const r = cv.getBoundingClientRect(), px = (e.clientX - r.left) * cv.width / r.width, py = (e.clientY - r.top) * cv.height / r.height;
    const nx = Math.max(0, Math.min(1, (px - view.x0) / view.w)), ny = Math.max(0, Math.min(1, (py - view.y0) / view.h)), c0 = cd.c0;
    let c;
    if (cd.mode === "move") c = { ...c0, x: Math.max(0, Math.min(1 - c0.w, c0.x + nx - cd.nx)), y: Math.max(0, Math.min(1 - c0.h, c0.y + ny - cd.ny)) };
    else { const x = cd.mode === "new" ? Math.min(cd.nx, nx) : c0.x, y = cd.mode === "new" ? Math.min(cd.ny, ny) : c0.y; let w = cd.mode === "new" ? Math.abs(nx - cd.nx) : nx - c0.x, h = cd.mode === "new" ? Math.abs(ny - cd.ny) : ny - c0.y;
      if (st.aspect) { const a = st.aspect * O.height / O.width; h = w / a; if (y + h > 1) { h = 1 - y; w = h * a; } }
      c = { x, y, w: Math.max(0.02, Math.min(w, 1 - x)), h: Math.max(0.02, Math.min(h, 1 - y)) }; }
    st.crop = c; paint();
  };
  cv.onpointerup = () => { cd = null; };
  $("#ie-save").onclick = async () => {
    $("#ie-save").disabled = true; $("#ie-save").textContent = "Saving…";
    try {
      const blob = await render(), ext = { webp: "webp", jpeg: "jpg", png: "png" }[$("#ie-fmt").value];
      const stem = decodeURIComponent(url.split("/").pop().split("?")[0]).replace(/\.[^.]+$/, "") || "picture";
      const path = await F.uploadFile(new File([blob], `${stem}-edit.${ext}`, { type: blob.type }));
      const rel = F.relFromPage(path);
      if (el.tagName === "IMG") edit(el, t => { t.setAttribute("src", rel); t.removeAttribute("srcset"); t.style.removeProperty("filter"); if (!t.getAttribute("style")) t.removeAttribute("style"); });
      else edit(el, t => { t.style.backgroundImage = `url("${rel}")`; t.style.removeProperty("filter"); });
      F.closeModal(); F.toast(`Saved site/${path} (${(blob.size / 1024).toFixed(0)} KB) and put it on the page.`, 4500);
    } catch (e) { F.toast(e.message, 5000); $("#ie-save").disabled = false; $("#ie-save").textContent = "Save as new file & use it"; }
  };
  $("#ie-css").onclick = () => { const f = filterOf(st.f); edit(el, t => setStyles(t, { filter: f === "none" ? "" : f })); F.closeModal(); };
  syncSliders(); paint();
}

// =====================================================================================================
// VIDEO EDITOR: trim, crop, resize, mute, speed, quality (ffmpeg on this PC) + poster frame
// =====================================================================================================
async function editVideo(el, presetIdx) {
  const src = el.getAttribute("src") || el.querySelector("source")?.getAttribute("src");
  if (!src) return F.toast("This video has no file yet. Drop one from the Library onto it first.");
  const sitePath = sitePathOf(src), url = new URL(src, F.live.baseURI).href;
  F.modal(`<h2>Edit video</h2><div class="ed-wrap"><div><video id="ve-v" src="${esc(url)}" controls playsinline preload="auto" style="max-height:52vh"></video>
      <div class="grid2" style="margin-top:8px"><div class="f"><label>Start (s)</label><input id="ve-s" type="number" step="0.1" min="0" value="0"></div><div class="f"><label>End (s)</label><input id="ve-e" type="number" step="0.1" min="0" value="0"></div></div>
      <div class="acts" style="margin-top:6px">${btn("ve-setS", "Start here")}${btn("ve-setE", "End here")}${btn("ve-play", "Play the cut")}${btn("ve-poster", "Use this frame as the poster")}</div>
      <div class="f"><label>Presets · ${P.video.length}</label></div><div id="ve-presets"></div></div>
    <div class="ed-side">
      <div class="f"><label>Shape</label><select id="ve-asp"><option value="">Keep the original</option><option value="9:16">9:16 Reel / Short</option><option value="4:5">4:5 Feed</option><option value="1:1">1:1 Square</option><option value="16:9">16:9 Wide</option></select></div>
      <div class="f"><label>Width (px, 0 = keep)</label><input id="ve-w" type="number" min="0" step="2" value="0"></div>
      <div class="f"><label>Height (px, 0 = to match)</label><input id="ve-h" type="number" min="0" step="2" value="0"></div>
      <div class="f"><label>Speed</label><select id="ve-sp">${[0.5, 0.75, 1, 1.25, 1.5, 2].map(s => `<option value="${s}" ${s === 1 ? "selected" : ""}>${s}×</option>`).join("")}</select></div>
      <div class="f"><label>Quality</label><select id="ve-q"><option value="20">Best (bigger file)</option><option value="23" selected>Good</option><option value="28">Small</option><option value="32">Tiny</option></select></div>
      <label class="row" style="font-size:12px"><input type="checkbox" id="ve-m"> No sound</label>
      <p class="muted" id="ve-info"></p>
      <button class="btn terra" id="ve-go">Make the new video &amp; use it</button><button class="btn" data-close>Cancel</button>
      <p class="muted">Runs ffmpeg on this PC. The original file isn't touched; the new one goes to site/assets/library/.</p></div></div>`);
  $("#modal-box").classList.add("wide");
  const v = $("#ve-v");
  await new Promise(r => { if (v.readyState >= 1) r(); else v.onloadedmetadata = r; });
  const dur = v.duration || 0; $("#ve-e").value = dur.toFixed(1); $("#ve-s").max = $("#ve-e").max = dur.toFixed(1);
  $("#ve-info").textContent = `${v.videoWidth} × ${v.videoHeight} px, ${dur.toFixed(1)} s`;
  const applyP = i => { const p = P.video[i]; $("#ve-asp").value = p.aspect ? p.aspect.join(":") : ""; $("#ve-w").value = p.width; $("#ve-h").value = p.height; $("#ve-q").value = String(p.crf); $("#ve-m").checked = p.mute; $("#ve-sp").value = String(p.speed);
    const s = +$("#ve-s").value; $("#ve-e").value = (p.dur ? Math.min(dur, s + p.dur) : dur).toFixed(1); };
  const pg = grid("video", applyP, true); $("#ve-presets").append(pg);
  if (presetIdx !== undefined) applyP(presetIdx);
  document.querySelector('[data-tact="ve-setS"]').onclick = () => { $("#ve-s").value = v.currentTime.toFixed(1); };
  document.querySelector('[data-tact="ve-setE"]').onclick = () => { $("#ve-e").value = v.currentTime.toFixed(1); };
  document.querySelector('[data-tact="ve-play"]').onclick = () => { v.currentTime = +$("#ve-s").value; v.play(); const end = +$("#ve-e").value; v.ontimeupdate = () => { if (v.currentTime >= end) { v.pause(); v.ontimeupdate = null; } }; };
  document.querySelector('[data-tact="ve-poster"]').onclick = async () => {
    const c = document.createElement("canvas"); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext("2d").drawImage(v, 0, 0);
    const blob = await new Promise(r => c.toBlob(r, "image/jpeg", 0.82));
    try { const stem = sitePath.split("/").pop().replace(/\.[^.]+$/, ""); const path = await F.uploadFile(new File([blob], `${stem}-poster.jpg`, { type: "image/jpeg" }));
      edit(el, t => t.setAttribute("poster", F.relFromPage(path))); F.toast("Poster set from this frame (" + (blob.size / 1024).toFixed(0) + " KB)."); }
    catch (e) { F.toast(e.message, 5000); }
  };
  $("#ve-go").onclick = async () => {
    const start = +$("#ve-s").value, end = +$("#ve-e").value;
    if (!(end > start)) return F.toast("The end has to come after the start.");
    $("#ve-go").disabled = true; $("#ve-go").textContent = "Working… (this can take a minute)";
    try {
      const r = await F.api("/__api/video", { method: "POST", json: { src: sitePath, start, end, aspect: $("#ve-asp").value || null, width: +$("#ve-w").value || 0, height: +$("#ve-h").value || 0, speed: +$("#ve-sp").value, crf: +$("#ve-q").value, mute: $("#ve-m").checked } });
      edit(el, t => t.setAttribute("src", F.relFromPage(r.path)));
      F.closeModal(); F.toast(`Made site/${r.path} (${(r.size / 1048576).toFixed(1)} MB) and put it on the page.`, 5000);
    } catch (e) { F.toast(e.message, 7000); $("#ve-go").disabled = false; $("#ve-go").textContent = "Make the new video & use it"; }
  };
}

// =====================================================================================================
// COMMAND PALETTE (Ctrl+K) and the Check tab
// =====================================================================================================
function commands() {
  const c = [];
  TOOLS.forEach(([id, key, tip]) => c.push({ name: `Tool: ${tip.split(":")[0]}`, hint: key.toUpperCase(), run: () => setTool(id) }));
  Object.entries(F.actions).forEach(([k, fn]) => c.push({ name: `Selection: ${{ parent: "select parent", child: "select first child", up: "move up", down: "move down", dup: "duplicate", del: "delete", html: "edit HTML", bold: "bold", italic: "italic", story: "story italic", link: "add link", unformat: "clear formatting", addattr: "add attribute", rawstyle: "apply raw style", clearstyle: "clear my styles" }[k] || k}`, run: fn }));
  [["Align left", () => align("left")], ["Align centre", () => align("hcenter")], ["Align right", () => align("right")], ["Align top", () => align("top")], ["Align middle", () => align("vcenter")], ["Align bottom", () => align("bottom")],
   ["Group", group], ["Ungroup", ungroup], ["Bring to front", () => arrange("front")], ["Send to back", () => arrange("back")], ["Flip horizontal", () => flip("h")], ["Flip vertical", () => flip("v")],
   ["Unite shapes", () => pathfinder("unite")], ["Subtract front shape", () => pathfinder("subtract")], ["Intersect shapes", () => pathfinder("intersect")], ["Exclude overlap", () => pathfinder("exclude")],
   ["Simplify path", () => pathfinder("simplify")], ["Smooth path", () => pathfinder("smooth")], ["Edit picture…", () => F.sel && editImage(F.sel)], ["Edit video…", () => F.sel && editVideo(F.sel)],
   ["Zoom in", () => zoomBy(1.2)], ["Zoom out", () => zoomBy(1 / 1.2)], ["Zoom to 100%", () => setZoom(1)], ["Check this page", () => { F.showTab("check"); runCheck(); }],
   ["Save", () => F.save()], ["Undo", () => F.undo()], ["Redo", () => F.redo()]].forEach(([name, run]) => c.push({ name, run }));
  ["layers", "library", "fonts", "versions", "inspect"].forEach(t => c.push({ name: `Open the ${cap(t)} tab`, run: () => F.showTab(t) }));
  Object.entries(P).forEach(([k, list]) => list.forEach((p, i) => c.push({ name: `Preset · ${k === "select" ? "transform" : k === "direct" ? "graphic style" : k}: ${p.name}`, run: () => {
    if (k === "video") return F.sel?.tagName === "VIDEO" ? editVideo(F.sel, i) : F.toast("Select a video first.");
    if (k === "image") return F.sel?.tagName === "IMG" ? edit(F.sel, t => setStyles(t, { filter: filterOf(p.f) })) : F.toast("Select a picture first.");
    if (["color", "shadow", "layout"].includes(k)) return F.sel ? applyPanelPreset(k, i, F.sel) : F.toast("Select something first.");
    cur[k] = i; if (PRESET_TOOLS.includes(k)) setTool(k); updateCtl(); applyToolPreset(k, i);
  } })));
  return c;
}
function openPalette() {
  const all = commands();
  F.modal(`<input class="txt" id="cmd-q" placeholder="Type a command or preset… (${all.length} of them)"><div class="cmd-list" id="cmd-list"></div>`);
  let sel = 0, shown = [];
  const draw = () => {
    const q = $("#cmd-q").value.toLowerCase().split(/\s+/).filter(Boolean);
    shown = all.filter(c => q.every(w => c.name.toLowerCase().includes(w))).slice(0, 80); sel = Math.min(sel, Math.max(0, shown.length - 1));
    $("#cmd-list").innerHTML = shown.map((c, i) => `<div class="cmd ${i === sel ? "on" : ""}" data-i="${i}">${esc(c.name)}${c.hint ? `<small>${esc(c.hint)}</small>` : ""}</div>`).join("") || '<p class="muted">Nothing matches.</p>';
    $("#cmd-list").querySelector(".cmd.on")?.scrollIntoView({ block: "nearest" });
  };
  const run = i => { const c = shown[i]; if (!c) return; F.closeModal(); c.run(); };
  $("#cmd-q").oninput = () => { sel = 0; draw(); };
  $("#cmd-q").onkeydown = e => { if (e.key === "ArrowDown") { sel++; draw(); e.preventDefault(); } else if (e.key === "ArrowUp") { sel = Math.max(0, sel - 1); draw(); e.preventDefault(); } else if (e.key === "Enter") run(sel); else if (e.key === "Escape") F.closeModal(); };
  $("#cmd-list").onclick = e => { const r = e.target.closest(".cmd"); if (r) run(+r.dataset.i); };
  draw(); $("#cmd-q").focus();
}
$("#cmd-open").onclick = openPalette;

function runCheck() {
  const d = F.live; if (!d) return;
  const out = [], add = (el, msg) => out.push({ el, msg });
  const perf = new Map(d.defaultView.performance.getEntriesByType("resource").map(e => [e.name, e.encodedBodySize || e.transferSize || 0]));
  d.querySelectorAll("img[data-fwf-id]").forEach(img => {
    if (!img.hasAttribute("alt")) add(img, "Picture has no alt text: blind visitors and Google can't tell what it shows.");
    const kb = (perf.get(img.currentSrc) || 0) / 1024; if (kb > 600) add(img, `Picture is ${kb.toFixed(0)} KB: slow on phones. Use Edit picture… to make a lighter copy.`);
  });
  d.querySelectorAll("video[data-fwf-id]").forEach(v => { if (!v.getAttribute("poster")) add(v, "Video has no poster frame: it shows blank until it loads."); });
  d.querySelectorAll("[data-fwf-id][style]").forEach(el => {
    const s = el.getAttribute("style").replace(/var\([^()]*(\([^()]*\))?[^()]*\)/g, "");   // a token's hex fallback is fine
    if (/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i.test(s)) add(el, "Uses a colour that isn't a brand token.");
    if (/font-family\s*:/i.test(s) && !/font-family\s*:\s*var\(--font-/i.test(el.getAttribute("style"))) add(el, "Uses a font that isn't one of the three brand fonts.");
  });
  d.querySelectorAll("a[data-fwf-id]").forEach(a => { const h = a.getAttribute("href"); if (!h || h === "#") add(a, "Link goes nowhere."); });
  const h1 = d.querySelectorAll("h1"); if (h1.length !== 1) out.push({ el: h1[0] || null, msg: `The page has ${h1.length} main headings (h1). Google prefers exactly one.` });
  if (!F.srcDoc.querySelector('meta[name="description"]')?.getAttribute("content")) out.push({ el: null, msg: "The page has no description for Google and link previews. Add one in Inspect with nothing selected." });
  $("#check-out").innerHTML = out.length ? `<p class="muted">${out.length} thing${out.length > 1 ? "s" : ""} to look at:</p>` + out.map((f, i) => `<div class="finding" data-i="${i}"><b>${esc(f.el ? f.el.tagName.toLowerCase() : "page")}</b> ${esc(f.msg)}</div>`).join("") : '<p class="muted">Nothing to flag. Nice.</p>';
  $("#check-out").querySelectorAll(".finding").forEach(r => r.onclick = () => { const f = out[+r.dataset.i]; if (f.el) { F.select(f.el); f.el.scrollIntoView({ block: "center" }); } });
}

// ---- Library: SVG tiles get an "Edit drawing" button
new MutationObserver(() => document.querySelectorAll("#lib-grid .tile").forEach(t => {
  const rel = (t.title || "").split(" · ")[0];
  if (!/\.svg$/i.test(rel) || t.querySelector(".edsvg")) return;
  const b = document.createElement("button"); b.className = "btn sm edsvg"; b.textContent = "Edit drawing"; b.style.cssText = "margin:2px;font-size:10px;padding:1px 6px";
  b.onclick = async e => { e.stopPropagation();
    try { const r = await F.api("/__api/import", { method: "POST", json: { rel } }); openSvgFile(r.path); } catch (err) { F.toast(err.message, 5000); } };
  t.append(b);
})).observe($("#lib-grid"), { childList: true });

window.FWFTools = { P, parsePath, pathStr, setTool, get tool() { return tool; }, get multi() { return multi; }, openPalette, runCheck };
if (F.live) F.hooks.afterRender();
setTool("select");
})();
