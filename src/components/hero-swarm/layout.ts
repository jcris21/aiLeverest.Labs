// Geometría del hero, en coordenadas normalizadas (0..1 sobre el canvas, y hacia abajo).
// Produce dos "LUT" de caminos cerrados de LUT_W muestras por carril:
//   B = cuatro áreas de negocio, cada una con su propio diagrama de embotellado
//       (un patrón distinto por área, ver hero-swarm-v2-spec.md §4)
//   C = cada área reorganizada alrededor de su propio núcleo de IA — sin tronco
//       compartido; la capa que conecta los 4 núcleos ("gobernanza") se dibuja
//       aparte, como overlay SVG, ver HeroSwarm.tsx y GOVERNANCE_EDGES más abajo.
// Cada muestra guarda (x, y, velocidadLocal, w). w ≥ 0 es la cercanía al núcleo
// propio del área; w < 0 oculta el grano (tramo de retorno fuera del lienzo).

export const LUT_W = 512;
export const LANES = 4;

export const AREAS = [
  { id: "ventas", es: "Ventas", en: "Sales" },
  { id: "operaciones", es: "Operaciones", en: "Operations" },
  { id: "finanzas", es: "Finanzas", en: "Finance" },
  { id: "atencion", es: "Atención al cliente", en: "Customer service" },
] as const;

/** Centro de cada área en el diagrama "antes" (2x2, desplazado a la derecha). */
export const AREA_CENTERS: Array<[number, number]> = [
  [0.56, 0.27],
  [0.85, 0.27],
  [0.56, 0.75],
  [0.85, 0.75],
];

/**
 * Núcleo de IA propio de cada área (uno por área, no compartido). Cada área
 * resuelve su propio cuello de botella en el mismo lugar donde vive — no hay
 * viaje a un tronco central. La capa de gobernanza que los conecta se dibuja
 * por encima, en React, usando estas mismas coordenadas (ver GOVERNANCE_EDGES).
 */
export const AREA_CORES: Array<[number, number]> = AREA_CENTERS;

/**
 * Grafo de la capa de gobernanza: qué pares de núcleos de área conecta la IA
 * que los gobierna. Perímetro del 2x2 (arriba, derecha, abajo, izquierda) —
 * ver hero-swarm-v2-spec.md §5.1.2.
 */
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
function funnelPath(cx: number, cy: number, seed: number): Float32Array {
  const rnd = mulberry32(seed);
  const hw = 0.095;
  const hh = 0.08;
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
function crossingPath(cx: number, cy: number, seed: number): Float32Array {
  const rnd = mulberry32(seed);
  const hw = 0.09;
  const hh = 0.095;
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
function queuePath(cx: number, cy: number, seed: number): Float32Array {
  const rnd = mulberry32(seed);
  const hw = 0.1;
  const hh = 0.04;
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
function wheelPath(cx: number, cy: number, seed: number): Float32Array {
  const rnd = mulberry32(seed);
  const r = 0.085 + rnd() * 0.01;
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
 * Núcleo propio del área: anillo hueco alrededor de AREA_CORES[lane], sin viaje
 * fuera del lienzo — el grano nunca deja su área (ver hero-swarm-v2-spec.md §5).
 */
function areaCorePath(lane: number): Float32Array {
  const [cx, cy] = AREA_CORES[lane];
  const r = 0.052;
  const steps = 16;
  const ctrl: P[] = [];
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    ctrl.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.92]);
  }
  const pts = closedSpline(ctrl, LUT_W);
  const data = new Float32Array(LUT_W * 4);
  for (let i = 0; i < LUT_W; i++) {
    data[i * 4 + 0] = pts[i][0];
    data[i * 4 + 1] = pts[i][1];
    data[i * 4 + 2] = 0.8;
    data[i * 4 + 3] = 1; // siempre dentro del núcleo — sin tramo oculto
  }
  return data;
}

/** LUT completa (LUT_W x LANES) para un estado. */
export function buildPaths(kind: "bottleneck" | "core", narrow = false): Float32Array {
  const out = new Float32Array(LUT_W * LANES * 4);
  for (let lane = 0; lane < LANES; lane++) {
    const row =
      kind === "bottleneck"
        ? BOTTLENECKS[lane](AREA_CENTERS[lane][0], AREA_CENTERS[lane][1], 1000 + lane * 97)
        : areaCorePath(lane);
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
 * franja 0.44–1.00 se estira a 0.10–0.92.
 */
export function mapX(x: number, narrow: boolean): number {
  return narrow ? 0.1 + (x - 0.44) * (0.82 / 0.56) : x;
}

/** Centros de las cuatro áreas ya adaptados al encuadre. */
export function areaCenters(narrow: boolean): P[] {
  return AREA_CENTERS.map(([x, y]) => [mapX(x, narrow), y] as P);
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
