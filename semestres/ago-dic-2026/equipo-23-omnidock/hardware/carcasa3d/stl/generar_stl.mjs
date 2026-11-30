/**
 * ===========================================================================
 * Proyecto: OmniDock - Alcancía Inteligente
 * Archivo:  hardware/carcasa3d/stl/generar_stl.mjs
 * Objetivo: Generar las piezas imprimibles (STL) de la carcasa económica,
 *           cada una ya orientada para imprimirse sin soportes.
 *
 * Uso:
 *   cd hardware/carcasa3d/stl
 *   npm install            (instala manifold-3d)
 *   node generar_stl.mjs   (escribe los .stl en esta carpeta)
 *
 * Todas las medidas están en mm. Las piezas se modelan en coordenadas del
 * ensamble (X = ancho, Y = alto, Z = frente +) y al final se giran para la
 * impresora (Z hacia arriba, frente del aparato hacia −Y).
 * ===========================================================================
 */
import Module from 'manifold-3d';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = process.argv[2] ?? path.dirname(fileURLToPath(import.meta.url));
const wasm = await Module();
wasm.setup();
const { Manifold } = wasm;

/* ------------------------------------------------------------------------ */
/* Parámetros                                                               */
/* ------------------------------------------------------------------------ */
const TW1 = 1.8; // pared del zócalo (4 líneas de 0.45)
const TV = 2.7; // pared y piso de la bóveda, piso de P3 y tapa (6 líneas)
const TW = 2.2; // pared de P3 y P4 (5 líneas)
const TAP = 1.3; // agujero para roscar M3 directo al plástico (Ø 2.6)
const PASS = 1.7; // agujero de paso M3 (Ø 3.4)
const SEG = 40;
const TAN7 = Math.tan((7 * Math.PI) / 180);
const HX = -70, HZ = 76; // eje de la bisagra, 4 mm detrás del frente: queda oculta en el marco

// Monedas: x = centro de ventana, h = alto, len = largo (en la dirección del riel),
// cup = centro del ducto. Cada ventana mide de largo su alto + 1.5 mm (los altos son los de V1)
// (V1 tenía 31 mm de largo para una moneda de 21 y la moneda giraba sobre el hueco).
// Si una moneda pasa de largo sin caer, sube su len 0.5 mm; si gira o se atora, bájalo 0.5 mm.
const COINS = [
  { valor: 1, h: 22.0, len: 23.5, x: -51, cup: -51 },
  { valor: 2, h: 24.2, len: 25.7, x: -17, cup: -17 },
  { valor: 5, h: 26.7, len: 28.2, x: 17, cup: 17 },
  { valor: 10, h: 29.5, len: 31.0, x: 53, cup: 53 },
];
const CHUTE_R = 72; // borde derecho del 4.º ducto

/* ------------------------------------------------------------------------ */
/* Primitivas                                                               */
/* ------------------------------------------------------------------------ */
const B = (x0, x1, y0, y1, z0, z1) => Manifold.cube([x1 - x0, y1 - y0, z1 - z0]).translate([x0, y0, z0]);
const cylY = (x, z, y0, y1, r, seg = SEG) => Manifold.cylinder(y1 - y0, r, r, seg).rotate([-90, 0, 0]).translate([x, y0, z]);
const cylZ = (x, y, z0, z1, r, seg = SEG) => Manifold.cylinder(z1 - z0, r, r, seg).translate([x, y, z0]);
const cylX = (y, z, x0, x1, r, seg = SEG) => Manifold.cylinder(x1 - x0, r, r, seg).rotate([0, 90, 0]).translate([x0, y, z]);
const U = (...p) => Manifold.union(p.flat().filter(Boolean));
const hull = (...p) => Manifold.hull(p.flat());
// Conserva lo que queda del lado n·p ≥ d (n se normaliza).
const keep = (m, n, d) => {
  const L = Math.hypot(...n);
  return m.trimByPlane(n.map((v) => v / L), d / L);
};

function rrect(w, h, r, cx = 0, cy = 0, seg = 8) {
  const pts = [];
  const c = [
    [w / 2 - r, h / 2 - r, 0],
    [-w / 2 + r, h / 2 - r, 90],
    [-w / 2 + r, -h / 2 + r, 180],
    [w / 2 - r, -h / 2 + r, 270],
  ];
  for (const [x, y, a0] of c) {
    for (let i = 0; i <= seg; i++) {
      const a = ((a0 + (90 * i) / seg) * Math.PI) / 180;
      pts.push([cx + x + r * Math.cos(a), cy + y + r * Math.sin(a)]);
    }
  }
  return pts;
}
const slab = (pts, z0, z1) => Manifold.extrude([pts], z1 - z0).translate([0, 0, z0]);

// Braille (punto Ø 1.5 × 0.6 mm, 2.5 mm entre puntos, 6.2 mm entre celdas).
const BR = { a: [1], b: [1, 2], d: [1, 4, 5], e: [1, 5], h: [1, 2, 5], i: [2, 4], l: [1, 2, 3], m: [1, 3, 4], n: [1, 3, 4, 5], o: [1, 3, 5], t: [2, 3, 4, 5], u: [1, 3, 6] };
function brailleXY(text) {
  const w = (text.length - 1) * 6.2 + 2.5;
  const out = [];
  [...text].forEach((ch, i) =>
    BR[ch].forEach((d) => {
      const col = d > 3 ? 1 : 0;
      const row = (d - 1) % 3;
      out.push([i * 6.2 + col * 2.5 - w / 2, 2.5 - row * 2.5]);
    })
  );
  return out;
}
const domeZ = () => keep(Manifold.sphere(0.75, 20), [0, 0, 1], 0).scale([1, 1, 0.8]); // cúpula hacia +Z
// Braille sobre una cara con normal +Z a la altura z (piezas en marco de impresión).
const brailleZ = (text, cx, cy, z) => U(brailleXY(text).map(([x, y]) => domeZ().translate([cx + x, cy + y, z])));

