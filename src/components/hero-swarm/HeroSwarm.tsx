"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  coreRadius,
  corePoint,
  coreWireframe,
  inputCenters,
  layerCenters,
  LAYER1_COUNT,
  mapX,
  outputCenters,
} from "./layout";
import type { HeroEngine, Phase } from "./engine";

const INK = "#1A1A1A";
const MUTED = "#6B675F";
const LIME = "#CDF13B";
const PERI = "#5B8CFF";
const PERI_DARK = "#2F4FB8"; // periwinkle oscurecido para texto sobre lime/papel
const FRAME = "#111111";
const MONO = "'JetBrains Mono', ui-monospace, monospace";

// Paleta de alerta para el diagrama "antes" (hero-swarm-v2-spec.md §11.2).
const ALERT = "#C24A2B";
const ALERT_SOFT = "rgba(194,74,43,.18)";

/** Rastro tipo cometa: varias copias desvanecidas del mismo pulso, desfasadas
 * sobre el mismo recorrido — reemplaza la "bola sólida" por luz con estela
 * (hero-swarm-v2-spec.md §9.2.2 / §11.6). */
function Comet({
  path,
  dur,
  color,
  r = 0.75,
  count = 4,
  begin = 0,
  keyTimes,
  keyPoints,
}: {
  path: string;
  dur: number;
  color: string;
  r?: number;
  count?: number;
  begin?: number;
  /** Con keyPoints: reparte el avance de forma no lineal (p. ej. para que el
   * recorrido se frene cerca del cuello de botella — lectura de cola/atasco,
   * hero-swarm-v2-spec.md §12.2). */
  keyTimes?: string;
  keyPoints?: string;
}) {
  return (
    <>
      {Array.from({ length: count }).map((_, i) => (
        <circle key={i} r={Math.max(0.1, r - i * (r * 0.26))} opacity={0.85 - i * 0.2} fill={color}>
          <animateMotion
            dur={`${dur}s`}
            repeatCount="indefinite"
            begin={`${begin - i * dur * 0.09}s`}
            path={path}
            keyTimes={keyTimes}
            keyPoints={keyPoints}
            calcMode={keyTimes ? "linear" : undefined}
          />
        </circle>
      ))}
    </>
  );
}

/**
 * Flujo de congestión del diagrama "antes" (§12.2): partículas que viajan
 * input → capa 1 → capa 2 → cuello de botella, frenándose y amontonándose en
 * el último tramo (lectura de cola/atasco), más un halo que pulsa por su
 * cuenta en el núcleo — vive desde la carga, sin depender del enjambre WebGL.
 */
function CongestionFlow({
  inputs,
  layer1,
  layer2,
  core,
}: {
  inputs: Array<[number, number]>;
  layer1: Array<[number, number]>;
  layer2: Array<[number, number]>;
  core: [number, number];
}) {
  return (
    <>
      {inputs.map((p, i) => {
        const q1 = layer1[Math.min(i, layer1.length - 1)];
        const q2 = layer2[Math.min(i, layer2.length - 1)];
        const path = `M ${p[0]} ${p[1]} L ${q1[0]} ${q1[1]} L ${q2[0]} ${q2[1]} L ${core[0]} ${core[1]}`;
        return (
          <Comet
            key={`congestion${i}`}
            path={path}
            dur={3.2 + i * 0.6}
            color={ALERT}
            r={0.5}
            count={3}
            begin={i * 0.7}
            // El 45% final del recorrido (capa 2 → cuello de botella) se
            // reparte en el 80% del tiempo: el avance se frena justo donde
            // el flujo se atasca, dando la lectura de cola, no solo de ruta.
            keyTimes="0;0.55;1"
            keyPoints="0;0.62;1"
          />
        );
      })}
    </>
  );
}

/** Nodo-chip: mismo lenguaje de marca que el CTA (relleno papel/lime/alerta,
 * borde 2px, sombra dura desplazada en vez de blur). */
