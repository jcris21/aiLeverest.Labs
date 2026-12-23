"use client";

// Diagrama "después" (referencias de cris: NucleoIA.png + NEWFLUJO.png).
// Cuando el enjambre se retira aparece, todo a la vez:
//  - un núcleo IA 3D (Three.js, core3d.ts) medio grande en el centro del panel,
//    girando sobre sí mismo, con 4 mini núcleos alrededor;
//  - el flujo optimizado AI-first, compacto: entradas → mini núcleos → núcleo →
//    salidas, con pulsos de datos que van y vuelven (misma técnica que el
//    diagrama "antes": ítems sobre cada arista con getPointAtLength);
//  - leyenda de efectividad 10x y un supervisor humano que valida los outputs.

import { useEffect, useMemo, useRef, useState } from "react";
import { corePoint, mapX } from "./layout";
import type { Core3D } from "./core3d";

const INK = "#1A1A1A";
const MUTED = "#6B675F";
const PAPER = "#FFF6E6";
const FRAME = "#111111";
const LIME = "#CDF13B";
const PERI = "#5B8CFF";
const PERI_DARK = "#2F4FB8";
const GREEN = "#2F9E5B";
const MONO = "'JetBrains Mono', 'JetBrains Mono fallback', ui-monospace, monospace";
const SERIF = "'Fraunces', 'Fraunces fallback', Georgia, serif";

const INPUTS: Record<"es" | "en", string[]> = {
  es: ["solicitudes", "documentos", "integraciones"],
  en: ["requests", "documents", "integrations"],
};
const OUTPUTS: Record<"es" | "en", string[]> = {
  es: ["propuesta", "conciliación", "reporte", "respuesta", "orden", "alerta"],
  en: ["proposal", "reconcile", "report", "reply", "order", "alert"],
};
const MINI_LABELS: Record<"es" | "en", string[]> = {
  es: ["IA · captura", "IA · clasifica", "IA · decide", "IA · ejecuta"],
  en: ["AI · captures", "AI · classifies", "AI · decides", "AI · executes"],
};

// Índices de nodo.
const IN = [0, 1, 2];
const M_TL = 3;
const M_BL = 4;
const M_TR = 5;
const M_BR = 6;
const CORE = 7;
const FORK = 8;
const FUNNEL = 9;
const OUT = [10, 11, 12, 13, 14, 15];
const SUP = 16;
/** Nodo → índice de unidad 3D (0 = núcleo grande, 1–4 = mini). */
const UNIT_OF: Record<number, number> = { [CORE]: 0, [M_TL]: 1, [M_BL]: 2, [M_TR]: 3, [M_BR]: 4 };

type Kind = "in" | "ai" | "back" | "out" | "review";
type Edge = { a: number; b: number; kind: Kind; rate: number };