/* ------------------------------------------------------------------------ */
/* P1 — Zócalo electrónico (0 → 34)                                          */
/* ------------------------------------------------------------------------ */
// 4.º poste atrás a la derecha, fuera de las protoboards y del ducto de cables
const POSTS_P1 = [[-81, 70], [81, 70], [-81, -70], [60, -74]];
const BB = { x0: -82.5, x1: 82.5, z0: -62.5, z1: 47.5, h: 9.5 }; // dos protoboards 830 juntas
function P1() {
  const H = 34;
  const post = ([x, z]) => (z === -74 ? B(56, 64, 0, H, -78, -70) : B(x < 0 ? -90 + TW1 : 77, x < 0 ? -77 : 90 - TW1, 0, H, z - 4, z + 4));
  const rim = B(BB.x0 - 2.2, BB.x1 + 2.2, 2, 6, BB.z0 - 1.7, BB.z1 + 1.7).subtract(B(BB.x0 - 1, BB.x1 + 1, 1, 7, BB.z0 - 0.5, BB.z1 + 0.5));
  let m = U(
    B(-90, 90, 0, 2, 68, 80), B(-90, 90, 0, 2, -80, -68), B(-90, -78, 0, 2, -68, 68), B(78, 90, 0, 2, -68, 68),
    [-60, 0, 60].map((x) => B(x - 6, x + 6, 0, 2, -68, 68)), [-30, 20].map((z) => B(-78, 78, 0, 2, z - 6, z + 6)), // apoyo de las protoboards
    rim, // marco bajo que ubica las protoboards (van pegadas con su cinta)
    B(-90, -90 + TW1, 0, H, -80, 80), B(90 - TW1, 90, 0, H, -80, 80), B(-90 + TW1, 90 - TW1, 0, H, 80 - TW1, 80),
    POSTS_P1.map(post)
  );
  m = m.subtract(U(
    POSTS_P1.map(([x, z]) => cylY(x, z, H - 10, H + 1, TAP)),
    B(-91, -87, 13, 25, -50, -20), // salida del jack y del USB de la MB102 (pared izquierda)
    [-50, -40, -30, -20, -10, 0, 10, 20, 30, 40, 50].map((x) => B(x - 1.5, x + 1.5, 9, 25, 77, 81))
  ));
  return m;
}

/* ------------------------------------------------------------------------ */
/* P2 — Bóveda (34 → 104)                                                    */
/* ------------------------------------------------------------------------ */
const TABS_P2 = [[-80, 50], [-80, -50], [80, 20], [80, -40]];
function P2() {
  const y0 = 34, yb = 34 + TV, yt = 104, t = TV;
  const tabs = TABS_P2.map(([x, z]) => {
    const xa = x < 0 ? -90 + t : 75, xb = x < 0 ? -75 : 90 - t;
    const wx = x < 0 ? [-90 + t, -90 + t + 0.1] : [90 - t - 0.1, 90 - t];
    return hull(B(xa, xb, 100, yt, z - 5, z + 5), B(wx[0], wx[1], 88, 88.1, z - 5, z + 5));
  });
  const servoBoss = (y) => hull(B(74, 81, y - 3.5, y + 3.5, 47, 54), B(74, 81, y - 10.5, y - 10.4, 53.9, 54));
  let m = U(
    B(-90, 90, y0, yb, -80, 80),
    B(-90, -90 + t, yb, yt, -80, 80), B(90 - t, 90, yb, yt, -80, 80), B(-90 + t, 90 - t, yb, yt, -80, -80 + t),
    B(-90 + t, -70, yb, yt, 80 - t, 80), B(70, 90 - t, yb, yt, 80 - t, 80), // marco en U (sin dintel)
    B(-70, 70, yb, yb + 15, 80 - t, 80), // umbral
    B(72, 86, yb, yt, -76, -62), // ducto de cables
    cylY(HX, HZ, y0, 62.5, 4), // nudillo inferior (arranca en la cama, pegado al marco)
    cylY(HX, HZ, 93.5, yt, 4), // nudillo superior
    hull(B(66, 70, 70, 100, 75.5, 77.3), B(69.9, 70, 66, 66.1, 75.5, 77.3)), B(70, 72, 66, 100, 75.5, 78), // tope: la puerta no se empuja hacia dentro
    B(68, 90 - t, yb, 98.5, 54, 57), servoBoss(53), servoBoss(94), // mampara del servo
    B(74, 81, 49.5, 56.5, 57, 59.5), B(74, 81, 90.5, 97.5, 57, 59.5), // apoyos de los pisadores (mismo grueso que las orejas)
    B(38.8, 69.2, yb, yb + 11.2, 62.3, 80 - t), // bolsillo del reed MC-38, detrás del umbral
    tabs
  );
  m = m.subtract(U(
    B(73.6, 84.4, y0 - 1, yt + 1, -74.4, -63.6),
    cylY(HX, HZ, 62.5, 93.5, 5), // hueco en el marco donde gira el nudillo de la puerta
    B(74, 84, 88, 100, -64.5, -61), // salida de cables del ducto hacia el servo y el reed (alta, lejos de las monedas)
    // bisagra: tornillo M3 × 50 desde arriba (queda tapado por P3: no se puede sacar desde fuera)
    cylY(HX, HZ, 48, 63, TAP), // nudillo inferior: aquí rosca la punta
    cylY(HX, HZ, 93, yt + 1, PASS), cylY(HX, HZ, yt - 3.2, yt + 1, 3.1), // nudillo superior con caja para la cabeza
    B(71.2, 84, 61.7, 85.1, 53, 58), // ventana del cuerpo del servo
    cylZ(77.5, 53, 46, 60, TAP), cylZ(77.5, 94, 46, 60, TAP),
    B(40, 68, yb, yb + 12, 63.5, 80 - t), // hueco del reed
    TABS_P2.map(([x, z]) => cylY(x, z, 99, yt + 1, PASS)),
    POSTS_P1.map(([x, z]) => cylY(x, z, y0 - 1, yb + 1, PASS))
  ));
  return m;
}

/* ------------------------------------------------------------------------ */
/* P2b — Puerta (se imprime de pie, como va instalada)                       */
/* ------------------------------------------------------------------------ */
function Door() {
  let m = U(
    B(-65.5, 69.5, 52.2, 103.6, 77.3, 80.3),
    cylY(HX, HZ, 63, 93, 4), B(HX, -65, 63, 93, 77.3, 80), // nudillo central, al ras del frente
    B(52, 56, 73.3, 85.3, 66.5, 77.3), B(52, 64, 73.3, 85.3, 66.5, 69.5), // gancho en L
    B(52, 64, 64.6, 73.3, 66.5, 77.3), // apoyo bajo el gancho, sobre el bolsillo del imán
    B(38.8, 69.2, 52.2, 64.6, 66.1, 77.3) // bolsillo del imán del MC-38 (abajo: arranca en la cama)
  );
  // bisel a 45° en el canto del lado de la bisagra: al abrir hasta 90° no roza el marco
  const bevel = keep(B(-80, -55, 50, 105, 70, 90), [-1, 0, 1], -HX + HZ + 0.5).subtract(cylY(HX, HZ, 49, 106, 4.1));
  m = m.subtract(U(
    bevel,
    cylY(HX, HZ, 62, 94, 1.75), // gira libre sobre el tornillo (Ø 3.5)
    B(38, 68, 53.4, 63.4, 67.3, 77.3), // hueco del imán: entra por el lado izquierdo
    [54, 58, 62].map((x) => B(x - 1, x + 1, 66, 90, 79.3, 81)) // ranuras táctiles del tirador
  ));
  return m;
}