function Chip({
  x,
  y,
  r,
  fill,
  keyId,
}: {
  x: number;
  y: number;
  r: number;
  fill: string;
  keyId: string | number;
}) {
  return (
    <g key={keyId}>
      <circle cx={x + 0.5} cy={y + 0.5} r={r} fill={FRAME} />
      <circle cx={x} cy={y} r={r} fill={fill} stroke={FRAME} strokeWidth={0.3} />
    </g>
  );
}

/** Conector con flecha y leve curva (no línea técnica recta). */
function TaperLink({
  from,
  to,
  keyId,
  markerId,
  stroke = FRAME,
  opacity = 0.82,
  width = 0.38,
  dashed = false,
}: {
  from: [number, number];
  to: [number, number];
  keyId: string | number;
  markerId: string;
  stroke?: string;
  opacity?: number;
  width?: number;
  dashed?: boolean;
}) {
  const [x1, y1] = from;
  const [x2, y2] = to;
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const nx = -(y2 - y1);
  const ny = x2 - x1;
  const len = Math.hypot(nx, ny) || 1;
  const bend = 0.05 * len;
  const cx1 = mx + (nx / len) * bend;
  const cy1 = my + (ny / len) * bend;
  return (
    <path
      key={keyId}
      d={`M ${x1} ${y1} Q ${cx1} ${cy1} ${x2} ${y2}`}
      stroke={stroke}
      strokeWidth={width}
      strokeDasharray={dashed ? "0.9,0.9" : undefined}
      fill="none"
      opacity={opacity}
      markerEnd={`url(#${markerId})`}
    />
  );
}

/** Glifo de diagnóstico por área, trazado (sin relleno) dentro del nodo de
 * entrada — da lectura inmediata del problema de negocio (§4/§9.1). */
function DiagGlyph({ areaIndex, x, y, r, color = FRAME }: { areaIndex: number; x: number; y: number; r: number; color?: string }) {
  const g = r * 0.5;
  if (areaIndex === 0) {
    return (
      <path d={`M ${x - g} ${y - g * 0.7} L ${x + g} ${y - g * 0.7} L ${x} ${y + g * 0.8} Z`} fill="none" stroke={color} strokeWidth={0.24} />
    );
  }
  if (areaIndex === 1) {
    return (
      <g stroke={color} strokeWidth={0.24}>
        <path d={`M ${x - g} ${y - g} L ${x + g} ${y + g}`} />
        <path d={`M ${x + g} ${y - g} L ${x - g} ${y + g}`} />
      </g>
    );
  }
  if (areaIndex === 2) {
    return (
      <g stroke={color} strokeWidth={0.24}>
        <path d={`M ${x - g} ${y - g * 0.6} L ${x + g} ${y - g * 0.6}`} />
        <path d={`M ${x - g} ${y} L ${x + g} ${y}`} />
        <path d={`M ${x - g} ${y + g * 0.6} L ${x + g} ${y + g * 0.6}`} />
      </g>
    );
  }
  const a0 = -Math.PI * 0.65;
  const a1 = Math.PI * 0.55;
  const p0: [number, number] = [x + Math.cos(a0) * g, y + Math.sin(a0) * g];
  const p1: [number, number] = [x + Math.cos(a1) * g, y + Math.sin(a1) * g];
  return <path d={`M ${p0[0]} ${p0[1]} A ${g} ${g} 0 1 1 ${p1[0]} ${p1[1]}`} fill="none" stroke={color} strokeWidth={0.24} />;
}

/** Glifo de chip IA (cuadrado redondeado con icono de chip), para los nodos
 * del diagrama "después" (§11.3/§11.5). */
function AiChip({ x, y, r, keyId }: { x: number; y: number; r: number; keyId: string | number }) {
  const s = r * 1.5;
  return (
    <g key={keyId}>
      <rect x={x - s / 2 + 0.5} y={y - s / 2 + 0.5} width={s} height={s} rx={s * 0.26} fill={FRAME} />
      <rect x={x - s / 2} y={y - s / 2} width={s} height={s} rx={s * 0.26} fill={PERI} stroke={FRAME} strokeWidth={0.28} />
      <rect x={x - s * 0.22} y={y - s * 0.22} width={s * 0.44} height={s * 0.44} fill="none" stroke="#FFF6E6" strokeWidth={0.22} />
    </g>
  );
}

