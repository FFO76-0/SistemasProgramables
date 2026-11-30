/**
 * ===========================================================================
 * Proyecto: OmniDock - Alcancía Inteligente
 * Archivo:  hardware/carcasa3d/OmniDock3D.jsx  (versión 2: compacta)
 * Objetivo: Diagrama de bloques 3D de la carcasa modular impresa en FDM, con
 *           la ubicación de cada componente, los relieves táctiles para
 *           personas ciegas, las uniones con seguro y la secuencia de armado.
 * Stack:    React 18 + @react-three/fiber 8 + @react-three/drei 9 + three
 *
 * Convenciones
 *   - Todas las medidas están en milímetros. La escena usa 1 mm = 0.01 u.
 *   - Ejes: X = ancho (izquierda −, derecha +), Y = altura desde el piso,
 *           Z = fondo (frente +, parte trasera −). Origen: centro de la base.
 *   - 4 módulos apilables (P1…P4) + 9 piezas de servicio.
 *
 * Uso en un proyecto Vite:
 *   npm i react@18 react-dom@18 three @react-three/fiber@8 @react-three/drei@9
 *   import OmniDockViewer from './OmniDock3D.jsx'
 * ===========================================================================
 */
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Edges, Html, Grid, Line } from '@react-three/drei';
import * as THREE from 'three';
import './OmniDock3D.css';

/* ------------------------------------------------------------------------ */
/* 1. Dimensiones maestras (mm)                                              */
/* ------------------------------------------------------------------------ */
const DEG = Math.PI / 180;
const W = 180; // ancho exterior
const D = 160; // fondo exterior
const Y2 = 34; // P1 zócalo electrónico: 0 → 34
const Y3 = 126; // P2 bóveda: 34 → 126
const Y4 = 198; // P3 módulo de billetes: 126 → 198
const YT = 256; // P4 clasificador + tapa: 198 → 256 (coordenadas propias de P3/P4)

// Versión económica: la bóveda baja de 92 a 70 mm. P3 y P4 se dibujan con sus
// coordenadas de siempre y se desplazan DY hacia abajo.
const VAULT_TOP = 104; // P2 bóveda: 34 → 104
const DY = VAULT_TOP - Y3; // −22 mm
const H_TOTAL = YT + DY; // 234 mm
const MID = H_TOTAL / 200; // centro vertical del ensamble en unidades de escena
// Grosores en múltiplos de la línea de 0.45 mm (boquilla 0.4):
const TW1 = 1.8; // pared del zócalo (4 líneas)
const TV = 2.7; // pared y piso de la bóveda, y piso de P3 (6 líneas)
const TW = 2.2; // pared de P3 y P4 (5 líneas)
const SILL = 15; // umbral de la puerta: el dinero suelto no se sale
const DOOR_H = 51.7;
const DOOR_Y = Y2 + TV + SILL + 0.5 + DOOR_H / 2;
const SERVO_Y = 79.3; // eje del servo y altura del gancho de la puerta

// Filamento (PLA, gramos) medido en los STL de hardware/carcasa3d/stl, como si
// salieran 100 % sólidos; el laminador dará algo menos.
const PRINT_PARTS = [
  { name: 'P1 Zócalo (marco para 2 protoboards)', g: 88 },
  { name: 'P2 Bóveda', g: 242 },
  { name: 'P2b Puerta', g: 31 },
  { name: 'P3 Módulo de billetes', g: 315 },
  { name: 'P4 Clasificador', g: 165 },
  { name: 'P4c Tapa', g: 69 },
  { name: 'P4b Cartucho del riel', g: 12 },
  { name: 'Piezas chicas (biseles, brazo, abrazaderas)', g: 37 },
];
const PRINT_TOTAL = PRINT_PARTS.reduce((s, p) => s + p.g, 0);
const PRINT_PREV = 1560; // versión anterior, misma estimación

// Riel de monedas: la moneda rueda de canto recargada en una placa inclinada.
const SLOPE = 7 * DEG;
const LEAN = 15 * DEG;
const RAIL_X0 = -86;
const RAIL_X1 = 86;
const RAIL_Y0 = Y4 + 3 + (RAIL_X1 - RAIL_X0) * Math.tan(SLOPE);
const railY = (x) => RAIL_Y0 - (x - RAIL_X0) * Math.tan(SLOPE);
const FUNNEL_X = -72; // embudo de entrada (sobre la curva en J)
const RAIL_Z = -41;

// Tornillería: TODO el ensamble usa un solo tornillo, M3 × 10 ISO 7380, que
// entra en un inserto roscado M3 de latón. Cantidades por lugar:
const SCREW_BOM = [
  { where: 'Zócalo ↔ bóveda (desde dentro de la bóveda)', n: 4 },
  { where: 'Bóveda ↔ módulo de billetes (desde dentro de la bóveda)', n: 4 },
  { where: 'Módulo de billetes ↔ clasificador (desde dentro de P4)', n: 4 },
  { where: 'Tapa (atrás)', n: 2 },
  { where: 'Puente H L298N', n: 4 },
  { where: 'Sensores FC-51 (uno por sensor)', n: 5 },
  { where: 'Abrazadera del motor TT', n: 2 },
  { where: 'Pisadores del servo MG90S', n: 2 },
  { where: 'Brazo de la cámara', n: 2 },
  { where: 'Bisel del AS608 (desde fuera)', n: 2 },
  { where: 'Barra que sujeta la bocina', n: 2 },
  { where: 'Bisel de la ranura de billetes', n: 2 },
];
const SCREW_TOTAL = SCREW_BOM.reduce((s, r) => s + r.n, 0);

// Bocina en caja (tipo CQRobot 3 W 8 Ω): brida 70 × 31 mm, 16 mm de espesor total.
const SPK = { L: 70, W: 31, T: 16, flange: 2, grilleW: 64, grilleH: 28, x: -44 };

// Lector AS608 (medidas del vendedor: 48 × 20 × 23.5 mm, 20 g). La ventana
// está en una cara inclinada: el cuerpo va horizontal y esa cara queda a ras
// del chaflán de 45°. Posición: ver el cálculo junto al montaje en ModuleP4.
const FP = { L: 48, W: 20, H: 23.5, slopeRun: 18, slopeRise: 18, x: 48 };
// Plano exterior del chaflán: z + y = 296. Cara del prisma 0.9 mm hacia dentro.
const FP_Z0 = 16.2;
const FP_Y0 = 296 - 0.9 * Math.SQRT2 - FP_Z0 - (FP.L - FP.slopeRun + FP.H);

// Monedas MXN. h = alto de ventana (cae en la primera ventana más alta que
// su diámetro). len = largo de ventana (diámetro + ~5 mm). x = centro de la
// ventana. cup = centro del ducto y del vaso del cajón.
const COINS = [
  { id: 'ir_m1', valor: 1, d: 21.0, h: 22.0, len: 26, x: -46, cup: -51, gpio: 13 },
  { id: 'ir_m2', valor: 2, d: 23.0, h: 24.2, len: 28, x: -16, cup: -17, gpio: 14 },
  { id: 'ir_m5', valor: 5, d: 25.5, h: 26.7, len: 31, x: 17, cup: 17, gpio: 26 },
  { id: 'ir_m10', valor: 10, d: 28.0, h: 30.0, len: 33, x: 51, cup: 51, gpio: 33 },
];

/* ------------------------------------------------------------------------ */
/* 2. Catálogo                                                               */
/* ------------------------------------------------------------------------ */
const SYS = {
  accesible: { name: 'Accesibilidad táctil', color: '#D6409F' },
  control: { name: 'Electrónica de control', color: '#3D7BEA' },
  billetes: { name: 'Sistema de billetes', color: '#E8862A' },
  monedas: { name: 'Clasificador de monedas', color: '#14A07F' },
  seguridad: { name: 'Seguridad de la bóveda', color: '#DE4A5E' },
  audio: { name: 'Interfaz de audio', color: '#8F5BDB' },
  uniones: { name: 'Uniones y seguros', color: '#C9A227' },
  estructura: { name: 'Estructura impresa', color: '#8E99A3' },
};
const LEGEND_ORDER = ['accesible', 'control', 'billetes', 'monedas', 'seguridad', 'audio', 'uniones', 'estructura'];

const MODULES = [
  { id: 'P1', name: 'Zócalo electrónico', h: Y2, note: 'Piso en marco con 2 travesaños. Atrás queda abierto para ventilar y llegar al jack y al USB.' },
  { id: 'P2', name: 'Bóveda', h: VAULT_TOP - Y2, note: 'Pared de 2.7 mm, sin cajón: el dinero cae al piso y un umbral de 15 mm lo detiene al abrir.' },
  { id: 'P3', name: 'Módulo de billetes', h: Y4 - Y3, note: 'Ranura con repisa táctil, llanta, cámara, L298N y sensores de los ductos.' },
  { id: 'P4', name: 'Clasificador y cubierta', h: YT - Y4, note: 'Cartucho del riel, chaflán con AS608 y altavoz, tapa deslizable.' },
];

const MOD_NAMES = {
  P1: 'Zócalo electrónico',
  P2: 'Bóveda',
  P2b: 'Puerta frontal',
  P3: 'Módulo de billetes',
  P3b: 'Soporte de cámara',
  P3c: 'Bisel de ranura',
  P4: 'Clasificador y cubierta',
  P4b: 'Cartucho del riel',
  P4c: 'Tapa superior',
  P4d: 'Bisel del AS608',
  P4e: 'Rejilla acústica',
  'P1–P4': 'Entre módulos',
  'P2–P4': 'Columna trasera',
  'P2b–P4c': 'Caras exteriores',
};