const EDGES: Edge[] = [
  // Entradas: muchas líneas que convergen en los mini núcleos de captura (NEWFLUJO).
  { a: IN[0], b: M_TL, kind: "in", rate: 0.9 },
  { a: IN[0], b: M_BL, kind: "in", rate: 0.5 },
  { a: IN[1], b: M_TL, kind: "in", rate: 0.6 },
  { a: IN[1], b: CORE, kind: "in", rate: 0.9 },
  { a: IN[1], b: M_BL, kind: "in", rate: 0.6 },
  { a: IN[2], b: M_TL, kind: "in", rate: 0.5 },
  { a: IN[2], b: M_BL, kind: "in", rate: 0.9 },
  // Malla IA: enrutar (arriba), filtrar (abajo) y pasar por el núcleo.
  { a: M_TL, b: FORK, kind: "ai", rate: 0.8 },
  { a: FORK, b: M_TR, kind: "ai", rate: 0.8 },
  { a: M_BL, b: FUNNEL, kind: "ai", rate: 0.8 },
  { a: FUNNEL, b: M_BR, kind: "ai", rate: 0.8 },
  { a: M_TL, b: CORE, kind: "ai", rate: 1.1 },
  { a: M_BL, b: CORE, kind: "ai", rate: 1.1 },
  { a: CORE, b: M_TR, kind: "ai", rate: 1.1 },
  { a: CORE, b: M_BR, kind: "ai", rate: 1.1 },
  // Retorno (el núcleo responde a los mini núcleos): pulsos que "reciben".
  { a: CORE, b: M_TL, kind: "back", rate: 0.55 },
  { a: CORE, b: M_BL, kind: "back", rate: 0.55 },
  { a: M_TR, b: CORE, kind: "back", rate: 0.45 },
  { a: M_BR, b: CORE, kind: "back", rate: 0.45 },
  // Haz verde hacia las salidas.
  { a: M_TR, b: OUT[0], kind: "out", rate: 0.7 },
  { a: M_TR, b: OUT[1], kind: "out", rate: 0.7 },
  { a: M_TR, b: OUT[2], kind: "out", rate: 0.6 },
  { a: CORE, b: OUT[2], kind: "out", rate: 0.6 },
  { a: CORE, b: OUT[3], kind: "out", rate: 0.6 },
  { a: M_BR, b: OUT[3], kind: "out", rate: 0.6 },
  { a: M_BR, b: OUT[4], kind: "out", rate: 0.7 },
  { a: M_BR, b: OUT[5], kind: "out", rate: 0.7 },
  // Supervisor humano: cada output pasa por su revisión.
  ...OUT.map((o) => ({ a: o, b: SUP, kind: "review" as Kind, rate: 0 })),
];

const COLOR: Record<Kind, string> = { in: PERI, ai: PERI_DARK, back: "#8FB800", out: GREEN, review: "#8FB800" };
const POOL = 140;
const TRAIL = 3;
const SAMPLE_PX = 3;

type Geo = {
  w: number;
  h: number;
  p: Array<[number, number]>;
  R: number; // radio del núcleo grande
  r: number; // radio de un mini núcleo
  pillW: number;
  pillH: number;
  inR: number;
  supR: number;
  font: number;
};

function makeGeo(w: number, h: number, narrow: boolean): Geo {
  const x0 = mapX(0.5, narrow) * w;
  const x1 = mapX(0.985, narrow) * w;
  const y0 = (narrow ? 0.04 : 0.07) * h;
  const y1 = (narrow ? 0.96 : 0.885) * h;
  const pw = x1 - x0;
  const ph = y1 - y0;
  const S = Math.min(pw, ph);
  // Mismo punto que CORE_POINT en layout.ts — el núcleo 3D grande aparece
  // exactamente donde el enjambre se posó, sin salto (pedido de cris).
  const [coreXN, coreYN] = corePoint(narrow);
  const cx = coreXN * w;
  const cy = coreYN * h;
  const R = S * 0.145;
  const r = R * 0.36;
  const dx = pw * 0.215;
  const dy = ph * 0.245;
  const pillW = Math.min(104, pw * 0.165);
  const pillH = narrow ? 16 : 22;
  const outX = x1 - pillW / 2;
  const p: Array<[number, number]> = [];
  [-0.27, 0, 0.27].forEach((k) => p.push([x0 + pw * 0.045, cy + k * ph]));
  p[M_TL] = [cx - dx, cy - dy];
  p[M_BL] = [cx - dx, cy + dy];
  p[M_TR] = [cx + dx, cy - dy];
  p[M_BR] = [cx + dx, cy + dy];
  p[CORE] = [cx, cy];
  p[FORK] = [cx, cy - dy - ph * 0.04];
  p[FUNNEL] = [cx, cy + dy + ph * 0.04];
  OUT.forEach((n, i) => (p[n] = [outX, cy + (-0.4 + i * 0.112) * ph]));
  p[SUP] = [outX, cy + 0.33 * ph];
  return { w, h, p, R, r, pillW, pillH, inR: narrow ? 9 : 14, supR: narrow ? 12 : 19, font: narrow ? 8.5 : 10.5 };
}