/**
 * Núcleo único de IA: anillo doble + glow (identidad) + wireframe de esfera
 * (meridianos/paralelos fijos, §11.4) construido enteramente en WebGL2 + SVG,
 * sin Three.js ni un segundo contexto.
 */
/** Trocea una línea de wireframe [x,y,z] en segmentos contiguos de z>=0 (cara
 * frontal, visible) y z<0 (cara trasera, oculta) — da la lectura de oclusión
 * que distingue una esfera real de un disco plano. */
function splitByDepth(line: Array<[number, number, number]>): { front: Array<[number, number]>[]; back: Array<[number, number]>[] } {
  const front: Array<[number, number]>[] = [];
  const back: Array<[number, number]>[] = [];
  let cur: Array<[number, number]> = [];
  let curFront = line[0]?.[2] >= 0;
  for (const [x, y, z] of line) {
    const isFront = z >= 0;
    if (isFront !== curFront && cur.length) {
      (curFront ? front : back).push(cur);
      cur = [];
    }
    curFront = isFront;
    cur.push([x, y]);
  }
  if (cur.length) (curFront ? front : back).push(cur);
  return { front, back };
}

function CoreGlyph({ cx, cy, r, active }: { cx: number; cy: number; r: number; active: boolean }) {
  const wire = coreWireframe();
  const segs = wire.map(splitByDepth);
  const gradId = "coreShade";
  return (
    <g style={{ opacity: active ? 1 : 0, transition: "opacity .7s ease" }}>
      <circle cx={cx} cy={cy} r={r * 1.5} fill={LIME} opacity={0.26} filter="url(#aiGlow)" />
      <defs>
        <radialGradient id={gradId} cx="38%" cy="32%" r="75%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity={0.55} />
          <stop offset="45%" stopColor={LIME} stopOpacity={0.18} />
          <stop offset="100%" stopColor={PERI_DARK} stopOpacity={0.3} />
        </radialGradient>
      </defs>
      {/* tramos traseros: finos y tenues, debajo del disco de sombreado */}
      {segs.map((s, i) =>
        s.back.map((seg, j) => (
          <path
            key={`b${i}-${j}`}
            d={`M ${seg.map(([x, y]) => `${cx + x * r} ${cy + y * r}`).join(" L ")}`}
            fill="none"
            stroke={FRAME}
            strokeWidth={0.1}
            strokeDasharray="0.6 0.6"
            opacity={0.16}
          />
        ))
      )}
      <circle cx={cx} cy={cy} r={r} fill={`url(#${gradId})`} />
      {/* tramos frontales: por encima del sombreado, dan el detalle de superficie */}
      {segs.map((s, i) =>
        s.front.map((seg, j) => (
          <path
            key={`f${i}-${j}`}
            d={`M ${seg.map(([x, y]) => `${cx + x * r} ${cy + y * r}`).join(" L ")}`}
            fill="none"
            stroke={FRAME}
            strokeWidth={0.15}
            opacity={0.42}
          />
        ))
      )}
      <circle cx={cx} cy={cy} r={r * 0.34} fill="none" stroke={FRAME} strokeWidth={0.2} opacity={0.6} />
      <circle cx={cx} cy={cy} r={r * 0.22} fill="none" stroke={FRAME} strokeWidth={0.2} opacity={0.4} />
      <circle cx={cx} cy={cy} r={r * 1.015} fill="none" stroke={FRAME} strokeWidth={0.22} opacity={0.5} />
      <text
        x={cx}
        y={cy + r + 3.2}
        textAnchor="middle"
        fontFamily={MONO}
        fontSize={2.3}
        letterSpacing="0.08em"
        fill={PERI_DARK}
      >
        núcleo IA
      </text>
    </g>
  );
}

/**
 * Diagrama "antes" (§11.2, estilo input.jpg): inputs → cruce caótico → cuello
 * de botella rojo con ícono de advertencia → salidas rotas/dispersas. Vivo
 * desde la carga (pulsos erráticos), sin esperar al enjambre.
 */
