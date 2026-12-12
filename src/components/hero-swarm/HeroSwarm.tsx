"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AREAS, GOVERNANCE_EDGES, areaCenters, mapX } from "./layout";
import type { HeroEngine, Phase } from "./engine";

const INK = "#1A1A1A";
const MUTED = "#6B675F";
const LIME = "#CDF13B";
const PERI = "#5B8CFF";
const PERI_DARK = "#2F4FB8"; // periwinkle oscurecido para texto sobre lime/papel
const FRAME = "#111111";
const MONO = "'JetBrains Mono', ui-monospace, monospace";

/** Rastro tipo cometa: varias copias desvanecidas del mismo pulso, desfasadas
 * sobre el mismo recorrido — reemplaza la "bola sólida" por luz con estela
 * (hero-swarm-v2-spec.md §9.2.2). */
function Comet({
  path,
  dur,
  color,
  r = 0.75,
  count = 4,
}: {
  path: string;
  dur: number;
  color: string;
  r?: number;
  count?: number;
}) {
  return (
    <>
      {Array.from({ length: count }).map((_, i) => (
        <circle key={i} r={Math.max(0.12, r - i * (r * 0.26))} opacity={0.85 - i * 0.2} fill={color}>
          <animateMotion
            dur={`${dur}s`}
            repeatCount="indefinite"
            begin={`${-i * dur * 0.09}s`}
            path={path}
          />
        </circle>
      ))}
    </>
  );
}

/** Nodo-chip del diagrama de embotellado: mismo lenguaje de marca que el CTA
 * (relleno papel/lime, borde 2px, sombra dura desplazada en vez de blur). */
function Chip({
  x,
  y,
  r,
  bottleneck,
  keyId,
}: {
  x: number;
  y: number;
  r: number;
  bottleneck?: boolean;
  keyId: string | number;
}) {
  return (
    <g key={keyId}>
      <circle cx={x + 0.55} cy={y + 0.55} r={r} fill={FRAME} />
      <circle cx={x} cy={y} r={r} fill={bottleneck ? LIME : "#FFF6E6"} stroke={FRAME} strokeWidth={0.32} />
    </g>
  );
}

/** Conector con flecha y grosor que se adelgaza hacia el cuello de botella. */
function TaperLink({
  from,
  to,
  keyId,
  markerId,
}: {
  from: [number, number];
  to: [number, number];
  keyId: string | number;
  markerId: string;
}) {
  const [x1, y1] = from;
  const [x2, y2] = to;
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  // Ligera curva (no recto) para que el conjunto se lea como trazo de diseño,
  // no como línea técnica.
  const nx = -(y2 - y1);
  const ny = x2 - x1;
  const len = Math.hypot(nx, ny) || 1;
  const bend = 0.06 * len;
  const cx1 = mx + (nx / len) * bend;
  const cy1 = my + (ny / len) * bend;
  return (
    <path
      key={keyId}
      d={`M ${x1} ${y1} Q ${cx1} ${cy1} ${x2} ${y2}`}
      stroke={FRAME}
      strokeWidth={0.4}
      fill="none"
      opacity={0.82}
      markerEnd={`url(#${markerId})`}
    />
  );
}

/** Glifo de diagnóstico, trazado (sin relleno) dentro del nodo de cuello de
 * botella — da lectura inmediata del problema de negocio por área. */
