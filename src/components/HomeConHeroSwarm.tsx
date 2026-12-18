"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Main from "@/dc/Main";
import HeroSwarm from "@/components/hero-swarm/HeroSwarm";

/** Desde este ancho se usa el hero del enjambre; por debajo, el hero original. */
export const DESKTOP_QUERY = "(min-width: 861px)";

/**
 * Home: en desktop el hero del enjambre (WebGL) sustituye al hero original;
 * en móvil se mantiene el hero original y el enjambre ni se monta.
 */
export default function HomeConHeroSwarm() {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const [lang, setLang] = useState<"es" | "en">("es");

  useEffect(() => {
    const original = document.getElementById("hero-original");
    if (!original) return;
    const mq = window.matchMedia(DESKTOP_QUERY);
    let host: HTMLElement | null = null;

    const sync = () => {
      if (mq.matches && !host) {
        host = document.createElement("div");
        original.parentNode?.insertBefore(host, original);
        original.style.display = "none";
        setSlot(host);
      } else if (!mq.matches && host) {
        original.style.display = "";
        host.remove();
        host = null;
        setSlot(null);
      }
    };

    sync();
    mq.addEventListener("change", sync);
    return () => {
      mq.removeEventListener("change", sync);
      original.style.display = "";
      host?.remove();
    };
  }, []);

  return (
    <div className="home-swarm">
      <Main lang={lang} onLangChange={setLang} />
      {slot && createPortal(<HeroSwarm lang={lang} />, slot)}
    </div>
  );
}