/* ------------------------------------------------------------------------ */
/* P3 — Módulo de billetes (alto 72, coordenadas propias desde su piso)      */
/* ------------------------------------------------------------------------ */
const POSTS_P3P4 = [[-84, -10], [84, -10], [-84, 25], [84, 25]];
function P3() {
  const H = 72, t = TW, f = TV;
  const shelf = (cup) => hull(B(cup - 5, cup + 5, 41, 48, -45, -26), B(cup - 5, cup + 5, 22, 22.1, -45, -44.9));
  const p3p4 = POSTS_P3P4.map(([x, z]) => {
    const xa = x < 0 ? -90 + t : 80, xb = x < 0 ? -80 : 90 - t;
    const w = x < 0 ? [-90 + t, -90 + t + 0.1] : [90 - t - 0.1, 90 - t];
    return hull(B(xa, xb, 64, H, z - 4, z + 4), B(w[0], w[1], 56, 56.1, z - 4, z + 4));
  });
  const wallBoss = (x, y, depth) => hull(B(x - 3.5, x + 3.5, y - 3.5, y + 3.5, 80 - t - depth, 80 - t), B(x - 3.5, x + 3.5, y - 3.5 - depth, y - 3.5 - depth + 0.1, 80 - t - 0.1, 80 - t));
  let m = U(
    B(-90, 90, 0, f, -80, 80),
    B(-90, -90 + t, 0, H, -80, 80), B(90 - t, 90, 0, H, -80, 80), B(-90 + t, 90 - t, 0, H, -80, -80 + t), B(-90 + t, 90 - t, 0, H, 80 - t, 80),
    B(-40, 40, f, 6, -22, 80 - t), B(-38, -35, 6, 9, -22, 80 - t), B(35, 38, 6, 9, -22, 80 - t), // plataforma y guías
    B(-69.6, CHUTE_R + 1.6, f, H, -46.6, -45), B(-69.6, -68, f, H, -80 + t, -46.6), B(CHUTE_R, CHUTE_R + 1.6, f, H, -80 + t, -46.6), // ducto
    [-34, 0, 34].map((x) => B(x - 0.8, x + 0.8, f, H, -80 + t, -46.6)),
    COINS.map((c) => shelf(c.cup)),
    wallBoss(-25, 30, 13.7), // FC-51 de la ranura
    wallBoss(-42, 15, 7.8), wallBoss(42, 15, 7.8), // bisel de la ranura
    B(42.5, 51.5, f, 9.7, -8, 8), // apoyo de la abrazadera del motor
    [[47, 13], [84, 13], [47, 50], [84, 50]].map(([x, z]) => B(x - 3.5, Math.min(x + 3.5, 90 - t), f, 9, z - 3.5, z + 3.5)), // L298N
    [[-66, 3], [-50, 3]].map(([x, z]) => B(x - 4, x + 4, f, 64, z - 4, z + 4)), // postes del brazo de cámara
    TABS_P2.map(([x, z]) => cylY(x, z, f, 7, 3.5)), // jefes de los tornillos que suben de la bóveda
    B(72, 86, 0, H, -76, -62), // ducto de cables
    p3p4
  );
  m = m.subtract(U(
    B(-38, 38, -1, f + 1, -43, -22), // caída de billetes
    B(-68, CHUTE_R, -1, f + 1, -80 + t, -46.6), // caída de monedas
    cylY(-25, 66, -1, 7, 4), // orificio bajo el FC-51 de la ranura
    B(-37, 37, 6, 10, 77, 81), // ranura en la pared frontal
    COINS.map((c) => B(c.cup - 6, c.cup + 6, 48, 55, -47, -44)), // ventanas de los sensores
    COINS.map((c) => cylY(c.cup, -29.5, 38, 49, TAP)),
    cylZ(-25, 30, 63, 77, TAP),
    [-42, 42].map((x) => cylZ(x, 15, 69, 81, TAP)),
    [-4.5, 4.5].map((z) => cylY(47, z, 1, 10, TAP)),
    [[47, 13], [84, 13], [47, 50], [84, 50]].map(([x, z]) => cylY(x, z, 0.8, 9.5, TAP)),
    [[-66, 3], [-50, 3]].map(([x, z]) => cylY(x, z, 55, 65, TAP)),
    TABS_P2.map(([x, z]) => cylY(x, z, -1, 7.5, TAP)),
    POSTS_P3P4.map(([x, z]) => cylY(x, z, 63, H + 1, TAP)),
    B(73.6, 84.4, -1, H + 1, -74.4, -63.6),
    B(74, 84, 6, 26, -64.5, -61), // salida de cables hacia motor, L298N, sensores y cámara
    [12, 18, 24, 30].map((y) => B(87, 91, y, y + 2.5, 14.5, 48.5)) // ventilación del L298N
  ));
  return m;
}