function BeforeDiagram({
  narrow,
  inputs,
  layer1,
  layer2,
  core,
}: {
  narrow: boolean;
  inputs: Array<[number, number]>;
  layer1: Array<[number, number]>;
  layer2: Array<[number, number]>;
  core: [number, number];
}) {
  const nodeR = narrow ? 1.4 : 1.7;
  return (
    <g>
      <defs>
        <marker id="beforeArrow" viewBox="0 0 10 10" refX={8} refY={5} markerWidth={3.2} markerHeight={3.2} orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z" fill={ALERT} opacity={0.8} />
        </marker>
      </defs>
      {/* inputs -> capa 1, líneas que se cruzan (lectura de caos) */}
      {inputs.map((p, i) =>
        layer1.map((q, j) => {
          const cross = Math.abs(i - j) >= 2; // solo algunas cruzan, no todas-con-todas
          if (!cross && i !== j && Math.abs(i - j) !== 1) return null;
          return (
            <TaperLink
              key={`i${i}l${j}`}
              from={p}
              to={q}
              keyId={`i${i}l${j}`}
              markerId="beforeArrow"
              stroke={ALERT}
              opacity={cross ? 0.5 : 0.75}
              width={0.3}
            />
          );
        }),
      )}
      {/* capa 1 -> capa 2, hacia el cuello de botella */}
      {layer1.map((p, i) =>
        layer2.map((q, j) => {
          if (Math.abs(i - j) > 1.6) return null;
          return <TaperLink key={`l1l2${i}${j}`} from={p} to={q} keyId={`l1l2${i}${j}`} markerId="beforeArrow" stroke={ALERT} opacity={0.6} width={0.3} />;
        }),
      )}
      {/* capa 2 -> cuello de botella (núcleo), líneas que se bloquean */}
      {layer2.map((p, i) => (
        <TaperLink key={`l2c${i}`} from={p} to={core} keyId={`l2c${i}`} markerId="beforeArrow" stroke={ALERT} opacity={0.65} width={0.34} />
      ))}
      {/* salidas rotas/dispersas: no llegan limpias (§11.2) */}
      {layer2.map((p, i) => {
        const brokenEnd: [number, number] = [p[0] + (narrow ? 3 : 4), p[1] + (i % 2 ? 2.2 : -2.2)];
        return <TaperLink key={`broken${i}`} from={p} to={brokenEnd} keyId={`broken${i}`} markerId="beforeArrow" stroke={ALERT} opacity={0.3} width={0.24} dashed />;
      })}

      {inputs.map((p, i) => (
        <g key={i}>
          <Chip x={p[0]} y={p[1]} r={nodeR} fill="#FFF6E6" keyId={`in${i}`} />
          <DiagGlyph areaIndex={i} x={p[0]} y={p[1]} r={nodeR} />
        </g>
      ))}
      {layer1.map((p, i) => (
        <Chip key={`L1-${i}`} x={p[0]} y={p[1]} r={nodeR * 0.8} fill="#FFF6E6" keyId={`L1-${i}`} />
      ))}
      {layer2.map((p, i) => (
        <Chip key={`L2-${i}`} x={p[0]} y={p[1]} r={nodeR * 0.8} fill="#FFF6E6" keyId={`L2-${i}`} />
      ))}

      {/* flujo vivo (§12.2): partículas que viajan y se amontonan antes del
          cuello de botella, corre por su cuenta desde la carga */}
      <CongestionFlow inputs={inputs} layer1={layer1} layer2={layer2} core={core} />

      {/* cúmulo de cuello de botella: denso, rojo, con ícono de advertencia,
          con un halo que pulsa por su cuenta (congestión viva, no estática) */}
      <circle cx={core[0]} cy={core[1]} r={nodeR * 2.6} fill={ALERT_SOFT} filter="url(#aiGlow)">
        <animate attributeName="r" values={`${nodeR * 2.2};${nodeR * 3.0};${nodeR * 2.2}`} dur="2.8s" repeatCount="indefinite" />
        <animate attributeName="opacity" values="0.7;1;0.7" dur="2.8s" repeatCount="indefinite" />
      </circle>
      <Chip x={core[0]} y={core[1]} r={nodeR * 1.5} fill={ALERT} keyId="bottleneck-core" />
      <path
        d={`M ${core[0]} ${core[1] - nodeR * 0.85} L ${core[0] + nodeR * 0.8} ${core[1] + nodeR * 0.7} L ${core[0] - nodeR * 0.8} ${core[1] + nodeR * 0.7} Z`}
        fill="none"
        stroke="#FFF6E6"
        strokeWidth={0.3}
      />
      <circle cx={core[0]} cy={core[1] - nodeR * 0.1} r={0.18} fill="#FFF6E6" />
      <text x={core[0]} y={core[1] + nodeR * 3.1} textAnchor="middle" fontFamily={MONO} fontSize={narrow ? 2 : 2.2} letterSpacing="0.05em" fill={ALERT}>
        cuello de botella
      </text>
    </g>
  );
}

