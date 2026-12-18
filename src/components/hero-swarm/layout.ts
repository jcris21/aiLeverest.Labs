// Geometría del hero, en coordenadas normalizadas (0..1 sobre el canvas, y hacia abajo).
// v3 (hero-swarm-v2-spec.md §11.8): un único diagrama de pipeline consolidado,
// no 4 diagramas de área. Produce dos LUT de caminos cerrados de LUT_W muestras
// por carril (uno por área, mismo mecanismo de siempre):
//   B = carril "antes" — cada área cruza el flujo con su propio patrón de caos
//       (funnel/cruce/cola/rueda, igual que en v2 §4) cerca de la capa de nodos.
//   C = carril "núcleo" — los 4 carriles orbitan el MISMO CORE_POINT en una
//       trayectoria esférica proyectada (§11.4): así es como 4 identidades de
//       área convergen en un solo núcleo sin necesitar Three.js ni un segundo
//       contexto WebGL.
// Cada muestra guarda (x, y, velocidadLocal, w). En el carril "antes" w<0 oculta
// el grano (tramo de retorno fuera del lienzo); en el carril "núcleo" w es una
// pista de profundidad (0..1) que el shader usa para variar la intensidad lime.

import { BOTTLENECK, FLOW_NODES, SWARM_ROUTES, routePolyline } from "./flow";

export const LUT_W = 512;
// Un carril por ruta del grafo "antes" (flow.ts): 12 rutas que cubren todas
// sus aristas, así el enjambre llena el workflow completo al posarse (§12.1).
export const LANES = SWARM_ROUTES.length;

// Decisión de cris (2026-12-12): ya no son 4 áreas de negocio separadas —
// una sola operación con 3 frentes de entrada genéricos. Reemplaza las 4
// áreas (Ventas/Operaciones/Finanzas/Atención) en todo el componente.
export const AREAS = [
  { id: "solicitudes", es: "Solicitudes y tickets", en: "Requests & tickets" },
  { id: "datos", es: "Documentos y datos", en: "Documents & data" },
  { id: "integraciones", es: "Integraciones y herramientas", en: "Integrations & tools" },
] as const;

// 0.50 deja margen seguro frente a la columna de texto responsive
// (clamp(320px,42vw,620px) en HeroSwarm.tsx), cuyo borde derecho cae en
// ~0.35–0.47 del ancho del viewport en el rango de escritorio 900–1920px.
// 0.42 (valor anterior) quedaba DENTRO de esa columna en anchos normales
// (1280–1536px), por eso el diagrama se dibujaba debajo/encima del texto.
const DOMAIN_X0 = 0.5;
const DOMAIN_X1 = 0.985;

/** Iconos de entrada, uno por frente (§11.8, ahora 3 en vez de 4 — una sola
 * operación, no 4 áreas). x=0.50, igual a DOMAIN_X0: antes empezaba en 0.44,
 * que caía DENTRO de la columna de texto en escritorio (ver DOMAIN_X0 arriba)
 * y producía el solapamiento texto/diagrama reportado por cris. Todo el
 * diagrama (inputs, capas, núcleo, salidas) se desplazó/comprimió en conjunto
 * hacia la derecha para mantener sus proporciones relativas. */
export const INPUT_POINTS: Array<[number, number]> = [
  [0.5, 0.26],
  [0.5, 0.52],
  [0.5, 0.78],
];

/** Dos capas de nodos compartidos entre las 3 entradas (§11.8). */
export const LAYER_POINTS: Array<[number, number]> = [
  // capa 1, más cerca de las entradas
  [0.642, 0.24],
  [0.642, 0.52],
  [0.642, 0.8],
  // capa 2, más cerca del núcleo
  [0.758, 0.34],
  [0.758, 0.52],
  [0.758, 0.7],
];
export const LAYER1_COUNT = 3;

/** Núcleo único de IA (§11.4/§11.8) — los 3 frentes convergen aquí.
 * Alineado con el centro del núcleo IA 3D grande de AfterFlow.tsx (misma
 * fórmula: x0 + pw*0.45, y0 + ph*0.5 sobre el dominio DOMAIN_X0..DOMAIN_X1,
 * 0.07..0.885 en vertical) para que la bola del enjambre se pose exactamente
 * donde después aparece el núcleo 3D más grande, sin salto visual — pedido
 * de cris 2026-12-18 (antes quedaba cerca del borde derecho, x=0.869). */
