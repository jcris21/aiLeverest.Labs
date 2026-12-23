"use client";

// Diagrama "antes" como sistema vivo propio (hero-swarm-v2-spec.md §12.2).
// SVG puro (sin WebGL): grafo dirigido de flow.ts, ítems que recorren cada
// arista con path.getPointAtLength() y una simulación de colas real en cada
// nodo (llegadas, servidores, capacidad, bloqueo aguas arriba). Nadie lo
// controla: corre solo desde la carga, también mientras el enjambre espera.

import { useEffect, useMemo, useRef, useState } from "react";
import { BOTTLENECK, DETOUR_P, FLOW_EDGES, FLOW_NODES, OUT_EDGES, type FlowEdge, type FlowNode } from "./flow";
import { mapX } from "./layout";

const INK = "#1A1A1A";
const MUTED = "#6B675F";
const PAPER = "#FFF6E6";
const FRAME = "#111111";
const MONO = "'JetBrains Mono', 'JetBrains Mono fallback', ui-monospace, monospace";
// Tonos de congestión (cris: paleta de marca + rojos para el embotellamiento).
const AMBER = "#E9A04B";
const CORAL = "#F07855";
const RED = "#E75B55";
const ALERT = "#C24A2B";

const POOL = 190;
const SAMPLE_PX = 3;

type RGB = [number, number, number];
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const C_INK = hex(INK);
const C_AMBER = hex(AMBER);
const C_CORAL = hex(CORAL);
const C_RED = hex(RED);
const C_ALERT = hex(ALERT);

function lerpRGB(a: RGB, b: RGB, t: number): RGB {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}
const rgb = (c: RGB) => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Color de un ítem que espera: ámbar → coral → rojo según cuánto lleva en cola. */
function waitColor(w: number): RGB {
  if (w < 1.2) return lerpRGB(C_AMBER, C_CORAL, w / 1.2);
  if (w < 3.2) return lerpRGB(C_CORAL, C_RED, (w - 1.2) / 2);
  return lerpRGB(C_RED, C_ALERT, clamp01((w - 3.2) / 3));
}

/** Cola máxima por nodo: al llenarse, el nodo anterior queda bloqueado. */
function maxQueue(i: number) {
  const k = FLOW_NODES[i].kind;
  return k === "bottleneck" ? 34 : k === "process" ? 6 : 999;
}

type Geo = {
  w: number;
  h: number;
  nodes: Array<[number, number]>;
  r: number[];
};

function nodeRadius(kind: string, narrow: boolean) {
  const s = narrow ? 0.72 : 1;
  return (kind === "bottleneck" ? 17 : kind === "input" ? 12 : kind === "output" ? 7 : 8.5) * s;
}

function edgeD(e: FlowEdge, g: Geo, narrow: boolean) {
  const P = (p: [number, number]) => `${(mapX(p[0], narrow) * g.w).toFixed(1)} ${(p[1] * g.h).toFixed(1)}`;
  return `M ${P(e.c[0])} C ${P(e.c[1])}, ${P(e.c[2])}, ${P(e.c[3])}`;
}

function InputGlyph({ i, x, y, r }: { i: number; x: number; y: number; r: number }) {
  const g = r * 0.48;
  if (i === 0)
    return <path d={`M ${x - g} ${y - g * 0.6} L ${x + g} ${y - g * 0.6} L ${x} ${y + g * 0.8} Z`} fill="none" stroke={FRAME} strokeWidth={1.4} strokeLinejoin="round" />;
  if (i === 1)
    return (
      <g stroke={FRAME} strokeWidth={1.4} strokeLinecap="round">
        <path d={`M ${x - g} ${y - g * 0.55} H ${x + g}`} />
        <path d={`M ${x - g} ${y} H ${x + g}`} />
        <path d={`M ${x - g} ${y + g * 0.55} H ${x + g * 0.4}`} />
      </g>
    );
  return (
    <g stroke={FRAME} strokeWidth={1.4} fill="none">
      <circle cx={x - g * 0.45} cy={y} r={g * 0.5} />
      <circle cx={x + g * 0.45} cy={y} r={g * 0.5} />
    </g>
  );
}

