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

export const LUT_W = 512;
export const LANES = 3;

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

/** Núcleo único de IA (§11.4/§11.8) — los 3 frentes convergen aquí. */
export const CORE_POINT: [number, number] = [0.869, 0.52];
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

/** Dónde se posa el caos propio de cada área en el carril "antes" — entre su
 * entrada y la capa de nodos, no en una celda 2x2 aislada (§11.8). */
const BEFORE_CENTERS: Array<[number, number]> = [
  [0.571, 0.26],
  [0.571, 0.52],
  [0.571, 0.78],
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

/** Catmull-Rom cerrado: devuelve `n` puntos equiespaciados en parámetro. */
function closedSpline(pts: P[], n: number): P[] {
  const m = pts.length;
  const out: P[] = [];
  for (let k = 0; k < n; k++) {
    const t = (k / n) * m;
    const i = Math.floor(t);
    const f = t - i;
    const p0 = pts[(i - 1 + m) % m];
    const p1 = pts[i % m];
    const p2 = pts[(i + 1) % m];
    const p3 = pts[(i + 2) % m];
    const f2 = f * f;
    const f3 = f2 * f;
    const x =
      0.5 *
      (2 * p1[0] +
        (-p0[0] + p2[0]) * f +
        (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * f2 +
        (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * f3);
    const y =
      0.5 *
      (2 * p1[1] +
        (-p0[1] + p2[1]) * f +
        (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * f2 +
        (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * f3);
    out.push([x, y]);
  }
  return out;
}

/** Distancia circular en el parámetro u (ambos en [0,1)). */
function du(a: number, b: number) {
  const d = Math.abs(a - b);
  return Math.min(d, 1 - d);
}

/** Construye la LUT de un camino cerrado ya con velocidad local aplicada. */
function buildFromControl(ctrl: P[], jam: Array<[number, number]>, core = 0): Float32Array {
  const pts = closedSpline(ctrl, LUT_W);
  const data = new Float32Array(LUT_W * 4);
  for (let i = 0; i < LUT_W; i++) {
    const u = i / LUT_W;
    let speed = 0.55;
    for (const [center, width] of jam) {
      const g = Math.exp(-Math.pow(du(u, center) / width, 2));
      speed *= 1 - 0.94 * g;
    }
    data[i * 4 + 0] = pts[i][0];
    data[i * 4 + 1] = pts[i][1];
    data[i * 4 + 2] = speed;
    data[i * 4 + 3] = core;
  }
  return data;
}

/** Ventas: embudo que se angosta — entra ancho, se estrecha en un cuello, vuelve a abrirse. */
function funnelPath(cx: number, cy: number, seed: number, scale = 1): Float32Array {
  const rnd = mulberry32(seed);
  const hw = 0.095 * scale;
  const hh = 0.08 * scale;
  const rot = (rnd() - 0.5) * 0.3;
  const ctrl: P[] = [
    [cx - hw, cy - hh], // boca ancha, arriba-izq
    [cx - hw * 0.55, cy - hh * 0.3],
    [cx, cy], // cuello
    [cx + hw * 0.55, cy + hh * 0.3],
    [cx + hw, cy + hh], // boca ancha, abajo-der
    [cx + hw * 0.6, cy + hh * 0.9],
    [cx, cy + hh * 1.05], // vuelta por abajo
    [cx - hw * 0.6, cy + hh * 0.9],
  ];
  for (const p of ctrl) {
    const dx = p[0] - cx;
    const dy = p[1] - cy;
    p[0] = cx + dx * Math.cos(rot) - dy * Math.sin(rot);
    p[1] = cy + dx * Math.sin(rot) + dy * Math.cos(rot);
  }
  // Un único cuello angosto: el paso por el centro (u≈0.25) cae casi a cero.
  return buildFromControl(ctrl, [[0.25, 0.03]]);
}

/** Operaciones: cruce que se bloquea — dos lazos que se cruzan en el centro del área. */
function crossingPath(cx: number, cy: number, seed: number, scale = 1): Float32Array {
  const rnd = mulberry32(seed);
  const hw = 0.09 * scale;
  const hh = 0.095 * scale;
  const rot = Math.PI / 4 + (rnd() - 0.5) * 0.2;
  // Figura en forma de "X" cerrada: dos lazos opuestos que comparten el centro.
  const ctrl: P[] = [
    [cx - hw, cy - hh],
    [cx - hw * 0.15, cy - hh * 0.15],
    [cx + hw, cy - hh],
    [cx + hw * 0.15, cy + hh * 0.15],
    [cx + hw, cy + hh],
    [cx + hw * 0.15, cy - hh * 0.15],
    [cx - hw, cy + hh],
    [cx - hw * 0.15, cy + hh * 0.15],
  ];
  for (const p of ctrl) {
    const dx = p[0] - cx;
    const dy = p[1] - cy;
    p[0] = cx + dx * Math.cos(rot) - dy * Math.sin(rot);
    p[1] = cy + dx * Math.sin(rot) + dy * Math.cos(rot);
  }
  // Dos pasos por el cruce central (u≈0.25 y u≈0.75), ambos casi detenidos.
  return buildFromControl(ctrl, [
    [0.25, 0.028],
    [0.75, 0.028],
  ]);
}

/** Finanzas: cola serial — óvalo alargado, un único punto de cola cerca de un extremo. */
function queuePath(cx: number, cy: number, seed: number, scale = 1): Float32Array {
  const rnd = mulberry32(seed);
  const hw = 0.1 * scale;
  const hh = 0.04 * scale;
  const rot = (rnd() - 0.5) * 0.25;
  const steps = 10;
  const ctrl: P[] = [];
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const px = Math.cos(a) * hw;
    const py = Math.sin(a) * hh;
    ctrl.push([
      cx + px * Math.cos(rot) - py * Math.sin(rot),
      cy + px * Math.sin(rot) + py * Math.cos(rot),
    ]);
  }
  // Un cuello largo y angosto cerca del inicio de la cola (más "serial" que el embudo).
  return buildFromControl(ctrl, [[0.08, 0.05]]);
}

/** Atención: rueda que se satura — anillo con un único punto de fricción que gira despacio. */
function wheelPath(cx: number, cy: number, seed: number, scale = 1): Float32Array {
  const rnd = mulberry32(seed);
  const r = (0.085 + rnd() * 0.01) * scale;
  const squeeze = 0.78 + rnd() * 0.08;
  const steps = 14;
  const ctrl: P[] = [];
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const pinch = i === 0 ? squeeze : 1;
    ctrl.push([cx + Math.cos(a) * r * pinch, cy + Math.sin(a) * r * pinch]);
  }
  // Fricción amplia y pareja, como una rueda que nunca llega a detenerse del todo.
  return buildFromControl(ctrl, [[0.0, 0.065]]);
}

const BOTTLENECKS = [funnelPath, crossingPath, queuePath, wheelPath];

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
        ? BOTTLENECKS[lane](BEFORE_CENTERS[lane][0], BEFORE_CENTERS[lane][1], 1000 + lane * 97, 0.8)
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
