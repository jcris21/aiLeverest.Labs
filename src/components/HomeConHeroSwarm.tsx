"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import Script from "next/script";
import Main from "@/dc/Main";
import HeroSwarm from "@/components/hero-swarm/HeroSwarm";
import BlogSection from "@/components/BlogSection";
import type { BlogPost } from "@/lib/blog-feed";

/** Desde este ancho se usa el hero del enjambre; por debajo, el hero original. */
export const DESKTOP_QUERY = "(min-width: 861px)";

/**
 * Home: en desktop el hero del enjambre (WebGL) sustituye al hero original;
 * en móvil se mantiene el hero original y el enjambre ni se monta.
 */
export default function HomeConHeroSwarm({
  blogPostsEs,
  blogPostsEn,
}: {
  blogPostsEs: BlogPost[];
  blogPostsEn: BlogPost[];
}) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const [lang, setLang] = useState<"es" | "en">("es");
  const [footerSlot, setFooterSlot] = useState<HTMLElement | null>(null);
  const [loadFillout, setLoadFillout] = useState(false);

  // El embed de Fillout (sección 8, bien abajo en la página) se cargaba
  // siempre con strategy="afterInteractive", es decir, en cada visita, aunque
  // el visitante nunca llegue a esa sección. PageSpeed lo marcaba con ~572ms
  // de CPU y 4 chunks de JS extra en la carga inicial (Desktop, score 38).
  // Con un IntersectionObserver sobre el contenedor data-fillout-id (ya en el
  // DOM, solo fuera de pantalla) solo montamos el <Script> cuando el usuario
  // se acerca a esa sección, sin tocar el Main.tsx generado.
  useEffect(() => {
    const target = document.querySelector("[data-fillout-id]");
    if (!target) return;
    if (!("IntersectionObserver" in window)) {
      // Sin soporte de IntersectionObserver, no arriesgamos perder el form: cargamos igual.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLoadFillout(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setLoadFillout(true);
          observer.disconnect();
        }
      },
      { rootMargin: "600px 0px" }, // listo antes de que el usuario llegue a verlo
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, []);

  // El proxy (src/proxy.ts) ya fija una cookie "lang" en la primera visita,
  // según el país IP del visitante (ES para países hispanohablantes, EN para
  // el resto). La leemos aquí, antes de pintar, para arrancar en ese idioma
  // sin tocar el render estático/cacheado de la página.
  useLayoutEffect(() => {
    const match = document.cookie.match(/(?:^|;\s*)lang=(es|en)(?:;|$)/);
    const cookieLang = match?.[1];
    if (cookieLang === "es" || cookieLang === "en") {
      // Sincroniza el estado con la cookie (sistema externo) una sola vez al montar.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLang(cookieLang);
    }
  }, []);

  // Main (generado desde el mockup) no tiene un punto de extensión para nuevas
  // secciones, así que insertamos la sección del blog justo antes del footer
  // vía portal, en lugar de editar a mano el archivo generado.
  useEffect(() => {
    const footer = document.getElementById("site-footer");
    if (!footer) return;

    const mount = () => {
      const host = document.createElement("div");
      footer.parentNode?.insertBefore(host, footer);
      setFooterSlot(host);
      return host;
    };

    const host = mount();
    return () => {
      host.remove();
    };
  }, []);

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
      {/* Script de Fillout para el embed de la sección 8: carga diferida (ver el
          IntersectionObserver arriba), no en cada visita de entrada. */}
      {loadFillout && <Script src="https://server.fillout.com/embed/v1/" strategy="afterInteractive" />}
      <Main lang={lang} onLangChange={setLang} />
      {slot && createPortal(<HeroSwarm lang={lang} />, slot)}
      {footerSlot &&
        createPortal(<BlogSection posts={lang === "en" ? blogPostsEn : blogPostsEs} lang={lang} />, footerSlot)}
    </div>
  );
}