/**
 * Diagrama "después" (§11.3, estilo Output.jpg): mismos inputs, capas ahora
 * son chips de IA, núcleo central 3D con check + badge, salidas limpias y
 * etiquetadas, pulsos continuos input→output.
 */
function AfterDiagram({
  narrow,
  inputs,
  layer1,
  layer2,
  core,
  outputs,
  showCore,
}: {
  narrow: boolean;
  inputs: Array<[number, number]>;
  layer1: Array<[number, number]>;
  layer2: Array<[number, number]>;
  core: [number, number];
  outputs: Array<[number, number]>;
  showCore: boolean;
}) {
  const nodeR = narrow ? 1.4 : 1.7;
  const allLayer = [...layer1, ...layer2];
  return (
    <g style={{ opacity: showCore ? 1 : 0, transition: "opacity .8s ease" }}>
      <defs>
        <marker id="afterArrow" viewBox="0 0 10 10" refX={8} refY={5} markerWidth={3.2} markerHeight={3.2} orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z" fill={PERI_DARK} opacity={0.85} />
        </marker>
      </defs>
      {inputs.map((p, i) => (
        <TaperLink key={`ai${i}`} from={p} to={layer1[Math.min(i, layer1.length - 1)]} keyId={`ai${i}`} markerId="afterArrow" stroke={PERI} opacity={0.55} width={0.28} />
      ))}
      {layer1.map((p, i) => (
        <TaperLink key={`al1${i}`} from={p} to={layer2[Math.min(i, layer2.length - 1)]} keyId={`al1${i}`} markerId="afterArrow" stroke={PERI} opacity={0.55} width={0.28} />
      ))}
      {layer2.map((p, i) => (
        <TaperLink key={`al2${i}`} from={p} to={core} keyId={`al2${i}`} markerId="afterArrow" stroke={PERI} opacity={0.6} width={0.3} />
      ))}
      {outputs.map((p, i) => (
        <TaperLink key={`ao${i}`} from={core} to={p} keyId={`ao${i}`} markerId="afterArrow" stroke="#2F8F5B" opacity={0.7} width={0.32} />
      ))}

      {inputs.map((p, i) => (
        <g key={`in${i}`}>
          <Chip x={p[0]} y={p[1]} r={nodeR} fill="#FFF6E6" keyId={`in${i}`} />
          <DiagGlyph areaIndex={i} x={p[0]} y={p[1]} r={nodeR} color={PERI_DARK} />
        </g>
      ))}
      {allLayer.map((p, i) => (
        <AiChip key={`chip${i}`} x={p[0]} y={p[1]} r={nodeR * 0.72} keyId={`chip${i}`} />
      ))}
      {outputs.map((p, i) => (
        <g key={`out${i}`}>
          <path
            d={`M ${p[0] - 1.6} ${p[1]} L ${p[0] - 0.8} ${p[1] - 1.4} L ${p[0] + 0.8} ${p[1] - 1.4} L ${p[0] + 1.6} ${p[1]} L ${p[0] + 0.8} ${p[1] + 1.4} L ${p[0] - 0.8} ${p[1] + 1.4} Z`}
            fill="#FFF6E6"
            stroke={FRAME}
            strokeWidth={0.3}
          />
          <text x={p[0] + (narrow ? 2.4 : 2.9)} y={p[1] + 0.6} fontFamily={MONO} fontSize={narrow ? 1.7 : 1.9} fill={MUTED} textAnchor="start">
            resultado {i + 1}
          </text>
        </g>
      ))}

      <Chip x={core[0]} y={core[1]} r={nodeR * 1.3} fill={LIME} keyId="core-badge-bg" />
      <text
        x={core[0]}
        y={core[1] - nodeR * 2.1}
        textAnchor="middle"
        fontFamily={MONO}
        fontSize={narrow ? 2 : 2.3}
        fontWeight={700}
        letterSpacing="0.04em"
        fill={INK}
      >
        10x ✓
      </text>

      {/* pulsos continuos input→output, atravesando el núcleo (§11.6) */}
      {inputs.map((p, i) => {
        const path = `M ${p[0]} ${p[1]} L ${layer1[Math.min(i, layer1.length - 1)][0]} ${layer1[Math.min(i, layer1.length - 1)][1]} L ${layer2[Math.min(i, layer2.length - 1)][0]} ${layer2[Math.min(i, layer2.length - 1)][1]} L ${core[0]} ${core[1]} L ${outputs[Math.min(i, outputs.length - 1)][0]} ${outputs[Math.min(i, outputs.length - 1)][1]}`;
        return (
          <g key={`pulse${i}`}>
            <g filter="url(#aiGlow)" opacity={0.8}>
              <Comet path={path} dur={3.4 + i * 0.4} color={PERI} r={0.7} count={3} begin={i * 0.6} />
            </g>
            <Comet path={path} dur={3.4 + i * 0.4} color={PERI} r={0.7} count={3} begin={i * 0.6} />
          </g>
        );
      })}
    </g>
  );
}