/* ------------------------------------------------------------------------ */
/* P4 — Clasificador y cubierta (alto 59.2, coordenadas propias)             */
/* ------------------------------------------------------------------------ */
const HT = 59.2; // alto de paredes (la tapa queda al ras)
const LID0 = HT - TV; // la tapa apoya en repisas a esta altura
const CH_OUT = 98; // plano exterior del chaflán: z + y = 98
const CH_IN = CH_OUT - 2.6 * Math.SQRT2;
const onCh = (m) => m.rotate([-45, 0, 0]).translate([0, 38, 60]); // marco local del chaflán
const RAIL_C = 2 + 86 * TAN7; // fondo del riel: y + x·tan7 = RAIL_C
const SPK_X = -44;
const FP_X = 48;
function P4() {
  const t = TW;
  const prof = [[-80, 0], [80, 0], [80, 18], [CH_OUT - HT, HT], [-80, HT]];
  const side = Manifold.extrude([prof], t).rotate([0, -90, 0]);
  const chamfer = Manifold.extrude([[[80, 18], [CH_OUT - HT, HT], [CH_IN - HT, HT], [CH_IN - 18, 18]]], 180 - 2 * t)
    .rotate([0, -90, 0]).translate([90 - t, 0, 0]);
  // ductos bajo las ventanas, recortados con la pendiente del riel
  const chutes = keep(U(
    B(-69.6, CHUTE_R + 1.6, 0, 30, -46.6, -45), B(-69.6, -68, 0, 30, -80 + t - 0.5, -46.6), B(CHUTE_R, CHUTE_R + 1.6, 0, 30, -80 + t - 0.5, -46.6),
    [-34, 0, 34].map((x) => B(x - 0.8, x + 0.8, 0, 30, -80 + t - 0.5, -46.6))
  ), [-TAN7, -1, 0], -(RAIL_C - 0.5));
  // repisas que sostienen el cartucho, con el mismo plano del fondo del riel
  const ledges = keep(U(
    hull(B(-90 + t, -78, 14, 40, -46, -36), B(-90 + t, -90 + t + 0.1, 4, 4.1, -46, -36)),
    B(CHUTE_R + 1.6, 90 - t, 0, 20, -46, -36)
  ), [-TAN7, -1, 0], -(RAIL_C - 0.2)); // 0.2 mm de holgura bajo el cartucho
  // cuna del AS608: dos paredes, piso y tope trasero; recortada por el chaflán
  const cradle = keep(U(
    B(35.2, 37, 0, 40, 12.6, 80), B(59, 60.8, 0, 40, 12.6, 80),
    B(35.2, 60.8, 25.8, 27.8, 12.6, 80), B(35.2, 60.8, 0, 40, 12.6, 14.4)
  ), [0, -1, -1], -(CH_IN + 1));
  const lidLedges = U(
    hull(B(-90 + t, -84.8, LID0 - 3, LID0, -78, 36), B(-90 + t, -90 + t + 0.1, LID0 - 6, LID0 - 5.9, -78, 36)),
    hull(B(84.8, 90 - t, LID0 - 3, LID0, -78, 36), B(90 - t - 0.1, 90 - t, LID0 - 6, LID0 - 5.9, -78, 36)),
    hull(B(-84.8, 84.8, LID0 - 3, LID0, -80 + t, -74.8), B(-84.8, 84.8, LID0 - 6, LID0 - 5.9, -80 + t, -80 + t + 0.1)),
    [-60, 60].map((x) => hull(B(x - 4, x + 4, LID0 - 9, LID0, -80 + t, -71), B(x - 4, x + 4, LID0 - 16, LID0 - 15.9, -80 + t, -80 + t + 0.1)))
  );
  const frontLedge = keep(B(-84.8, 84.8, LID0 - 3, LID0, 30, 40), [0, -1, -1], -(CH_IN + 1));
  const asBoss = [-28, 28].map((dx) => onCh(Manifold.cylinder(7.6, 3.5, 3.5, SEG).translate([FP_X + dx, 0, -9.6])));
  const spkBoss = [-39.5, 39.5].map((dx) => onCh(B(SPK_X + dx - 3.5, SPK_X + dx + 3.5, -4, 4, -19.8, -2)));
  const tabs = POSTS_P3P4.map(([x, z]) => B(x < 0 ? -90 + t : 80, x < 0 ? -80 : 90 - t, 0, 4, z - 4, z + 4));

  let m = U(
    side.translate([-90 + t, 0, 0]), side.translate([90, 0, 0]),
    B(-90 + t, 90 - t, 0, HT, -80, -80 + t), B(-90 + t, 90 - t, 0, 18, 80 - t, 80),
    chamfer, chutes, ledges, cradle, lidLedges, frontLedge, asBoss, spkBoss, tabs,
    B(72, 90 - t + 0.5, 0, LID0, -80 + t - 0.5, -62)
  );
  // rejilla hexagonal de la bocina, en el chaflán
  const hexes = [];
  for (let row = -4; row <= 4; row++) {
    for (let col = -9; col <= 9; col++) {
      const x = col * 4.4 + (row % 2 ? 2.2 : 0);
      const y = row * 4.4 * 0.866;
      if (Math.abs(x) > 26 || Math.abs(y) > 9.5) continue;
      hexes.push(Manifold.cylinder(8, 1.65, 1.65, 6).translate([SPK_X + x, y, -5]));
    }
  }
  m = m.subtract(U(
    onCh(B(FP_X - 10.3, FP_X + 10.3, -9, 23, -6, 1)), // ventana del AS608: el prisma llega al ras y el bisel lo detiene
    onCh(U(hexes)),
    [-28, 28].map((dx) => onCh(Manifold.cylinder(11, TAP, TAP, SEG).translate([FP_X + dx, 0, -10]))),
    [-39.5, 39.5].map((dx) => onCh(Manifold.cylinder(16.3, TAP, TAP, SEG).translate([SPK_X + dx, 0, -20.3]))),
    POSTS_P3P4.map(([x, z]) => cylY(x, z, -1, 5, PASS)),
    [-60, 60].map((x) => cylY(x, -75, LID0 - 9.5, LID0 + 1, TAP)),
    B(73.6, 84.4, -1, HT + 1, -74.4, -63.6),
    B(74, 84, 8, 24, -64.5, -61) // salida de cables hacia el lector y la bocina
  ));
  return m;
}

/* ------------------------------------------------------------------------ */
/* P4b — Cartucho del riel (se imprime apoyado en la espalda de la placa)    */
/* ------------------------------------------------------------------------ */
// V2: canal cerrado por los dos lados. Placa trasera con ventanas (inclinada 15° hacia
// atrás), piso que cae hacia la placa y pared frontal VERTICAL de punta a punta.
// La pared queda justo delante de la caída de monedas de la tapa (ranura de 3.5 mm
// centrada en z = 0): la moneda cae dentro del canal y no puede salirse hacia el
// frente. Se imprime APOYADA EN SU BASE (el plano de abajo es el que descansa en las
// repisas de P4): las paredes quedan a 0° y 15° de la vertical, sin soportes.
const PARED_Z = 1.85; // cara interior de la pared frontal (z del cartucho). La moneda sale de la ranura entre z = -1.75 y +1.75
const PARED_T = 2.2; // espesor de la pared frontal
const PLACA_T = 2.5; // espesor de la placa trasera
const ROOF_C = 0; // esquinas rectas (sin chaflán): la ventana es un cuadrado
const BARRERA_Y = 8; // altura (en el cartucho) a la que cruza cada haz: la moneda más chica (Ø21) cubre de 0 a 19 mm
// Radios por diámetro de LED / fototransistor. hoyo = pieza + 0.3 mm de holgura de impresión;
// frente = tubo del LED (pared frontal, sin límite de espacio); atras = tubo del receptor, que
// tiene que caber en los huecos de 8 mm que quedan entre ventanas.
// LED IR de 5 mm (cápsula negra) en la pared de enfrente; fototransistor de 3 mm (cápsula
// transparente) en la placa de atrás. hoyo = radio del agujero (pieza + 0.3 mm de holgura);
// tubo = radio del tubo que lo sujeta. El de atrás es delgado: cabe con holgura entre ventanas.
// Los dos entran HASTA EL TOPE: la pestaña (5.8 / 3.8 mm) topa con la punta del tubo y la
// punta del sensor queda escondida dentro del agujero, sin salir al canal.
//   frente: tubo de z 4.0 a 11.0 -> un LED de 8.6 mm queda con la punta 0.5 mm antes del canal.
//   atrás: la pestaña topa en el final del tubo (z = -12.5) -> la punta queda unos 2.5 mm detrás
//   de la cara de la placa. Al receptor se llega por el ducto, cuyo agujero (Ø 4.3) deja pasar la pestaña.
const BARRERA = {
  frente: { hoyo: 2.65, tubo: 4.1, fin: 11.0 },
  atras: { hoyo: 1.7, tubo: 2.9, paso_pestana: 2.15 },
};
const OREJA_HOLGURA = 0.4; // separación de las orejas de pegado contra las paredes de P4
// Ducto de cable de cada receptor (medidas en el cartucho): interior de 4.4 × 2.0 mm,
// pared de 0.9 mm; empieza justo donde termina el tubo del receptor (z = -12.5).
const DUCTO_CABLE = { ancho: 4.4, z: [-14.5, -12.5], pared: 0.9 }; // 4.4: pasa la pestaña del receptor (Ø 4.3)
const BARRERA0_ANTES = 4.5; // la barrera 0 queda 4.5 mm antes del borde de la ventana de $1
const TOPE_Y = 29.6; // las paredes se cortan planas a esta altura (la tapa queda 0.4 mm arriba)

