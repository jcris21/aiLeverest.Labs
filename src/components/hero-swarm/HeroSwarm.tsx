"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { inputCenters } from "./layout";
import type { HeroEngine, Phase } from "./engine";
import BeforeFlow from "./BeforeFlow";
import AfterFlow from "./AfterFlow";
import Typewriter from "@/dc/Typewriter";

const INK = "#1A1A1A";
const MUTED = "#6B675F";
const LIME = "#CDF13B";
const PERI = "#5B8CFF";
const PERI_DARK = "#2F4FB8"; // periwinkle oscurecido para texto sobre lime/papel
const FRAME = "#111111";
const MONO = "'JetBrains Mono', 'JetBrains Mono fallback', ui-monospace, monospace";


type Lang = "es" | "en";

// Métricas ilustrativas "antes/después" por frente de entrada (hero-swarm-v2-spec.md §10).
// PLACEHOLDER: pendiente de que cris confirme cifras reales. Reducido de 4 a 3
// entradas (decisión 2026-12-12: una sola operación, no 4 áreas).
const AREA_METRICS: Record<Lang, Array<{ before: string; after: string; mult: string }>> = {
  es: [
    { before: "48h", after: "12min", mult: "×240" },
    { before: "3 días", after: "20min", mult: "×216" },
    { before: "6h", after: "4min", mult: "×90" },
  ],
  en: [
    { before: "48h", after: "12min", mult: "×240" },
    { before: "3 days", after: "20min", mult: "×216" },
    { before: "6h", after: "4min", mult: "×90" },
  ],
};

// Cifras agregadas (velocidad/agilidad/capacidad) — también placeholder.
const AGGREGATE_METRICS: Record<Lang, Array<{ value: string; label: string }>> = {
  es: [
    { value: "×12", label: "velocidad de respuesta" },
    { value: "×5", label: "agilidad entre frentes" },
    { value: "×4", label: "capacidad operativa" },
  ],
  en: [
    { value: "×12", label: "response speed" },
    { value: "×5", label: "agility across fronts" },
    { value: "×4", label: "operating capacity" },
  ],
};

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

// Las mismas cifras del hero actual, que cris quiere conservar (igual que src/dc/Main.tsx).
const METRICS: Record<Lang, Array<{ value: string; label: string }>> = {
  es: [
    { value: "15+", label: "agentes en producción" },
    { value: "120k", label: "decisiones gestionadas al mes" },
    { value: "2 sem", label: "mediana, diagnóstico → producción" },
  ],
  en: [
    { value: "15+", label: "agents in production" },
    { value: "120k", label: "decisions handled monthly" },
    { value: "2 wks", label: "median, diagnosis → live" },
  ],
};

const CAPTION: Record<Lang, Record<Phase, string>> = {
  es: {
    title: "el enjambre se posa sobre la organización",
    observe: "observa el cuello de botella: el enjambre se aproxima",
    before: "01 · tres frentes de entrada, un solo flujo embotellado",
    core: "02 · se forma el núcleo único de IA",
    liftoff: "el enjambre se eleva y se retira",
    after: "03 · el flujo opera, gobernado por el núcleo de IA",
  },
  en: {
    title: "the swarm settles over the organization",
    observe: "watching the bottleneck: the swarm approaches",
    before: "01 · three entry fronts, one jammed flow",
    core: "02 · the single AI core forms",
    liftoff: "the swarm lifts off and withdraws",
    after: "03 · the flow runs, governed by the AI core",
  },
};

const UI: Record<
  Lang,
  {
    eyebrow: string;
    h1a: string;
    h1c: string;
    lead: string;
    cta1: string;
    cta2: string;
    footerHint: string;
    replay: string;
    replayTitleOn: string;
    replayTitleOff: string;
  }
> = {
  es: {
    eyebrow: "00—Laboratorio de IA aplicada",
    h1a: "Agencia IA que apalanca ",
    h1c: " tu operación.",
    lead: "Diagnosticamos dónde la IA paga. Nuestros ingenieros la construyen dentro de tu equipo. De la estrategia a un sistema en vivo que tu equipo posee.",
    cta1: "envíanos tu operación más dolorosa →",
    cta2: "ver cómo trabajamos",
    footerHint: "mueve el cursor · haz clic para lanzar una decisión",
    replay: "Replay ↺",
    replayTitleOn: "Repetir la secuencia completa",
    replayTitleOff: "Disponible cuando el recorrido termine",
  },
  en: {
    eyebrow: "00—Applied AI lab",
    h1a: "AI agency that leverages ",
    h1c: " your operation.",
    lead: "We diagnose where AI pays off. Our engineers build it inside your team. From strategy to a live system your team owns.",
    cta1: "send us your most painful operation →",
    cta2: "see how we work",
    footerHint: "move the cursor · click to launch a decision",
    replay: "Replay ↺",
    replayTitleOn: "Replay the full sequence",
    replayTitleOff: "Available once the run finishes",
  },
};