export const CORE_POINT: [number, number] = [0.71825, 0.4775];
export const CORE_RADIUS = 0.09;

/** Salidas etiquetadas en el borde derecho (contenido real pendiente, §8/§11.9). */
export const OUTPUT_POINTS: Array<[number, number]> = [
  [0.976, 0.18],
  [0.976, 0.36],
  [0.976, 0.52],
  [0.976, 0.68],
  [0.976, 0.86],
];

/**
 * (Histórico v1/v2, no usado en el render de v3 — ver hero-swarm-v2-spec.md
 * §11.8. Se conserva como referencia/posible toggle, no se borra.)
 */
export const AREA_CENTERS: Array<[number, number]> = [
  [0.56, 0.27],
  [0.85, 0.27],
  [0.56, 0.75],
  [0.85, 0.75],
];
export const AREA_CORES: Array<[number, number]> = AREA_CENTERS;
export const GOVERNANCE_EDGES: Array<[number, number]> = [
  [0, 1],
  [1, 3],
  [3, 2],
  [2, 0],
];

type P = [number, number];

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Carril "antes" de un enjambre: recorre una ruta real del grafo de §12.2
 * (flow.ts), re-muestreada por longitud de arco para que u avance parejo.
 * La velocidad local cae cerca del cuello de botella (y en los bucles de
 * retrabajo), así que los granos se amontonan solos justo donde el SVG vivo
 * mostraba la cola. El último 7% es el regreso oculto (w=-1) a la entrada.
 */
function routeLUT(route: string[]): Float32Array {
  const ASPECT = 1.6;
  const poly = routePolyline(route);
  const acc = [0];
  for (let i = 1; i < poly.length; i++) {
    const dx = (poly[i][0] - poly[i - 1][0]) * ASPECT;
    const dy = poly[i][1] - poly[i - 1][1];
    acc.push(acc[i - 1] + Math.hypot(dx, dy));
  }
  const total = acc[acc.length - 1];
  const [bx, by] = FLOW_NODES[BOTTLENECK].p;
  const VIS = 0.93;
  const data = new Float32Array(LUT_W * 4);
  let j = 0;
  for (let i = 0; i < LUT_W; i++) {
    const u = i / LUT_W;
    if (u >= VIS) {
      const f = (u - VIS) / (1 - VIS);
      const a = poly[poly.length - 1];
      const b = poly[0];
      data[i * 4 + 0] = a[0] + (b[0] - a[0]) * f;
      data[i * 4 + 1] = a[1] + (b[1] - a[1]) * f;
      data[i * 4 + 2] = 3.0;
      data[i * 4 + 3] = -1;
      continue;
    }
    const s = (u / VIS) * total;
    while (j < acc.length - 2 && acc[j + 1] < s) j++;
    const seg = acc[j + 1] - acc[j] || 1;
    const f = (s - acc[j]) / seg;
    const x = poly[j][0] + (poly[j + 1][0] - poly[j][0]) * f;
    const y = poly[j][1] + (poly[j + 1][1] - poly[j][1]) * f;
    const d = Math.hypot((x - bx) * ASPECT, y - by);
    // Antes del cuello de botella (x < bx) el frenazo es fuerte: ahí está la cola.
    const before = x <= bx + 0.005 ? 1 : 0.35;
    let speed = 0.55 * (1 - 0.9 * before * Math.exp(-Math.pow(d / 0.075, 2)));
    if (poly[j][2] === 1) speed *= 0.55; // retrabajo: lento
    if (poly[j][2] === 2) speed *= 0.8; // salidas: hilo fino
    data[i * 4 + 0] = x;
    data[i * 4 + 1] = y;
    data[i * 4 + 2] = speed * (VIS * 2.4);
    data[i * 4 + 3] = 0;
  }
  return data;
}