function DiagGlyph({ areaIndex, x, y, r }: { areaIndex: number; x: number; y: number; r: number }) {
  const g = r * 0.52;
  if (areaIndex === 0) {
    // Ventas: triángulo invertido (embudo).
    return (
      <path
        d={`M ${x - g} ${y - g * 0.7} L ${x + g} ${y - g * 0.7} L ${x} ${y + g * 0.8} Z`}
        fill="none"
        stroke={FRAME}
        strokeWidth={0.26}
      />
    );
  }
  if (areaIndex === 1) {
    // Operaciones: X (cruce).
    return (
      <g stroke={FRAME} strokeWidth={0.26}>
        <path d={`M ${x - g} ${y - g} L ${x + g} ${y + g}`} />
        <path d={`M ${x + g} ${y - g} L ${x - g} ${y + g}`} />
      </g>
    );
  }
  if (areaIndex === 2) {
    // Finanzas: tres líneas apiladas (cola/lista).
    return (
      <g stroke={FRAME} strokeWidth={0.26}>
        <path d={`M ${x - g} ${y - g * 0.6} L ${x + g} ${y - g * 0.6}`} />
        <path d={`M ${x - g} ${y} L ${x + g} ${y}`} />
        <path d={`M ${x - g} ${y + g * 0.6} L ${x + g} ${y + g * 0.6}`} />
      </g>
    );
  }
  // Atención: arco incompleto (rueda que se satura).
  const a0 = -Math.PI * 0.65;
  const a1 = Math.PI * 0.55;
  const p0: [number, number] = [x + Math.cos(a0) * g, y + Math.sin(a0) * g];
  const p1: [number, number] = [x + Math.cos(a1) * g, y + Math.sin(a1) * g];
  return (
    <path
      d={`M ${p0[0]} ${p0[1]} A ${g} ${g} 0 1 1 ${p1[0]} ${p1[1]}`}
      fill="none"
      stroke={FRAME}
      strokeWidth={0.26}
    />
  );
}

/**
 * Diagrama de embotellado propio de cada área, en % del lienzo, en las mismas
 * coordenadas que el enjambre (ver hero-swarm-v2-spec.md §4.1/§9.1). Nodos
 * tipo chip de marca + conectores con flecha/adelgazamiento + glifo de
 * diagnóstico + etiqueta + tarjeta de fondo — no primitivas SVG desnudas.
 */
function BottleneckGlyph({
  areaIndex,
  cx,
  cy,
  narrow,
}: {
  areaIndex: number;
  cx: number;
  cy: number;
  narrow: boolean;
}) {
  const s = narrow ? 5.5 : 7.2;
  const markerId = `bnArrow${areaIndex}`;
  const nodeR = narrow ? 1.5 : 1.85;

  let pts: Array<[number, number]>;
  let bottleneckIdx: number;
  let closed = false;
  if (areaIndex === 0) {
    // Ventas: embudo que se angosta.
    pts = [
      [cx - s, cy - s * 0.75],
      [cx - s * 0.32, cy - s * 0.18],
      [cx, cy],
      [cx + s * 0.32, cy + s * 0.18],
      [cx + s, cy + s * 0.75],
    ];
    bottleneckIdx = 2;
  } else if (areaIndex === 1) {
    // Operaciones: cruce que se bloquea.
    pts = [
      [cx - s, cy - s * 0.85],
      [cx, cy],
      [cx + s, cy - s * 0.85],
      [cx, cy],
      [cx + s, cy + s * 0.85],
      [cx, cy],
      [cx - s, cy + s * 0.85],
    ];
    bottleneckIdx = 1; // el centro se repite; se dibuja un único chip ahí
  } else if (areaIndex === 2) {
    // Finanzas: cola serial.
    pts = [
      [cx - s, cy],
      [cx - s * 0.45, cy],
      [cx + s * 0.15, cy],
      [cx + s * 0.75, cy],
      [cx + s, cy],
    ];
    bottleneckIdx = 0;
  } else {
    // Atención: rueda que se satura.
    const steps = 7;
    pts = Array.from({ length: steps }, (_, i) => {
      const ang = (i / steps) * Math.PI * 2 - Math.PI / 2;
      return [cx + Math.cos(ang) * s * 0.9, cy + Math.sin(ang) * s * 0.9] as [number, number];
    });
    bottleneckIdx = 0;
    closed = true;
  }

  // Nodos únicos (sin duplicar el centro repetido del cruce de Operaciones).
  const uniquePts =
    areaIndex === 1
      ? [pts[0], pts[1], pts[2], pts[4], pts[6]]
      : pts;
  const uniqueBottleneck = areaIndex === 1 ? 1 : bottleneckIdx;

  const links: Array<{ from: [number, number]; to: [number, number] }> =
    areaIndex === 1
      ? [
          { from: pts[0], to: pts[1] },
          { from: pts[1], to: pts[2] },
          { from: pts[3], to: pts[4] },
          { from: pts[4], to: pts[5] },
        ]
      : pts.slice(0, -1).map((p, i) => ({ from: p, to: pts[i + 1] }));
  if (closed) links.push({ from: pts[pts.length - 1], to: pts[0] });

  const minX = Math.min(...uniquePts.map((p) => p[0])) - 1.6;
  const maxX = Math.max(...uniquePts.map((p) => p[0])) + 1.6;
  const minY = Math.min(...uniquePts.map((p) => p[1])) - 1.6;
  const maxY = Math.max(...uniquePts.map((p) => p[1])) + 2.6;
  const bn = uniquePts[uniqueBottleneck];

  return (
    <g>
      {/* Tarjeta de fondo sutil: separa el diagrama de producto de la textura
          de granos (§9.1.5). */}
      <rect x={minX} y={minY} width={maxX - minX} height={maxY - minY} rx={2.2} fill="rgba(255,255,255,.4)" />
      <defs>
        <marker
          id={markerId}
          viewBox="0 0 10 10"
          refX={8}
          refY={5}
          markerWidth={3.4}
          markerHeight={3.4}
          orient="auto-start-reverse"
        >
          <path d="M 0 0 L 10 5 L 0 10 z" fill={FRAME} opacity={0.82} />
        </marker>
      </defs>
      {links.map((l, i) => (
        <TaperLink key={i} from={l.from} to={l.to} keyId={i} markerId={markerId} />
      ))}
      {uniquePts.map((p, i) => (
        <Chip key={i} x={p[0]} y={p[1]} r={i === uniqueBottleneck ? nodeR * 1.25 : nodeR} bottleneck={i === uniqueBottleneck} keyId={i} />
      ))}
      <DiagGlyph areaIndex={areaIndex} x={bn[0]} y={bn[1]} r={nodeR * 1.25} />
      <text
        x={bn[0]}
        y={maxY - 0.6}
        textAnchor="middle"
        fontFamily={MONO}
        fontSize={narrow ? 2.1 : 2.4}
        letterSpacing="0.05em"
        fill={MUTED}
      >
        cuello de botella
      </text>
    </g>
  );
}