// Ventanas en el marco de la placa (x, y'): y' sube pegado a la placa, 0 en su canto inferior.
function windowPoly(x0, x1, yTop, c = ROOF_C) {
  if (!c) return [[x0, -9], [x1, -9], [x1, yTop], [x0, yTop]]; // antihorario
  return [[x0, -9], [x1, -9], [x1, yTop - c], [x1 - c, yTop], [x0 + c, yTop], [x0, yTop - c]];
}

// Marco de ensamble (Y arriba, riel hacia +X), apoyado en su plano de base.
function CartridgeAsm({ sensores = false } = {}) {
  const X0 = -84, X1 = 80;
  const COS7 = Math.cos((7 * Math.PI) / 180);
  const L = (X1 - X0) / COS7;
  const u = (x) => (x - X0) / COS7;
  // El piso cae 15° hacia la placa: la moneda siempre se asienta en el rincón,
  // pegada a la placa. Por eso el alto de ventana se mide desde ese rincón.
  const CORNER = 1.6 * Math.cos((15 * Math.PI) / 180);
  const YF = -CORNER; // plano del piso, perpendicular a la placa
  const YT = 34; // largo de la placa hacia arriba (luego se recorta plano)
  // marco de la placa: placa y piso (el piso llega hasta debajo de la pared frontal)
  let m = U(
    B(0, L, -6, YT, -PLACA_T, 0), // placa trasera
    B(0, L, -6, YF, -PLACA_T, 7), // piso (la cuña de abajo)
    B(L - 3, L, -6, YT, -PLACA_T, 7) // tope del final
  );
  // ventanas: cortan la placa y el piso detrás de ella; la moneda se vuelca hacia atrás por ahí
  m = m.subtract(U(COINS.map((c) => Manifold.extrude([windowPoly(u(c.x) - c.len / 2, u(c.x) + c.len / 2, c.h - CORNER)], PLACA_T + 2).translate([0, 0, -PLACA_T - 2]))));
  m = m.rotate([-15, 0, 0]).translate([0, 0, -3]); // al marco de ensamble: la placa se recuesta 15°
  m = U(
    m,
    B(0, L, -6, 40, PARED_Z, PARED_Z + PARED_T), // pared frontal vertical
    B(L - 3, L, -6, 40, -6, PARED_Z + PARED_T) // el tope cierra también el canal
  );
  m = keep(m, [0, 1, 0], -3); // plano de base: descansa en las repisas de P4
  m = keep(m, [0, 0, -1], -(PARED_Z + PARED_T)); // el piso no sobresale por delante de la pared
  m = keep(m, [0, -1, 0], -TOPE_Y);
  // bisel de entrada: en el tramo bajo la ranura de la tapa (x < 33) el borde de arriba de la
  // pared se corta a 45°. Si la moneda cae hasta 1.4 mm más adelante de lo previsto (tolerancia
  // de impresión), resbala por el bisel hacia dentro del canal en vez de quedarse sobre la pared.
  const bisel = B(-1, 33, -1.0, 1.0, -1.0, 1.0).rotate([45, 0, 0]).translate([0, TOPE_Y, PARED_Z]); // deja 0.8 mm de pared arriba
  m = m.subtract(bisel);
  // Base más ancha: la repisa de P4 mide 10 mm (z -5 a +5). El labio de enfrente llena todo ese
  // ancho a lo largo del riel y dos patas en los extremos apoyan sobre toda la repisa y topan con
  // la pared de P4, así el cartucho no se mueve ni se cae aunque lo pegues.
  const PIE_Y = -0.3;
  m = U(
    m,
    B(0, L, -3, PIE_Y, PARED_Z + PARED_T - 0.05, 5.0), // labio de enfrente
    B(-2.5, 0.2, -3, PIE_Y, -4.8, 5.0), // pata izquierda
    B(L - 0.2, L + 6.5, -3, PIE_Y, -4.8, 5.0) // pata derecha
  );
  // Orejas de pegado: una pared en cada extremo a 0.4 mm de la pared de P4. Centran el riel,
  // dan dónde poner pegamento y no dejan que se recorra. El riel va girado 7°
  // (x del ensamble = -84 + x·cos7 + y·sin7). La izquierda es baja (4 mm) y no pasa de x = -1
  // porque justo encima cae la moneda pegada a la orilla de la ranura de la tapa.
  {
    const C7 = Math.cos((7 * Math.PI) / 180), S7r = Math.sin((7 * Math.PI) / 180), OY = 12;
    const pared = 87.8 - OREJA_HOLGURA;
    const ox0 = (84 - pared + 3 * S7r) / C7, ox1 = (84 + pared - OY * S7r) / C7;
    m = U(m, B(ox0, -1.0, -3, 4, -4.8, 5), B(-2.5, -0.9, -3, PIE_Y, -4.8, 5), B(L - 0.2, ox1, -3, OY, -4.8, 5));
  }
  if (!sensores) return m;

  // ---- Variante con 4 barreras infrarrojas (LED de 5 mm al frente, receptor de 3 mm atrás) ----
  // Cada barrera cruza el canal en horizontal: el LED va en la pared frontal y el receptor en la
  // placa, los dos a la altura BARRERA_Y. Se ponen en los huecos ENTRE ventanas, así los soportes
  // de atrás nunca estorban a la moneda que cae por una ventana.
  //   barrera 0: antes de la ventana de $1;  1: entre $1 y $2;  2: entre $2 y $5;  3: entre $5 y $10.
  const ed = COINS.map((c) => [u(c.x) - c.len / 2, u(c.x) + c.len / 2]);
  // la barrera 0 va pegada a la ventana de $1: toda moneda la cruza justo antes de su primera
  // ventana (su tubo trasero y su ducto de cable quedan a 1.6 y 2.3 mm del borde de la ventana)
  const bx = [ed[0][0] - BARRERA0_ANTES, ...[1, 2, 3].map((i) => (ed[i - 1][1] + ed[i][0]) / 2)];
  const vbox = (x, y, z) => B(x - 0.75, x + 0.75, y - 0.05, y + 0.05, z - 0.05, z + 0.05);
  const gusset = (x, pts) => hull(pts.map(([z, y]) => vbox(x, y, z)));
  const yb = BARRERA_Y, RF = BARRERA.frente.tubo, RA = BARRERA.atras.tubo;
  const solid = [], hoyos = [];
  for (const x of bx) {
    // LED: tubo hacia el frente, pegado a la pared (z de 4.0 a 11.0), con un refuerzo a 45° hasta la base
    const zf = BARRERA.frente.fin;
    solid.push(cylZ(x, yb, PARED_Z + PARED_T - 0.05, zf, RF), gusset(x, [[4.0, yb - RF + 0.05], [4.0, -3], [zf, yb - RF + 0.05]]));
    // receptor: tubo hacia atrás, saliendo de la placa (z de -6.5 a -12.5), con refuerzo hasta la base
    solid.push(cylZ(x, yb, -12.5, -6.5, RA), gusset(x, [[-6.0, -3.0], [-6.0, yb - RA + 0.05], [-12.5, yb - RA + 0.05]]));
    hoyos.push(cylZ(x, yb, 1.0, BARRERA.frente.fin + 0.5, BARRERA.frente.hoyo), cylZ(x, yb, -13.0, -4.0, BARRERA.atras.hoyo));
    // Ducto del cable del receptor: columna hueca detrás del tubo, desde la base hasta
    // arriba, ABIERTA POR ARRIBA. Las patas se doblan hacia arriba dentro del ducto y el
    // cable sale por encima, lejos de las monedas (queda en el hueco entre dos ventanas,
    // encima de una pared divisoria de los ductos de P4). La pared de atrás tiene un
    // agujero alineado con el tubo para meter el receptor.
    const [z0, z1] = DUCTO_CABLE.z, a = DUCTO_CABLE.ancho / 2, t = DUCTO_CABLE.pared;
    solid.push(B(x - a - t, x + a + t, -3, 40, z0 - t, z1 + t)); // cerrado por los 4 lados
    hoyos.push(B(x - a, x + a, -2, 41, z0, z1 + 0.01), cylZ(x, yb, z0 - t - 1, z1, BARRERA.atras.paso_pestana),
      B(x - a, x + a, TOPE_Y - 6, 41, z0 - t - 1, z0 + 0.01)); // salida hacia atrás arriba: sobre la barrera 0 la tapa queda a 1.7 mm
  }
  m = keep(U(m, solid).subtract(U(hoyos)), [0, 1, 0], -3); // nada por debajo de la base
  return keep(m, [0, -1, 0], -TOPE_Y); // el ducto tampoco pasa de la altura de la tapa
}

