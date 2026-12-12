// @ts-nocheck
import React from "react";

/** Convierte un string CSS inline ("a: b; c: d") en objeto de estilo de React. */
export function css(s?: string | null): React.CSSProperties {
  const out: Record<string, string> = {};
  if (!s) return out;
  for (const decl of String(s).split(";")) {
    const i = decl.indexOf(":");
    if (i < 0) continue;
    const k = decl.slice(0, i).trim();
    const val = decl.slice(i + 1).trim();
    if (!k) continue;
    const key = k.startsWith("--") ? k : k.replace(/^-ms-/, "ms-").replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    out[key] = val;
  }
  return out;
}

/** Sustituto de DCLogic: renderVals() + tpl(v). */
export class DCBase extends React.Component<any, any> {
  render() {
    return this.tpl(this.renderVals());
  }
}