/**
 * Pulsos de red neuronal, en dos niveles (hero-swarm-v2-spec.md §5.1/§9.2):
 *  - locales: líneas tenues entre granos dentro de cada núcleo propio, con
 *    un pulso de luz con estela (no una bola sólida).
 *  - de gobernanza: líneas curvas permanentes entre los 4 núcleos, con
 *    pulsos viajando, en periwinkle sobre el núcleo lime.
 * Ambas usan el filtro `aiGlow` (duplicado desenfocado detrás de la versión
 * nítida) para que se lean como señal/energía, no como línea vectorial plana.
 */
function LocalPulse({ cx, cy, seed }: { cx: number; cy: number; seed: number }) {
  const r = 3.1;
  const angles = [seed * 1.7, seed * 1.7 + 2.3, seed * 1.7 + 4.5];
  const pts = angles.map((a) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r] as const);
  const path = `M ${pts.map(([x, y]) => `${x} ${y}`).join(" L ")} Z`;
  return (
    <g>
      {/* Glifo de identidad del núcleo: anillo doble + glow (§9.2.4) — da al
          núcleo entidad propia en vez de leerse solo como mancha de color. */}
      <circle cx={cx} cy={cy} r={4.2} fill={LIME} opacity={0.3} filter="url(#aiGlow)" />
      <circle cx={cx} cy={cy} r={3.0} fill="none" stroke={FRAME} strokeWidth={0.16} opacity={0.5} />
      <circle cx={cx} cy={cy} r={2.25} fill="none" stroke={FRAME} strokeWidth={0.16} opacity={0.35} />

      <g opacity={0.55}>
        {pts.map(([x, y], i) => {
          const [nx, ny] = pts[(i + 1) % pts.length];
          return (
            <path key={i} d={`M ${x} ${y} L ${nx} ${ny}`} stroke={LIME} strokeWidth={0.22} opacity={0.5} />
          );
        })}
      </g>
      <g filter="url(#aiGlow)" opacity={0.7}>
        <Comet path={path} dur={2.6 + seed} color={PERI} r={0.5} count={3} />
      </g>
      <Comet path={path} dur={2.6 + seed} color={PERI} r={0.5} count={3} />
    </g>
  );
}