export default function BeforeFlow({
  narrow,
  running,
  lang = "es",
}: {
  narrow: boolean;
  running: boolean;
  lang?: "es" | "en";
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState<[number, number]>([0, 0]);
  const [hover, setHover] = useState(-1);

  const edgeRefs = useRef<Array<SVGPathElement | null>>([]);
  const dotRefs = useRef<Array<SVGCircleElement | null>>([]);
  const ringRefs = useRef<Array<SVGCircleElement | null>>([]);
  const warnRefs = useRef<Array<SVGGElement | null>>([]);
  const flashRefs = useRef<Array<SVGGElement | null>>([]);
  const haloRef = useRef<SVGCircleElement>(null);
  const queueTextRef = useRef<SVGTextElement>(null);
  const tipTextRef = useRef<SVGTextElement>(null);
  const runningRef = useRef(running);
  const hoverRef = useRef(-1);
  const langRef = useRef(lang);
  useEffect(() => {
    runningRef.current = running;
  }, [running]);
  useEffect(() => {
    hoverRef.current = hover;
  }, [hover]);
  useEffect(() => {
    langRef.current = lang;
  }, [lang]);
  const label = (n: FlowNode, useLang: "es" | "en") => (useLang === "en" ? (n.labelEn ?? n.label) : n.label);

  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect();
      setSize((s) => (Math.abs(s[0] - r.width) < 1 && Math.abs(s[1] - r.height) < 1 ? s : [r.width, r.height]));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const geo: Geo | null = useMemo(() => {
    const [w, h] = size;
    if (w < 10 || h < 10) return null;
    return {
      w,
      h,
      nodes: FLOW_NODES.map((n) => [mapX(n.p[0], narrow) * w, n.p[1] * h] as [number, number]),
      r: FLOW_NODES.map((n) => nodeRadius(n.kind, narrow)),
    };
  }, [size, narrow]);

  // ---- simulación ----------------------------------------------------------
  useEffect(() => {
    if (!geo) return;
    const paths = edgeRefs.current;
    if (paths.some((p) => !p)) return;

    // Muestreo de cada arista con getPointAtLength (una vez por tamaño).
    const E = FLOW_EDGES.length;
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
    const at = (e: number, s: number): [number, number] => {
      const L = len[e];
      const f = (Math.min(Math.max(s, 0), L) / L) * (xs[e].length - 1);
      const i = Math.min(xs[e].length - 2, Math.floor(f));
      const t = f - i;
      return [xs[e][i] + (xs[e][i + 1] - xs[e][i]) * t, ys[e][i] + (ys[e][i + 1] - ys[e][i]) * t];
    };

    const NN = FLOW_NODES.length;
    const R = geo.r;
    const speedPx = narrow ? 70 : Math.min(260, 0.15 * geo.w);
    const spacing = narrow ? 4.2 : 6.2;
    const dotR = narrow ? 1.8 : 2.7;

    // Ítems (pool fijo).
    const state = new Uint8Array(POOL); // 0 libre, 1 viaja, 2 en cola, 3 en servicio, 4 sale
    const edge = new Int16Array(POOL).fill(-1);
    const node = new Int16Array(POOL).fill(-1);
    const sPos = new Float32Array(POOL);
    const wait = new Float32Array(POOL);
    const rem = new Float32Array(POOL);
    const next = new Int16Array(POOL).fill(-1);
    const ang = new Float32Array(POOL);
    const fade = new Float32Array(POOL);

    // Nodos: cola FIFO, servidores ocupados, métricas.
    const queue: number[][] = Array.from({ length: NN }, () => []);
    const busy: number[][] = Array.from({ length: NN }, () => []);
    const util = new Float32Array(NN);
    const flash = new Float32Array(NN);
    const arrAcc = new Float32Array(3);

    // Métricas internas (§12.2), sin panel visible.
    const m = { arrivalRate: 0, processingCapacity: FLOW_NODES[BOTTLENECK].rate, queueLength: 0, utilization: 0, throughput: 0, t: 0 };
    let arrivals = 0;
    let served = 0;

    const free = () => {
      for (let i = 0; i < POOL; i++) if (state[i] === 0) return i;
      return -1;
    };

    const service = (n: number) => {
      const mu = FLOW_NODES[n].rate;
      return (0.55 + Math.random() * 0.9) / mu;
    };

    const pickEdge = (n: number) => {
      const outs = OUT_EDGES[n];
      const detours = outs.filter((j) => FLOW_EDGES[j].kind === "feedback" || FLOW_EDGES[j].kind === "secondary");
      for (const j of detours) if (Math.random() < DETOUR_P[FLOW_EDGES[j].kind]) return j;
      const main = outs.filter((j) => !detours.includes(j));
      // Preferencia leve por el siguiente nodo menos cargado (así decide una persona).
      let best = main[(Math.random() * main.length) | 0];
      if (Math.random() < 0.45) {
        let bq = 1e9;
        for (const j of main) {
          const q = queue[FLOW_EDGES[j].to].length + busy[FLOW_EDGES[j].to].length;
          if (q < bq) {
            bq = q;
            best = j;
          }
        }
      }
      return best;
    };

    const startService = (id: number, n: number) => {
      state[id] = 3;
      node[id] = n;
      rem[id] = service(n);
      next[id] = -1;
      ang[id] = Math.random() * Math.PI * 2;
      busy[n].push(id);
    };

    const arrive = (id: number, n: number) => {
      const kind = FLOW_NODES[n].kind;
      if (kind === "output") {
        state[id] = 4;
        fade[id] = 1;
        node[id] = n;
        flash[n] = 1;
        served++;
        return;
      }
      wait[id] = 0;
      if (busy[n].length < FLOW_NODES[n].servers && queue[n].length === 0) startService(id, n);
      else {
        state[id] = 2;
        node[id] = n;
        queue[n].push(id);
      }
    };

    const spawn = (i: number) => {
      const id = free();
      if (id < 0) return;
      arrivals++;
      edge[id] = -1;
      startService(id, i);
      rem[id] = 0.02;
    };

    const step = (dt: number) => {
      m.t += dt;
      // Llegadas: tres frentes con ráfagas desfasadas (λ variable).
      for (let i = 0; i < 3; i++) {
        const lam = 1.45 * (1 + 0.5 * Math.sin(m.t * 0.85 + i * 2.1));
        arrAcc[i] += lam * dt;
        while (arrAcc[i] >= 1) {
          arrAcc[i] -= 1;
          spawn(i);
        }
      }

      // Servicio y salida (con bloqueo si la cola siguiente está llena).
      for (let n = 0; n < NN; n++) {
        const b = busy[n];
        for (let k = b.length - 1; k >= 0; k--) {
          const id = b[k];
          rem[id] -= dt;
          ang[id] += dt * 2.2;
          if (rem[id] > 0) continue;
          if (next[id] < 0) next[id] = pickEdge(n);
          const e = next[id];
          const to = FLOW_EDGES[e].to;
          if (queue[to].length >= maxQueue(to)) {
            wait[id] += dt; // bloqueado: terminó, pero no tiene a dónde ir
            continue;
          }
          b.splice(k, 1);
          if (n === BOTTLENECK) served += 0; // el caudal se mide en las salidas
          state[id] = 1;
          edge[id] = e;
          sPos[id] = R[n] + 2;
          wait[id] = 0;
          const qn = queue[n];
          if (qn.length) startService(qn.shift()!, n);
        }
        util[n] += ((b.length / FLOW_NODES[n].servers > 0.999 ? 1 : b.length / FLOW_NODES[n].servers) - util[n]) * Math.min(1, dt * 1.5);
        flash[n] = Math.max(0, flash[n] - dt * 1.6);
      }

      // Posición objetivo de cada ítem en cola, sobre su arista de llegada.
      const tailCount = new Int16Array(E);
      for (let n = 0; n < NN; n++) {
        for (const id of queue[n]) {
          wait[id] += dt;
          const e = edge[id];
          if (e < 0) continue;
          const target = Math.max(2, len[e] - R[n] - 4 - tailCount[e] * spacing);
          tailCount[e]++;
          sPos[id] += (target - sPos[id]) * Math.min(1, dt * 7);
        }
      }

      // Viaje: más lento cerca del final si hay cola; se detiene en la cola.
      for (let id = 0; id < POOL; id++) {
        if (state[id] === 4) {
          fade[id] -= dt * 2.5;
          if (fade[id] <= 0) state[id] = 0;
          continue;
        }
        if (state[id] !== 1) continue;
        const e = edge[id];
        const ed = FLOW_EDGES[e];
        const to = ed.to;
        const stop = len[e] - R[to] - 4 - tailCount[e] * spacing;
        let v = speedPx * (ed.kind === "feedback" ? 0.55 : ed.kind === "out" ? 0.8 : 1);
        const gap = stop - sPos[id];
        if (gap < 40) v *= 0.35 + 0.65 * clamp01(gap / 40);
        sPos[id] += v * dt;
        if (sPos[id] >= stop) {
          sPos[id] = Math.max(stop, 2);
          arrive(id, to);
          if (state[id] === 2) tailCount[e]++;
        }
      }

      // Métricas del cuello de botella (EMA).
      const k = Math.min(1, dt * 0.8);
      m.queueLength = queue[BOTTLENECK].length;
      m.utilization = util[BOTTLENECK];
      m.arrivalRate += (arrivals / dt - m.arrivalRate) * k;
      m.throughput += (served / dt - m.throughput) * k;
      arrivals = 0;
      served = 0;
    };

    // Pinta el estado actual en el DOM (sin re-render de React).
    let frame = 0;
    const paint = () => {
      frame++;
      const dots = dotRefs.current;
      for (let id = 0; id < POOL; id++) {
        const el = dots[id];
        if (!el) continue;
        const st = state[id];
        if (st === 0) {
          el.setAttribute("opacity", "0");
          continue;
        }
        let x: number;
        let y: number;
        let col: RGB = C_INK;
        let r = dotR;
        let op = 0.82;
        if (st === 3 || (st === 4 && node[id] >= 0 && edge[id] < 0)) {
          const n = node[id];
          const [cx, cy] = geo.nodes[n];
          const rr = R[n] + 3.2;
          x = cx + Math.cos(ang[id]) * rr;
          y = cy + Math.sin(ang[id]) * rr;
          r = dotR * 0.85;
          col = wait[id] > 0.05 ? waitColor(wait[id] + 1.2) : C_INK;
          if (FLOW_NODES[n].kind === "input") op = 0;
        } else {
          [x, y] = at(edge[id], sPos[id]);
          const kind = FLOW_EDGES[edge[id]].kind;
          if (st === 2) {
            col = waitColor(wait[id]);
            r = dotR * 1.12;
            op = 0.95;
          } else if (kind === "feedback") {
            col = C_AMBER;
          } else if (kind === "secondary") {
            col = lerpRGB(C_INK, C_AMBER, 0.5);
          }
          if (st === 4) op = 0.82 * Math.max(0, fade[id]);
        }
        el.setAttribute("cx", x.toFixed(1));
        el.setAttribute("cy", y.toFixed(1));
        el.setAttribute("r", r.toFixed(2));
        el.setAttribute("fill", rgb(col));
        el.setAttribute("opacity", op.toFixed(2));
      }

      if (frame % 3 !== 0) return;
      // Aristas: se tiñen según la presión de la cola a la que llegan.
      for (let e = 0; e < E; e++) {
        const p = paths[e]!;
        const ed = FLOW_EDGES[e];
        const press = clamp01(queue[ed.to].length / maxQueue(ed.to));
        if (ed.kind === "feedback") continue;
        const c = lerpRGB(C_INK, C_RED, smooth(0.15, 0.85, press));
        p.setAttribute("stroke", rgb(c));
        p.setAttribute("stroke-opacity", (0.26 + 0.5 * press).toFixed(2));
        p.setAttribute("stroke-width", ((narrow ? 0.9 : 1.2) + 1.4 * press).toFixed(2));
      }
      for (let n = 0; n < NN; n++) {
        const press = clamp01(queue[n].length / maxQueue(n));
        const ring = ringRefs.current[n];
        if (ring) {
          const circ = 2 * Math.PI * (R[n] + 3.5);
          ring.setAttribute("stroke-dasharray", `${(util[n] * circ).toFixed(1)} ${circ.toFixed(1)}`);
          ring.setAttribute("stroke", rgb(lerpRGB(C_INK, C_RED, smooth(0.2, 0.9, press))));
        }
        const warn = warnRefs.current[n];
        if (warn) warn.setAttribute("opacity", smooth(0.45, 0.8, press).toFixed(2));
        const fl = flashRefs.current[n];
        if (fl) fl.setAttribute("opacity", (0.4 + 0.6 * flash[n]).toFixed(2));
      }
      const bq = queue[BOTTLENECK].length;
      const bp = clamp01(bq / maxQueue(BOTTLENECK));
      const halo = haloRef.current;
      if (halo) {
        const pulse = 0.5 + 0.5 * Math.sin(m.t * 3.2);
        halo.setAttribute("r", (R[BOTTLENECK] * (1.5 + 1.2 * bp) + pulse * 4).toFixed(1));
        halo.setAttribute("opacity", (0.18 + 0.45 * bp + 0.1 * pulse).toFixed(2));
      }
      if (queueTextRef.current)
        queueTextRef.current.textContent =
          langRef.current === "en"
            ? `${bq} queued · ${Math.round(m.utilization * 100)}% busy`
            : `${bq} en cola · ${Math.round(m.utilization * 100)}% ocupado`;
      const hv = hoverRef.current;
      if (hv >= 0 && tipTextRef.current) {
        const q = queue[hv].length;
        const u = Math.round(util[hv] * 100);
        const en = langRef.current === "en";
        tipTextRef.current.textContent =
          FLOW_NODES[hv].kind === "input"
            ? `${label(FLOW_NODES[hv], langRef.current)}`
            : en
              ? `${label(FLOW_NODES[hv], langRef.current) ?? "output"} · queue ${q} · ${u}%`
              : `${label(FLOW_NODES[hv], langRef.current) ?? "salida"} · cola ${q} · ${u}%`;
      }
      (window as unknown as { __beforeFlow?: unknown }).__beforeFlow = {
        ...m,
        queues: queue.map((q) => q.length).join(","),
        busy: busy.map((b) => b.length).join(","),
        moving: state.reduce((a, v) => a + (v === 1 ? 1 : 0), 0),
      };
    };

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Precalentado: arranca con el flujo ya en marcha, la cola recién formándose.
    for (let i = 0; i < (reduced ? 1500 : 560); i++) step(1 / 60);
    paint();
    if (reduced) return;

    let raf = 0;
    let last = performance.now();
    let visible = true;
    const io = new IntersectionObserver((en) => (visible = en[0]?.isIntersecting ?? true), { threshold: 0.02 });
    if (svgRef.current) io.observe(svgRef.current);
    const loop = (now: number) => {
      const dt = Math.min((now - last) / 1000, 1 / 20);
      last = now;
      if (runningRef.current && visible) {
        step(dt);
        paint();
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, [geo, narrow]);

  const g = geo;
  return (
    <svg
      ref={svgRef}
      aria-hidden="true"
      width="100%"
      height="100%"
      viewBox={g ? `0 0 ${g.w} ${g.h}` : undefined}
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none", overflow: "visible" }}
    >
      {g && (
        <>
          <defs>
            <marker id="bfArrow" viewBox="0 0 10 10" refX={9} refY={5} markerWidth={5} markerHeight={5} orient="auto-start-reverse">
              <path d="M 0 1 L 9 5 L 0 9" fill="none" stroke={INK} strokeWidth={1.6} opacity={0.55} />
            </marker>
            <marker id="bfArrowFb" viewBox="0 0 10 10" refX={9} refY={5} markerWidth={5} markerHeight={5} orient="auto-start-reverse">
              <path d="M 0 1 L 9 5 L 0 9" fill="none" stroke={AMBER} strokeWidth={1.8} />
            </marker>
            <filter id="bfGlow" x="-100%" y="-100%" width="300%" height="300%">
              <feGaussianBlur stdDeviation={narrow ? 4 : 7} />
            </filter>
          </defs>

          {/* aristas */}
          {FLOW_EDGES.map((e, i) => {
            const fb = e.kind === "feedback";
            return (
              <path
                key={i}
                ref={(el) => {
                  edgeRefs.current[i] = el;
                }}
                d={edgeD(e, g, narrow)}
                fill="none"
                stroke={fb ? AMBER : INK}
                strokeOpacity={fb ? 0.75 : e.kind === "out" ? 0.2 : 0.28}
                strokeWidth={narrow ? 0.9 : 1.2}
                strokeDasharray={fb ? "3 5" : e.kind === "secondary" ? "6 5" : e.kind === "out" ? "2 6" : undefined}
                strokeLinecap="round"
                markerEnd={e.kind === "out" ? undefined : `url(#${fb ? "bfArrowFb" : "bfArrow"})`}
              />
            );
          })}

          {/* halo del cuello de botella (crece con la cola) */}
          <circle ref={haloRef} cx={g.nodes[BOTTLENECK][0]} cy={g.nodes[BOTTLENECK][1]} r={g.r[BOTTLENECK] * 1.5} fill={RED} opacity={0.2} filter="url(#bfGlow)" />

          {/* ítems */}
          <g>
            {Array.from({ length: POOL }).map((_, i) => (
              <circle
                key={i}
                ref={(el) => {
                  dotRefs.current[i] = el;
                }}
                r={0}
                opacity={0}
              />
            ))}
          </g>

          {/* nodos */}
          {FLOW_NODES.map((n, i) => {
            const [x, y] = g.nodes[i];
            const r = g.r[i];
            const hov = hover === i;
            const common = {
              onPointerEnter: () => setHover(i),
              onPointerLeave: () => setHover((h) => (h === i ? -1 : h)),
              style: { pointerEvents: "auto" as const, cursor: "default" },
            };
            if (n.kind === "output") {
              const hx = (a: number) => `${x + Math.cos(a) * r} ${y + Math.sin(a) * r}`;
              return (
                <g
                  key={i}
                  ref={(el) => {
                    flashRefs.current[i] = el;
                  }}
                  opacity={0.4}
                  {...common}
                >
                  <path d={`M ${[0, 1, 2, 3, 4, 5].map((k) => hx((k * Math.PI) / 3)).join(" L ")} Z`} fill={PAPER} stroke={FRAME} strokeWidth={1.3} strokeDasharray="2 2.5" />
                </g>
              );
            }
            if (n.kind === "bottleneck") {
              const t = r * 0.5;
              return (
                <g key={i} {...common}>
                  <circle cx={x + 3} cy={y + 3} r={r} fill={FRAME} />
                  <circle cx={x} cy={y} r={r} fill={ALERT} stroke={FRAME} strokeWidth={2} />
                  <path d={`M ${x} ${y - t} L ${x + t * 0.95} ${y + t * 0.72} L ${x - t * 0.95} ${y + t * 0.72} Z`} fill="none" stroke={PAPER} strokeWidth={1.8} strokeLinejoin="round" />
                  <path d={`M ${x} ${y - t * 0.3} V ${y + t * 0.22}`} stroke={PAPER} strokeWidth={1.6} strokeLinecap="round" />
                  <circle cx={x} cy={y + t * 0.48} r={1} fill={PAPER} />
                  <text x={x} y={y + r + (narrow ? 12 : 17)} textAnchor="middle" fontFamily={MONO} fontSize={narrow ? 8.5 : 11} letterSpacing="0.06em" fill={ALERT} fontWeight={700} stroke={PAPER} strokeWidth={3} paintOrder="stroke">
                    {lang === "en" ? "BOTTLENECK" : "CUELLO DE BOTELLA"}
                  </text>
                  <text ref={queueTextRef} x={x} y={y + r + (narrow ? 23 : 32)} textAnchor="middle" fontFamily={MONO} fontSize={narrow ? 8 : 10} fill={ALERT} stroke={PAPER} strokeWidth={3} paintOrder="stroke" />
                </g>
              );
            }
            const isIn = n.kind === "input";
            return (
              <g key={i} {...common}>
                {!isIn && (
                  <circle
                    ref={(el) => {
                      ringRefs.current[i] = el;
                    }}
                    cx={x}
                    cy={y}
                    r={r + 3.5}
                    fill="none"
                    stroke={INK}
                    strokeWidth={1.6}
                    strokeLinecap="round"
                    transform={`rotate(-90 ${x} ${y})`}
                    opacity={0.8}
                  />
                )}
                <circle cx={x + 2} cy={y + 2} r={r} fill={FRAME} />
                <circle cx={x} cy={y} r={r * (hov ? 1.12 : 1)} fill={PAPER} stroke={FRAME} strokeWidth={isIn ? 2 : 1.6} style={{ transition: "r .2s ease" }} />
                {isIn && <InputGlyph i={i} x={x} y={y} r={r} />}
                {!isIn && (
                  <g
                    ref={(el) => {
                      warnRefs.current[i] = el;
                    }}
                    opacity={0}
                  >
                    <path d={`M ${x} ${y - r - 15} L ${x + 6} ${y - r - 5} L ${x - 6} ${y - r - 5} Z`} fill={AMBER} stroke={FRAME} strokeWidth={1} strokeLinejoin="round" />
                    <path d={`M ${x} ${y - r - 12.2} V ${y - r - 8.6}`} stroke={FRAME} strokeWidth={1.1} />
                  </g>
                )}
                {!narrow && (
                  <text
                    x={x}
                    y={y + r + (isIn ? (narrow ? 11 : 16) : 13)}
                    textAnchor="middle"
                    fontFamily={MONO}
                    fontSize={isIn ? (narrow ? 8 : 10) : 9}
                    letterSpacing="0.04em"
                    fill={MUTED}
                    opacity={isIn ? 0.95 : 0.8}
                    stroke={PAPER}
                    strokeWidth={3}
                    paintOrder="stroke"
                  >
                    {label(n, lang)}
                  </text>
                )}
              </g>
            );
          })}

          {/* tooltip al pasar el cursor por un nodo */}
          {hover >= 0 && (
            <g pointerEvents="none">
              <rect
                x={g.nodes[hover][0] - 92}
                y={g.nodes[hover][1] - g.r[hover] - 38}
                width={184}
                height={22}
                rx={6}
                fill={PAPER}
                stroke={FRAME}
                strokeWidth={1.5}
              />
              <text ref={tipTextRef} x={g.nodes[hover][0]} y={g.nodes[hover][1] - g.r[hover] - 23} textAnchor="middle" fontFamily={MONO} fontSize={10} fill={INK} />
            </g>
          )}
        </>
      )}
    </svg>
  );
}