/* ------------------------------------------------------------------------ */
/* P4b — Riel medidor: mide el diámetro de la moneda por su altura           */
/* ------------------------------------------------------------------------ */
// Sin ventanas. Todas las monedas ruedan recargadas en la placa (15°), cruzan 4 haces
// infrarrojos perpendiculares a la placa y caen por UNA salida al final, al 4.º ducto.
//   presencia (5 mm de alto): la cortan todas, y entre dos monedas pegadas sí queda hueco.
//   21.85 mm: de $2 en adelante. 24.1 mm: $5 y $10. 26.6 mm: solo $10.
// Los haces de tamaño van a menos de 9 mm de la presencia: así dos monedas pegadas
// no se mezclan (el firmware empareja los pulsos por su centro).
const MED = {
  gap: 4.2, // luz entre placa y pared en la zona de medición
  u0: 88, // posición del haz de presencia a lo largo del riel
  haces: [[0, 5.0], [-8.5, 21.85], [0, 24.1], [8.5, 26.6]], // [desfase en x, altura sobre el piso]
  salida: [121, 155], // tramo sin placa: por aquí cae la moneda
  hoyo_led: 5.3, // LED IR de 5 mm (cápsula negra), en la pared de enfrente
  hoyo_receptor: 3.4, // fototransistor de 3 mm (cápsula transparente), en la placa de atrás
  oreja_holgura: 0.4, // separación de las orejas de pegado contra las paredes de P4
};
function RielMedidor() {
  const L = 164 / Math.cos((7 * Math.PI) / 180);
  const S7 = Math.tan((7 * Math.PI) / 180);
  const YF = -1.6 * Math.cos((15 * Math.PI) / 180);
  const G = MED.gap, PT = 2.5, [s0, s1] = MED.salida;
  const FIN = s1 + 3;
  const alEnsamble = (m) => m.rotate([-15, 0, 0]).translate([0, 0, -3]);
  const b0 = MED.u0 - 14.5, b1 = MED.u0 + 14.5; // bloque de sensores
  // marco de la placa
  let p = U(
    B(0, FIN, -6, 40, -PT, 0),
    B(0, L, -6, YF, -PT, 7),
    B(56, FIN, -6, 40, G, G + 2.2), // pared recargada, paralela a la placa
    B(s1, FIN, -6, 40, -PT, G + 2.2), // tope
    B(b0, b1, -14, 34, -8.5, -PT + 0.1), // bloque de receptores
    B(b0, b1, -14, 34, G, G + 8.5) // bloque de LED
  );
  p = p.subtract(B(s0, s1, YF, 60, -20, 0)); // salida: sin placa, el piso sigue hasta el ducto
  for (const [dx, h] of MED.haces) {
    const x = MED.u0 + dx, y = YF + h;
    p = p.subtract(U(
      cylZ(x, y, -12, -2.2, MED.hoyo_receptor / 2), cylZ(x, y, G + 2.2, G + 12, MED.hoyo_led / 2), // alojamientos
      B(x - 0.8, x + 0.8, y - 0.4, y + 0.4, -3, 0.1), // rendija del receptor 1.6 × 0.8
      B(x - 0.8, x + 0.8, y - 0.8, y + 0.8, G - 0.1, G + 3) // rendija del LED 1.6 × 1.6
    ));
  }
  let m = alEnsamble(p);
  // entrada: pared vertical bajo la ranura de la tapa y transición suave a la pared recargada
  const rebV = B(33.9, 34, -3, TOPE_Y, PARED_Z, PARED_Z + PARED_T);
  const rebL = alEnsamble(B(56, 56.1, YF - 1, 31, G, G + 2.2));
  const bisel = B(-1, 33, -1.25, 1.25, -1.25, 1.25).rotate([45, 0, 0]).translate([0, TOPE_Y, PARED_Z]);
  m = U(m, B(0, 34, -6, TOPE_Y, PARED_Z, PARED_Z + PARED_T).subtract(bisel), hull(rebV, rebL));
  m = U(m, B(0, L, -3, -0.3, 3, 5), B(-2.5, 0.2, -3, -0.3, -4.8, 5), B(L - 0.2, L + 6.5, -3, -0.3, -4.8, 5));
  // Orejas de pegado: una pared en cada extremo que queda a 0.4 mm de la pared de P4.
  // Centran el riel, dan dónde poner pegamento y no dejan que se recorra.
  // (el riel va girado 7°: x del ensamble = -84 + x·cos7 + y·sin7; la izquierda no pasa de
  // x = -1 y es baja (4 mm): justo encima cae la moneda pegada a la orilla de la ranura)
  const C7 = Math.cos((7 * Math.PI) / 180), S7r = Math.sin((7 * Math.PI) / 180), OY = 12;
  const pared = 87.8 - MED.oreja_holgura;
  const ox0 = (84 - pared + 3 * S7r) / C7, ox1 = (84 + pared - OY * S7r) / C7;
  m = U(m, B(ox0, -1.0, -3, 4, -4.8, 5), B(-2.5, -0.9, -3, -0.3, -4.8, 5), B(L - 0.2, ox1, -3, OY, -4.8, 5));
  m = m.subtract(alEnsamble(B(-1, s1, YF, 60, 0.001, 1.2))); // despeja el canal junto a la placa
  m = keep(m, [0, 1, 0], -3);
  // el riel baja 7°: la tapa queda cada vez más lejos, así que el techo puede subir con x
  m = keep(m, [S7, -1, 0], -(TOPE_Y - 0.2));
  return keep(m, [0, -1, 0], -33);
}

