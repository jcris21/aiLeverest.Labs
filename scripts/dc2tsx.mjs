// Convierte un mockup `.dc.html` (x-dc) en un componente React (TSX).
// Uso: node scripts/dc2tsx.mjs docs/mockup/Main.dc.html src/dc/Main.tsx
import fs from "node:fs";
import path from "node:path";
import { parseDocument } from "htmlparser2";

const [, , input, output] = process.argv;
const src = fs.readFileSync(input, "utf8");

const between = (s, a, b) => {
  const i = s.indexOf(a);
  const j = s.indexOf(b, i + a.length);
  return i < 0 || j < 0 ? "" : s.slice(i + a.length, j);
};

const xdc = between(src, "<x-dc>", "</x-dc>");
const helmet = between(xdc, "<helmet>", "</helmet>");
const css = between(helmet, "<style>", "</style>");
const body = xdc.replace(/<helmet>[\s\S]*?<\/helmet>/, "");
const scriptM = src.match(/<script type="text\/x-dc"[^>]*>([\s\S]*?)<\/script>/);
let logic = scriptM ? scriptM[1] : "class Component extends DCLogic { renderVals(){ return {}; } }";

const ATTR = {
  class: "className", for: "htmlFor", tabindex: "tabIndex", colspan: "colSpan",
  rowspan: "rowSpan", maxlength: "maxLength", readonly: "readOnly",
  autocomplete: "autoComplete", "xlink:href": "xlinkHref", viewbox: "viewBox",
  onclick: "onClick", onchange: "onChange", oninput: "onInput",
  onsubmit: "onSubmit", frameborder: "frameBorder", crossorigin: "crossOrigin",
};
const attrName = (n) => {
  if (ATTR[n]) return ATTR[n];
  if (n.startsWith("data-") || n.startsWith("aria-")) return n;
  if (n.includes("-")) return n.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
  return n;
};