const PARTS = {
  // Accesibilidad
  braille: { sys: 'accesible', mod: 'P2b–P4c', name: 'Rótulos en braille', dims: 'Punto Ø 1.5 × 0.6 mm · celda 2.5 mm · paso 6.2 mm', note: 'MONEDA en la tapa, BILLETE sobre la ranura y HUELLA bajo el lector. Se imprimen con la cara de lectura hacia arriba para que los puntos salgan redondos.' },
  tactil: { sys: 'accesible', mod: 'P2b–P4c', name: 'Relieves táctiles', dims: 'Relieve de 1.2 a 1.6 mm', note: 'Cada entrada tiene su forma: aro para monedas, repisa y flechas para billetes, cuna en U para la huella y tres barras en la puerta. Una línea en relieve lleva la mano del borde frontal al embudo, y un punto marca el frente.' },
  // Electrónica
  placa: { sys: 'control', mod: 'P1', name: 'Dos protoboards 830 puntos', dims: '2 × (165 × 55 × 9.5 mm) juntas', note: 'Van a lo ancho dentro de un marco bajo del zócalo, pegadas con su propia cinta: no llevan tornillos. Quedan ~20 mm libres arriba: usa cables cortos y planos.' },
  esp32: { sys: 'control', mod: 'P1', name: 'ESP32 DevKit V1', dims: '51.5 × 28.3 × 13 mm', pins: 'VIN ← 5 V · 3V3 → FC-51 y AS608', note: 'Sobre tiras hembra. El USB se alcanza por la parte trasera abierta del zócalo.' },
  mb102: { sys: 'control', mod: 'P1', name: 'Fuente MB102', dims: '53 × 35 × 11 mm', pins: 'Jumpers en 5 V · eliminador 9 V 2 A', note: 'En el extremo izquierdo de la protoboard de atrás; el jack sale por una ranura de la pared izquierda del zócalo.' },
  dfplayer: { sys: 'control', mod: 'P1', name: 'DFPlayer Mini', dims: '20.4 × 20.4 × 9 mm', pins: 'TX → GPIO 25 · RX ← GPIO 27 (1 kΩ)', note: 'La microSD se cambia por la parte trasera abierta del zócalo.' },
  conectores: { sys: 'control', mod: 'P1', name: 'Conectores JST-XH', dims: 'Tira de 32 × 8 mm', note: 'Cada mazo de cables (rampa, billetes, puerta, huella, audio) llega a su propio conector con seguro. Para desarmar se desconecta un mazo, no 20 Dupont.' },
  // Billetes
  cam: { sys: 'billetes', mod: 'P3', name: 'ESP32-CAM S3', dims: '≈ 46 × 28 × 6 mm + lente', pins: '5 V del riel · MQTT omnidock/cam/frame', note: 'Va junto a la llanta, a ~47 mm del billete e inclinada 10° hacia el centro. Entra en una ranura del soporte y una pinza la sujeta.' },
  soporte_cam: { sys: 'billetes', mod: 'P3b', name: 'Soporte de cámara', dims: '72 × 44 × 3 mm + cartela', note: 'Voladizo desde la pared izquierda: deja libre todo el paso del billete. Ranuras de ±5 mm para enfocar.' },
  ir_billete: { sys: 'billetes', mod: 'P3', name: 'FC-51 de la ranura', dims: '31 × 14 × 7 mm', pins: 'OUT → GPIO 32 · VCC 3V3', note: 'Apunta hacia abajo a 6 mm de la plataforma, sobre un orificio pasante para que el fondo vacío no refleje.' },
  l298n: { sys: 'billetes', mod: 'P3', name: 'Puente H L298N', dims: '43 × 43 × 27 mm', pins: 'IN1 → 18 · IN2 → 19 · ENA → 21 (PWM)', note: 'Sobre 4 postes de 5 mm con inserto, fijo con 4 tornillos M3 × 10 por sus propios agujeros. Rejilla de ventilación en la pared derecha.' },
  motor: { sys: 'billetes', mod: 'P3', name: 'Motorreductor TT 1:48', dims: '70 × 22.5 × 18.8 mm', pins: 'OUT1 / OUT2 del L298N', note: 'En un soporte basculante con pivote trasero, sujeto con una abrazadera y 2 tornillos M3 × 10; el pivote es otro M3 × 10.' },
  llanta: { sys: 'billetes', mod: 'P3', name: 'Llanta de goma Ø65', dims: 'Ø 65 × 26 mm', note: 'Entra de 1 a 1.5 mm en la plataforma. Arrastra el billete hacia la bóveda o lo devuelve en reversa.' },
  resorte: { sys: 'billetes', mod: 'P3', name: 'Resorte de tensión', dims: 'Ø 4 × 21 mm', note: 'Precarga la llanta contra el billete. Se engancha en un ancla impresa del piso.' },
  ranura: { sys: 'billetes', mod: 'P3c', name: 'Bisel de la ranura', dims: '92 × 28 × 7 mm · ranura 72 × 3.5', note: 'Entra a presión desde fuera y lo trancan dos ganchos por dentro. Lleva la repisa táctil, las flechas y el braille.' },
  plataforma: { sys: 'billetes', mod: 'P3', name: 'Plataforma y deflector', dims: '80 × 99 mm · guías a 70 mm', note: 'Billetes familia G de 65 mm de alto. El deflector a 60° baja el billete aceptado al cajón.' },
  // Monedas
  riel: { sys: 'monedas', mod: 'P4b', name: 'Cartucho del riel', dims: '174 mm · pendiente 7° · placa a 15°', note: 'Riel, placa de ventanas, curva de entrada y bolsillo de rebose en una sola pieza. Se saca hacia arriba al deslizar la tapa: un atasco se resuelve sin herramientas.' },
  entrada_j: { sys: 'monedas', mod: 'P4b', name: 'Curva de entrada en J', dims: 'Radio 10 mm · garganta 33 × 6 mm', note: 'La moneda cae de canto por la garganta y la curva convierte la caída en rodada lenta. Ya no rebota al llegar al riel.' },
  dinteles: { sys: 'monedas', mod: 'P4b', name: 'Dinteles intercambiables', dims: '4 piezas de 30 × 3 × 3 mm', note: 'El borde superior de cada ventana es una pieza de clic. Imprime juegos de −0.4 a +0.4 mm y calibra sin reimprimir el riel.' },
  ir_m1: { sys: 'monedas', mod: 'P3', name: 'FC-51 · moneda $1', dims: 'Ventana 22.0 × 26 mm · moneda Ø 21.0', pins: 'OUT → GPIO 13', note: 'Un tornillo M3 × 10 por el agujero del propio sensor. Mira por una ventana de 12 × 7 mm del ducto 1.' },
  ir_m2: { sys: 'monedas', mod: 'P3', name: 'FC-51 · moneda $2', dims: 'Ventana 24.2 × 28 mm · moneda Ø 23.0', pins: 'OUT → GPIO 14', note: 'Un tornillo M3 × 10 por el agujero del propio sensor. Mira por una ventana de 12 × 7 mm del ducto 2.' },
  ir_m5: { sys: 'monedas', mod: 'P3', name: 'FC-51 · moneda $5', dims: 'Ventana 26.7 × 31 mm · moneda Ø 25.5', pins: 'OUT → GPIO 26', note: 'Un tornillo M3 × 10 por el agujero del propio sensor. Mira por una ventana de 12 × 7 mm del ducto 3.' },
  ir_m10: { sys: 'monedas', mod: 'P3', name: 'FC-51 · moneda $10', dims: 'Ventana 30.0 × 33 mm · moneda Ø 28.0', pins: 'OUT → GPIO 33', note: 'Un tornillo M3 × 10 por el agujero del propio sensor. Mira por una ventana de 12 × 7 mm del ducto 4.' },
  ductos: { sys: 'monedas', mod: 'P3', name: 'Ducto de caída', dims: '136 × 31 mm · 4 divisiones de 30 mm', note: 'Un solo ducto contra la pared trasera: solo lleva divisiones arriba, donde están los sensores. Abajo las monedas caen juntas a la bóveda. Imprímelo en PLA negro.' },
  embudo: { sys: 'monedas', mod: 'P4c', name: 'Embudo de entrada', dims: 'Ø 36 mm · ranura 31 × 3.5', note: 'Plato circular en la tapa. La ranura orienta la moneda de canto antes de la garganta.' },
  // Seguridad
  as608: { sys: 'seguridad', mod: 'P4d', name: 'Lector de huella AS608', dims: '48 × 20 × 23.5 mm · prisma inclinado', pins: 'TX → GPIO 5 · RX ← GPIO 4 · 3V3', note: 'La ventana ya viene en una cara inclinada: el cuerpo va horizontal en una cuna y solo el prisma asoma a ras del chaflán de 45°. Dos brazos de clic entran en las ranuras laterales del módulo, sin tornillos.' },
  servo: { sys: 'seguridad', mod: 'P2', name: 'Servo MG90S + brazo', dims: '22.8 × 12.2 × 28.5 mm', pins: 'Señal → GPIO 2 · 5 V', note: 'A 0° el brazo queda detrás del gancho de la puerta; a 90° lo libera. Abrazadera con 2 tornillos.' },
  reed: { sys: 'seguridad', mod: 'P2', name: 'MC-38 (reed + imán)', dims: '28 × 15 × 10 mm cada pieza', pins: 'GPIO 15 (PULL_UP) · GND', note: 'Reed escondido en el piso de la bóveda, detrás del umbral; imán en la parte de abajo de la puerta, a ~7 mm.' },
  puerta: { sys: 'seguridad', mod: 'P2b', name: 'Puerta frontal', dims: '139 × 52 × 3 mm', note: 'Bisagra izquierda y gancho en L a la derecha. Un resorte la empuja al liberarse.' },
  // Audio
  altavoz: { sys: 'audio', mod: 'P4', name: 'Bocina en caja 3 W 8 Ω', dims: '70 × 31 × 16 mm · brida con 4 agujeros', pins: 'SPK_1 / SPK_2 del DFPlayer', note: 'Ya trae su propia caja acústica, así que no necesita cámara. Va horizontal detrás de la rejilla: 4 postes de presión entran en los agujeros de la brida, con un empaque de fieltro de 1 mm para que no vibre.' },
  rejilla: { sys: 'audio', mod: 'P4e', name: 'Rejilla acústica', dims: '64 × 28 mm · hexágonos de 3.3 mm', note: 'Rectangular, del tamaño de la bocina. Unos 40 % de área abierta frente al cono. Entra a presión desde fuera.' },
  // Uniones
  pines: { sys: 'uniones', mod: 'P1–P4', name: 'Pines de alineación', dims: 'Cónicos Ø 4 y Ø 6 mm × 5 mm', note: 'Cada unión tiene un pin delgado y uno grueso: el módulo solo entra en una posición y no se puede armar al revés.' },
  tornillos: { sys: 'uniones', mod: 'P1–P4', name: `Tornillos M3 × 10 (${SCREW_TOTAL})`, dims: 'ISO 7380 cabeza de botón · llave Allen de 2 mm', note: 'Es el único tornillo de toda la carcasa. Los que unen P1, P2 y P3 entran desde dentro de la bóveda: sin abrir la puerta no hay ninguno a la vista.' },
  insertos: { sys: 'uniones', mod: 'P1–P4', name: `Insertos roscados M3 (${SCREW_TOTAL})`, dims: 'M3 · 5.7 mm de largo · Ø ext. 4.6 · agujero Ø 4.0 × 7', note: 'Opcionales. Sin ellos, el tornillo se rosca directo en un agujero de Ø 2.6 mm (aguanta unos 5 desarmes). Con ellos (cautín a 220–230 °C, agujero de Ø 4.0 × 7 mm) aguanta cientos.' },
  broches: { sys: 'uniones', mod: 'P1–P4', name: 'Broches elásticos P3 ↔ P4', dims: '4 broches · gancho de 1.2 mm', note: 'P4 baja sobre P3 y los 4 broches cierran solos con un clic. Además, 4 tornillos M3 × 10 entran desde dentro de P4 (con la tapa y el cartucho fuera).' },
  cola_milano: { sys: 'uniones', mod: 'P1–P4', name: 'Colas de milano', dims: 'Ángulo de 60° · holgura 0.3 mm', note: 'Guían la tapa. Solo se mueve en una dirección: no se cae al levantar la alcancía.' },
  clics: { sys: 'uniones', mod: 'P1–P4', name: 'Retenes de clic', dims: 'Lengüeta de 1.6 mm · resalte de 0.8 mm', note: 'Topes elásticos en el cartucho del riel, la tapa y los biseles. Se sienten y se oyen al quedar en su lugar.' },
  pasador: { sys: 'uniones', mod: 'P2b', name: 'Tornillo de la bisagra', dims: 'M3 × 50 DIN 912', note: 'Entra desde arriba por los tres nudillos y rosca en el de abajo. La cabeza queda hundida y una pestaña de P3 la tapa: con la alcancía armada no se puede quitar desde fuera.' },
  // Estructura
  ducto_cables: { sys: 'estructura', mod: 'P2–P4', name: 'Ducto de cables', dims: '14 × 14 mm', note: 'Tubo cerrado en la esquina trasera derecha con pinzas para los mazos.' },
};

