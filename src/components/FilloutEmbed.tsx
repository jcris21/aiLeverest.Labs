"use client";

import Script from "next/script";

/**
 * Fillout form embebido justo debajo de la sección 8, para comparar
 * contra el formulario actual. Snippet tal cual lo entregó Fillout.
 */
export default function FilloutEmbed() {
  return (
    <div
      style={{
        background: "#FFF6E6",
        borderTop: "1px solid #D9D2C3",
        padding: "clamp(56px, 8vw, 112px) clamp(20px, 4vw, 48px)",
        display: "flex",
        justifyContent: "center",
      }}
    >
      <div
        style={{ width: "50%", height: "500px" }}
        data-fillout-id="oDioVmL1y3us"
        data-fillout-embed-type="standard"
        data-fillout-inherit-parameters
        data-fillout-dynamic-resize
      />
      <Script src="https://server.fillout.com/embed/v1/" strategy="afterInteractive" />
    </div>
  );
}
