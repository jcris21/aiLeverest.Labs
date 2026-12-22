"use client";

// Animación typewriter para el multiplicador del hero: escribe "5x", borra,
// escribe "10x", borra, escribe "30x", y vuelve a empezar. Vive dentro del
// span resaltado en lima que ya usaba el hero (h1b), así que no cambia su
// estilo, solo el contenido. Pedido de cris 2026-12-18.

import { useEffect, useState } from "react";

const TYPE_MS = 70; // ms por carácter al escribir
const DELETE_MS = 45; // ms por carácter al borrar
const HOLD_MS = 1100; // pausa con la palabra completa antes de borrar

export default function Typewriter({
  words,
  onChange,
}: {
  words: string[];
  /** Se llama tras cada cambio de texto pintado (p.ej. para re-medir el titular del enjambre). */
  onChange?: () => void;
}) {
  const [text, setText] = useState(words[0] ?? "");
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    setReducedMotion(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);

  useEffect(() => {
    onChange?.();
  }, [text, onChange]);

  useEffect(() => {
    if (reducedMotion || words.length < 2) {
      setText(words[0] ?? "");
      return;
    }
    let wordIndex = 0;
    let timer: ReturnType<typeof setTimeout>;

    const step = (phase: "typing" | "holding" | "deleting", charCount: number) => {
      const word = words[wordIndex];
      if (phase === "typing") {
        setText(word.slice(0, charCount));
        if (charCount >= word.length) {
          timer = setTimeout(() => step("holding", charCount), HOLD_MS);
        } else {
          timer = setTimeout(() => step("typing", charCount + 1), TYPE_MS);
        }
      } else if (phase === "holding") {
        timer = setTimeout(() => step("deleting", charCount), 0);
      } else {
        if (charCount <= 0) {
          wordIndex = (wordIndex + 1) % words.length;
          timer = setTimeout(() => step("typing", 1), TYPE_MS);
        } else {
          setText(word.slice(0, charCount - 1));
          timer = setTimeout(() => step("deleting", charCount - 1), DELETE_MS);
        }
      }
    };

    timer = setTimeout(() => step("typing", 1), TYPE_MS);
    return () => clearTimeout(timer);
  }, [words, reducedMotion]);

  // Reserva el ancho de la palabra más larga para que escribir/borrar nunca
  // mueva el texto alrededor (era la mayor fuente de CLS del sitio: 0.553 de
  // 0.602). El "sizer" oculto queda en el flujo normal y fija el ancho de la
  // caja; el texto animado se pinta encima, con position:absolute, así que
  // sus cambios de ancho quedan fuera del flujo y no provocan layout shift.
  const longest = words.reduce((a, b) => (b.length > a.length ? b : a), words[0] ?? "");

  return (
    <span style={{ position: "relative", display: "inline-block" }}>
      <span aria-hidden="true" style={{ visibility: "hidden" }}>
        {longest}
      </span>
      <span style={{ position: "absolute", top: 0, left: 0, display: "inline-block", minWidth: "1.6ch" }}>
        {text}
        <span
          aria-hidden="true"
          style={{
            display: "inline-block",
            width: "0.08em",
            marginLeft: "0.04em",
            background: "#0B0D0A",
            opacity: reducedMotion ? 0 : 0.55,
            animation: reducedMotion ? "none" : "twBlink 1s step-end infinite",
            height: "0.82em",
            verticalAlign: "-0.08em",
          }}
        />
      </span>
      <style>{"@keyframes twBlink{0%,100%{opacity:.55}50%{opacity:0}}"}</style>
    </span>
  );
}