function GovernanceLayer({ centers }: { centers: Array<[number, number]> }) {
  return (
    <g>
      {GOVERNANCE_EDGES.map(([a, b], i) => {
        const [x1, y1] = centers[a];
        const [x2, y2] = centers[b];
        const mx = (x1 + x2) / 2;
        const my = (y1 + y2) / 2;
        // Curva cuadrática con control desplazado hacia afuera del cuadro:
        // evita que el perímetro se lea como un rectángulo literal (§9.2.1).
        const ccx = (mx - 50) * 0.16 + mx;
        const ccy = (my - 50) * 0.16 + my;
        const d = `M ${x1} ${y1} Q ${ccx} ${ccy} ${x2} ${y2}`;
        const dur = 2.4 + i * 0.4;
        return (
          <g key={i}>
            <path d={d} stroke={PERI} strokeWidth={0.26} opacity={0.42} fill="none" />
            <g filter="url(#aiGlow)" opacity={0.8}>
              <Comet path={`${d} L ${x1} ${y1}`} dur={dur} color={PERI} r={0.85} count={4} />
            </g>
            <Comet path={`${d} L ${x1} ${y1}`} dur={dur} color={PERI} r={0.85} count={4} />
          </g>
        );
      })}
    </g>
  );
}

// Métricas ilustrativas "antes/después" por área (hero-swarm-v2-spec.md §10).
// PLACEHOLDER: pendiente de que cris confirme cifras reales por área.
const AREA_METRICS: Array<{ before: string; after: string; mult: string }> = [
  { before: "48h", after: "12min", mult: "×240" },
  { before: "3 días", after: "20min", mult: "×216" },
  { before: "6h", after: "4min", mult: "×90" },
  { before: "22/h", after: "140/h", mult: "×6" },
];

// Cifras agregadas (velocidad/agilidad/capacidad) — también placeholder.
const AGGREGATE_METRICS = [
  { value: "×12", label: "velocidad de respuesta" },
  { value: "×5", label: "agilidad entre áreas" },
  { value: "×4", label: "capacidad operativa" },
];

/** Chip de métrica por área: antes (apagado) → después (lime + multiplicador),
 * hero-swarm-v2-spec.md §10.1. */
function MetricChip({
  cx,
  cy,
  metric,
  showAfter,
  narrow,
}: {
  cx: number;
  cy: number;
  metric: { before: string; after: string; mult: string };
  showAfter: boolean;
  narrow: boolean;
}) {
  return (
    <div
      aria-hidden="true"
      style={{
        position: "absolute",
        left: `${cx * 100}%`,
        top: `${(cy + 0.135) * 100}%`,
        transform: "translate(-50%, -50%)",
        display: "flex",
        alignItems: "center",
        gap: 6,
        fontFamily: MONO,
        fontSize: narrow ? 9.5 : 11,
        letterSpacing: "0.02em",
        whiteSpace: "nowrap",
        pointerEvents: "none",
        padding: "3px 8px",
        borderRadius: 8,
        border: `1.5px solid ${FRAME}`,
        background: showAfter ? LIME : "rgba(255,246,230,.55)",
        color: INK,
        boxShadow: showAfter ? `2px 2px 0 ${FRAME}` : "none",
        transition: "background .5s ease, box-shadow .5s ease",
      }}
    >
      <span style={{ opacity: showAfter ? 1 : 0.65 }}>{showAfter ? metric.after : metric.before}</span>
      {showAfter && <span style={{ color: PERI_DARK }}>{metric.mult}</span>}
    </div>
  );
}

// Las mismas cifras del hero actual, que cris quiere conservar.
const METRICS = [
  { value: "15+", label: "agentes en producción" },
  { value: "120k", label: "decisiones gestionadas al mes" },
  { value: "4 sem", label: "mediana, diagnóstico → producción" },
];

const CAPTION: Record<Phase, string> = {
  title: "el enjambre se posa sobre la organización",
  bottleneck: "01 · cuatro áreas, cuatro flujos embotellados",
  core: "02 · cada área forma su propio núcleo de IA",
  governance: "03 · núcleos propios, gobernados por una capa superior",
};