/* Secuencia de armado: cada paso muestra lo que entra y deja translúcido lo ya armado. */
const STEPS = [
  { n: 1, title: 'Electrónica en el zócalo', text: 'Pega las dos protoboards dentro del marco del zócalo, encaja ESP32, MB102 y DFPlayer y conecta los mazos JST. El jack de la MB102 sale por la pared izquierda.' },
  { n: 2, title: 'Bóveda sobre el zócalo', text: 'Los pines solo entran en una posición. Atornilla 4 M3 desde dentro de la bóveda hacia los insertos del zócalo.' },
  { n: 3, title: 'Servo y puerta', text: 'Fija el servo con su abrazadera y monta la puerta con el tornillo M3 × 50 de la bisagra.' },
  { n: 4, title: 'Módulo de billetes', text: 'Mete el reed en su bolsillo y el bisel de la ranura desde fuera hasta que los ganchos traben. Baja el módulo sobre la bóveda y atorníllalo desde dentro con la puerta abierta.' },
  { n: 5, title: 'Clasificador', text: 'Coloca el AS608 y la rejilla a presión, mete el cartucho del riel hasta el clic y baja el módulo: los 4 broches cierran solos.' },
  { n: 6, title: 'Tapa', text: 'Desliza la tapa por su cola de milano de atrás hacia adelante hasta que el seguro haga clic.' },
];

/* ------------------------------------------------------------------------ */
/* 3. Tema de la escena                                                      */
/* ------------------------------------------------------------------------ */
const HILITE = '#FFC531';
const SCENE = {
  light: { shell: '#AEBBC4', shellEdge: '#4C5963', hole: '#1A2126', grid1: '#C2CAC7', grid2: '#97A39F', dim: '#34404A' },
  dark: { shell: '#61707C', shellEdge: '#A7B4BD', hole: '#040607', grid1: '#20282D', grid2: '#36434A', dim: '#B9C4CB' },
};

function edgeColor(hex, dark) {
  const c = new THREE.Color(hex);
  return dark ? c.lerp(new THREE.Color('#ffffff'), 0.35) : c.multiplyScalar(0.55);
}

function readDark() {
  const t = document.documentElement.getAttribute('data-theme');
  if (t === 'dark') return true;
  if (t === 'light') return false;
  return window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)').matches : false;
}

function useDarkMode() {
  const [dark, setDark] = useState(readDark);
  useEffect(() => {
    const update = () => setDark(readDark());
    const mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
    mq?.addEventListener?.('change', update);
    const mo = new MutationObserver(update);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => {
      mq?.removeEventListener?.('change', update);
      mo.disconnect();
    };
  }, []);
  return dark;
}

function useReducedMotion() {
  const [reduced, setReduced] = useState(() => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const on = () => setReduced(mq.matches);
    mq?.addEventListener?.('change', on);
    return () => mq?.removeEventListener?.('change', on);
  }, []);
  return reduced;
}

/* ------------------------------------------------------------------------ */
/* 4. Geometrías especiales                                                  */
/* ------------------------------------------------------------------------ */
function roundedRect(path, w, h, r, cx = 0, cy = 0) {
  const x = cx - w / 2;
  const y = cy - h / 2;
  path.moveTo(x + r, y);
  path.lineTo(x + w - r, y);
  path.quadraticCurveTo(x + w, y, x + w, y + r);
  path.lineTo(x + w, y + h - r);
  path.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  path.lineTo(x + r, y + h);
  path.quadraticCurveTo(x, y + h, x, y + h - r);
  path.lineTo(x, y + r);
  path.quadraticCurveTo(x, y, x + r, y);
  return path;
}

function plateWithHole(outer, hole, depth) {
  const shape = roundedRect(new THREE.Shape(), ...outer);
  shape.holes.push(roundedRect(new THREE.Path(), ...hole));
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 6 });
}

function discWithSlot(r, slotW, slotH, depth) {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, r, 0, Math.PI * 2, false);
  shape.holes.push(roundedRect(new THREE.Path(), slotW, slotH, 1));
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 32 });
}

// Rejilla rectangular para la bocina en caja de 70 × 31 mm: hexágonos de
// 3.3 mm entre caras con paso de 4.4 mm (alma de 1.5 mm).
function grilleGeometry() {
  const shape = roundedRect(new THREE.Shape(), SPK.grilleW, SPK.grilleH, 4);
  const pitch = 4.4;
  const r = 1.65;
  for (let row = -4; row <= 4; row++) {
    for (let col = -9; col <= 9; col++) {
      const x = col * pitch + (row % 2 ? pitch / 2 : 0);
      const y = row * pitch * 0.866;
      if (Math.abs(x) > SPK.grilleW / 2 - 6 || Math.abs(y) > SPK.grilleH / 2 - 4.5) continue;
      const hex = new THREE.Path();
      for (let i = 0; i < 6; i++) {
        const a = Math.PI / 6 + (i * Math.PI) / 3;
        if (i === 0) hex.moveTo(x + r * Math.cos(a), y + r * Math.sin(a));
        else hex.lineTo(x + r * Math.cos(a), y + r * Math.sin(a));
      }
      hex.closePath();
      shape.holes.push(hex);
    }
  }
  return new THREE.ExtrudeGeometry(shape, { depth: 1.6, bevelEnabled: false, curveSegments: 32 });
}

// AS608 visto de lado (u = largo hacia el frente, v = alto): cuerpo de
// 48 × 23.5 mm con la cara del prisma inclinada 45° en el extremo frontal.
// Si tu módulo tiene otro ángulo, ajusta FP.slopeRun / FP.slopeRise.
function as608Geometry() {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(FP.L, 0);
  s.lineTo(FP.L, FP.H - FP.slopeRise);
  s.lineTo(FP.L - FP.slopeRun, FP.H);
  s.lineTo(0, FP.H);
  s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: FP.W, bevelEnabled: false });
}

// Perfil lateral de P4 (plano Z-Y) con chaflán frontal de 40 mm a 45°.
function sideProfileGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-80, Y4);
  s.lineTo(80, Y4);
  s.lineTo(80, YT - 40);
  s.lineTo(43, YT - 3);
  s.lineTo(-80, YT - 3);
  s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: TW, bevelEnabled: false });
}

/* Braille (alfabeto básico, igual en español para estas letras). */
const BRAILLE = { a: [1], b: [1, 2], d: [1, 4, 5], e: [1, 5], h: [1, 2, 5], i: [2, 4], l: [1, 2, 3], m: [1, 3, 4], n: [1, 3, 4, 5], o: [1, 3, 5], t: [2, 3, 4, 5], u: [1, 3, 6] };
const CELL = 6.2;
const DOT = 2.5;
function brailleDots(text) {
  const word = text.toLowerCase();
  const width = (word.length - 1) * CELL + DOT;
  const out = [];
  [...word].forEach((ch, i) => {
    (BRAILLE[ch] || []).forEach((d) => {
      const col = d > 3 ? 1 : 0;
      const row = (d - 1) % 3;
      out.push([i * CELL + col * DOT - width / 2, DOT - row * DOT]);
    });
  });
  return { dots: out, width };
}

/* ------------------------------------------------------------------------ */
/* 5. Primitivas de escena                                                   */
/* ------------------------------------------------------------------------ */
const Ctx = createContext(null);
const StepCtx = createContext({ fade: 1 });
const noRay = () => null;

function Shell({ args, geometry, position, rotation, tone = 1 }) {
  const { theme, shellOpacity } = useContext(Ctx);
  const { fade } = useContext(StepCtx);
  const op = Math.min(0.9, shellOpacity * tone * (fade < 1 ? 0.6 : 1));
  return (
    <mesh position={position} rotation={rotation} geometry={geometry} raycast={noRay} renderOrder={2}>
      {args && <boxGeometry args={args} />}
      <meshStandardMaterial color={theme.shell} transparent opacity={op} depthWrite={false} roughness={0.85} side={THREE.DoubleSide} />
      <Edges threshold={20} color={theme.shellEdge} transparent opacity={(0.3 + Math.min(0.6, op * 2.4)) * (fade < 1 ? 0.5 : 1)} />
    </mesh>
  );
}

function Hole({ args, position, rotation, shape = 'box' }) {
  const { theme } = useContext(Ctx);
  return (
    <mesh position={position} rotation={rotation} raycast={noRay}>
      {shape === 'box' ? <boxGeometry args={args} /> : <cylinderGeometry args={args} />}
      <meshBasicMaterial color={theme.hole} />
    </mesh>
  );
}