const HOLE = /\{\{\s*([A-Za-z_$][\w$]*(?:\.[\w$]+)*)\s*\}\}/g;
const hasHole = (s) => /\{\{/.test(s);
const ref = (path_, scope) => {
  const root = path_.split(".")[0];
  return scope.has(root) ? path_ : "v." + path_;
};
const toTemplate = (s, scope) =>
  "`" +
  s.replace(/\\/g, "\\\\").replace(/`/g, "\\`").replace(/\$\{/g, "\\${").replace(HOLE, (_, p) => "${" + ref(p, scope) + " ?? ''}") +
  "`";
const wholeHole = (s) => {
  const m = s.trim().match(/^\{\{\s*([A-Za-z_$][\w$]*(?:\.[\w$]+)*)\s*\}\}$/);
  return m ? m[1] : null;
};

const styleObj = (s) => {
  const out = {};
  for (const decl of s.split(";")) {
    const i = decl.indexOf(":");
    if (i < 0) continue;
    const k = decl.slice(0, i).trim();
    const val = decl.slice(i + 1).trim();
    if (!k) continue;
    const key = k.startsWith("--") ? k : k.replace(/^-ms-/, "ms-").replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    out[key] = val;
  }
  return JSON.stringify(out);
};

const SELF = new Set(["br", "hr", "img", "input", "meta", "link", "source", "col", "wbr"]);

function emitAttrs(attribs, scope, tag) {
  const parts = [];
  for (const [rawName, val] of Object.entries(attribs)) {
    const name = attrName(rawName);
    if (rawName === "style") {
      const h = wholeHole(val);
      if (h) parts.push(`style={css(${ref(h, scope)})}`);
      else if (hasHole(val)) parts.push(`style={css(${toTemplate(val, scope)})}`);
      else parts.push(`style={${styleObj(val)}}`);
      continue;
    }
    if (name.startsWith("on") && wholeHole(val)) {
      parts.push(`${name}={${ref(wholeHole(val), scope)}}`);
      continue;
    }
    const h = wholeHole(val);
    if (h) parts.push(`${name}={${ref(h, scope)}}`);
    else if (hasHole(val)) parts.push(`${name}={${toTemplate(val, scope)}}`);
    else if (val === "") parts.push(name.startsWith("aria-") || name.startsWith("data-") ? `${name}=""` : name);
    else parts.push(`${name}=${JSON.stringify(val)}`);
  }
  return parts.length ? " " + parts.join(" ") : "";
}

let keyN = 0;
function emitNodes(nodes, scope) {
  return nodes.map((n) => emitNode(n, scope)).join("");
}
function emitText(data, scope) {
  if (!hasHole(data)) {
    if (!data.trim()) return /\n/.test(data) ? "" : '{" "}';
    return "{" + JSON.stringify(data.replace(/\s*\n\s*/g, " ")) + "}";
  }
  let out = "";
  let last = 0;
  for (const m of data.matchAll(HOLE)) {
    const t = data.slice(last, m.index);
    if (t) out += "{" + JSON.stringify(t.replace(/\s*\n\s*/g, " ")) + "}";
    out += "{" + ref(m[1], scope) + "}";
    last = m.index + m[0].length;
  }
  const t = data.slice(last);
  if (t.trim()) out += "{" + JSON.stringify(t.replace(/\s*\n\s*/g, " ")) + "}";
  return out;
}
function emitNode(n, scope) {
  if (n.type === "text") return emitText(n.data, scope);
  if (n.type === "comment") return "";
  if (n.type === "directive") return "";
  if (n.type === "script") return "";
  const tag = n.name;
  if (tag === "sc-for") {
    const list = wholeHole(n.attribs.list);
    const as = n.attribs.as;
    const inner = new Set(scope);
    inner.add(as);
    return `{(${ref(list, scope)} || []).map((${as}, _i${keyN}) => (<Fragment key={_i${keyN++}}>${emitNodes(n.children, inner)}</Fragment>))}`;
  }
  if (tag === "sc-if") {
    const cond = wholeHole(n.attribs.value);
    return `{${ref(cond, scope)} ? (<>${emitNodes(n.children, scope)}</>) : null}`;
  }
  const attrs = emitAttrs(n.attribs, scope, tag);
  if (SELF.has(tag) || (n.children.length === 0 && /^(path|circle|rect|line|polyline|polygon|ellipse|stop|use|animate|animateMotion|animateTransform|mpath|feGaussianBlur|feOffset|feFlood|feComposite|feMerge|feMergeNode)$/.test(tag))) {
    return `<${tag}${attrs} />`;
  }
  if (tag === "style") {
    const txt = n.children.map((c) => c.data || "").join("");
    return `<style dangerouslySetInnerHTML={{__html: ${JSON.stringify(txt)}}} />`;
  }
  return `<${tag}${attrs}>${emitNodes(n.children, scope)}</${tag}>`;
}

const ROUTE = (m, name, hash) => (name === "Main" ? "/" : "/" + name.toLowerCase()) + (hash || "");
const reroute = (t) => t.replace(/\b(Main|Rediseno|Preparacion|Rescate|Agentes|Metodologia)\.dc\.html(#[\w-]*)?/g, ROUTE);
const doc = parseDocument(body, { lowerCaseTags: false, lowerCaseAttributeNames: false, recognizeSelfClosing: true });
const jsx = reroute(emitNodes(doc.children, new Set()));

logic = reroute(logic);
logic = logic
  .replace(/class Component extends DCLogic/, "class Component extends DCBase")
  .trim();

const out = `// @ts-nocheck
"use client";
// GENERADO por scripts/dc2tsx.mjs desde ${input.replace(/\\/g, "/")}: no editar a mano.
import { Fragment } from "react";
import { DCBase, css } from "@/dc/runtime";

const PAGE_CSS = ${JSON.stringify(css)};

const tpl = (v) => (
  <>
    <style dangerouslySetInnerHTML={{ __html: PAGE_CSS }} />
    ${jsx}
  </>
);

${logic}

Component.prototype.tpl = tpl;
export default Component;
`;
fs.mkdirSync(path.dirname(output), { recursive: true });
fs.writeFileSync(output, out);
console.log("ok", output, out.length);
