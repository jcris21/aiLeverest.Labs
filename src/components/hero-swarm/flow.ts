// Grafo dirigido del diagrama "antes" (hero-swarm-v2-spec.md §12.2).
// Una sola fuente de verdad para la geometría: el SVG vivo (BeforeFlow.tsx) y
// los carriles del enjambre WebGL (layout.ts → buildPaths("before")) leen los
// mismos nodos y las mismas curvas Bézier, así el enjambre se posa exactamente
// sobre el workflow que el espectador acaba de observar.
// Coordenadas normalizadas (0..1 sobre el lienzo, y hacia abajo), en el
// encuadre de escritorio; móvil las remapea con mapX (layout.ts).

export type NodeKind = "input" | "process" | "bottleneck" | "output";
export type EdgeKind = "flow" | "secondary" | "feedback" | "out";

export type FlowNode = {
  id: string;
  kind: NodeKind;
  p: [number, number];
  /** Servidores en paralelo (cuántos ítems atiende a la vez). */
  servers: number;
  /** Ítems por segundo que atiende cada servidor (μ). */
  rate: number;
  label?: string;
  labelEn?: string;
};

export type FlowEdge = {
  from: number;
  to: number;
  kind: EdgeKind;
  /** Puntos de control Bézier cúbicos (normalizados), de from a to. */
  c: [[number, number], [number, number], [number, number], [number, number]];
};

const N = (
  id: string,
  kind: NodeKind,
  p: [number, number],
  servers: number,
  rate: number,
  label?: string,
  labelEn?: string,
): FlowNode => ({ id, kind, p, servers, rate, label, labelEn });

// μ del cuello de botella muy por debajo de la llegada total (~3,4 ítems/s):
// la cola crece sola, y al llenarse bloquea a las etapas anteriores.
export const FLOW_NODES: FlowNode[] = [
  N("in0", "input", [0.5, 0.26], 9, 99, "solicitudes y tickets", "requests & tickets"),
  N("in1", "input", [0.5, 0.52], 9, 99, "documentos y datos", "documents & data"),
  N("in2", "input", [0.5, 0.78], 9, 99, "integraciones", "integrations"),
  N("a0", "process", [0.585, 0.18], 1, 1.9, "recepción", "intake"),
  N("a1", "process", [0.59, 0.4], 2, 1.5, "clasificación", "classification"),
  N("a2", "process", [0.59, 0.63], 2, 1.5, "validación", "validation"),
  N("a3", "process", [0.585, 0.84], 1, 1.9, "carga manual", "manual entry"),
  N("b0", "process", [0.675, 0.28], 1, 1.8, "revisión", "review"),
  N("b1", "process", [0.68, 0.52], 2, 1.6, "conciliación", "reconciliation"),
  N("b2", "process", [0.675, 0.76], 1, 1.8, "corrección", "correction"),
  N("c0", "process", [0.765, 0.4], 1, 2.3, "aprobación", "approval"),
  N("c1", "process", [0.765, 0.65], 1, 2.3, "escalamiento", "escalation"),
  N("bn", "bottleneck", [0.869, 0.52], 1, 0.95, "cuello de botella", "bottleneck"),
  N("o0", "output", [0.965, 0.24], 9, 99),
  N("o1", "output", [0.97, 0.42], 9, 99),
  N("o2", "output", [0.97, 0.62], 9, 99),
  N("o3", "output", [0.965, 0.8], 9, 99),
];

const IDX: Record<string, number> = Object.fromEntries(FLOW_NODES.map((n, i) => [n.id, i]));
const P = (id: string) => FLOW_NODES[IDX[id]].p;

/** Curva "de cableado": tangentes horizontales, como un diagrama editorial. */
function wire(a: string, b: string, kind: EdgeKind = "flow"): FlowEdge {
  const p0 = P(a);
  const p3 = P(b);
  const dx = (p3[0] - p0[0]) * 0.48;
  return {
    from: IDX[a],
    to: IDX[b],
    kind,
    c: [p0, [p0[0] + dx, p0[1]], [p3[0] - dx, p3[1]], p3],
  };
}

/** Curva con controles explícitos (desplazamientos relativos a cada extremo). */
function arc(a: string, b: string, kind: EdgeKind, d0: [number, number], d1: [number, number]): FlowEdge {
  const p0 = P(a);
  const p3 = P(b);
  return {
    from: IDX[a],
    to: IDX[b],
    kind,
    c: [p0, [p0[0] + d0[0], p0[1] + d0[1]], [p3[0] + d1[0], p3[1] + d1[1]], p3],
  };
}