// Marco histórico (base girada 15°) que usan los scripts de revisión y de vistas.
function Cartridge() {
  return CartridgeAsm().rotate([15, 0, 0]);
}

/* ------------------------------------------------------------------------ */
/* P4c — Tapa (cara superior hacia arriba)                                   */
/* ------------------------------------------------------------------------ */
function Lid() {
  const y0 = LID0, y1 = HT, fx = -69, fz = -41; // la ranura no toca la repisa izquierda de la tapa
  const dome = () => keep(Manifold.sphere(0.75, 20), [0, 1, 0], 0).scale([1, 0.8, 1]);
  let m = U(
    keep(B(-87.5, 87.5, y0, y1, -77.5, 40), [0, -1, -1], -(CH_IN - 0.3)), // frente biselado como el chaflán
    cylY(fx, fz, y1, y1 + 2, 18), // plato del embudo
    cylY(fx, fz, y1 + 2, y1 + 3.5, 17.5).subtract(cylY(fx, fz, y1 + 1, y1 + 4, 15.5)), // aro táctil
    B(fx - 1.5, fx + 1.5, y1, y1 + 1.5, -4, 34), // línea guía hacia el embudo
    keep(Manifold.sphere(2.2, 24), [0, 1, 0], 0).translate([0, y1, 32]), // punto de orientación (frente)
    brailleXY('moneda').map(([x, y]) => dome().translate([-64 + x, y1, -12 - y]))
  );
  m = m.subtract(U(
    B(fx - 15.5, fx + 15.5, y0 - 1, y1 + 5, fz - 1.75, fz + 1.75),
    [-60, 60].map((x) => cylY(x, -75, y0 - 1, y1 + 1, PASS))
  ));
  return m;
}

/* ------------------------------------------------------------------------ */
/* Piezas chicas (modeladas ya en el marco de impresión, Z hacia arriba)     */
/* ------------------------------------------------------------------------ */
// P3c — bisel de la ranura: cara frontal hacia arriba (braille arriba).
function BezelSlot() {
  let m = U(
    slab(rrect(92, 28, 3), 0, 4),
    B(-36, 36, -14, -12, 0, 13), // repisa: el billete se apoya y entra derecho
    brailleZ('billete', 0, 7, 4),
    [-40, 40].map((x) => U(
      B(-3.2, 3.2, -0.7, 0.7, 0, 1.2).rotate([0, 0, -51]).translate([x - 2, 5.5, 4]),
      B(-3.2, 3.2, -0.7, 0.7, 0, 1.2).rotate([0, 0, 51]).translate([x + 2, 5.5, 4])
    ))
  );
  const funnel = hull(B(-36, 36, -12, -8.5, -0.01, 0.01), B(-40, 40, -12, -4.5, 3.99, 4.2)); // embudo sin chaflán abajo
  return m.subtract(U(funnel, B(-36, 36, -12, -8.5, -1, 5), [-42, 42].map((x) => cylZ(x, -3, -1, 5, PASS))));
}

// P4d — bisel del lector de huella: cara visible hacia arriba.
function BezelFinger() {
  const ring = cylZ(0, 6, 2.2, 3.8, 17).subtract(cylZ(0, 6, 2, 4, 15)).intersect(B(-20, 20, -15, 6, 2, 4));
  return U(slab(rrect(66, 44, 7, 0, 1), 0, 2.2), ring, brailleZ('huella', 0, -14.5, 2.2)).subtract(U(
    slab(rrect(18, 23, 2, 0, 6), -1, 4),
    [-28, 28].map((x) => cylZ(x, 0, -1, 4, PASS))
  ));
}

// P3b — brazo de la cámara (se instala boca abajo sobre los dos postes).
function CameraArm() {
  return U(
    B(-70, -46, -7, 13, 0, 3), B(-46, -14, -20, 26, 0, 3), // queda 1 mm libre de la llanta
    B(-46, -44, -20, 26, 3, 11), B(-16, -14, -20, 26, 3, 11), // pinzas de la placa
    B(-44, -43, -20, 26, 10, 11), B(-17, -16, -20, 26, 10, 11)
  ).subtract(U([-66, -50].map((x) => cylZ(x, 3, -1, 4, PASS))));
}

// Abrazadera del motor TT (perfil en U invertida, se imprime acostada).
function MotorClamp() {
  return U(
    B(13, 16, 24.6, 49.4, -8, 8), B(16, 19, 24.6, 27.5, -8, 8), // pata izquierda con labio
    B(13, 41.6, 46.5, 49.4, -8, 8), // puente sobre el motor
    B(38.6, 41.6, 9.7, 49.4, -8, 8), B(35.6, 38.6, 24.6, 27.5, -8, 8), // pata derecha con labio
    B(38.6, 52, 9.7, 12.7, -8, 8) // pie atornillado
  ).subtract(U([-4.5, 4.5].map((z) => cylY(47, z, 9, 13.5, PASS))));
}

