"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Main from "@/dc/Main";
import HeroSwarm from "@/components/hero-swarm/HeroSwarm";

/**
 * Vista previa: la maqueta completa con el hero del enjambre en el sitio del
 * hero actual. No modifica la home: el hero original solo se oculta aquí.
 */
export default function MaquetaConHeroSwarm() {
  const [slot, setSlot] = useState<HTMLElement | null>(null);

  useEffect(() => {
    const original = document.getElementById("hero-original");
    if (!original) return;
    const host = document.createElement("div");
    original.parentNode?.insertBefore(host, original);
    original.style.display = "none";
    setSlot(host);
    return () => {
      original.style.display = "";
      host.remove();
    };
  }, []);

  return (
    <>
      <Main />
      {slot && createPortal(<HeroSwarm />, slot)}
    </>
  );
}