export const FLOW_EDGES: FlowEdge[] = [
  // entradas → etapa A (dos cruzan en diagonal larga: lectura de caos)
  wire("in0", "a0"),
  wire("in0", "a1"),
  wire("in0", "a2"),
  wire("in1", "a1"),
  wire("in1", "a2"),
  wire("in2", "a1"),
  wire("in2", "a2"),
  wire("in2", "a3"),
  // etapa A → etapa B
  wire("a0", "b0"),
  wire("a0", "b1"),
  wire("a1", "b0"),
  wire("a1", "b1"),
  wire("a2", "b1"),
  wire("a2", "b2"),
  wire("a3", "b1"),
  wire("a3", "b2"),
  // etapa B → etapa C (todo converge en dos aprobadores)
  wire("b0", "c0"),
  wire("b0", "c1"),
  wire("b1", "c0"),
  wire("b1", "c1"),
  wire("b2", "c0"),
  wire("b2", "c1"),
  // embudo hacia el cuello de botella
  wire("c0", "bn"),
  wire("c1", "bn"),
  // salidas: hilos delgados, casi sin caudal
  wire("bn", "o0", "out"),
  wire("bn", "o1", "out"),
  wire("bn", "o2", "out"),
  wire("bn", "o3", "out"),
  // ruta secundaria: atajo manual que rodea la etapa B por debajo
  arc("a3", "c1", "secondary", [0.08, 0.07], [-0.06, 0.13]),
  // bucles de feedback (retrabajo), integrados en la misma red
  arc("c0", "a1", "feedback", [0.0, -0.3], [0.0, -0.3]),
  arc("bn", "b2", "feedback", [0.0, 0.36], [0.06, 0.2]),
];

/** Aristas salientes de cada nodo, ya agrupadas. */
export const OUT_EDGES: number[][] = FLOW_NODES.map((_, i) =>
  FLOW_EDGES.map((e, j) => (e.from === i ? j : -1)).filter((j) => j >= 0),
);

export const BOTTLENECK = IDX.bn;

/** Probabilidad de mandar un ítem por la arista de retrabajo/atajo, si la hay. */
export const DETOUR_P: Record<EdgeKind, number> = {
  flow: 1,
  out: 1,
  secondary: 0.22,
  feedback: 0.17,
};

/** Rutas del enjambre (una por carril): cubren todas las aristas del grafo,
 * incluidos los dos bucles de feedback y el atajo secundario. */
export const SWARM_ROUTES: string[][] = [
  ["in0", "a0", "b0", "c0", "bn", "o0"],
  ["in0", "a1", "b1", "c0", "bn", "o1"],
  ["in0", "a2", "b1", "c1", "bn", "o2"],
  ["in1", "a1", "b0", "c1", "bn", "o1"],
  ["in1", "a2", "b2", "c1", "bn", "o3"],
  ["in1", "a2", "b1", "c0", "bn", "o0"],
  ["in2", "a3", "b2", "c0", "bn", "o2"],
  ["in2", "a2", "b2", "c1", "bn", "o3"],
  ["in2", "a1", "b0", "c1", "bn", "o1"],
  ["in0", "a0", "b1", "c0", "a1", "b1", "c1", "bn", "o2"],
  ["in2", "a3", "b1", "c0", "bn", "b2", "c1", "bn", "o3"],
  ["in2", "a3", "c1", "bn", "o0"],
];

export function bezier(c: FlowEdge["c"], t: number): [number, number] {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const d = 3 * u * t * t;
  const e = t * t * t;
  return [
    a * c[0][0] + b * c[1][0] + d * c[2][0] + e * c[3][0],
    a * c[0][1] + b * c[1][1] + d * c[2][1] + e * c[3][1],
  ];
}

export function edgeBetween(a: string, b: string): FlowEdge {
  const e = FLOW_EDGES.find((x) => x.from === IDX[a] && x.to === IDX[b]);
  if (!e) throw new Error(`flow: no hay arista ${a}→${b}`);
  return e;
}

/** Ruta como polilínea densa (normalizada) + bandera de feedback por punto. */
export function routePolyline(route: string[], perEdge = 96): Array<[number, number, number]> {
  const pts: Array<[number, number, number]> = [];
  for (let k = 0; k < route.length - 1; k++) {
    const e = edgeBetween(route[k], route[k + 1]);
    const slow = e.kind === "feedback" ? 1 : e.kind === "out" ? 2 : 0;
    for (let i = k === 0 ? 0 : 1; i <= perEdge; i++) {
      const [x, y] = bezier(e.c, i / perEdge);
      pts.push([x, y, slow]);
    }
  }
  return pts;
}
