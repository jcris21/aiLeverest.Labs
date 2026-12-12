// Geometría del hero, en coordenadas normalizadas (0..1 sobre el canvas, y hacia abajo).
// Produce dos "LUT" de caminos cerrados de LUT_W muestras por carril:
//   B = cuatro áreas de negocio, cada una con su flujo embotellado
//   C = una sola operación fluida con núcleos de IA
// Cada muestra guarda (x, y, velocidadLocal, w). w ≥ 0 es la cercanía a un
// núcleo de IA; w < 0 oculta el grano (tramo de retorno fuera del lienzo).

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

/** Núcleos de IA sobre el tronco común del diagrama "después". */
export const CORES: Array<[number, number]> = [
  [0.57, 0.51],
  [0.67, 0.51],
  [0.77, 0.51],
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

/**
 * Flujo embotellado dentro del área: un recorrido que va y vuelve sobre sí mismo,
 * con dos cuellos donde la velocidad local cae casi a cero.
 */
function tangledPath(cx: number, cy: number, seed: number): Float32Array {
  const rnd = mulberry32(seed);
  const hw = 0.085;
  const hh = 0.095;
  // Recorrido que va y vuelve sobre sí mismo, distinto en cada área.
  const ctrl: P[] = [];
  const steps = 12;
  const rot = rnd() * Math.PI;
  const harm = 1.5 + Math.floor(rnd() * 3) * 0.5; // 1.5, 2 o 2.5 lazos
  const pinch = [2 + Math.floor(rnd() * 3), 7 + Math.floor(rnd() * 3)];
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const loop = pinch.includes(i) ? 0.3 : 1;
    const px = Math.cos(a) * hw * loop;
    const py = Math.sin(a * harm + 0.4) * hh * (0.55 + 0.45 * rnd()) * loop;
    ctrl.push([
      cx + px * Math.cos(rot) - py * Math.sin(rot) * 0.6,
      cy + px * Math.sin(rot) * 0.6 + py * Math.cos(rot),
    ]);
  }
  const pts = closedSpline(ctrl, LUT_W);

  const jam = [0.18 + rnd() * 0.12, 0.58 + rnd() * 0.12];
  const data = new Float32Array(LUT_W * 4);
  for (let i = 0; i < LUT_W; i++) {
    const u = i / LUT_W;
    let speed = 0.55;
    for (const j of jam) {
      const g = Math.exp(-Math.pow(du(u, j) / 0.035, 2));
      speed *= 1 - 0.94 * g;
    }
    data[i * 4 + 0] = pts[i][0];
    data[i * 4 + 1] = pts[i][1];
    data[i * 4 + 2] = speed;
    data[i * 4 + 3] = 0; // sin núcleos de IA en el estado atascado
  }
  return data;
}

/**
 * Carril de la organización fusionada: sale del área, entra en el tronco común,
 * atraviesa los tres núcleos de IA, sale por la derecha y vuelve por fuera del
 * lienzo (tramo invisible y muy rápido) para cerrar el ciclo.
 */
function lanePath(lane: number): Float32Array {
  const [ax, ay] = AREA_CENTERS[lane];
  const off = (lane - 1.5) * 0.011; // los cuatro carriles casi se superponen
  const trunkY = 0.51 + off;
  const ctrl: P[] = [
    [ax, ay], // 0 · el área
    [ax - 0.02, ay + (0.51 - ay) * 0.55],
    [0.47, trunkY], // 2 · entrada al tronco común
    [CORES[0][0], trunkY], // 3
    [CORES[1][0], trunkY], // 4
    [CORES[2][0], trunkY], // 5
    [0.88, trunkY + (lane - 1.5) * 0.02], // 6 · salida
    [1.35, trunkY - 0.1], // 7 · ya fuera del lienzo
    [1.6, -0.6], // 8
    [ax + 0.3, ay - (0.51 - ay) * 0.9], // 9 · sigue fuera del lienzo
    // 10 · reaparece justo al lado del área, alineado con la salida hacia el
    // tronco, para que la curva no se dispare fuera del encuadre.
    [ax + 0.1, ay - (0.51 - ay) * 0.35],
  ];
  const pts = closedSpline(ctrl, LUT_W);
  const n = ctrl.length;

  // Tramo de retorno: entre los nodos 7 y 10, fuera del lienzo.
  const uReturnStart = 6.15 / n;
  const uReturnEnd = 10.97 / n;

  const data = new Float32Array(LUT_W * 4);
  for (let i = 0; i < LUT_W; i++) {
    const u = i / LUT_W;
    const returning = u > uReturnStart && u < uReturnEnd;
    let speed = returning ? 9.0 : 1.5;
    let core = 0;
    if (returning) {
      // Se desvanece al salir y reaparece al volver a entrar por arriba.
      const r = (u - uReturnStart) / (uReturnEnd - uReturnStart);
      core = -Math.min(1, r / 0.06, (1 - r) / 0.05);
    } else {
      for (let c = 0; c < CORES.length; c++) {
        const uc = (3 + c) / n;
        const g = Math.exp(-Math.pow(du(u, uc) / 0.026, 2));
        core = Math.max(core, g);
        // Pequeña pausa de proceso en el núcleo y acelerón a la salida.
        speed *= 1 - 0.45 * g;
      }
      speed *= 1 + 0.6 * Math.exp(-Math.pow(du(u, 5.7 / n) / 0.05, 2));
    }
    data[i * 4 + 0] = pts[i][0];
    data[i * 4 + 1] = pts[i][1];
    data[i * 4 + 2] = speed;
    data[i * 4 + 3] = core;
  }
  return data;
}

/** LUT completa (LUT_W x LANES) para un estado. */
export function buildPaths(kind: "jam" | "flow", narrow = false): Float32Array {
  const out = new Float32Array(LUT_W * LANES * 4);
  for (let lane = 0; lane < LANES; lane++) {
    const row =
      kind === "jam"
        ? tangledPath(AREA_CENTERS[lane][0], AREA_CENTERS[lane][1], 1000 + lane * 97)
        : lanePath(lane);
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