export default function HeroSwarm() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const engineRef = useRef<HeroEngine | null>(null);
  const [phase, setPhase] = useState<Phase>("title");
  const [live, setLive] = useState(false);
  const [diag, setDiag] = useState("");
  // En móvil el diagrama no va detrás del texto: se apila debajo.
  const [narrow, setNarrow] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 860px)");
    const sync = () => setNarrow(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    let cancelled = false;
    let diagTimer: ReturnType<typeof setInterval> | undefined;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    (async () => {
      // Los granos dibujan el titular: hay que medirlo con su tipografía ya cargada.
      try {
        await document.fonts?.ready;
      } catch {
        /* sin API de fuentes: se mide igual */
      }
      if (cancelled || !canvasRef.current || !titleRef.current) return;
      const { createHeroSwarm } = await import("./engine");
      if (cancelled || !canvasRef.current || !titleRef.current) return;
      const params = new URLSearchParams(location.search);
      const engine = createHeroSwarm({
        canvas: canvasRef.current,
        titleEl: titleRef.current,
        reducedMotion: reduced,
        seek: Number(params.get("seek")) || 0,
        hold: params.has("hold"),
        debugDraw: params.has("debugdraw"),
        decay: params.has("decay") ? Number(params.get("decay")) : undefined,
        maxGrains: Number(params.get("grains")) || undefined,
        onLost: () => setLive(false),
        onPhase: (p) => setPhase(p),
      });
      engineRef.current = engine;
      setLive(!!engine);
      if (params.has("debug")) {
        const id = setInterval(() => setDiag(engine?.diag() ?? "sin WebGL2 utilizable"), 500);
        diagTimer = id;
      }
    })();

    return () => {
      cancelled = true;
      if (diagTimer) clearInterval(diagTimer);
      engineRef.current?.destroy();
      engineRef.current = null;
    };
  }, []);

  const titleVisible = !live || phase !== "title";

  return (
    <section
      style={{
        position: "relative",
        minHeight: narrow ? 0 : "min(92vh, 880px)",
        display: narrow ? "flex" : undefined,
        flexDirection: narrow ? "column" : undefined,
        background: "#FFF6E6",
        color: INK,
        fontFamily: "'Newsreader', Georgia, serif",
        overflow: "hidden",
        borderBottom: "1px solid #D9D2C3",
      }}
    >
      {/* Escenario del enjambre: detrás del texto en escritorio, debajo en móvil. */}
      <div
        style={
          narrow
            ? { position: "relative", order: 2, height: 320, width: "100%" }
            : { position: "absolute", inset: 0 }
        }
      >
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            display: live ? "block" : "none",
            touchAction: "manipulation",
          }}
        />

        {/* Etiquetas de las cuatro áreas, sobre el diagrama. */}
        {live &&
          AREAS.map((a, i) => (
          <div
            key={a.id}
            aria-hidden="true"
            style={{
              position: "absolute",
              left: `${areaCenters(narrow)[i][0] * 100}%`,
              top: `${(areaCenters(narrow)[i][1] - 0.145) * 100}%`,
              transform: "translate(-50%, -50%)",
              fontFamily: MONO,
              fontSize: narrow ? 9.5 : 11.5,
              letterSpacing: "0.14em",
              textTransform: "uppercase",
              color: MUTED,
              whiteSpace: "nowrap",
              pointerEvents: "none",
              opacity: phase === "bottleneck" || phase === "core" ? 1 : 0,
              transition: "opacity .6s ease",
            }}
          >
            {a.es}
          </div>
        ))}

        {/* Chips de métrica antes/después por área (hero-swarm-v2-spec.md §10). */}
        {live &&
          areaCenters(narrow).map(([x, y], i) => (
            <MetricChip
              key={i}
              cx={x}
              cy={y}
              metric={AREA_METRICS[i]}
              showAfter={phase === "core" || phase === "governance"}
              narrow={narrow}
            />
          ))}

      {/* Diagramas de embotellado (SVG real) + pulsos de red neuronal, en las
          mismas coordenadas normalizadas que el enjambre WebGL. */}
      {live && (
        <svg
          aria-hidden="true"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }}
        >
          <defs>
            <filter id="aiGlow" x="-200%" y="-200%" width="500%" height="500%">
              <feGaussianBlur stdDeviation="0.7" />
            </filter>
          </defs>
          <g style={{ opacity: phase === "bottleneck" ? 1 : 0, transition: "opacity .7s ease" }}>
            {areaCenters(narrow).map(([x, y], i) => (
              <BottleneckGlyph key={i} areaIndex={i} cx={x * 100} cy={y * 100} narrow={narrow} />
            ))}
          </g>
          <g style={{ opacity: phase === "core" || phase === "governance" ? 1 : 0, transition: "opacity .7s ease" }}>
            {areaCenters(narrow).map(([x, y], i) => (
              <LocalPulse key={i} cx={x * 100} cy={y * 100} seed={i} />
            ))}
          </g>
          <g style={{ opacity: phase === "governance" ? 1 : 0, transition: "opacity .9s ease .1s" }}>
            <GovernanceLayer centers={areaCenters(narrow).map(([x, y]) => [x * 100, y * 100])} />
          </g>
        </svg>
      )}

      {live && (
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            left: `${mapX(0.67, narrow) * 100}%`,
            top: narrow ? "80%" : "64%",
            transform: "translate(-50%, -50%)",
            fontFamily: MONO,
            fontSize: narrow ? 10 : 12,
            letterSpacing: "0.12em",
            textTransform: "uppercase",
            color: INK,
            background: LIME,
            border: `2px solid ${FRAME}`,
            borderRadius: 10,
            padding: "6px 12px",
            boxShadow: `3px 3px 0 ${FRAME}`,
            pointerEvents: "none",
            opacity: phase === "governance" ? 1 : 0,
            transition: "opacity .8s ease .2s",
          }}
        >
            núcleos de IA operando
          </div>
        )}
      </div>

      {/* Columna de texto, encima del lienzo. */}
      <div
        style={{
          position: "relative",
          order: 1,
          maxWidth: 1244,
          width: "100%",
          margin: "0 auto",
          padding: narrow
            ? "40px clamp(20px, 4vw, 48px) 28px"
            : "clamp(40px, 6vw, 88px) clamp(20px, 4vw, 48px)",
          display: "flex",
          flexDirection: "column",
          gap: 28,
          minHeight: narrow ? 0 : "min(92vh, 880px)",
          justifyContent: "center",
          pointerEvents: "none",
        }}
      >
        <div
          style={{
            position: "relative",
            maxWidth: 620,
            display: "flex",
            flexDirection: "column",
            gap: 26,
          }}
        >
          <div
            aria-hidden="true"
            style={{
              position: "absolute",
              inset: "-48px -72px",
              display: narrow ? "none" : "block",
              background:
                "radial-gradient(60% 60% at 30% 50%, rgba(255,246,230,.94) 0%, rgba(255,246,230,.78) 55%, rgba(255,246,230,0) 100%)",
              pointerEvents: "none",
            }}
          />
          <div
            style={{
              position: "relative",
              display: "flex",
              alignItems: "center",
              gap: 12,
              fontFamily: MONO,
              fontSize: 12,
              letterSpacing: "0.18em",
              textTransform: "uppercase",
              color: MUTED,
            }}
          >
            <span style={{ width: 28, height: 2, background: "#5B8CFF" }} />
            <span>00—Laboratorio de IA aplicada</span>
          </div>

          <h1
            ref={titleRef}
            style={{
              position: "relative",
              margin: 0,
              fontFamily: "'Fraunces', Georgia, serif",
              fontWeight: 600,
              fontSize: "clamp(40px, 5.4vw, 76px)",
              lineHeight: 1.03,
              letterSpacing: "-0.035em",
              textWrap: "balance",
              opacity: titleVisible ? 1 : 0,
              transition: "opacity .9s ease",
            }}
          >
            Un enjambre de agentes sobre tu operación.
          </h1>

          <p
            style={{
              position: "relative",
              margin: 0,
              maxWidth: 520,
              fontSize: 20,
              lineHeight: 1.5,
              color: "#4A4845",
              opacity: titleVisible ? 1 : 0,
              transition: "opacity .9s ease .1s",
            }}
          >
            Cuatro áreas, cuatro atascos. Posamos inteligencia sobre cada flujo
            hasta que la organización opera como una sola: simple, ágil y con
            capacidad de sobra.
          </p>

          <div
            style={{
              position: "relative",
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              gap: "20px 28px",
              pointerEvents: "auto",
            }}
          >
            <Link
              href="/#auditoria"
              style={{
                fontFamily: MONO,
                fontSize: 13.5,
                letterSpacing: "0.03em",
                color: "#0B0D0A",
                fontWeight: 700,
                padding: "14px 22px",
                border: `2px solid ${FRAME}`,
                borderRadius: 10,
                background: LIME,
                boxShadow: `5px 5px 0 ${FRAME}`,
                textDecoration: "none",
              }}
            >
              envíanos tu operación más dolorosa →
            </Link>
            <Link
              href="/metodologia"
              style={{
                fontFamily: MONO,
                fontSize: 13.5,
                color: INK,
                textDecoration: "underline",
                textUnderlineOffset: 5,
              }}
            >
              ver cómo trabajamos
            </Link>
          </div>

          <div
            style={{
              position: "relative",
              display: "flex",
              flexWrap: "wrap",
              gap: "24px 0",
              marginTop: 4,
              opacity: titleVisible ? 1 : 0,
              transition: "opacity .9s ease .2s",
            }}
          >
            {METRICS.map((m) => (
              <div
                key={m.value}
                style={{
                  padding: "0 32px 0 20px",
                  borderLeft: "1px solid #D9D2C3",
                  display: "flex",
                  flexDirection: "column",
                  gap: 6,
                }}
              >
                <div
                  style={{
                    fontFamily: "'Fraunces', Georgia, serif",
                    fontWeight: 600,
                    fontSize: 44,
                    lineHeight: 1,
                    letterSpacing: "-0.03em",
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  {m.value}
                </div>
                <div
                  style={{
                    fontFamily: MONO,
                    fontSize: 11,
                    letterSpacing: "0.08em",
                    textTransform: "uppercase",
                    color: MUTED,
                    maxWidth: 150,
                    lineHeight: 1.5,
                  }}
                >
                  {m.label}
                </div>
              </div>
            ))}
          </div>

          {/* Cifras agregadas (velocidad/agilidad/capacidad), hero-swarm-v2-spec.md
              §10.1 — solo visibles una vez que los núcleos de IA están operando. */}
          {live && (
            <div
              style={{
                position: "relative",
                display: "flex",
                flexWrap: "wrap",
                gap: "20px 0",
                opacity: phase === "governance" ? 1 : 0,
                transition: "opacity .9s ease .3s",
              }}
            >
              {AGGREGATE_METRICS.map((m) => (
                <div
                  key={m.value}
                  style={{
                    padding: "0 24px 0 20px",
                    borderLeft: `1px solid ${PERI}`,
                    display: "flex",
                    flexDirection: "column",
                    gap: 4,
                  }}
                >
                  <div
                    style={{
                      fontFamily: "'Fraunces', Georgia, serif",
                      fontWeight: 600,
                      fontSize: 28,
                      lineHeight: 1,
                      letterSpacing: "-0.02em",
                      color: PERI_DARK,
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {m.value}
                  </div>
                  <div
                    style={{
                      fontFamily: MONO,
                      fontSize: 10,
                      letterSpacing: "0.07em",
                      textTransform: "uppercase",
                      color: MUTED,
                      maxWidth: 140,
                      lineHeight: 1.4,
                    }}
                  >
                    {m.label}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {diag && (
        <pre
          data-diag
          style={{
            position: "absolute",
            top: 8,
            right: 8,
            margin: 0,
            fontFamily: MONO,
            fontSize: 11,
            color: INK,
            background: "rgba(255,255,255,.8)",
            padding: "4px 8px",
            borderRadius: 4,
          }}
        >
          {diag}
        </pre>
      )}

      {/* Pie del lienzo: estado de la simulación y repetición. */}
      {live && (
        <div
          style={{
            position: narrow ? "relative" : "absolute",
            order: 3,
            left: 0,
            right: 0,
            bottom: 0,
            display: "flex",
            flexWrap: "wrap",
            gap: 16,
            alignItems: "center",
            justifyContent: "space-between",
            padding: "14px clamp(20px, 4vw, 48px)",
            borderTop: "1px solid #D9D2C3",
            background: "rgba(255,246,230,.72)",
            fontFamily: MONO,
            fontSize: 11.5,
            color: MUTED,
          }}
        >
          <span>{CAPTION[phase]}</span>
          <span style={{ display: "flex", gap: 18, alignItems: "center" }}>
            <span>mueve el cursor · haz clic para lanzar una decisión</span>
            <button
              type="button"
              onClick={() => engineRef.current?.replay()}
              style={{
                font: "inherit",
                cursor: "pointer",
                color: INK,
                background: "transparent",
                border: "1px solid #D9D2C3",
                borderRadius: 6,
                padding: "6px 10px",
              }}
            >
              repetir ↺
            </button>
          </span>
        </div>
      )}
    </section>
  );
}