function edgeD(e: Edge, g: Geo) {
  let ax = g.p[e.a][0];
  let bx = g.p[e.b][0];
  const ay = g.p[e.a][1];
  const by = g.p[e.b][1];
  // Las salidas se conectan por el borde izquierdo de la píldora.
  if (OUT.includes(e.b)) bx -= g.pillW / 2;
  if (OUT.includes(e.a)) ax += g.pillW / 2;
  if (e.kind === "review") {
    // Carril vertical a la derecha de las salidas, bajando hasta el supervisor.
    const rail = g.p[SUP][0] + g.pillW / 2 + 7;
    return `M ${ax.toFixed(1)} ${ay.toFixed(1)} H ${rail.toFixed(1)} V ${(by - g.supR * 1.6).toFixed(1)} L ${(bx + g.supR * 0.55).toFixed(1)} ${(by - g.supR * 0.85).toFixed(1)}`;
  }
  const dx = bx - ax;
  const dy = by - ay;
  const horiz = Math.abs(dx) >= Math.abs(dy) * 0.6;
  // Los retornos se curvan hacia el otro lado para no tapar la ida.
  const bend = e.kind === "back" ? 0.22 : 0;
  const nx = -dy * bend;
  const ny = dx * bend;
  const c1 = horiz ? [ax + dx * 0.5 + nx, ay + ny] : [ax + nx, ay + dy * 0.5 + ny];
  const c2 = horiz ? [bx - dx * 0.5 + nx, by + ny] : [bx + nx, by - dy * 0.5 + ny];
  return `M ${ax.toFixed(1)} ${ay.toFixed(1)} C ${c1[0].toFixed(1)} ${c1[1].toFixed(1)}, ${c2[0].toFixed(1)} ${c2[1].toFixed(1)}, ${bx.toFixed(1)} ${by.toFixed(1)}`;
}

function InputGlyph({ i, x, y, r }: { i: number; x: number; y: number; r: number }) {
  const g = r * 0.42;
  if (i === 0)
    return <path d={`M ${x - g} ${y - g * 0.5} L ${x + g} ${y - g * 0.5} L ${x} ${y + g * 0.8} Z`} fill="none" stroke={FRAME} strokeWidth={1.3} strokeLinejoin="round" />;
  if (i === 1)
    return (
      <g stroke={FRAME} strokeWidth={1.3} strokeLinecap="round">
        <path d={`M ${x - g} ${y - g * 0.5} H ${x + g}`} />
        <path d={`M ${x - g} ${y + g * 0.05} H ${x + g}`} />
        <path d={`M ${x - g} ${y + g * 0.6} H ${x + g * 0.4}`} />
      </g>
    );
  return (
    <g stroke={FRAME} strokeWidth={1.3} fill="none">
      <circle cx={x - g * 0.4} cy={y + g * 0.15} r={g * 0.48} />
      <circle cx={x + g * 0.4} cy={y + g * 0.15} r={g * 0.48} />
    </g>
  );
}

/** Triángulo de entrada (como NEWFLUJO) con borde de marca y sombra dura. */
function InputNode({ i, x, y, r }: { i: number; x: number; y: number; r: number }) {
  const tri = (ox: number, oy: number) =>
    `M ${x + ox} ${y - r * 1.05 + oy} L ${x + r * 1.05 + ox} ${y + r * 0.75 + oy} L ${x - r * 1.05 + ox} ${y + r * 0.75 + oy} Z`;
  return (
    <g>
      <path d={tri(2.5, 2.5)} fill={FRAME} />
      <path d={tri(0, 0)} fill={PAPER} stroke={FRAME} strokeWidth={1.8} strokeLinejoin="round" />
      <InputGlyph i={i} x={x} y={y + r * 0.15} r={r} />
    </g>
  );
}

function ForkGlyph({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <g stroke={PERI_DARK} strokeWidth={1.6} fill="none" strokeLinecap="round">
      <circle cx={x} cy={y + s * 0.55} r={s * 0.16} fill={PAPER} />
      <path d={`M ${x} ${y + s * 0.4} V ${y} M ${x} ${y} L ${x - s * 0.45} ${y - s * 0.45} M ${x} ${y} L ${x + s * 0.45} ${y - s * 0.45}`} />
      <path d={`M ${x + s * 0.2} ${y - s * 0.5} L ${x + s * 0.47} ${y - s * 0.47} L ${x + s * 0.5} ${y - s * 0.2}`} />
    </g>
  );
}