/**
 * Trayectoria "esfera" del núcleo único (§11.4): parametrización esférica
 * (θ,φ) proyectada con perspectiva débil, barrida en espiral conforme u avanza
 * de 0 a 1 — así cada carril recorre casi toda la superficie en vez de un solo
 * anillo plano, sin necesitar rotación en tiempo real ni un segundo contexto
 * WebGL. Los 3 carriles comparten el mismo CORE_POINT con una fase de longitud
 * distinta, por eso los 3 frentes convergen en un único núcleo.
 */
// Inclinación fija del núcleo (eje x) para que los paralelos de latitud se
// lean como elipses en vez de franjas horizontales — ver nota en
// coreWireframe() más abajo. Compartida por ambas funciones para que la
// nube de partículas WebGL y las líneas SVG del wireframe queden alineadas.
const CORE_TILT = 0.4;
const CORE_TILT_COS = Math.cos(CORE_TILT);
const CORE_TILT_SIN = Math.sin(CORE_TILT);

function coreSpherePath(lane: number): Float32Array {
  const [cx, cy] = CORE_POINT;
  const R = CORE_RADIUS;
  const wraps = 9; // vueltas de longitud por barrido polo-a-polo-a-polo
  const phase = (lane / LANES) * Math.PI * 2;
  const data = new Float32Array(LUT_W * 4);
  for (let i = 0; i < LUT_W; i++) {
    const u = i / LUT_W;
    const theta = (1 - Math.cos(u * Math.PI * 2)) * (Math.PI / 2); // 0 → π → 0
    const phi = u * Math.PI * 2 * wraps + phase;
    const x3 = Math.sin(theta) * Math.cos(phi);
    const y3raw = Math.cos(theta);
    const z3raw = Math.sin(theta) * Math.sin(phi);
    // rotación alrededor del eje x: da profundidad real (oclusión) y hace
    // que las líneas de latitud dejen de ser perfectamente horizontales.
    const y3 = y3raw * CORE_TILT_COS - z3raw * CORE_TILT_SIN;
    const z3 = y3raw * CORE_TILT_SIN + z3raw * CORE_TILT_COS;
    data[i * 4 + 0] = cx + R * x3;
    data[i * 4 + 1] = cy + R * y3 * 0.94;
    data[i * 4 + 2] = 0.5; // barrido continuo, sin atasco
    data[i * 4 + 3] = 0.3 + 0.7 * (0.5 + 0.5 * z3); // profundidad → intensidad lime
  }
  return data;
}

/** LUT completa (LUT_W x LANES) para un estado. */
export function buildPaths(kind: "before" | "core", narrow = false): Float32Array {
  const out = new Float32Array(LUT_W * LANES * 4);
  for (let lane = 0; lane < LANES; lane++) {
    const row =
      kind === "before"
        ? routeLUT(SWARM_ROUTES[lane])
        : coreSpherePath(lane);
    out.set(row, lane * LUT_W * 4);
  }
  if (narrow) {
    for (let i = 0; i < LUT_W * LANES; i++) out[i * 4] = mapX(out[i * 4], true);
  }
  return out;
}

/**
 * En escritorio el diagrama vive en la mitad derecha, con el texto encima; en
 * móvil el lienzo va debajo del texto y puede usar todo el ancho, así que la
 * franja de entradas→salidas se estira a casi todo el ancho disponible.
 */
export function mapX(x: number, narrow: boolean): number {
  return narrow ? 0.08 + (x - DOMAIN_X0) * (0.86 / (DOMAIN_X1 - DOMAIN_X0)) : x;
}

function mapPts(pts: Array<[number, number]>, narrow: boolean): Array<[number, number]> {
  return pts.map(([x, y]) => [mapX(x, narrow), y] as P);
}

export function inputCenters(narrow: boolean): Array<[number, number]> {
  return mapPts(INPUT_POINTS, narrow);
}
export function layerCenters(narrow: boolean): Array<[number, number]> {
  return mapPts(LAYER_POINTS, narrow);
}
export function outputCenters(narrow: boolean): Array<[number, number]> {
  return mapPts(OUTPUT_POINTS, narrow);
}
export function corePoint(narrow: boolean): [number, number] {
  return [mapX(CORE_POINT[0], narrow), CORE_POINT[1]];
}
/** Radio del núcleo ya adaptado al encuadre (el estiramiento en móvil no es
 * uniforme en x, así que se usa un radio algo mayor para compensar). */