// Componente seleccionable. Varias mallas pueden compartir el mismo id.
function Part({ id, shape = 'box', args, geometry, position, rotation, color, opacity = 1, tag = false, tagAt, edges = true }) {
  const { sel, hover, setSel, setHover, dark, showTags } = useContext(Ctx);
  const { fade } = useContext(StepCtx);
  const meta = PARTS[id];
  const base = color ?? SYS[meta.sys].color;
  const active = sel === id || hover === id;
  const dimmed = sel != null && sel !== id;
  const edge = useMemo(() => edgeColor(base, dark), [base, dark]);
  const op = (dimmed ? 0.3 : 1) * opacity * fade;
  const labelAt = tagAt ?? [0, (args && shape === 'box' ? args[1] / 2 : 10) + 7, 0];
  return (
    <mesh
      position={position}
      rotation={rotation}
      geometry={geometry}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHover(id);
      }}
      onPointerOut={() => setHover((h) => (h === id ? null : h))}
      onClick={(e) => {
        e.stopPropagation();
        setSel(id);
      }}
    >
      {shape === 'box' && <boxGeometry args={args} />}
      {shape === 'cyl' && <cylinderGeometry args={args} />}
      {shape === 'cone' && <coneGeometry args={args} />}
      {shape === 'torus' && <torusGeometry args={args} />}
      {shape === 'dome' && <sphereGeometry args={[args[0], 14, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />}
      <meshStandardMaterial
        color={base}
        emissive={active ? HILITE : base}
        emissiveIntensity={active ? 0.45 : 0.05}
        roughness={0.6}
        metalness={0.05}
        transparent={op < 1}
        opacity={op}
        depthWrite={op >= 1}
      />
      {edges && <Edges threshold={20} color={active ? HILITE : edge} lineWidth={active ? 2 : 1} transparent opacity={(dimmed ? 0.3 : 0.9) * fade} />}
      {tag && showTags && (
        <Html position={labelAt} center zIndexRange={[20, 0]} wrapperClass="odk-html">
          <span className="odk-tag" style={{ '--sw': SYS[meta.sys].color }}>{meta.name}</span>
        </Html>
      )}
    </mesh>
  );
}

// Rótulo braille en un marco local: celdas hacia +X, renglones hacia −Y, puntos hacia +Z.
function Braille({ text, position, rotation, tag = false }) {
  const { dots, width } = useMemo(() => brailleDots(text), [text]);
  return (
    <group position={position} rotation={rotation}>
      <Part id="braille" args={[width + 6, 11, 0.6]} position={[0, 0, 0.3]} opacity={0.55} tag={tag} tagAt={[0, 10, 2]} />
      {dots.map(([x, y], i) => (
        <Part key={i} id="braille" shape="dome" args={[0.75]} position={[x, y, 0.6]} rotation={[Math.PI / 2, 0, 0]} edges={false} />
      ))}
    </group>
  );
}

// Tornillo M3 × 10 con su inserto. La cabeza queda en `position` y la caña
// apunta hacia −Y local; `rotation` la orienta (ver las constantes de abajo).
const TO_UP = [Math.PI, 0, 0];
const TO_FRONT = [-Math.PI / 2, 0, 0];
const TO_BACK = [Math.PI / 2, 0, 0];
const TO_LEFT = [0, 0, -Math.PI / 2];
function Screw({ position, rotation, tag = false }) {
  return (
    <group position={position} rotation={rotation}>
      <Part id="tornillos" shape="cyl" args={[2.85, 2.85, 1.65, 16]} position={[0, 0.825, 0]} color="#A9B3BC" tag={tag} tagAt={[0, 8, 0]} />
      <Part id="tornillos" shape="cyl" args={[1.5, 1.5, 10, 10]} position={[0, -5, 0]} color="#A9B3BC" edges={false} />
      <Part id="insertos" shape="cyl" args={[2.3, 2.3, 5.7, 12]} position={[0, -7.15, 0]} edges={false} />
    </group>
  );
}

function ModuleTag({ id, name, y }) {
  return (
    <Html position={[-108, y, 82]} center zIndexRange={[20, 0]} wrapperClass="odk-html">
      <span className="odk-mtag">
        <b>{id}</b>
        {name}
      </span>
    </Html>
  );
}

function Dim({ a, b, cap, label }) {
  const { theme } = useContext(Ctx);
  const mid = a.map((v, i) => (v + b[i]) / 2);
  const capA = [a.map((v, i) => v - cap[i]), a.map((v, i) => v + cap[i])];
  const capB = [b.map((v, i) => v - cap[i]), b.map((v, i) => v + cap[i])];
  return (
    <group>
      <Line points={[a, b]} color={theme.dim} lineWidth={1} />
      <Line points={capA} color={theme.dim} lineWidth={1} />
      <Line points={capB} color={theme.dim} lineWidth={1} />
      <Html position={mid} center zIndexRange={[20, 0]} wrapperClass="odk-html">
        <span className="odk-dim">{label}</span>
      </Html>
    </group>
  );
}

// Grupo de un paso de armado: se oculta si aún no toca, se aclara si ya se armó
// y entra animado desde `from` cuando es el paso actual.
function StepGroup({ n, from = [0, 70, 0], children }) {
  const { step } = useContext(Ctx);
  const reduced = useReducedMotion();
  const ref = useRef();
  const prev = useRef(step);
  useLayoutEffect(() => {
    if (step === n && prev.current !== n && ref.current && !reduced) ref.current.position.set(...from);
    prev.current = step;
  }, [step]); // eslint-disable-line react-hooks/exhaustive-deps
  useFrame((_, dt) => {
    if (ref.current) ref.current.position.multiplyScalar(Math.exp(-dt * 5));
  });
  const fade = step > 0 && n < step ? 0.35 : 1;
  const value = useMemo(() => ({ fade }), [fade]);
  if (step > 0 && n > step) return null;
  return (
    <StepCtx.Provider value={value}>
      <group ref={ref}>{children}</group>
    </StepCtx.Provider>
  );
}

/* ------------------------------------------------------------------------ */
/* 6. Módulos                                                                */
/* ------------------------------------------------------------------------ */

// P1 — Zócalo económico: piso en marco con 2 travesaños, paredes de 1.8 mm,
// parte trasera abierta (ventila y deja el jack a la mano). Sin bandeja.
function ModuleP1() {
  const t = TW1;
  return (
    <StepGroup n={1}>
      <ModuleTag id="P1" name="Zócalo electrónico" y={17} />
      {/* marco perimetral de 12 mm + travesaños bajo las protoboards */}
      <Shell args={[W, 2, 12]} position={[0, 1, 74]} />
      <Shell args={[W, 2, 12]} position={[0, 1, -74]} />
      <Shell args={[12, 2, 136]} position={[-84, 1, 0]} />
      <Shell args={[12, 2, 136]} position={[84, 1, 0]} />
      {[-60, 0, 60].map((x) => (
        <Shell key={x} args={[12, 2, 136]} position={[x, 1, 0]} tone={1.4} />
      ))}
      {[-30, 20].map((z) => (
        <Shell key={z} args={[156, 2, 12]} position={[0, 1, z]} tone={1.4} />
      ))}
      <Hole args={[0.6, 12, 30]} position={[-90.3, 19, -35]} />
      <Shell args={[t, 32, D]} position={[-(90 - t / 2), 18, 0]} />
      <Shell args={[t, 32, D]} position={[90 - t / 2, 18, 0]} />
      <Shell args={[W - 2 * t, 32, t]} position={[0, 18, 80 - t / 2]} />
      {[-50, -40, -30, -20, -10, 0, 10, 20, 30, 40, 50].map((x) => (
        <Hole key={x} args={[3, 14, 0.6]} position={[x, 18, 80.3]} />
      ))}
      {[[-75, -65], [75, -65], [-75, 65], [75, 65]].map(([x, z]) => (
        <Hole key={`${x}${z}`} shape="cyl" args={[7, 7, 2, 20]} position={[x, -1, z]} />
      ))}
      {/* postes para los 4 tornillos que bajan desde la bóveda */}
      {[[-81, 70], [81, 70], [-81, -70], [60, -74]].map(([x, z]) => (
        <Shell key={`p${x}${z}`} args={[8, 32, 8]} position={[x, 18, z]} tone={1.8} />
      ))}

      {/* dos protoboards de 830 puntos juntas, dentro de un marco bajo */}
      <Part id="placa" args={[165, 9.5, 55]} position={[0, 6.75, -35]} color="#E4E7EA" tag tagAt={[0, 8, 0]} />
      <Part id="placa" args={[165, 9.5, 55]} position={[0, 6.75, 20]} color="#E4E7EA" />
      <Part id="mb102" args={[35, 14.5, 53]} position={[-65, 18.75, -35.5]} tag />
      <Part id="mb102" shape="cyl" args={[4.5, 4.5, 4, 20]} rotation={[0, 0, Math.PI / 2]} position={[-84.5, 19.5, -37]} />
      <Part id="esp32" args={[52, 13, 28]} position={[0, 18, 19]} tag />
      <Part id="dfplayer" args={[20.4, 9.5, 20.4]} position={[50, 16.25, 20.5]} tag tagAt={[0, 8, 0]} />
      <Part id="conectores" args={[32, 7, 8]} position={[40, 15, -35]} tag tagAt={[0, 6, 8]} />
    </StepGroup>
  );
}

