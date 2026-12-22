"use client";

// Carga no bloqueante de las Google Fonts del sitio (Fraunces, Newsreader,
// JetBrains Mono). El PageSpeed Insights de lab.aileverest.online marcaba esta
// hoja como "render-blocking resource" (~180ms): un <link rel="stylesheet">
// síncrono bloquea el primer pintado para construir el CSSOM, incluso con
// &display=swap en la URL (eso solo controla qué pasa con el TEXTO mientras el
// archivo de la fuente carga, no si el propio <link> bloquea el render).
//
// Truco estándar ("loadCSS"): se precarga como rel="preload" as="style", y la
// hoja real se enlaza con media="print" (no bloquea, el navegador la descarga
// en segundo plano) y cambia a media="all" en onLoad una vez lista. <noscript>
// cubre el caso sin JS. Necesita "use client" porque onLoad es un handler de
// evento; por eso vive en un componente aparte y no directamente en
// app/layout.tsx (que es Server Component y exporta `metadata`).
//
// Mantiene las URLs y los nombres de familia (Fraunces/Newsreader/JetBrains
// Mono) idénticos a los que ya usa src/dc/Main.tsx y el resto de src/dc/*.tsx
// (generados desde docs/mockup/*.dc.html), así que no hace falta tocar esos
// archivos ni migrar a next/font/google para este cambio.
const FONTS_HREF =
  "https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,500..700;1,9..144,500..700&family=JetBrains+Mono:wght@400;500;700&family=Newsreader:opsz,wght@6..72,400;6..72,500&display=swap";

export default function FontLoader() {
  return (
    <>
      <link rel="preload" as="style" href={FONTS_HREF} />
      <link
        rel="stylesheet"
        href={FONTS_HREF}
        media="print"
        onLoad={(e) => {
          (e.currentTarget as HTMLLinkElement).media = "all";
        }}
      />
      <noscript>
        <link rel="stylesheet" href={FONTS_HREF} />
      </noscript>
    </>
  );
}