function FunnelGlyph({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <g>
      <path
        d={`M ${x - s * 0.55} ${y - s * 0.35} H ${x + s * 0.55} L ${x + s * 0.12} ${y + s * 0.15} V ${y + s * 0.5} L ${x - s * 0.12} ${y + s * 0.6} V ${y + s * 0.15} Z`}
        fill={LIME}
        stroke={FRAME}
        strokeWidth={1.4}
        strokeLinejoin="round"
      />
      {[-0.3, 0, 0.3].map((k, i) => (
        <circle key={i} cx={x + k * s} cy={y - s * 0.55 - (i % 2) * s * 0.12} r={s * 0.08} fill={PERI} />
      ))}
    </g>
  );
}

/** Supervisor humano: valida cada output antes de que salga. */
function Supervisor({
  x,
  y,
  r,
  font,
  flashRef,
  lang = "es",
}: {
  x: number;
  y: number;
  r: number;
  font: number;
  flashRef: React.Ref<SVGCircleElement>;
  lang?: "es" | "en";
}) {
  return (
    <g>
      <circle ref={flashRef} cx={x} cy={y} r={r * 1.5} fill={LIME} opacity={0} />
      <circle cx={x + 2.5} cy={y + 2.5} r={r} fill={FRAME} />
      <circle cx={x} cy={y} r={r} fill={LIME} stroke={FRAME} strokeWidth={1.8} />
      <circle cx={x} cy={y - r * 0.26} r={r * 0.26} fill="none" stroke={FRAME} strokeWidth={1.6} />
      <path d={`M ${x - r * 0.5} ${y + r * 0.52} Q ${x} ${y - r * 0.12} ${x + r * 0.5} ${y + r * 0.52}`} fill="none" stroke={FRAME} strokeWidth={1.6} strokeLinecap="round" />
      <text x={x} y={y + r + font * 1.5} textAnchor="middle" fontFamily={MONO} fontSize={font} fontWeight={700} fill={INK} letterSpacing="0.04em">
        {lang === "en" ? "human supervisor" : "supervisor humano"}
      </text>
      <text x={x} y={y + r + font * 2.8} textAnchor="middle" fontFamily={MONO} fontSize={font * 0.92} fill={MUTED}>
        {lang === "en" ? "validates each output" : "valida cada output"}
      </text>
    </g>
  );
}

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export default function AfterFlow({
  narrow,
  active,
  lang = "es",
}: {
  narrow: boolean;
  active: boolean;
  lang?: "es" | "en";
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState<[number, number]>([0, 0]);
  const [has3D, setHas3D] = useState(true);
  const edgeRefs = useRef<Array<SVGPathElement | null>>([]);
  const dotRefs = useRef<Array<SVGCircleElement | null>>([]);
  const outRefs = useRef<Array<SVGGElement | null>>([]);
  const checkRefs = useRef<Array<SVGTextElement | null>>([]);
  const supFlashRef = useRef<SVGCircleElement>(null);
  const core3d = useRef<Core3D | null>(null);
  const activeRef = useRef(active);
  const appearT0 = useRef(0);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect();
      setSize((s) => (Math.abs(s[0] - r.width) < 1 && Math.abs(s[1] - r.height) < 1 ? s : [r.width, r.height]));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const geo = useMemo(() => (size[0] > 10 && size[1] > 10 ? makeGeo(size[0], size[1], narrow) : null), [size, narrow]);

  // ---- Three.js (carga diferida) -------------------------------------------
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { createCore3D } = await import("./core3d");
      if (cancelled || !canvasRef.current) return;
      const c = createCore3D(canvasRef.current, { reducedMotion: prefersReducedMotion() });
      if (!c) {
        setHas3D(false);
        return;
      }
      core3d.current = c;
      c.setRunning(activeRef.current);
      setSize((s) => [s[0], s[1]]); // fuerza el primer layout
    })();
    return () => {
      cancelled = true;
      core3d.current?.destroy();
      core3d.current = null;
    };
  }, []);

  useEffect(() => {
    const c = core3d.current;
    if (!c || !geo) return;
    const pos = (n: number) => g2(geo.p[n]);
    function g2(p: [number, number]) {
      return { x: p[0], y: p[1] };
    }
    c.layout(geo.w, geo.h, [
      { ...pos(CORE), r: geo.R, big: true },
      { ...pos(M_TL), r: geo.r, big: false },
      { ...pos(M_BL), r: geo.r, big: false },
      { ...pos(M_TR), r: geo.r, big: false },
      { ...pos(M_BR), r: geo.r, big: false },
    ]);
  }, [geo, has3D]);

  // ---- aparición + pulsos ---------------------------------------------------
  useEffect(() => {
    activeRef.current = active;
    core3d.current?.setRunning(active);
    if (active) appearT0.current = performance.now();
    else core3d.current?.setAppear(0);
  }, [active]);

  useEffect(() => {
    if (!geo || !active) return;
    const paths = edgeRefs.current;
    if (paths.some((p) => !p)) return;

    const E = EDGES.length;
    const len = new Float32Array(E);
    const xs: Float32Array[] = [];
    const ys: Float32Array[] = [];
    for (let e = 0; e < E; e++) {
      const p = paths[e]!;
      const L = p.getTotalLength();
      const n = Math.max(2, Math.ceil(L / SAMPLE_PX) + 1);
      const ax = new Float32Array(n);
      const ay = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const pt = p.getPointAtLength((i / (n - 1)) * L);
        ax[i] = pt.x;
        ay[i] = pt.y;
      }
      len[e] = L;
      xs.push(ax);
      ys.push(ay);
    }
    const at = (e: number, u: number): [number, number] => {
      const f = Math.min(Math.max(u, 0), 1) * (xs[e].length - 1);
      const i = Math.min(xs[e].length - 2, Math.floor(f));
      const t = f - i;
      return [xs[e][i] + (xs[e][i + 1] - xs[e][i]) * t, ys[e][i] + (ys[e][i + 1] - ys[e][i]) * t];
    };

    const pe = new Int16Array(POOL).fill(-1);
    const pu = new Float32Array(POOL);
    const pv = new Float32Array(POOL); // px/s
    const acc = new Float32Array(E).map(() => Math.random());
    const outFlash = new Float32Array(OUT.length);
    const outCheck = new Float32Array(OUT.length);
    let supFlash = 0;
    const speed = narrow ? 120 : 210;
    const dotR = narrow ? 2 : 3;

    const spawn = (e: number) => {
      for (let i = 0; i < POOL; i++)
        if (pe[i] < 0) {
          pe[i] = e;
          pu[i] = 0;
          pv[i] = speed * (EDGES[e].kind === "review" ? 0.6 : EDGES[e].kind === "back" ? 0.85 : 0.9 + Math.random() * 0.35);
          return;
        }
    };
    const arrive = (e: number) => {
      const { b, kind } = EDGES[e];
      const unit = UNIT_OF[b];
      if (unit !== undefined) core3d.current?.pulse(unit);
      const oi = OUT.indexOf(b);
      if (oi >= 0 && kind === "out") {
        outFlash[oi] = 1;
        // Cada output listo pasa a revisión humana.
        spawn(EDGES.findIndex((x) => x.kind === "review" && x.a === b));
      }
      if (kind === "review") {
        supFlash = 1;
        const o = OUT.indexOf(EDGES[e].a);
        outCheck[o] = 1;
      }
    };

    const reducedMotion = prefersReducedMotion();
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      // Aparición conjunta (núcleos + flujo a la vez).
      const ap = Math.min(1, (now - appearT0.current) / 1100);
      core3d.current?.setAppear(ap);
      const flowing = ap > 0.55;

      if (flowing && !reducedMotion) {
        for (let e = 0; e < E; e++) {
          const k = EDGES[e];
          if (!k.rate) continue;
          acc[e] += dt * k.rate;
          if (acc[e] >= 1) {
            acc[e] -= 1 + Math.random() * 0.25;
            spawn(e);
          }
        }
      }
      for (let i = 0; i < POOL; i++) {
        const e = pe[i];
        for (let k = 0; k < TRAIL; k++) {
          const d = dotRefs.current[i * TRAIL + k];
          if (!d) continue;
          if (e < 0) {
            d.setAttribute("opacity", "0");
            continue;
          }
          const [x, y] = at(e, pu[i] - (k * 7) / len[e]);
          d.setAttribute("cx", x.toFixed(1));
          d.setAttribute("cy", y.toFixed(1));
          d.setAttribute("fill", COLOR[EDGES[e].kind]);
          d.setAttribute("opacity", (pu[i] - (k * 7) / len[e] < 0 ? 0 : 0.95 - k * 0.3).toFixed(2));
          d.setAttribute("r", (dotR * (1 - k * 0.22) * (EDGES[e].kind === "back" || EDGES[e].kind === "review" ? 0.8 : 1)).toFixed(2));
        }
        if (e >= 0) {
          pu[i] += (pv[i] * dt) / len[e];
          if (pu[i] >= 1) {
            pe[i] = -1;
            arrive(e);
          }
        }
      }
      for (let o = 0; o < OUT.length; o++) {
        outFlash[o] = Math.max(0, outFlash[o] - dt * 2.5);
        outCheck[o] = Math.max(0, outCheck[o] - dt * 0.45);
        const g = outRefs.current[o];
        if (g) g.setAttribute("transform", `translate(0 ${(-outFlash[o] * 1.5).toFixed(2)})`);
        const c = checkRefs.current[o];
        if (c) c.setAttribute("opacity", Math.min(1, outCheck[o] * 2.2).toFixed(2));
      }
      supFlash = Math.max(0, supFlash - dt * 2.2);
      supFlashRef.current?.setAttribute("opacity", (supFlash * 0.45).toFixed(2));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [geo, active, narrow]);

  const g = geo;
  const reveal = (delay: number): React.CSSProperties => ({
    opacity: active ? 1 : 0,
    transition: `opacity .6s ease ${active ? delay : 0}s`,
  });

  return (
    <div ref={boxRef} aria-hidden="true" style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
      {g && (
        <svg width={g.w} height={g.h} style={{ position: "absolute", inset: 0 }}>
          <defs>
            <radialGradient id="afCoreHalo">
              <stop offset="0%" stopColor={LIME} stopOpacity={0.55} />
              <stop offset="55%" stopColor={LIME} stopOpacity={0.16} />
              <stop offset="100%" stopColor={LIME} stopOpacity={0} />
            </radialGradient>
            <radialGradient id="afMiniHalo">
              <stop offset="0%" stopColor={PERI} stopOpacity={0.28} />
              <stop offset="100%" stopColor={PERI} stopOpacity={0} />
            </radialGradient>
            <linearGradient id="afBundle" x1="0" x2="1">
              <stop offset="0%" stopColor={GREEN} stopOpacity={0.25} />
              <stop offset="100%" stopColor={GREEN} stopOpacity={0.85} />
            </linearGradient>
          </defs>

          {/* halos detrás de los núcleos */}
          <g style={reveal(0)}>
            <circle cx={g.p[CORE][0]} cy={g.p[CORE][1]} r={g.R * 2.1} fill="url(#afCoreHalo)" />
            {[M_TL, M_BL, M_TR, M_BR].map((n) => (
              <circle key={n} cx={g.p[n][0]} cy={g.p[n][1]} r={g.r * 2.2} fill="url(#afMiniHalo)" />
            ))}
          </g>

          {/* aristas: se dibujan al aparecer (pathLength=1 + dashoffset) */}
          {EDGES.map((e, i) => {
            const out = e.kind === "out";
            return (
              <path
                key={i}
                ref={(el) => {
                  edgeRefs.current[i] = el;
                }}
                d={edgeD(e, g)}
                pathLength={1}
                fill="none"
                stroke={out ? "url(#afBundle)" : e.kind === "review" ? "#8FB800" : e.kind === "back" ? "#B7CF5A" : PERI}
                strokeWidth={out ? (narrow ? 2.4 : 3.6) : e.kind === "ai" ? 1.6 : 1.1}
                strokeOpacity={e.kind === "in" ? 0.5 : e.kind === "back" ? 0.6 : e.kind === "review" ? 0.75 : 0.8}
                strokeLinecap="round"
                strokeDasharray={e.kind === "back" ? "0.012 0.012" : "1 1"}
                strokeDashoffset={active ? 0 : 1}
                style={{
                  transition: `stroke-dashoffset ${active ? 1.1 : 0}s cubic-bezier(.4,0,.2,1)`,
                }}
              />
            );
          })}

          {/* pulsos de datos (bajo los núcleos 3D: "entran" en ellos) */}
          {Array.from({ length: POOL * TRAIL }).map((_, i) => (
            <circle
              key={i}
              ref={(el) => {
                dotRefs.current[i] = el;
              }}
              r={0}
              opacity={0}
            />
          ))}
        </svg>
      )}

      <canvas
        ref={canvasRef}
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", display: has3D ? "block" : "none" }}
      />

      {g && (
        <svg width={g.w} height={g.h} style={{ position: "absolute", inset: 0 }}>
          {/* Sin WebGL: núcleos como esferas planas de respaldo. */}
          {!has3D &&
            [CORE, M_TL, M_BL, M_TR, M_BR].map((n) => (
              <circle key={n} cx={g.p[n][0]} cy={g.p[n][1]} r={n === CORE ? g.R : g.r} fill={LIME} stroke={FRAME} strokeWidth={1.5} style={reveal(0)} />
            ))}

          <g style={reveal(0.15)}>
            {/* entradas */}
            {IN.map((n, i) => (
              <g key={n}>
                <InputNode i={i} x={g.p[n][0]} y={g.p[n][1]} r={g.inR} />
                <text x={g.p[n][0] - g.inR * 1.05} y={g.p[n][1] - g.inR * 1.5} fontFamily={MONO} fontSize={g.font * 0.92} fill={MUTED}>
                  {INPUTS[lang][i]}
                </text>
              </g>
            ))}

            {/* etiquetas de núcleos */}
            <text x={g.p[CORE][0]} y={g.p[CORE][1] + g.R * 1.42} textAnchor="middle" fontFamily={MONO} fontSize={g.font * 1.1} fontWeight={700} letterSpacing="0.12em" fill={PERI_DARK}>
              {lang === "en" ? "AI CORE" : "NÚCLEO IA"}
            </text>
            {[M_TL, M_BL, M_TR, M_BR].map((n, i) => (
              <text key={n} x={g.p[n][0]} y={g.p[n][1] + (i % 2 ? g.r * 1.6 + g.font : -g.r * 1.55)} textAnchor="middle" fontFamily={MONO} fontSize={g.font * 0.92} fill={INK}>
                {MINI_LABELS[lang][i]}
              </text>
            ))}

            {/* enrutar / filtrar */}
            <ForkGlyph x={g.p[FORK][0]} y={g.p[FORK][1]} s={narrow ? 12 : 20} />
            <FunnelGlyph x={g.p[FUNNEL][0]} y={g.p[FUNNEL][1]} s={narrow ? 12 : 20} />

            {/* salidas */}
            {OUT.map((n, i) => {
              const [x, y] = g.p[n];
              return (
                <g
                  key={n}
                  ref={(el) => {
                    outRefs.current[i] = el;
                  }}
                >
                  <rect x={x - g.pillW / 2 + 2} y={y - g.pillH / 2 + 2} width={g.pillW} height={g.pillH} rx={g.pillH / 2} fill={FRAME} />
                  <rect x={x - g.pillW / 2} y={y - g.pillH / 2} width={g.pillW} height={g.pillH} rx={g.pillH / 2} fill={PAPER} stroke={FRAME} strokeWidth={1.5} />
                  <circle cx={x - g.pillW / 2 + g.pillH / 2} cy={y} r={g.pillH * 0.2} fill={GREEN} />
                  <text x={x - g.pillW / 2 + g.pillH * 0.95} y={y + g.font * 0.36} fontFamily={MONO} fontSize={g.font} fill={INK}>
                    {OUTPUTS[lang][i]}
                  </text>
                  <text
                    ref={(el) => {
                      checkRefs.current[i] = el;
                    }}
                    x={x + g.pillW / 2 - g.pillH * 0.5}
                    y={y + g.font * 0.38}
                    textAnchor="middle"
                    fontFamily={MONO}
                    fontSize={g.font * 1.1}
                    fontWeight={700}
                    fill={GREEN}
                    opacity={0}
                  >
                    ✓
                  </text>
                </g>
              );
            })}

            <Supervisor x={g.p[SUP][0]} y={g.p[SUP][1]} r={g.supR} font={g.font} flashRef={supFlashRef} lang={lang} />
          </g>

          {/* check + leyenda 10x en el haz verde (NEWFLUJO) */}
          {(() => {
            const bx = (g.p[M_TR][0] + g.r + g.p[OUT[0]][0] - g.pillW / 2) / 2;
            const cy = g.p[CORE][1];
            const span = g.p[M_BR][1] - g.p[M_TR][1];
            const badgeW = narrow ? 40 : 64;
            const badgeH = narrow ? 22 : 34;
            const by = cy + span * 0.2;
            return (
              <g style={reveal(0.45)}>
                <circle cx={bx} cy={cy - span * 0.22} r={narrow ? 8 : 12} fill={GREEN} stroke={FRAME} strokeWidth={1.5} />
                <path
                  d={`M ${bx - (narrow ? 3.5 : 5)} ${cy - span * 0.22} l ${narrow ? 2.5 : 3.5} ${narrow ? 3 : 4} l ${narrow ? 5 : 7} ${narrow ? -6 : -8}`}
                  fill="none"
                  stroke={PAPER}
                  strokeWidth={narrow ? 1.8 : 2.4}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <rect x={bx - badgeW / 2 + 3} y={by - badgeH / 2 + 3} width={badgeW} height={badgeH} rx={8} fill={FRAME} />
                <rect x={bx - badgeW / 2} y={by - badgeH / 2} width={badgeW} height={badgeH} rx={8} fill={LIME} stroke={FRAME} strokeWidth={2} />
                <text x={bx} y={by + (narrow ? 5 : 8)} textAnchor="middle" fontFamily={SERIF} fontWeight={700} fontSize={narrow ? 15 : 23} fill={INK} letterSpacing="-0.02em">
                  10x
                </text>
                <rect x={bx + badgeW / 2 - g.font * 9.2} y={by + badgeH / 2 + 5} width={g.font * 9.2} height={g.font * 4} rx={4} fill={PAPER} opacity={0.92} />
                <text x={bx + badgeW / 2 - 4} y={by + badgeH / 2 + g.font * 1.55} textAnchor="end" fontFamily={MONO} fontSize={g.font * 0.9} fontWeight={700} fill={INK}>
                  {lang === "en" ? "effectiveness" : "efectividad"}
                </text>
                <text x={bx + badgeW / 2 - 4} y={by + badgeH / 2 + g.font * 2.65} textAnchor="end" fontFamily={MONO} fontSize={g.font * 0.82} fill={MUTED}>
                  AI-first vs.
                </text>
                <text x={bx + badgeW / 2 - 4} y={by + badgeH / 2 + g.font * 3.65} textAnchor="end" fontFamily={MONO} fontSize={g.font * 0.82} fill={MUTED}>
                  {lang === "en" ? "original flow" : "flujo original"}
                </text>
              </g>
            );
          })()}
        </svg>
      )}
    </div>
  );
}