// P2 — Bóveda económica: 70 mm de alto, pared de 2.7 mm, sin cajón (el dinero
// cae al piso y un umbral de 15 mm evita que se salga al abrir la puerta).
function ModuleP2({ doorRef, armRef }) {
  const t = TV;
  const yb = Y2 + t; // cara superior del piso
  const h = VAULT_TOP - yb; // alto de las paredes
  const yc = yb + h / 2;
  const jamb = 90 - t - 70; // marco a cada lado de la abertura (x de 70 a 87.6)
  return (
    <group>
      <StepGroup n={2}>
        <ModuleTag id="P2" name="Bóveda" y={70} />
        <Shell args={[W, t, D]} position={[0, Y2 + t / 2, 0]} tone={1.35} />
        <Shell args={[t, h, D]} position={[-(90 - t / 2), yc, 0]} tone={1.35} />
        <Shell args={[t, h, D]} position={[90 - t / 2, yc, 0]} tone={1.35} />
        <Shell args={[W - 2 * t, h, t]} position={[0, yc, -(80 - t / 2)]} tone={1.35} />
        <Shell args={[jamb, h, t]} position={[-(70 + jamb / 2), yc, 80 - t / 2]} tone={1.35} />
        <Shell args={[jamb, h, t]} position={[70 + jamb / 2, yc, 80 - t / 2]} tone={1.35} />
        <Shell args={[140, SILL, t]} position={[0, yb + SILL / 2, 80 - t / 2]} tone={1.35} />
        <Part id="ducto_cables" args={[14, h, 14]} position={[79, yc, -69]} opacity={0.45} />
        {/* 4 tornillos desde el piso de la bóveda hacia los postes del zócalo */}
        {[[-81, 70], [81, 70], [-81, -70], [81, -55]].map(([x, z], i) => (
          <Screw key={`f${x}${z}`} position={[x, yb, z]} tag={i === 0} />
        ))}
        {/* 4 tornillos hacia arriba, desde una pestaña interior, al piso de P3 */}
        {[[-80, 50], [-80, -50], [80, 20], [80, -40]].map(([x, z]) => (
          <group key={`t${x}${z}`}>
            <Shell args={[10, 4, 10]} position={[x, VAULT_TOP - 4, z]} tone={1.8} />
            <Screw position={[x, VAULT_TOP - 6, z]} rotation={TO_UP} />
          </group>
        ))}
        <Part id="pines" shape="cone" args={[1.5, 5, 12]} position={[-88.8, VAULT_TOP + 2.5, 10]} />
        <Part id="pines" shape="cone" args={[2.5, 5, 12]} position={[88.8, VAULT_TOP + 2.5, -30]} tag tagAt={[0, 8, 0]} />
      </StepGroup>

      <StepGroup n={3}>
        {/* servo con repisa y abrazadera; el brazo abre hacia arriba */}
        <Shell args={[14, 4, 30]} position={[77.6, 60, 55]} tone={1.8} />
        <Part id="servo" args={[12.2, 22.8, 28.5]} position={[77.6, 73.4, 55.25]} tag tagAt={[0, 20, 0]} />
        <group ref={armRef} position={[77.6, SERVO_Y, 71]}>
          <Part id="servo" args={[21, 5, 2.5]} position={[-9.5, 0, 0]} />
          <Part id="servo" shape="cyl" args={[3.5, 3.5, 3, 16]} rotation={[Math.PI / 2, 0, 0]} />
        </group>
        <Shell args={[6, 3, 30]} position={[77.6, 86.3, 52]} tone={1.8} />
        {[39, 64].map((z) => (
          <Screw key={z} position={[77.6, 87.8, z]} />
        ))}

        {/* puerta: pivota sobre el eje de la bisagra (x = −70, z = 78.8) */}
        <group ref={doorRef} position={[-70, 0, 80 - t / 2]}>
          <Part id="puerta" args={[139, DOOR_H, 3]} position={[70, DOOR_Y, 0]} opacity={0.82} tag tagAt={[25, 0, 6]} />
          {[DOOR_Y - 20, DOOR_Y, DOOR_Y + 20].map((y) => (
            <Part key={y} id="puerta" shape="cyl" args={[4, 4, 10, 16]} position={[0, y, 0]} />
          ))}
          <Part id="pasador" shape="cyl" args={[1.5, 1.5, DOOR_H, 12]} position={[0, DOOR_Y, 0]} />
          <Part id="pasador" shape="cyl" args={[4.5, 4.5, 2, 16]} position={[0, DOOR_Y - DOOR_H / 2 - 1, 0]} />
          <Part id="puerta" args={[4, 12, 10.8]} position={[124, SERVO_Y, -6.9]} />
          <Part id="puerta" args={[12, 12, 3]} position={[128, SERVO_Y, -10.8]} />
          <Part id="reed" args={[28, 6, 10]} position={[114, DOOR_Y + DOOR_H / 2 - 12, -6.5]} />
          {[124, 128, 132].map((x) => (
            <Part key={x} id="tactil" args={[2, 26, 1.2]} position={[x, DOOR_Y, 2.1]} />
          ))}
        </group>
      </StepGroup>
    </group>
  );
}

// P3 — Billetes: ranura con repisa táctil, llanta, cámara lateral, L298N, ductos.
function ModuleP3({ bezelRef, bezelGeo }) {
  return (
    <StepGroup n={4}>
      <ModuleTag id="P3" name="Módulo de billetes" y={162} />
      <Shell args={[W, TV, D]} position={[0, 126 + TV / 2, 0]} />
      <Hole args={[76, 0.6, 21]} position={[0, 128.7, -32.5]} />
      <Hole args={[136, 0.6, 31]} position={[0, 128.7, -61]} />
      {/* 2 nervios de 6 mm bajo el piso (techo de la bóveda): no se pandea con el motor ni al empujarlo desde dentro */}
      {[10, 50].map((z) => (
        <Shell key={z} args={[140, 6, TW]} position={[0, 123, z]} tone={1.8} />
      ))}
      <Shell args={[TW, 68, D]} position={[-(90 - TW / 2), 164, 0]} />
      <Shell args={[TW, 68, D]} position={[90 - TW / 2, 164, 0]} />
      <Shell args={[W - 2 * TW, 68, TW]} position={[0, 164, -(80 - TW / 2)]} />
      <Shell args={[44 - TW, 68, TW]} position={[-(46 + (44 - TW) / 2), 164, 80 - TW / 2]} />
      <Shell args={[44 - TW, 68, TW]} position={[46 + (44 - TW) / 2, 164, 80 - TW / 2]} />
      <Shell args={[92, 40, TW]} position={[0, 178, 80 - TW / 2]} />
      <Shell args={[32, 8, 16]} position={[44, 122, 71]} tone={1.4} />
      <Part id="reed" args={[28, 6, 10]} position={[44, 123, 71]} tag tagAt={[0, -12, 6]} />
      {[138, 144, 150, 156].map((y) => (
        <Hole key={y} args={[0.6, 2.5, 34]} position={[90.3, y, 31.5]} />
      ))}

      {/* bisel P3c: ranura, repisa, flechas en relieve, braille y ganchos traseros */}
      <group ref={bezelRef}>
        <Part id="ranura" geometry={bezelGeo} position={[0, 144, 77.4]} tag tagAt={[0, 20, 8]} />
        <Part id="tactil" args={[72, 2, 9]} position={[0, 131, 85.9]} tag tagAt={[0, -8, 6]} />
        {[-40, 40].map((x) => (
          <group key={x}>
            <Part id="tactil" args={[6.4, 1.4, 1.2]} position={[x - 2, 149.5, 82]} rotation={[0, 0, -51 * DEG]} />
            <Part id="tactil" args={[6.4, 1.4, 1.2]} position={[x + 2, 149.5, 82]} rotation={[0, 0, 51 * DEG]} />
          </group>
        ))}
        <Braille text="billete" position={[0, 151, 81.4]} tag />
        <Part id="clics" args={[6, 4, 6]} position={[-38, 140, 74]} />
        <Part id="clics" args={[6, 4, 6]} position={[38, 140, 74]} />
        {[-42, 42].map((x) => (
          <Screw key={x} position={[x, 152, 74]} rotation={TO_FRONT} />
        ))}
      </group>

      <Part id="plataforma" args={[80, 2, 99]} position={[0, 131, 27.5]} color="#C77A2F" opacity={0.85} />
      <Part id="plataforma" args={[3, 3, 99]} position={[-36.5, 133.5, 27.5]} color="#C77A2F" />
      <Part id="plataforma" args={[3, 3, 99]} position={[36.5, 133.5, 27.5]} color="#C77A2F" />
      <Part id="plataforma" args={[76, 2, 30]} position={[0, 119, -29.5]} rotation={[(2 * Math.PI) / 3, 0, 0]} color="#C77A2F" opacity={0.85} />
      <Hole shape="cyl" args={[4, 4, 0.6, 20]} position={[-25, 132.3, 66]} />
      <Part id="ir_billete" args={[14, 31, 7]} position={[-25, 153.5, 66]} tag />
      <Screw position={[-25, 156, 69.5]} rotation={TO_BACK} />

      <Part id="llanta" shape="cyl" args={[32.5, 32.5, 26, 48]} rotation={[0, 0, Math.PI / 2]} position={[0, 163, 38]} color="#B4621C" tag tagAt={[0, 2, 0]} />
      <Part id="motor" shape="cyl" args={[2.7, 2.7, 3, 12]} rotation={[0, 0, Math.PI / 2]} position={[14.5, 163, 38]} />
      <Part id="motor" args={[22.5, 18.8, 70]} position={[27.25, 163, 14]} tag />
      <Part id="motor" args={[5, 3, 6]} position={[41, 155, 42]} />
      <Shell args={[5, 36, 14]} position={[41, 148, -14]} tone={1.8} />
      {/* abrazadera del motor (2 tornillos) y pivote del soporte basculante (1) */}
      <Shell args={[36, 3, 8]} position={[27.25, 173.9, 0]} tone={1.8} />
      <Shell args={[30, 3, 40]} position={[27.25, 152.1, 0]} tone={1.8} />
      <Shell args={[4, 22, 8]} position={[11, 162.6, 0]} tone={1.8} />
      <Shell args={[4, 22, 8]} position={[43.5, 162.6, 0]} tone={1.8} />
      {[11, 43.5].map((x) => (
        <Screw key={x} position={[x, 175.4, 0]} />
      ))}
      <Screw position={[45, 150, -14]} rotation={TO_LEFT} />
      <Part id="resorte" shape="cyl" args={[2.2, 2.2, 21, 12]} position={[41, 143, 42]} />
      <Shell args={[6, 4, 6]} position={[41, 132, 42]} tone={1.8} />

      <Part id="l298n" args={[43, 3, 43]} position={[65.5, 136.5, 31.5]} tag tagAt={[0, 26, 0]} />
      <Part id="l298n" args={[23, 24, 16]} position={[65.5, 150, 20]} />
      <Part id="l298n" args={[7, 10, 16]} position={[47.5, 143, 35]} />
      <Part id="l298n" args={[7, 10, 16]} position={[83.5, 143, 35]} />
      {[[47, 13], [84, 13], [47, 50], [84, 50]].map(([x, z]) => (
        <group key={`${x}${z}`}>
          <Shell args={[7, 5, 7]} position={[x, 132.5, z]} tone={1.8} />
          <Screw position={[x, 138, z]} />
        </group>
      ))}

      {/* soporte en voladizo desde la pared izquierda: el paso del billete queda libre */}
      <Part id="soporte_cam" args={[72, 3, 44]} position={[-51, 191.5, 3]} opacity={0.75} />
      <Part id="soporte_cam" args={[3, 20, 30]} position={[-85.9, 180, 3]} opacity={0.75} />
      {[-6, 12].map((z) => (
        <Screw key={z} position={[-84.4, 180, z]} rotation={TO_LEFT} />
      ))}
      <group position={[-28, 187.5, 3]} rotation={[0, 0, 10 * DEG]}>
        <Part id="cam" args={[28, 5, 46]} tag tagAt={[0, 12, 0]} />
        <Part id="cam" shape="cyl" args={[4.5, 4.5, 6, 20]} position={[0, -5.5, 0]} color="#7A4310" />
        <mesh raycast={noRay} position={[0, -32, 0]} rotation={[0, Math.PI / 4, 0]}>
          <coneGeometry args={[30, 47, 4, 1, true]} />
          <meshBasicMaterial color={SYS.billetes.color} transparent opacity={0.1} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
      </group>
      <mesh raycast={noRay} position={[-20, 132.4, 3]}>
        <boxGeometry args={[42, 0.4, 42]} />
        <meshBasicMaterial color={SYS.billetes.color} transparent opacity={0.28} depthWrite={false} />
      </mesh>

      <Part id="ductos" args={[136, 68, 1.6]} position={[0, 164, -45.8]} opacity={0.35} tag tagAt={[-80, 20, 0]} />
      {[-68.8, 68.8].map((x) => (
        <Part key={x} id="ductos" args={[1.6, 68, 32]} position={[x, 164, -61]} opacity={0.35} />
      ))}
      {[-34, 0, 34].map((x) => (
        <Part key={x} id="ductos" args={[1.6, 30, 32]} position={[x, 183, -61]} opacity={0.35} />
      ))}
      {COINS.map((c) => (
        <group key={c.id}>
          <Hole args={[12, 7, 0.4]} position={[c.cup, 177.5, -44.7]} />
          <Part id={c.id} args={[14, 7, 31]} position={[c.cup, 177.5, -29.5]} tag tagAt={[0, 9, 4]} />
          <Part id={c.id} shape="cyl" args={[2.5, 2.5, 4, 12]} rotation={[Math.PI / 2, 0, 0]} position={[c.cup - 3.5, 177.5, -46.5]} color="#E9EEF2" />
          <Part id={c.id} shape="cyl" args={[2.5, 2.5, 4, 12]} rotation={[Math.PI / 2, 0, 0]} position={[c.cup + 3.5, 177.5, -46.5]} color="#222A30" />
          <Screw position={[c.cup, 181, -29.5]} />
        </group>
      ))}

      <Part id="ducto_cables" args={[14, 68, 14]} position={[79, 164, -69]} opacity={0.45} />
      {/* broches que suben a P4 y pines de alineación */}
      {[[-1, 45], [-1, -45], [1, 45], [1, -45]].map(([s, z]) => (
        <group key={`${s}${z}`}>
          <Part id="broches" args={[2, 14, 8]} position={[s * 85.4, 203, z]} tag={s === 1 && z === 45} tagAt={[0, 12, 0]} />
          <Part id="broches" args={[2.5, 2, 8]} position={[s * 86.9, 208, z]} />
        </group>
      ))}
      <Part id="pines" shape="cone" args={[2, 5, 12]} position={[-84, 200.5, 66]} />
      <Part id="pines" shape="cone" args={[3, 5, 12]} position={[84, 200.5, -54]} />
      {/* postes con inserto para los 4 tornillos que bajan desde P4 */}
      {[[-84, -10], [84, -10], [-84, 25], [84, 25]].map(([x, z]) => (
        <Shell key={`b${x}${z}`} args={[8, 8, 8]} position={[x, 194, z]} tone={1.8} />
      ))}
    </StepGroup>
  );
}