export default function HeroSwarm({ lang = "es" }: { lang?: Lang }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const engineRef = useRef<HeroEngine | null>(null);
  const phaseRef = useRef<Phase>("title");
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
        onPhase: (p) => {
          phaseRef.current = p;
          setPhase(p);
        },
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

  // El typewriter del multiplicador cambia el texto del titular en bucle; solo
  // re-medirlo mientras los granos aún están formando las letras (fase "title")
  // evita recalcular innecesariamente durante el resto del recorrido.
  const handleMultiplierChange = useCallback(() => {
    if (phaseRef.current === "title") engineRef.current?.refreshTitle();
  }, []);

  const titleVisible = !live || phase !== "title";
  const beforeVisible = !live || phase === "title" || phase === "observe" || phase === "before";
  const showAfterMetrics = phase === "core" || phase === "liftoff" || phase === "after";
  // Replay deshabilitado mientras el recorrido automático corre; se habilita
  // solo al llegar al estado final (hero-swarm-v2-spec.md §11.0.1).
  const replayEnabled = !live || phase === "after";
  const afterActive = live && (phase === "liftoff" || phase === "after");
  const t = UI[lang];


  return (
    <section
      style={{
        position: "relative",
        minHeight: narrow ? 0 : "min(92vh, 880px)",
        display: narrow ? "flex" : undefined,
        flexDirection: narrow ? "column" : undefined,
        background: "#FFF6E6",
        color: INK,
        fontFamily: "'Newsreader', 'Newsreader fallback', Georgia, serif",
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
          !showAfterMetrics &&
          inputCenters(narrow).map(([x, y], i) => (
            <MetricChip key={i} cx={x} cy={y} metric={AREA_METRICS[lang][i]} showAfter={showAfterMetrics} narrow={narrow} />
          ))}

        {/* Diagrama "antes" vivo (§12.2): grafo + simulación de colas propia,
            corre solo desde la carga, independiente del enjambre WebGL. */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            opacity: beforeVisible ? 1 : 0,
            transition: "opacity .7s ease",
          }}
        >
          <BeforeFlow narrow={narrow} running={beforeVisible} lang={lang} />
        </div>

        {/* Diagrama "después" (NucleoIA.png + NEWFLUJO.png): núcleo IA 3D
            (Three.js) + 4 mini núcleos + flujo AI-first compacto con pulsos,
            leyenda 10x y supervisor humano. Aparece todo a la vez cuando el
            enjambre se retira. */}
        <div style={{ position: "absolute", inset: 0, opacity: afterActive ? 1 : 0, transition: "opacity .6s ease" }}>
          <AfterFlow narrow={narrow} active={afterActive} lang={lang} />
        </div>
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
            <span>{t.eyebrow}</span>
          </div>

          <h1
            ref={titleRef}
            style={{
              position: "relative",
              margin: 0,
              fontFamily: "'Fraunces', 'Fraunces fallback', Georgia, serif",
              fontWeight: 600,
              fontSize: "clamp(40px, 5.4vw, 76px)",
              lineHeight: 1.03,
              letterSpacing: "-0.035em",
              textWrap: "balance",
              opacity: titleVisible ? 1 : 0,
              transition: "opacity .9s ease",
            }}
          >
            {t.h1a}
            <Typewriter words={["5x", "10x", "30x"]} onChange={handleMultiplierChange} />
            {t.h1c}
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
            {t.lead}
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
              {t.cta1}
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
              {t.cta2}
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
            {METRICS[lang].map((m) => (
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
                    fontFamily: "'Fraunces', 'Fraunces fallback', Georgia, serif",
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
              {AGGREGATE_METRICS[lang].map((m) => (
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
                      fontFamily: "'Fraunces', 'Fraunces fallback', Georgia, serif",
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
          <span>{CAPTION[lang][phase]}</span>
          <span style={{ display: "flex", gap: 18, alignItems: "center" }}>
            <span>{t.footerHint}</span>
            <button
              type="button"
              disabled={!replayEnabled}
              onClick={() => replayEnabled && engineRef.current?.replay()}
              title={replayEnabled ? t.replayTitleOn : t.replayTitleOff}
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
              {t.replay}
            </button>
          </span>
        </div>
      )}
    </section>
  );
}