// Dos pisadores del servo (presionan sus orejas contra la mampara).
function ServoPads() {
  const pad = () => B(-5.5, 5.5, -6, 6, 0, 3).subtract(cylZ(0, -2.5, -1, 4, PASS));
  return U(pad().translate([-8, 0, 0]), pad().rotate([0, 0, 180]).translate([8, 0, 0]));
}

// Barra que prensa la bocina contra la rejilla del chaflán.
function SpeakerBar() {
  return B(-43, 43, -4, 4, 0, 3).subtract(U([-39.5, 39.5].map((x) => cylZ(x, 0, -1, 4, PASS))));
}

// Soporte de prueba: sostiene el cartucho a 7° sobre la mesa, igual que dentro
// de P4, para probar las monedas antes de imprimir los módulos grandes.
function RailTestStand() {
  const base = B(-88, 78, 0, 2, -62, -22);
  const posts = keep(U(B(-84, -76, 0, 40, -46, -36), B(66, 74, 0, 20, -46, -36)), [-TAN7, -1, 0], -(RAIL_C + 2));
  const stops = U(B(-84, -76, 0, 30, -36, -34), B(66, 74, 0, 14, -36, -34)); // topes para que no resbale al frente
  return U(base, posts, keep(stops, [-TAN7, -1, 0], -(RAIL_C + 2 + 6)));
}

/* ------------------------------------------------------------------------ */
/* Exportación                                                              */
/* ------------------------------------------------------------------------ */
const toPrint = (m) => m.rotate([90, 0, 0]); // ensamble (Y arriba) → impresora (Z arriba)
function onBed(m) {
  const b = m.boundingBox();
  return m.translate([-(b.min[0] + b.max[0]) / 2, -(b.min[1] + b.max[1]) / 2, -b.min[2]]);
}

function writeSTL(m, file) {
  const mesh = m.getMesh();
  const np = mesh.numProp;
  const vp = mesh.vertProperties;
  const tv = mesh.triVerts;
  const nt = tv.length / 3;
  const buf = Buffer.alloc(84 + nt * 50);
  buf.write('OmniDock - generado por generar_stl.mjs', 0, 'ascii');
  buf.writeUInt32LE(nt, 80);
  let o = 84;
  for (let i = 0; i < nt; i++) {
    const a = tv[3 * i] * np, b = tv[3 * i + 1] * np, c = tv[3 * i + 2] * np;
    const ux = vp[b] - vp[a], uy = vp[b + 1] - vp[a + 1], uz = vp[b + 2] - vp[a + 2];
    const wx = vp[c] - vp[a], wy = vp[c + 1] - vp[a + 1], wz = vp[c + 2] - vp[a + 2];
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    const l = Math.hypot(nx, ny, nz) || 1;
    for (const v of [nx / l, ny / l, nz / l]) { buf.writeFloatLE(v, o); o += 4; }
    for (const k of [a, b, c]) for (let j = 0; j < 3; j++) { buf.writeFloatLE(vp[k + j], o); o += 4; }
    buf.writeUInt16LE(0, o); o += 2;
  }
  fs.writeFileSync(file, buf);
}

function main() {
const PARTS = [
  ['01_P1_zocalo', () => toPrint(P1())],
  ['02_P2_boveda', () => toPrint(P2())],
  ['03_P2b_puerta', () => toPrint(Door())],
  ['04_P3_billetes', () => toPrint(P3())],
  ['05_P4_clasificador', () => toPrint(P4())],
  ['06_P4b_cartucho_riel_sensores', () => toPrint(CartridgeAsm({ sensores: true }))],
  ['07_P4c_tapa', () => toPrint(Lid())],
  ['P3c_bisel_ranura', () => BezelSlot()],
  ['P4d_bisel_huella', () => BezelFinger()],
  ['P3b_brazo_camara', () => CameraArm()],
  ['abrazadera_motor', () => MotorClamp()],
  ['pisadores_servo_x2', () => ServoPads()],
  ['barra_bocina', () => SpeakerBar()],
  ['09_soporte_prueba_riel', () => toPrint(RailTestStand())],
];

const BED = 210;
const report = [];
let total = 0;
const small = [];
for (const [name, make] of PARTS) {
  const m = onBed(make());
  const s = m.status();
  if (s !== 'NoError' && s !== 0 && s?.value !== 0) throw new Error(`${name}: ${JSON.stringify(s)}`);
  const b = m.boundingBox();
  const dims = [0, 1, 2].map((i) => b.max[i] - b.min[i]);
  const g = (m.volume() / 1000) * 1.24;
  total += g;
  if (dims[0] > BED || dims[1] > BED) throw new Error(`${name} no cabe en la cama`);
  const pieces = m.decompose().length; // una sola pieza sólida (o 2 en los archivos _x2)
  if (pieces !== (name.endsWith('_x2') ? 2 : 1)) throw new Error(`${name} salió en ${pieces} pedazos separados`);
  // las piezas chicas solo se escriben juntas en un archivo (08), no sueltas
  if (/^[0-9]/.test(name)) writeSTL(m, path.join(OUT, `${name}.stl`));
  else small.push(m);
  report.push(`${name.padEnd(24)} ${dims.map((d) => d.toFixed(1)).join(' × ').padEnd(22)} ${g.toFixed(0).padStart(4)} g`);
}

// Las piezas chicas también juntas en una sola cama (una sola impresión).
let x = 0, y = 0, rowH = 0;
const plate = [];
for (const m of small) {
  const b = m.boundingBox();
  const w = b.max[0] - b.min[0], h = b.max[1] - b.min[1];
  if (x + w > 190) { x = 0; y += rowH + 6; rowH = 0; }
  plate.push(m.translate([x - b.min[0], y - b.min[1], 0]));
  x += w + 6;
  rowH = Math.max(rowH, h);
}
writeSTL(onBed(U(plate)), path.join(OUT, '08_piezas_chicas_juntas.stl'));

console.log(report.join('\n'));
console.log(`TOTAL (sólido, sin contar relleno): ${total.toFixed(0)} g de PLA`);
}

const IS_MAIN = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (IS_MAIN) main();

export { Manifold, B, cylY, cylZ, cylX, U, keep, onCh, toPrint, P1, P2, Door, P3, P4, Cartridge, CartridgeAsm, RielMedidor, MED, Lid, BezelSlot, BezelFinger, CameraArm, MotorClamp, ServoPads, SpeakerBar, COINS, RAIL_C, TAN7, HT, LID0, CH_IN, CH_OUT, SPK_X, FP_X, TV, TW };