// P4 — Cartucho del riel, chaflán con AS608 y altavoz, tapa con embudo.
function ModuleP4({ lidRef, cartRef, geos }) {
  const along = (x) => x / Math.cos(SLOPE); // X mundial → distancia sobre el riel
  const jX = FUNNEL_X + 10; // centro de la curva en J
  return (
    <group>
      <StepGroup n={5}>
        <ModuleTag id="P4" name="Clasificador y cubierta" y={228} />
        <Shell geometry={geos.side} position={[-(90 - TW), 0, 0]} rotation={[0, -Math.PI / 2, 0]} />
        <Shell geometry={geos.side} position={[90, 0, 0]} rotation={[0, -Math.PI / 2, 0]} />
        <Shell args={[W - 2 * TW, YT - 3 - Y4, TW]} position={[0, (Y4 + YT - 3) / 2, -(80 - TW / 2)]} />
        <Shell args={[W - 2 * TW, YT - 40 - Y4, TW]} position={[0, (Y4 + YT - 40) / 2, 80 - TW / 2]} />
        {[[-1, 45], [-1, -45], [1, 45], [1, -45]].map(([s, z]) => (
          <Hole key={`${s}${z}`} args={[0.6, 4, 9]} position={[s * 90.3, 208, z]} />
        ))}
        {/* pestañas interiores: 4 tornillos hacia los postes de P3 */}
        {[[-84, -10], [84, -10], [-84, 25], [84, 25]].map(([x, z]) => (
          <group key={`s${x}${z}`}>
            <Shell args={[8, 4, 8]} position={[x, 200, z]} tone={1.8} />
            <Screw position={[x, 202, z]} />
          </group>
        ))}

        {/* chaflán a 45°: eje local Y sube por la pendiente, Z es la normal exterior */}
        <group position={[0, YT - 20, 60]} rotation={[-Math.PI / 4, 0, 0]}>
          <Shell args={[174.8, 56.6, 2.6]} position={[0, 0, -1.3]} />
          {/* huella: bisel con abertura del tamaño de la cara inclinada (20 × 25.5) */}
          <Part id="as608" geometry={geos.bezelAS} position={[FP.x, 0, 0]} color="#B23B4C" tag tagAt={[0, 28, 4]} />
          <Part id="as608" args={[16, 20, 0.6]} position={[FP.x, 6, -0.7]} color="#24486B" />
          <Part id="tactil" shape="torus" args={[15, 1, 8, 28, Math.PI]} position={[FP.x, 6, 3]} rotation={[0, 0, Math.PI]} />
          <Braille text="huella" position={[FP.x, -14.5, 2.2]} />
          {[-28, 28].map((dx) => (
            <Screw key={dx} position={[FP.x + dx, 0, -9.5]} rotation={TO_FRONT} />
          ))}

          {/* bocina en caja, horizontal detrás de la rejilla rectangular */}
          <Part id="rejilla" geometry={geos.grille} position={[SPK.x, 0, 0]} tag tagAt={[0, 22, 4]} />
          <Part id="altavoz" args={[SPK.L, SPK.W, SPK.flange]} position={[SPK.x, 0, -2.6 - 1.2 - SPK.flange / 2]} tag tagAt={[0, 22, 2]} />
          <Part id="altavoz" args={[56, 27, SPK.T - SPK.flange]} position={[SPK.x, 0, -2.6 - 1.2 - SPK.flange - (SPK.T - SPK.flange) / 2]} />
          <Part id="altavoz" shape="cyl" args={[11, 11, 1, 28]} rotation={[Math.PI / 2, 0, 0]} position={[SPK.x, 0, -2.6 - 1.2 + 0.4]} color="#3A2E52" />
          <Part id="altavoz" args={[SPK.L - 4, SPK.W - 4, 1.2]} position={[SPK.x, 0, -2.6 - 0.6]} color="#6A5A84" opacity={0.6} />
          {[[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([sx, sy]) => (
            <Part key={`${sx}${sy}`} id="clics" shape="cyl" args={[1.1, 1.1, 8, 10]} rotation={[Math.PI / 2, 0, 0]} position={[SPK.x + sx * 31.5, sy * 12, -6]} />
          ))}
          {/* barra trasera que prensa la bocina contra la rejilla: 2 tornillos */}
          <Shell args={[86, 8, 3]} position={[SPK.x, 0, -21.3]} tone={1.8} />
          {[-39.5, 39.5].map((dx) => (
            <group key={dx}>
              <Shell args={[7, 8, 11.4]} position={[SPK.x + dx, 0, -8.3]} tone={1.8} />
              <Screw position={[SPK.x + dx, 0, -22.8]} rotation={TO_FRONT} />
            </group>
          ))}
        </group>

        {/* cuerpo del AS608 horizontal: solo la cara inclinada asoma al chaflán */}
        <Part id="as608" geometry={geos.as608} position={[FP.x + FP.W / 2, FP_Y0, FP_Z0]} rotation={[0, -Math.PI / 2, 0]} />
        {[-1, 1].map((s) => (
          <Part key={s} id="clics" args={[2, 12, 6]} position={[FP.x + s * (FP.W / 2 + 1), FP_Y0 + FP.H / 2, FP_Z0 + 24]} />
        ))}
        <Shell args={[FP.W + 16, 3, 34]} position={[FP.x, FP_Y0 - 1.5, FP_Z0 + 17]} tone={1.8} />
        <Screw position={[FP.x - 15, FP_Y0, FP_Z0 + 5]} />
        <Screw position={[FP.x + 15, FP_Y0, FP_Z0 + 29]} />

        {COINS.map((c) => {
          const top = railY(c.cup) - 3;
          return <Part key={c.id} id="ductos" args={[34, top - Y4, 32]} position={[c.cup, (Y4 + top) / 2, -61]} opacity={0.3} />;
        })}
        <Part id="ducto_cables" args={[14, YT - 3 - Y4, 14]} position={[79, (Y4 + YT - 3) / 2, -69]} opacity={0.45} />

        {/* cartucho P4b: riel, placa con ventanas, dinteles, curva en J y rebose */}
        <group ref={cartRef}>
          {/* garganta: guía vertical de canto entre la tapa y la curva en J */}
          <Part id="entrada_j" args={[33, 14, 6]} position={[FUNNEL_X, YT - 10, RAIL_Z]} opacity={0.4} />
          <group position={[0, railY(0), RAIL_Z]} rotation={[0, 0, -SLOPE]}>
            <Part id="riel" args={[174, 3, 6]} position={[0, -1.5, 0]} tag tagAt={[-40, 34, 0]} />
            <Part id="riel" args={[174, 6, 1.5]} position={[0, 1.5, 3.75]} />
            <Part id="riel" args={[14, 12, 14]} position={[along(79), -6, -4]} opacity={0.7} />
            <Part id="entrada_j" shape="torus" args={[10, 1.6, 8, 20, Math.PI / 2]} position={[along(jX), 10, 0]} rotation={[0, 0, Math.PI]} tag tagAt={[-12, 14, 0]} />
            <Part id="clics" args={[4, 8, 6]} position={[-85, 4, -2]} />
            <Part id="clics" args={[4, 8, 6]} position={[85, 4, -2]} />
            <Part id="riel" shape="torus" args={[6, 1.2, 6, 16, Math.PI]} position={[0, 33, -10]} />
            <group position={[0, 0, -3]} rotation={[-LEAN, 0, 0]}>
              <Part id="riel" args={[174, 31, 2.5]} position={[0, 15.5, -1.25]} opacity={0.8} />
              {COINS.map((c) => (
                <group key={c.id}>
                  <Hole args={[c.len, c.h, 0.6]} position={[along(c.x), c.h / 2, 0.35]} />
                  <Part id="dinteles" args={[c.len, 3, 3]} position={[along(c.x), c.h + 1.5, 1]} color="#5ED1B0" tag={c.valor === 5} tagAt={[0, 8, 2]} />
                </group>
              ))}
            </group>
          </group>
        </group>
      </StepGroup>

      {/* tapa P4c: cola de milano, seguro, embudo, guía táctil y braille */}
      <StepGroup n={6} from={[0, 0, -120]}>
        <group ref={lidRef}>
          <Shell args={[W, 2, 123]} position={[0, YT - 1, -18.5]} />
          {/* 2 nervios de 5 mm: la tapa no se hunde al presionar el embudo */}
          {[-40, 40].map((x) => (
            <Shell key={x} args={[TW, 5, 110]} position={[x, YT - 4.5, -20]} tone={1.8} />
          ))}
          <Part id="cola_milano" args={[3, 3, 118]} position={[-85, YT - 4.5, -21]} />
          <Part id="cola_milano" args={[3, 3, 118]} position={[85, YT - 4.5, -21]} />
          <Part id="clics" args={[20, 4, 3]} position={[0, YT - 5, -77]} />
          <Part id="embudo" geometry={geos.funnel} position={[FUNNEL_X, YT, RAIL_Z]} rotation={[-Math.PI / 2, 0, 0]} tag tagAt={[0, 0, 12]} />
          <Hole args={[31, 0.6, 3.5]} position={[FUNNEL_X, YT + 0.2, RAIL_Z]} />
          <Part id="tactil" shape="torus" args={[17, 1.4, 8, 36]} position={[FUNNEL_X, YT + 2.4, RAIL_Z]} rotation={[Math.PI / 2, 0, 0]} />
          <Part id="tactil" args={[3, 1.5, 44]} position={[FUNNEL_X, YT + 0.75, 18]} />
          <Part id="tactil" shape="dome" args={[2.2]} position={[0, YT, 36]} />
          <Braille text="moneda" position={[FUNNEL_X + 8, YT, -12]} rotation={[-Math.PI / 2, 0, 0]} />
        </group>
      </StepGroup>
    </group>
  );
}

/* ------------------------------------------------------------------------ */
/* 7. Ensamble con animaciones                                               */
/* ------------------------------------------------------------------------ */
function Assembly({ explode, door, visible, showDims }) {
  const reduced = useReducedMotion();
  const p2 = useRef();
  const p3 = useRef();
  const p4 = useRef();
  const lid = useRef();
  const cart = useRef();
  const bezel = useRef();
  const doorG = useRef();
  const arm = useRef();
  const st = useRef({ e: explode, d: door ? 1 : 0 });

  const geos = useMemo(
    () => ({
      side: sideProfileGeometry(),
      grille: grilleGeometry(),
      bezelAS: plateWithHole([66, 44, 7, 0, 1], [22, 27, 3, 0, 6], 2.2),
      as608: as608Geometry(),
      funnel: discWithSlot(18, 33, 5, 2),
    }),
    []
  );
  const bezelGeo = useMemo(() => plateWithHole([92, 28, 3], [72, 3.5, 0.8, 0, -10.25], 4), []);

  useFrame((_, dt) => {
    const s = st.current;
    const k = reduced ? 1 : 1 - Math.exp(-dt * 7);
    s.e += (explode - s.e) * k;
    const stepD = reduced ? 1 : dt * 1.3;
    const dTarget = door ? 1 : 0;
    s.d = s.d < dTarget ? Math.min(dTarget, s.d + stepD) : Math.max(dTarget, s.d - stepD);

    const E = s.e;
    if (p2.current) p2.current.position.y = 55 * E;
    if (p3.current) p3.current.position.y = DY + 110 * E;
    if (p4.current) p4.current.position.y = DY + 170 * E;
    if (lid.current) lid.current.position.y = 40 * E;
    if (cart.current) cart.current.position.y = 22 * E;
    if (bezel.current) bezel.current.position.z = 25 * E;
    const armT = THREE.MathUtils.clamp(s.d / 0.35, 0, 1);
    const doorT = THREE.MathUtils.clamp((s.d - 0.35) / 0.65, 0, 1);
    if (arm.current) arm.current.rotation.z = -armT * (Math.PI / 2);
    if (doorG.current) doorG.current.rotation.y = -doorT * 105 * DEG;
  });

  return (
    <group scale={0.01}>
      {visible.P1 && <ModuleP1 />}
      <group ref={p2}>{visible.P2 && <ModuleP2 doorRef={doorG} armRef={arm} />}</group>
      <group ref={p3} position={[0, DY, 0]}>{visible.P3 && <ModuleP3 bezelRef={bezel} bezelGeo={bezelGeo} />}</group>
      <group ref={p4} position={[0, DY, 0]}>{visible.P4 && <ModuleP4 lidRef={lid} cartRef={cart} geos={geos} />}</group>
      {showDims && explode < 0.02 && (
        <group>
          <Dim a={[-90, 0, 98]} b={[90, 0, 98]} cap={[0, 0, 5]} label={`${W} mm`} />
          <Dim a={[100, 0, -80]} b={[100, 0, 80]} cap={[5, 0, 0]} label={`${D} mm`} />
          <Dim a={[100, 0, 90]} b={[100, H_TOTAL, 90]} cap={[5, 0, 0]} label={`${H_TOTAL} mm`} />
        </group>
      )}
    </group>
  );
}

/* ------------------------------------------------------------------------ */
/* 8. Cámara                                                                 */
/* ------------------------------------------------------------------------ */
const VIEWS = {
  iso: { label: 'Isométrica', pos: [3.9, 2.1, 4.9] },
  frente: { label: 'Frente', pos: [0, 0.3, 6.6] },
  lado: { label: 'Lateral', pos: [6.6, 0.3, 0] },
  arriba: { label: 'Superior', pos: [0.001, 6.8, 0.3] },
  atras: { label: 'Trasera', pos: [-3.8, 1.5, -5.2] },
};
const fitFactor = (aspect) => Math.max(1, 1.3 / aspect);

function CameraRig({ view, nonce, targetY }) {
  const { camera, controls } = useThree();
  const reduced = useReducedMotion();
  const anim = useRef(null);
  const prevY = useRef(targetY);

  useEffect(() => {
    if (!controls) return;
    const dy = targetY - prevY.current;
    prevY.current = targetY;
    if (!dy) return;
    if (anim.current) {
      anim.current.to.y += dy;
      anim.current.tTo.y += dy;
      return;
    }
    camera.position.y += dy;
    controls.target.y += dy;
    controls.update();
  }, [targetY, controls, camera]);

  useEffect(() => {
    if (!controls) return;
    const stop = () => {
      anim.current = null;
    };
    controls.addEventListener('start', stop);
    return () => controls.removeEventListener('start', stop);
  }, [controls]);

  useEffect(() => {
    const v = VIEWS[view];
    if (!v || !controls) return;
    const f = fitFactor(camera.aspect);
    anim.current = {
      from: camera.position.clone(),
      to: new THREE.Vector3(v.pos[0] * f, targetY + v.pos[1] * f, v.pos[2] * f),
      tFrom: controls.target.clone(),
      tTo: new THREE.Vector3(0, targetY, 0),
      t: 0,
    };
  }, [view, nonce, controls]); // eslint-disable-line react-hooks/exhaustive-deps

  useFrame((_, dt) => {
    const a = anim.current;
    if (!a || !controls) return;
    a.t = Math.min(1, a.t + (reduced ? 1 : dt / 0.75));
    const k = 1 - Math.pow(1 - a.t, 3);
    camera.position.lerpVectors(a.from, a.to, k);
    controls.target.lerpVectors(a.tFrom, a.tTo, k);
    controls.update();
    if (a.t >= 1) anim.current = null;
  });
  return null;
}

/* ------------------------------------------------------------------------ */
/* 9. Interfaz                                                               */
/* ------------------------------------------------------------------------ */
function InfoCard({ id }) {
  if (!id) {
    const saving = Math.round((1 - PRINT_TOTAL / PRINT_PREV) * 100);
    return (
      <div className="odk-card odk-card--idle">
        <p className="odk-eyebrow">Versión económica</p>
        <p className="odk-big">
          {W} × {D} × {H_TOTAL} mm
        </p>
        <p className="odk-muted">
          Unos {PRINT_TOTAL} g de PLA: cabe en un solo rollo de 1 kg, {saving} % menos que la versión anterior. Toca un componente o elige uno de la lista.
        </p>
      </div>
    );
  }
  const p = PARTS[id];
  const sys = SYS[p.sys];
  return (
    <div className="odk-card" aria-live="polite">
      <p className="odk-eyebrow">
        <span className="odk-sw" style={{ background: sys.color }} />
        {sys.name}
      </p>
      <h2 className="odk-card-title">{p.name}</h2>
      <dl className="odk-dl">
        <dt>Pieza</dt>
        <dd>
          <code>{p.mod}</code> {MOD_NAMES[p.mod]}
        </dd>
        <dt>Medidas</dt>
        <dd className="odk-mono">{p.dims}</dd>
        {p.pins && (
          <>
            <dt>Conexión</dt>
            <dd className="odk-mono">{p.pins}</dd>
          </>
        )}
      </dl>
      <p className="odk-note">{p.note}</p>
    </div>
  );
}

function Toggle({ id, label, hint, checked, onChange }) {
  return (
    <label className="odk-toggle" htmlFor={id}>
      <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="odk-toggle-ui" aria-hidden="true" />
      <span className="odk-toggle-text">
        {label}
        {hint && <small>{hint}</small>}
      </span>
    </label>
  );
}

const START_EXPLODE = 0.3;
const START_TARGET = [0, MID + 0.95 * START_EXPLODE, 0];
const START_CAMERA = [VIEWS.iso.pos[0], START_TARGET[1] + VIEWS.iso.pos[1], VIEWS.iso.pos[2]];

export default function OmniDockViewer() {
  const dark = useDarkMode();
  const theme = dark ? SCENE.dark : SCENE.light;
  const [explode, setExplode] = useState(START_EXPLODE);
  const [shellOpacity, setShellOpacity] = useState(0.16);
  const [door, setDoor] = useState(false);
  const [showTags, setShowTags] = useState(false);
  const [showDims, setShowDims] = useState(true);
  const [autoRotate, setAutoRotate] = useState(false);
  const [visible, setVisible] = useState({ P1: true, P2: true, P3: true, P4: true });
  const [sel, setSel] = useState(null);
  const [hover, setHover] = useState(null);
  const [view, setView] = useState({ name: 'iso', nonce: 0 });
  const [step, setStep] = useState(0);

  useEffect(() => {
    document.body.style.cursor = hover ? 'pointer' : '';
    return () => {
      document.body.style.cursor = '';
    };
  }, [hover]);

  const ctx = useMemo(
    () => ({ theme, dark, shellOpacity, sel, hover, setSel, setHover, showTags, step }),
    [theme, dark, shellOpacity, sel, hover, showTags, step]
  );

  const targetY = MID + 0.95 * explode;
  const goView = (name) => setView((v) => ({ name, nonce: v.nonce + 1 }));
  const pick = (id) => {
    setSel((s) => (s === id ? null : id));
    setStep(0);
    setVisible({ P1: true, P2: true, P3: true, P4: true });
  };
  const current = STEPS.find((s) => s.n === step);

  return (
    <div className="odk-app">
      <section className="odk-stage" aria-label="Vista 3D de la carcasa OmniDock">
        <Canvas
          flat
          dpr={[1, 2]}
          camera={{ position: START_CAMERA, fov: 36, near: 0.05, far: 100 }}
          gl={{ antialias: true, alpha: true }}
          onPointerMissed={() => setSel(null)}
        >
          <Ctx.Provider value={ctx}>
            <hemisphereLight args={['#ffffff', dark ? '#1b2226' : '#b7c0bd', dark ? 0.9 : 1.1]} />
            <directionalLight position={[4, 7, 5]} intensity={dark ? 1.7 : 1.9} />
            <directionalLight position={[-5, 3, -4]} intensity={0.55} />
            <Assembly explode={explode} door={door} visible={visible} showDims={showDims} />
            <Grid
              position={[0, -0.0005, 0]}
              args={[10, 10]}
              cellSize={0.1}
              cellThickness={0.6}
              cellColor={theme.grid1}
              sectionSize={0.5}
              sectionThickness={1}
              sectionColor={theme.grid2}
              fadeDistance={14}
              fadeStrength={1.4}
              infiniteGrid
            />
          </Ctx.Provider>
          <OrbitControls makeDefault enableDamping dampingFactor={0.08} target={START_TARGET} minDistance={1.2} maxDistance={14} autoRotate={autoRotate} autoRotateSpeed={0.9} />
          <CameraRig view={view.name} nonce={view.nonce} targetY={targetY} />
        </Canvas>

        <header className="odk-hud">
          <h1>OmniDock</h1>
          <p>Carcasa modular FDM · diagrama de bloques a escala, cuadrícula de 10 mm</p>
        </header>

        {current && (
          <div className="odk-stepcard" aria-live="polite">
            <p className="odk-eyebrow">
              Paso {current.n} de {STEPS.length}
            </p>
            <p className="odk-step-title">{current.title}</p>
            <p className="odk-step-text">{current.text}</p>
          </div>
        )}

        <div className="odk-views" role="group" aria-label="Vistas de cámara">
          {Object.entries(VIEWS).map(([k, v]) => (
            <button key={k} type="button" className={view.name === k ? 'is-on' : ''} onClick={() => goView(k)}>
              {v.label}
            </button>
          ))}
        </div>
        <p className="odk-hint">Arrastra para girar 360° · rueda para acercar · clic derecho para desplazar</p>
      </section>

      <aside className="odk-panel" aria-label="Controles y componentes">
        <InfoCard id={sel ?? hover} />

        <section className="odk-sec">
          <h3>Secuencia de armado</h3>
          <div className="odk-steps" role="group" aria-label="Pasos de armado">
            <button type="button" className={step === 0 ? 'is-on' : ''} aria-pressed={step === 0} onClick={() => setStep(0)}>
              Todo
            </button>
            {STEPS.map((s) => (
              <button key={s.n} type="button" className={step === s.n ? 'is-on' : ''} aria-pressed={step === s.n} aria-label={`Paso ${s.n}: ${s.title}`} onClick={() => setStep(s.n)}>
                {s.n}
              </button>
            ))}
          </div>
          <div className="odk-steps-nav">
            <button type="button" disabled={step <= 1} onClick={() => setStep((s) => Math.max(1, s - 1))}>
              ← Anterior
            </button>
            <button type="button" disabled={step === STEPS.length} onClick={() => setStep((s) => Math.min(STEPS.length, s + 1))}>
              {step === 0 ? 'Empezar →' : 'Siguiente →'}
            </button>
          </div>
        </section>

        <section className="odk-sec">
          <h3>Costo de impresión (estimado)</h3>
          <ul className="odk-bom">
            {PRINT_PARTS.map((p) => (
              <li key={p.name}>
                <span>{p.name}</span>
                <b>{p.g} g</b>
              </li>
            ))}
            <li className="odk-bom-total">
              <span>Total en PLA negro</span>
              <b>{PRINT_TOTAL} g</b>
            </li>
          </ul>
          <p className="odk-muted odk-small">
            Versión anterior: ~{PRINT_PREV} g. Medido en los archivos STL como si fueran 100 % sólidos; con relleno al 10–15 % tu laminador dará un poco menos.
          </p>
        </section>

        <section className="odk-sec">
          <h3>Tornillería · un solo tamaño</h3>
          <div className="odk-buy">
            <p>
              <b>{SCREW_TOTAL} tornillos M3 × 10 mm</b> ISO 7380, cabeza de botón, llave Allen de 2 mm
            </p>
            <p>
              Se atornillan directo al plástico en agujeros de Ø 2.6 mm. Los <b>insertos de latón</b> son opcionales.
            </p>
            <p className="odk-muted">Compra un paquete de 50 para tener repuestos.</p>
          </div>
          <ul className="odk-bom">
            {SCREW_BOM.map((r) => (
              <li key={r.where}>
                <span>{r.where}</span>
                <b>{r.n}</b>
              </li>
            ))}
          </ul>
          <button type="button" className="odk-wide" onClick={() => pick('tornillos')}>
            {sel === 'tornillos' ? 'Quitar resaltado' : 'Resaltar los tornillos en el modelo'}
          </button>
        </section>

        <section className="odk-sec">
          <h3>Vista</h3>
          <div className="odk-range">
            <label htmlFor="odk-explode">
              Vista explosionada <output>{Math.round(explode * 100)} %</output>
            </label>
            <input id="odk-explode" type="range" min="0" max="1" step="0.01" value={explode} onChange={(e) => setExplode(+e.target.value)} />
          </div>
          <div className="odk-range">
            <label htmlFor="odk-shell">
              Opacidad de la carcasa <output>{Math.round(shellOpacity * 100)} %</output>
            </label>
            <input id="odk-shell" type="range" min="0" max="0.6" step="0.01" value={shellOpacity} onChange={(e) => setShellOpacity(+e.target.value)} />
          </div>
          <Toggle id="odk-door" label="Abrir la bóveda" hint="Servo 0° → 90°, luego gira la puerta" checked={door} onChange={setDoor} />
          <Toggle id="odk-tags" label="Nombres de componentes" checked={showTags} onChange={setShowTags} />
          <Toggle id="odk-dims" label="Cotas generales" hint="Visibles con la vista explosionada en 0 %" checked={showDims} onChange={setShowDims} />
          <Toggle id="odk-spin" label="Giro automático" checked={autoRotate} onChange={setAutoRotate} />
        </section>

        <section className="odk-sec">
          <h3>Módulos impresos</h3>
          <ul className="odk-mods">
            {[...MODULES].reverse().map((m) => (
              <li key={m.id}>
                <label htmlFor={`odk-mod-${m.id}`}>
                  <input id={`odk-mod-${m.id}`} type="checkbox" checked={visible[m.id]} onChange={(e) => setVisible((v) => ({ ...v, [m.id]: e.target.checked }))} />
                  <span className="odk-mod-id">{m.id}</span>
                  <span className="odk-mod-name">
                    {m.name}
                    <small>{m.note}</small>
                  </span>
                  <span className="odk-mod-h">{m.h} mm</span>
                </label>
              </li>
            ))}
          </ul>
        </section>

        <section className="odk-sec">
          <h3>Componentes</h3>
          {LEGEND_ORDER.map((sysId) => (
            <div key={sysId} className="odk-group">
              <p className="odk-group-name">
                <span className="odk-sw" style={{ background: SYS[sysId].color }} />
                {SYS[sysId].name}
              </p>
              <ul className="odk-list">
                {Object.entries(PARTS)
                  .filter(([, p]) => p.sys === sysId)
                  .map(([id, p]) => (
                    <li key={id}>
                      <button
                        type="button"
                        className={sel === id ? 'is-on' : ''}
                        aria-pressed={sel === id}
                        onClick={() => pick(id)}
                        onMouseEnter={() => setHover(id)}
                        onMouseLeave={() => setHover((h) => (h === id ? null : h))}
                      >
                        <span>{p.name}</span>
                        <code>{p.mod}</code>
                      </button>
                    </li>
                  ))}
              </ul>
            </div>
          ))}
        </section>
      </aside>
    </div>
  );
}
