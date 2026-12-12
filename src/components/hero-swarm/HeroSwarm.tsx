"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AREAS, areaCenters, mapX } from "./layout";
import type { HeroEngine, Phase } from "./engine";

const INK = "#1A1A1A";
const MUTED = "#6B675F";
const LIME = "#CDF13B";
const FRAME = "#111111";
const MONO = "'JetBrains Mono', ui-monospace, monospace";

// Las mismas cifras del hero actual, que cris quiere conservar.
const METRICS = [
  { value: "15+", label: "agentes en producción" },
  { value: "120k", label: "decisiones gestionadas al mes" },
  { value: "4 sem", label: "mediana, diagnóstico → producción" },
];

const CAPTION: Record<Phase, string> = {
  title: "el enjambre se posa sobre la organización",
  areas: "01 · cuatro áreas, cuatro flujos embotellados",
  unified: "02 · una sola operación, con núcleos de IA en marcha",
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
              opacity: phase === "areas" ? 1 : 0,
              transition: "opacity .6s ease",
            }}
          >
            {a.es}
          </div>
        ))}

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
            opacity: phase === "unified" ? 1 : 0,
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