// Métricas ilustrativas "antes/después" por frente de entrada (hero-swarm-v2-spec.md §10).
// PLACEHOLDER: pendiente de que cris confirme cifras reales. Reducido de 4 a 3
// entradas (decisión 2026-12-12: una sola operación, no 4 áreas).
const AREA_METRICS: Array<{ before: string; after: string; mult: string }> = [
  { before: "48h", after: "12min", mult: "×240" },
  { before: "3 días", after: "20min", mult: "×216" },
  { before: "6h", after: "4min", mult: "×90" },
];

// Cifras agregadas (velocidad/agilidad/capacidad) — también placeholder.
const AGGREGATE_METRICS = [
  { value: "×12", label: "velocidad de respuesta" },
  { value: "×5", label: "agilidad entre frentes" },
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
        top: `${(cy - 0.075) * 100}%`,
        transform: "translate(-50%, -50%)",
        display: "flex",
        alignItems: "center",
        gap: 6,
        fontFamily: MONO,
        fontSize: narrow ? 9 : 10.5,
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
  observe: "observa el cuello de botella: el enjambre se aproxima",
  before: "01 · tres frentes de entrada, un solo flujo embotellado",
  core: "02 · se forma el núcleo único de IA",
  liftoff: "el enjambre se eleva y se retira",
  after: "03 · el flujo opera, gobernado por el núcleo de IA",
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
      // Objeto de debug (hero-swarm-v2-spec.md §11.7): window.__heroSwarm.
      (window as unknown as { __heroSwarm?: HeroEngine | null }).__heroSwarm = engine;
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
  const showAfterMetrics = phase === "core" || phase === "liftoff" || phase === "after";
  // Replay deshabilitado mientras el recorrido automático corre; se habilita
  // solo al llegar al estado final (hero-swarm-v2-spec.md §11.0.1).
  const replayEnabled = !live || phase === "after";

  const inputs = inputCenters(narrow).map(([x, y]) => [x * 100, y * 100] as [number, number]);
  const layerAll = layerCenters(narrow).map(([x, y]) => [x * 100, y * 100] as [number, number]);
  const layer1 = layerAll.slice(0, LAYER1_COUNT);
  const layer2 = layerAll.slice(LAYER1_COUNT);
  const outputs = outputCenters(narrow).map(([x, y]) => [x * 100, y * 100] as [number, number]);
  const core = corePoint(narrow);
  const coreXY: [number, number] = [core[0] * 100, core[1] * 100];
  const coreR = coreRadius(narrow) * 100;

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
      {/* Escenario del diagrama + enjambre: detrás del texto en escritorio, debajo en móvil. */}
      <div
        style={
          narrow
            ? { position: "relative", order: 2, height: 360, width: "100%" }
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

        {/* Chips de métrica antes/después por área (hero-swarm-v2-spec.md §10),
            anclados a cada entrada. */}
        {live &&
          inputCenters(narrow).map(([x, y], i) => (
            <MetricChip key={i} cx={x} cy={y} metric={AREA_METRICS[i]} showAfter={showAfterMetrics} narrow={narrow} />
          ))}

        {/* Diagrama consolidado (SVG real) + núcleo + pulsos, en las mismas
            coordenadas normalizadas que el enjambre WebGL (§11.8). Visible
            desde la carga — no espera al primer Replay. */}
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

          <g
            style={{
              opacity: !live || phase === "title" || phase === "observe" || phase === "before" ? 1 : 0,
              transition: "opacity .7s ease",
            }}
          >
            <BeforeDiagram narrow={narrow} inputs={inputs} layer1={layer1} layer2={layer2} core={coreXY} />
          </g>

          <AfterDiagram
            narrow={narrow}
            inputs={inputs}
            layer1={layer1}
            layer2={layer2}
            core={coreXY}
            outputs={outputs}
            showCore={phase === "after"}
          />

          {live && <CoreGlyph cx={coreXY[0]} cy={coreXY[1]} r={coreR} active={phase === "core" || phase === "liftoff" || phase === "after"} />}
        </svg>

        {live && (
          <div
            aria-hidden="true"
            style={{
              position: "absolute",
              left: `${mapX(0.855, narrow) * 100}%`,
              top: narrow ? "88%" : "90%",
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
              opacity: phase === "after" ? 1 : 0,
              transition: "opacity .8s ease .2s",
            }}
          >
            núcleo de IA operando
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
            // Responsive (no fijo): el carril del diagrama (DOMAIN_X0 en layout.ts)
            // reserva ~50% del viewport, así que esta columna debe mantenerse
            // dentro de esa fracción en todo el rango de escritorio, en vez de
            // crecer en píxeles fijos y acabar bajo el diagrama en pantallas
            // normales (1280–1536px) — ver hero-swarm-v2-spec.md, fix de overlap.
            maxWidth: "clamp(320px, 42vw, 620px)",
            display: "flex",
            flexDirection: "column",
            gap: 26,
          }}
        >
          <div
            aria-hidden="true"
            style={{
              position: "absolute",
              inset: "-48px -72px -48px -72px",
              right: "-10%",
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
            Una operación, tres frentes de entrada, un mismo cuello de botella.
            Posamos inteligencia sobre tu operación hasta que opera como una
            sola: simple, ágil y con capacidad de sobra.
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
              §10.1 — solo visibles una vez que el núcleo de IA está operando. */}
          {live && (
            <div
              style={{
                position: "relative",
                display: "flex",
                flexWrap: "wrap",
                gap: "20px 0",
                opacity: phase === "after" ? 1 : 0,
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

      {/* Pie del lienzo: estado de la simulación y Replay. */}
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
              disabled={!replayEnabled}
              onClick={() => replayEnabled && engineRef.current?.replay()}
              title={replayEnabled ? "Repetir la secuencia completa" : "Disponible cuando el recorrido termine"}
              style={{
                font: "inherit",
                cursor: replayEnabled ? "pointer" : "not-allowed",
                color: replayEnabled ? INK : "#B8B2A4",
                background: "transparent",
                border: `1px solid ${replayEnabled ? "#D9D2C3" : "#E5E0D4"}`,
                borderRadius: 6,
                padding: "6px 10px",
                opacity: replayEnabled ? 1 : 0.6,
                transition: "opacity .3s ease, color .3s ease",
              }}
            >
              Replay ↺
            </button>
          </span>
        </div>
      )}
    </section>
  );
}