export function coreRadius(narrow: boolean): number {
  return narrow ? CORE_RADIUS * 1.5 : CORE_RADIUS;
}

/** Centros de las cuatro áreas ya adaptados al encuadre (histórico, sin uso en v3). */
export function areaCenters(narrow: boolean): P[] {
  return AREA_CENTERS.map(([x, y]) => [mapX(x, narrow), y] as P);
}

/**
 * Meridianos y paralelos del núcleo esférico, en coordenadas UNITARIAS (radio
 * 1, centro en el origen) — fijos, no rotan en tiempo real (§11.4). El llamador
 * los escala por `coreRadius(narrow)` y los traslada a `corePoint(narrow)`.
 *
 * Cada punto es [x, y, z]: z es la profundidad POST-inclinación (CORE_TILT),
 * positiva hacia el espectador. Sin esta inclinación los paralelos (theta fijo,
 * phi barriendo) proyectan a y=cos(theta) CONSTANTE — una línea perfectamente
 * horizontal, que se lee como una franja plana en vez de una elipse. El tilt
 * hace que la misma línea varíe en y según phi, leyéndose como una elipse 3D;
 * z sirve además para que el llamador atenúe/trocee el tramo trasero (oclusión).
 */
export function coreWireframe(): Array<Array<[number, number, number]>> {
  const steps = 40;
  const lines: Array<Array<[number, number, number]>> = [];
  const project = (theta: number, phi: number): [number, number, number] => {
    const x3 = Math.sin(theta) * Math.cos(phi);
    const y3raw = Math.cos(theta);
    const z3raw = Math.sin(theta) * Math.sin(phi);
    const y3 = y3raw * CORE_TILT_COS - z3raw * CORE_TILT_SIN;
    const z3 = y3raw * CORE_TILT_SIN + z3raw * CORE_TILT_COS;
    return [x3, y3 * 0.94, z3];
  };
  for (let p = 1; p <= 4; p++) {
    const theta = (p / 5) * Math.PI;
    const line: Array<[number, number, number]> = [];
    for (let i = 0; i <= steps; i++) {
      const phi = (i / steps) * Math.PI * 2;
      line.push(project(theta, phi));
    }
    lines.push(line);
  }
  for (let m = 0; m < 6; m++) {
    const phi = (m / 6) * Math.PI * 2;
    const line: Array<[number, number, number]> = [];
    for (let i = 0; i <= steps; i++) {
      const theta = (i / steps) * Math.PI;
      line.push(project(theta, phi));
    }
    lines.push(line);
  }
  return lines;
}

/**
 * Rasteriza el titular en un canvas 2D auxiliar y devuelve los puntos con tinta,
 * en coordenadas normalizadas del hero. Funciona en todos los navegadores; el día
 * que HTML-in-Canvas salga de prueba de origen, esta es la función a sustituir.
 */
export function titlePoints(
  lines: string[],
  font: string,
  lineHeight: number,
  boxLeft: number,
  boxTop: number,
  hostW: number,
  hostH: number,
  maxPoints: number,
): Array<[number, number]> {
  const scale = 2;
  const w = Math.max(1, Math.ceil(hostW * scale));
  const h = Math.max(1, Math.ceil(hostH * scale));
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext("2d", { willReadFrequently: true });
  if (!ctx) return [];
  ctx.scale(scale, scale);
  ctx.font = font;
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#000";
  lines.forEach((line, i) => {
    ctx.fillText(line, boxLeft, boxTop + lineHeight * (i + 0.78));
  });

  const img = ctx.getImageData(0, 0, w, h).data;
  const pts: Array<[number, number]> = [];
  const step = Math.max(1, Math.round(Math.sqrt((w * h) / Math.max(maxPoints, 1) / 6)));
  for (let y = 0; y < h; y += step) {
    for (let x = 0; x < w; x += step) {
      if (img[(y * w + x) * 4 + 3] > 128) {
        pts.push([x / w, y / h]);
      }
    }
  }
  // Mezcla determinista para que los granos no se repartan por filas.
  const rnd = mulberry32(7);
  for (let i = pts.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [pts[i], pts[j]] = [pts[j], pts[i]];
  }
  return pts;
}
