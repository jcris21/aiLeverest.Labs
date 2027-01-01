// @ts-nocheck
"use client";
import { Fragment } from "react";
import { DCBase, css } from "@/dc/runtime";

const PAGE_CSS = "\nbody{margin:0}\na{color:#4A4845;text-decoration:none}\na:hover{color:#1A1A1A}\n.wcard{transition:transform .22s ease}\n.wcard:hover{transform:translateY(-6px)}\n.wbtn{transition:transform .15s ease,box-shadow .15s ease,background-color .15s}\n.wbtn:hover,.wbtn:focus-visible{transform:translate(3px,3px);box-shadow:2px 2px 0 #111111!important;background-color:#DBF76A!important;color:#0B0D0A!important}\n@media (prefers-reduced-motion:reduce){.wcard,.wbtn{transition:none}.wcard:hover{transform:none}}\nbutton{font:inherit;cursor:pointer}\na:focus-visible,button:focus-visible{outline:2px solid #5B8CFF;outline-offset:3px}\n@keyframes dash{to{stroke-dashoffset:-100}}\n@keyframes spin{to{transform:rotate(360deg)}}\n@keyframes spinr{to{transform:rotate(-360deg)}}\n@keyframes lit{0%,12%{fill:#F7EBD0}28%,86%{fill:#CDF13B}100%{fill:#F7EBD0}}\n.fx *{transform-box:fill-box;transform-origin:center}\n@media (prefers-reduced-motion:reduce){.fx *{animation:none!important}}\n";

const tpl = (v) => (
  <>
    <style dangerouslySetInnerHTML={{ __html: PAGE_CSS }} />
    <div style={{ background: "#FFF6E6", color: "#1A1A1A", fontFamily: "'Newsreader', 'Newsreader fallback', Georgia, serif", display: "flex", flexDirection: "column", overflowX: "clip" }}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "12px 32px", padding: "14px clamp(20px, 4vw, 48px)", borderBottom: "1px solid #D9D2C3" }}>
        <a href="/" style={{ fontFamily: "'JetBrains Mono', 'JetBrains Mono fallback', ui-monospace, monospace", fontSize: "15px", fontWeight: "500", color: "#1A1A1A", padding: "10px 0" }}>
          {"labs"}<span style={{ display: "inline-block", width: "7px", height: "7px", borderRadius: "50%", background: "#CDF13B", boxShadow: "0 0 0 1px #111111", margin: "0 2px" }}></span>{"aileverest"}
        </a>
        <a href="/#resultados" style={{ fontFamily: "'JetBrains Mono', 'JetBrains Mono fallback', ui-monospace, monospace", fontSize: "12.5px", padding: "10px 0" }}>{v.navBack}</a>
        <div style={{ display: "flex", alignItems: "center", gap: "20px" }}>
          <div style={{ display: "flex", border: "1px solid #D9D2C3", borderRadius: "4px", overflow: "hidden", fontFamily: "'JetBrains Mono', 'JetBrains Mono fallback', ui-monospace, monospace", fontSize: "11.5px" }}>
            <button onClick={v.setEs} style={css(v.esStyle)}>{"ES"}</button>
            <button onClick={v.setEn} style={css(v.enStyle)}>{"EN"}</button>
          </div>
          <a href="/#auditoria" style={{ fontFamily: "'JetBrains Mono', 'JetBrains Mono fallback', ui-monospace, monospace", fontSize: "12.5px", letterSpacing: "0.04em", color: "#0B0D0A", fontWeight: "700", padding: "10px 16px", border: "2px solid #111111", borderRadius: "10px", background: "#CDF13B", boxShadow: "3px 3px 0 #111111" }}>{v.navCta}</a>
        </div>
      </div>

      <div style={{ padding: "clamp(40px, 6vw, 72px) clamp(20px, 4vw, 48px) 0", maxWidth: "1244px", width: "100%", boxSizing: "border-box", margin: "0 auto" }}>
        <div style={{ fontFamily: "'JetBrains Mono', 'JetBrains Mono fallback', ui-monospace, monospace", fontSize: "12px", letterSpacing: "0.06em", color: "#6B675F", paddingBottom: "28px" }}>{v.crumb}</div>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "48px 64px" }}>
          <div style={{ flex: "1 1 480px", minWidth: "0", display: "flex", flexDirection: "column", gap: "24px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "12px", fontFamily: "'JetBrains Mono', 'JetBrains Mono fallback', ui-monospace, monospace", fontSize: "12px", letterSpacing: "0.18em", textTransform: "uppercase", color: "#6B675F" }}>
              <span style={{ width: "28px", height: "2px", background: "#5B8CFF" }}></span><span>{v.eyebrow}</span>
            </div>
            <h1 style={{ margin: "0", fontFamily: "'Fraunces', 'Fraunces fallback', Georgia, serif", fontWeight: "600", fontSize: "clamp(40px, 6vw, 80px)", lineHeight: "1.04", letterSpacing: "-0.035em", textWrap: "balance" }}>
              {v.h1a}<span style={{ fontStyle: "italic", background: "#CDF13B", color: "#0B0D0A", fontWeight: "700", padding: "0 0.12em 0.04em", borderRadius: "6px", WebkitBoxDecorationBreak: "clone", boxDecorationBreak: "clone" }}>{v.h1b}</span>
            </h1>
            <p style={{ margin: "0", fontFamily: "'Fraunces', 'Fraunces fallback', Georgia, serif", fontWeight: "500", fontSize: "24px", lineHeight: "1.3", letterSpacing: "-0.01em" }}>{v.sub}</p>
            <p style={{ margin: "0", maxWidth: "540px", fontSize: "19px", lineHeight: "1.5", color: "#4A4845" }}>{v.body}</p>
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "20px 28px" }}>
              <a href="/#auditoria" style={{ fontFamily: "'JetBrains Mono', 'JetBrains Mono fallback', ui-monospace, monospace", fontSize: "13.5px", fontWeight: "700", color: "#0B0D0A", padding: "14px 22px", border: "2px solid #111111", borderRadius: "10px", background: "#CDF13B", boxShadow: "5px 5px 0 #111111" }}>{v.cta1}</a>
              <a href="#como" style={{ fontFamily: "'JetBrains Mono', 'JetBrains Mono fallback', ui-monospace, monospace", fontSize: "13.5px", color: "#1A1A1A", textDecoration: "underline", textUnderlineOffset: "5px", padding: "12px 0" }}>{v.cta2}</a>
            </div>
          </div>
          <div className="fx" style={{ flex: "1 1 340px", minWidth: "0", maxWidth: "520px", backgroundColor: "#FEF7E5", backgroundImage: "radial-gradient(#E6D9BC 1px, transparent 1px)", backgroundSize: "16px 16px", border: "2px solid #111111", borderRadius: "12px", boxShadow: "5px 5px 0 #111111", padding: "20px" }}>
            <svg viewBox="0 0 400 260" role="img" aria-label={v.svgAlt} style={{ width: "100%", height: "auto", display: "block" }}>
              <g fill="none" stroke="#5B8CFF" strokeWidth="2.5" strokeLinecap="round">
                <path d="M66 68 C130 68 140 130 168 130" pathLength="100" strokeDasharray="14 86" style={{ animation: "dash 3s linear infinite" }} />
                <path d="M66 130 L168 130" pathLength="100" strokeDasharray="14 86" style={{ animation: "dash 3s linear infinite 0.5s" }} />
                <path d="M66 192 C130 192 140 130 168 130" pathLength="100" strokeDasharray="14 86" style={{ animation: "dash 3s linear infinite 1s" }} />
                <path d="M232 130 C260 130 270 68 334 68" pathLength="100" strokeDasharray="14 86" style={{ animation: "dash 3s linear infinite 1.2s" }} />
                <path d="M232 130 L334 130" pathLength="100" strokeDasharray="14 86" style={{ animation: "dash 3s linear infinite 1.7s" }} />
                <path d="M232 130 C260 130 270 192 334 192" pathLength="100" strokeDasharray="14 86" style={{ animation: "dash 3s linear infinite 2.2s" }} />
              </g>
              <g fill="#FEF7E5" stroke="#1A1A1A" strokeWidth="1.5">
                <rect x="30" y="50" width="36" height="36" rx="3" /><rect x="30" y="112" width="36" height="36" rx="3" /><rect x="30" y="174" width="36" height="36" rx="3" />
              </g>
              <g stroke="#1A1A1A" strokeWidth="1.5" strokeLinecap="round" fill="none">
                <path d="M38 62 H58 M38 68 H58 M38 74 H50" />
                <ellipse cx="48" cy="124" rx="11" ry="5" /><path d="M37 124 V136 C37 142 59 142 59 136 V124" />
                <rect x="37" y="188" width="22" height="14" rx="2" /><path d="M37 190 L48 198 L59 190" />
              </g>
              <g stroke="#1A1A1A" strokeWidth="1.5" strokeDasharray="4 5" fill="none">
                <circle cx="200" cy="130" r="52" style={{ animation: "spin 14s linear infinite" }} />
                <circle cx="200" cy="130" r="66" style={{ animation: "spinr 20s linear infinite" }} />
              </g>
              <circle cx="200" cy="130" r="32" fill="#CDF13B" stroke="#1A1A1A" strokeWidth="1.5" />
              <path d="M186 130 H214 M200 116 V144 M190 120 L210 140 M210 120 L190 140" stroke="#14161A" strokeWidth="1.5" strokeLinecap="round" />
              <g stroke="#1A1A1A" strokeWidth="1.5">
                <rect x="334" y="50" width="36" height="36" rx="3" fill="#CDF13B" style={{ animation: "lit 3s linear infinite 1.4s" }} />
                <rect x="334" y="112" width="36" height="36" rx="3" fill="#CDF13B" style={{ animation: "lit 3s linear infinite 1.9s" }} />
                <rect x="334" y="174" width="36" height="36" rx="3" fill="#CDF13B" style={{ animation: "lit 3s linear infinite 2.4s" }} />
              </g>
              <g stroke="#14161A" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round">
                <path d="M344 68 L350 74 L360 62" /><path d="M344 130 L350 136 L360 124" /><path d="M344 192 L350 198 L360 186" />
              </g>
              <g style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: "10px" }} fill="#4A4845" textAnchor="middle">
                <text x="48" y="232">{v.svgL1}</text><text x="200" y="232">{v.svgL2}</text><text x="352" y="232">{v.svgL3}</text>
              </g>
            </svg>
          </div>
        </div>
      </div>

      <div style={{ padding: "clamp(56px, 8vw, 96px) clamp(20px, 4vw, 48px) 0", maxWidth: "1244px", width: "100%", boxSizing: "border-box", margin: "0 auto", display: "flex", flexDirection: "column", gap: "40px" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: "16px", maxWidth: "760px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px", fontFamily: "'JetBrains Mono', 'JetBrains Mono fallback', ui-monospace, monospace", fontSize: "12px", letterSpacing: "0.18em", textTransform: "uppercase", color: "#6B675F" }}>
            <span style={{ width: "28px", height: "2px", background: "#5B8CFF" }}></span><span>{v.whyEyebrow}</span>
          </div>
          <h2 style={{ margin: "0", fontFamily: "'Fraunces', 'Fraunces fallback', Georgia, serif", fontWeight: "600", fontSize: "clamp(30px, 4.2vw, 52px)", lineHeight: "1.08", letterSpacing: "-0.025em", textWrap: "balance" }}>
            {v.whyH2a}<span style={{ fontStyle: "italic", background: "#CDF13B", color: "#0B0D0A", fontWeight: "700", padding: "0 0.12em 0.04em", borderRadius: "6px", WebkitBoxDecorationBreak: "clone", boxDecorationBreak: "clone" }}>{v.whyH2b}</span>
          </h2>
          <p style={{ margin: "0", fontSize: "19px", lineHeight: "1.5", color: "#4A4845" }}>{v.whyLead}</p>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "24px" }}>
          {(v.why || []).map((w, _i0) => (
            <Fragment key={_i0}>
              <div style={{ flex: "1 1 300px", minWidth: "0", backgroundColor: "#FEF7E5", backgroundImage: "radial-gradient(#E6D9BC 1px, transparent 1px)", backgroundSize: "16px 16px", border: "1px solid #D9D2C3", borderRadius: "4px", padding: "28px", display: "flex", flexDirection: "column", gap: "14px" }}>
                <div style={{ fontFamily: "'JetBrains Mono', 'JetBrains Mono fallback', ui-monospace, monospace", fontSize: "13px", color: "#6B675F" }}>{w.n}</div>
                <h3 style={{ margin: "0", fontFamily: "'Fraunces', 'Fraunces fallback', Georgia, serif", fontWeight: "500", fontSize: "24px", lineHeight: "1.2", letterSpacing: "-0.01em" }}>{w.p}</h3>
                <p style={{ margin: "0", fontSize: "17px", lineHeight: "1.5", color: "#4A4845" }}>{w.f}</p>
              </div>
            </Fragment>
          ))}
        </div>
      </div>

      <div style={{ padding: "clamp(56px, 8vw, 96px) clamp(20px, 4vw, 48px) 0", maxWidth: "1244px", width: "100%", boxSizing: "border-box", margin: "0 auto", display: "flex", flexDirection: "column", gap: "40px" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: "16px", maxWidth: "760px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px", fontFamily: "'JetBrains Mono', 'JetBrains Mono fallback', ui-monospace, monospace", fontSize: "12px", letterSpacing: "0.18em", textTransform: "uppercase", color: "#6B675F" }}>
            <span style={{ width: "28px", height: "2px", background: "#5B8CFF" }}></span><span>{v.useEyebrow}</span>
          </div>
          <h2 style={{ margin: "0", fontFamily: "'Fraunces', 'Fraunces fallback', Georgia, serif", fontWeight: "600", fontSize: "clamp(30px, 4.2vw, 52px)", lineHeight: "1.08", letterSpacing: "-0.025em", textWrap: "balance" }}>
            {v.useH2a}<span style={{ fontStyle: "italic", background: "#CDF13B", color: "#0B0D0A", fontWeight: "700", padding: "0 0.12em 0.04em", borderRadius: "6px", WebkitBoxDecorationBreak: "clone", boxDecorationBreak: "clone" }}>{v.useH2b}</span>
          </h2>
          <p style={{ margin: "0", fontSize: "19px", lineHeight: "1.5", color: "#4A4845" }}>{v.useLead}</p>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "20px" }}>
          {(v.uses || []).map((c, _i1) => (
            <Fragment key={_i1}>
              <div style={{ flex: "1 1 250px", minWidth: "0", background: "#FEF7E5", border: "2px solid #111111", borderRadius: "12px", boxShadow: "4px 4px 0 #111111", padding: "24px", display: "flex", flexDirection: "column", gap: "10px" }}>
                <h3 style={{ margin: "0", fontFamily: "'Fraunces', 'Fraunces fallback', Georgia, serif", fontWeight: "600", fontSize: "22px", lineHeight: "1.2", letterSpacing: "-0.01em" }}>{c.t}</h3>
                <p style={{ margin: "0", fontSize: "17px", lineHeight: "1.45", color: "#4A4845" }}>{c.b}</p>
              </div>
            </Fragment>
          ))}
        </div>
      </div>

      <div style={{ padding: "clamp(56px, 8vw, 96px) clamp(20px, 4vw, 48px) 0", maxWidth: "1244px", width: "100%", boxSizing: "border-box", margin: "0 auto", display: "flex", flexDirection: "column", gap: "40px" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: "16px", maxWidth: "760px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px", fontFamily: "'JetBrains Mono', 'JetBrains Mono fallback', ui-monospace, monospace", fontSize: "12px", letterSpacing: "0.18em", textTransform: "uppercase", color: "#6B675F" }}>
            <span style={{ width: "28px", height: "2px", background: "#5B8CFF" }}></span><span>{v.baEyebrow}</span>
          </div>
          <h2 style={{ margin: "0", fontFamily: "'Fraunces', 'Fraunces fallback', Georgia, serif", fontWeight: "600", fontSize: "clamp(30px, 4.2vw, 52px)", lineHeight: "1.08", letterSpacing: "-0.025em", textWrap: "balance" }}>
            {v.baH2a}<span style={{ fontStyle: "italic", background: "#CDF13B", color: "#0B0D0A", fontWeight: "700", padding: "0 0.12em 0.04em", borderRadius: "6px", WebkitBoxDecorationBreak: "clone", boxDecorationBreak: "clone" }}>{v.baH2b}</span>
          </h2>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "0" }}>
          <div style={{ display: "flex", gap: "24px", padding: "10px 0", fontFamily: "'JetBrains Mono', 'JetBrains Mono fallback', ui-monospace, monospace", fontSize: "11px", letterSpacing: "0.1em", textTransform: "uppercase", color: "#6B675F", borderBottom: "1px solid #D9D2C3" }}>
            <span style={{ flex: "1 1 0" }}>{v.baCol1}</span><span style={{ flex: "1 1 0" }}>{v.baCol2}</span>
          </div>
          {(v.beforeAfter || []).map((ba, _i2) => (
            <Fragment key={_i2}>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "12px 24px", padding: "18px 0", borderBottom: "1px solid #D9D2C3" }}>
                <span style={{ flex: "1 1 280px", minWidth: "0", fontSize: "17px", lineHeight: "1.5", color: "#6B675F" }}>{ba.before}</span>
                <span style={{ flex: "1 1 280px", minWidth: "0", fontSize: "17px", lineHeight: "1.5", color: "#1A1A1A", fontWeight: "500" }}>{ba.after}</span>
              </div>
            </Fragment>
          ))}
        </div>
      </div>

      <div style={{ padding: "clamp(56px, 8vw, 96px) clamp(20px, 4vw, 48px) 0", maxWidth: "1244px", width: "100%", boxSizing: "border-box", margin: "0 auto", display: "flex", flexDirection: "column", gap: "24px" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: "16px", maxWidth: "760px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px", fontFamily: "'JetBrains Mono', 'JetBrains Mono fallback', ui-monospace, monospace", fontSize: "12px", letterSpacing: "0.18em", textTransform: "uppercase", color: "#6B675F" }}>
            <span style={{ width: "28px", height: "2px", background: "#5B8CFF" }}></span><span>{v.resEyebrow}</span>
          </div>
          <h2 style={{ margin: "0", fontFamily: "'Fraunces', 'Fraunces fallback', Georgia, serif", fontWeight: "600", fontSize: "clamp(30px, 4.2vw, 52px)", lineHeight: "1.08", letterSpacing: "-0.025em", textWrap: "balance" }}>
            {v.resH2a}<span style={{ fontStyle: "italic", background: "#CDF13B", color: "#0B0D0A", fontWeight: "700", padding: "0 0.12em 0.04em", borderRadius: "6px", WebkitBoxDecorationBreak: "clone", boxDecorationBreak: "clone" }}>{v.resH2b}</span>
          </h2>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "28px" }}>
          <div style={{ flex: "1 1 300px", minWidth: "0", background: "#FFFFFF", border: "2px solid #111111", borderRadius: "12px", boxShadow: "5px 5px 0 #111111", padding: "28px", display: "flex", flexDirection: "column", gap: "16px" }}>
            <div style={{ fontFamily: "'JetBrains Mono', 'JetBrains Mono fallback', ui-monospace, monospace", fontSize: "11.5px", letterSpacing: "0.1em", textTransform: "uppercase", color: "#6B675F" }}>{v.resSector}</div>
            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              {(v.resMetrics || []).map((m, _i3) => (
                <Fragment key={_i3}>
                  <div style={{ fontFamily: "'Fraunces', 'Fraunces fallback', Georgia, serif", fontWeight: "600", fontSize: "34px", letterSpacing: "-0.02em", lineHeight: "1.1" }}>
                    {m.v}<span style={{ fontFamily: "'JetBrains Mono', 'JetBrains Mono fallback', ui-monospace, monospace", fontWeight: "400", fontSize: "11.5px", letterSpacing: "0.06em", color: "#6B675F" }}>{m.l}</span>
                  </div>
                </Fragment>
              ))}
            </div>
          </div>
        </div>
        <div style={{ fontFamily: "'JetBrains Mono', 'JetBrains Mono fallback', ui-monospace, monospace", fontSize: "12px", color: "#6B675F" }}>{v.resNote}</div>
      </div>

      <div id="como" style={{ padding: "clamp(56px, 8vw, 96px) clamp(20px, 4vw, 48px) 0", maxWidth: "1244px", width: "100%", boxSizing: "border-box", margin: "0 auto", display: "flex", flexDirection: "column", gap: "40px" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: "16px", maxWidth: "760px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px", fontFamily: "'JetBrains Mono', 'JetBrains Mono fallback', ui-monospace, monospace", fontSize: "12px", letterSpacing: "0.18em", textTransform: "uppercase", color: "#6B675F" }}>
            <span style={{ width: "28px", height: "2px", background: "#5B8CFF" }}></span><span>{v.howEyebrow}</span>
          </div>
          <h2 style={{ margin: "0", fontFamily: "'Fraunces', 'Fraunces fallback', Georgia, serif", fontWeight: "600", fontSize: "clamp(30px, 4.2vw, 52px)", lineHeight: "1.08", letterSpacing: "-0.025em", textWrap: "balance" }}>
            {v.howH2a}<span style={{ fontStyle: "italic", background: "#CDF13B", color: "#0B0D0A", fontWeight: "700", padding: "0 0.12em 0.04em", borderRadius: "6px", WebkitBoxDecorationBreak: "clone", boxDecorationBreak: "clone" }}>{v.howH2b}</span>
          </h2>
          <p style={{ margin: "0", fontSize: "19px", lineHeight: "1.5", color: "#4A4845" }}>{v.howLead}</p>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "40px 32px" }}>
          {(v.steps || []).map((s, _i4) => (
            <Fragment key={_i4}>
              <div style={{ flex: "1 1 300px", minWidth: "0", display: "flex", flexDirection: "column", gap: "14px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <span style={{ display: "inline-flex", width: "34px", height: "34px", flex: "none", alignItems: "center", justifyContent: "center", background: "#CDF13B", border: "2px solid #111111", borderRadius: "50%", fontFamily: "'JetBrains Mono', 'JetBrains Mono fallback', ui-monospace, monospace", fontSize: "12px", fontWeight: "700" }}>{s.n}</span>
                  <span style={{ flex: "1", height: "2px", backgroundImage: "linear-gradient(100deg, #CDF13B, #5B8CFF)" }}></span>
                </div>
                <h3 style={{ margin: "0", fontFamily: "'Fraunces', 'Fraunces fallback', Georgia, serif", fontWeight: "600", fontSize: "28px", lineHeight: "1.15", letterSpacing: "-0.02em" }}>{s.t}</h3>
                <p style={{ margin: "0", fontSize: "18px", lineHeight: "1.5", color: "#4A4845" }}>{s.b}</p>
                <ul style={{ margin: "0", padding: "0", listStyle: "none", display: "flex", flexDirection: "column", gap: "8px", fontFamily: "'JetBrains Mono', 'JetBrains Mono fallback', ui-monospace, monospace", fontSize: "12.5px", lineHeight: "1.5" }}>
                  {(s.i || []).map((it, _i5) => (
                    <Fragment key={_i5}><li style={{ display: "flex", gap: "10px" }}><span style={{ color: "#5B8CFF" }}>{"+"}</span><span>{it.t}</span></li></Fragment>
                  ))}
                </ul>
              </div>
            </Fragment>
          ))}
        </div>
      </div>

      <div style={{ padding: "clamp(56px, 8vw, 96px) clamp(20px, 4vw, 48px) 0", maxWidth: "1244px", width: "100%", boxSizing: "border-box", margin: "0 auto", display: "flex", flexDirection: "column", gap: "40px" }}>
        <div style={{ fontFamily: "'JetBrains Mono', 'JetBrains Mono fallback', ui-monospace, monospace", fontSize: "12px", letterSpacing: "0.18em", textTransform: "uppercase", color: "#6B675F" }}>{v.faqEyebrow}</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "28px 48px" }}>
          {(v.faq || []).map((f, _i6) => (
            <Fragment key={_i6}>
              <div style={{ flex: "1 1 400px", minWidth: "0", paddingTop: "16px", borderTop: "1px solid #D9D2C3", display: "flex", flexDirection: "column", gap: "8px" }}>
                <h3 style={{ margin: "0", fontFamily: "'Fraunces', 'Fraunces fallback', Georgia, serif", fontWeight: "500", fontSize: "21px", lineHeight: "1.25" }}>{f.q}</h3>
                <p style={{ margin: "0", fontSize: "17px", lineHeight: "1.5", color: "#4A4845" }}>{f.a}</p>
              </div>
            </Fragment>
          ))}
        </div>
      </div>

      <div id="cierre" style={{ padding: "clamp(56px, 8vw, 96px) clamp(20px, 4vw, 48px) 0", maxWidth: "1244px", width: "100%", boxSizing: "border-box", margin: "0 auto" }}>
        <div style={{ background: "#CDF13B", border: "2px solid #111111", borderRadius: "12px", boxShadow: "5px 5px 0 #111111", padding: "clamp(28px, 5vw, 56px)", display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "28px 48px" }}>
          <div style={{ flex: "1 1 380px", minWidth: "0", display: "flex", flexDirection: "column", gap: "12px" }}>
            <h2 style={{ margin: "0", fontFamily: "'Fraunces', 'Fraunces fallback', Georgia, serif", fontWeight: "600", fontSize: "clamp(30px, 4.2vw, 52px)", lineHeight: "1.08", letterSpacing: "-0.025em", color: "#0B0D0A", textWrap: "balance" }}>
              {v.closeH2a}<em>{v.closeH2b}</em>
            </h2>
            <p style={{ margin: "0", fontSize: "19px", lineHeight: "1.5", color: "#14161A" }}>{v.closeLead}</p>
          </div>
          <a href="/#auditoria" style={{ fontFamily: "'JetBrains Mono', 'JetBrains Mono fallback', ui-monospace, monospace", fontSize: "14px", fontWeight: "700", color: "#FFFFFF", background: "#111111", border: "2px solid #111111", borderRadius: "10px", padding: "16px 22px", boxShadow: "5px 5px 0 #5B8CFF" }}>{v.closeCta}</a>
        </div>
      </div>

      <div style={{ padding: "48px clamp(20px, 4vw, 48px) 0", maxWidth: "1244px", width: "100%", boxSizing: "border-box", margin: "0 auto", display: "flex", flexDirection: "column", gap: "14px" }}>
        <div style={{ fontFamily: "'JetBrains Mono', 'JetBrains Mono fallback', ui-monospace, monospace", fontSize: "12px", letterSpacing: "0.18em", textTransform: "uppercase", color: "#6B675F" }}>{v.relEyebrow}</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "8px 32px", fontFamily: "'JetBrains Mono', 'JetBrains Mono fallback', ui-monospace, monospace", fontSize: "13px" }}>
          {(v.related || []).map((r, _i7) => (
            <Fragment key={_i7}><a href={r.h} style={{ color: "#1A1A1A", textDecoration: "underline", textUnderlineOffset: "5px", padding: "8px 0" }}>{r.l}</a></Fragment>
          ))}
        </div>
      </div>
      <div style={{ marginTop: "56px", background: "#FEF7E5", borderTop: "1px solid #D9D2C3", padding: "20px clamp(20px, 4vw, 48px)", fontFamily: "'JetBrains Mono', 'JetBrains Mono fallback', ui-monospace, monospace", fontSize: "11.5px", color: "#6B675F", textAlign: "center" }}>{v.foot}</div>
    </div>
  </>
);

class Component extends DCBase {
  constructor(props) {
    super(props);
    this.state = { lang: props.lang ?? "es" };
  }
  data() {
    return {
      es: {
        crumb: "Resultados / Inmobiliaria",
        eyebrow: "Caso de estudio · Inmobiliaria",
        h1a: "Due diligence inmobiliario, de semanas a ",
        h1b: "minutos.",
        sub: "Documentos de propiedad y legales, leídos y cruzados automáticamente.",
        body: "Es un cuello de botella de lectura de documentos, no de criterio. El agente extrae, clasifica y cruza la información; cada dato citado enlaza a su página fuente, y es una persona quien decide, firma y libera el título.",
        cta1: "pide tu auditoría →", cta2: "ver cómo funciona",
        svgAlt: "Documentos de propiedad y legales alimentan un núcleo de IA que entrega tres salidas verificadas",
        svgL1: "documentos", svgL2: "agente", svgL3: "decisión humana",
        whyEyebrow: "Por qué agéntico", whyH2a: "El due diligence no falla por falta de criterio.", whyH2b: " Falla por volumen de lectura.",
        whyLead: "Tres cosas que cambian cuando un agente hace la primera lectura.",
        why: [
          { n: "01", p: "Un cuello de botella de lectura, no de juicio.", f: "Releer cientos de páginas de escrituras, servidumbres, permisos y contratos buscando lo mismo cada vez es trabajo mecánico, no una decisión." },
          { n: "02", p: "Cada hecho con su fuente.", f: "Todo dato que el agente extrae enlaza a la página exacta del documento donde aparece: se verifica en segundos, no se repite la lectura completa." },
          { n: "03", p: "El agente redacta, la persona decide.", f: "No fija precios, no firma contratos ni libera títulos. Prepara el caso para que una persona tome la decisión con el contexto completo." }
        ],
        useEyebrow: "Casos de uso", useH2a: "Cuatro formas de aplicarlo", useH2b: " a tu operación.",
        useLead: "El mismo agente, aplicado a distintos documentos del flujo de adquisición.",
        uses: [
          { t: "Revisión de documentos de due diligence", b: "Extrae, clasifica y resalta la información clave de documentos de propiedad y legales." },
          { t: "Revisión de contratos y arrendamientos", b: "Marca las cláusulas que requieren atención, con el razonamiento adjunto a cada una." },
          { t: "Búsqueda en portafolios documentales", b: "Responde preguntas sobre grandes volúmenes de expedientes, siempre citando la fuente." },
          { t: "Clasificación de documentos entrantes", b: "Ordena y etiqueta automáticamente cada documento que llega, por tipo." }
        ],
        baEyebrow: "Qué cambia", baH2a: "Lo mismo, ", baH2b: "sin la espera.",
        baCol1: "hoy, a mano", baCol2: "con el agente",
        beforeAfter: [
          { before: "Un analista relee cada escritura, servidumbre, permiso y contrato línea por línea.", after: "El agente extrae y cruza la información en minutos, con cita a la página exacta." },
          { before: "Las cláusulas de riesgo se detectan semanas después, cuando ya es tarde para negociar.", after: "Las cláusulas que requieren atención se marcan al momento, con su razonamiento." },
          { before: "Nadie puede rastrear de dónde salió un dato citado en el informe.", after: "Cada hecho extraído enlaza a la página del documento donde aparece." },
          { before: "El due diligence de una propiedad toma semanas.", after: "El mismo due diligence toma minutos; el humano sigue firmando y decidiendo." }
        ],
        resEyebrow: "Resultado de referencia", resH2a: "Lo que logra este tipo de agente", resH2b: " en due diligence inmobiliario.",
        resSector: "Inmobiliaria · due diligence documental",
        resMetrics: [{ v: "semanas → minutos", l: "due diligence por propiedad" }, { v: "USD 2k–3k", l: "ahorro estimado por proyecto" }],
        resNote: "Cifras publicadas de un despliegue de referencia en due diligence inmobiliario (Mapline.AI, reportado por vstorm.co). Tu resultado se mide con tus propios documentos durante el piloto, antes de cualquier despliegue en producción.",
        howEyebrow: "Cómo lo construimos", howH2a: "Mapeado con tus documentos, ", howH2b: "costeado antes de construir.",
        howLead: "Tres etapas, cada una con un entregable y una decisión de sí o no al final.",
        steps: [
          { n: "01", t: "Mapea tipos de documento y flujo", b: "Auditoría de los documentos reales que manejas y de dónde salen.", i: [{ t: "auditoría de documentos y sistemas" }, { t: "mapa de acceso a los datos" }, { t: "caso de uso priorizado" }] },
          { n: "02", t: "Construye y valida el agente", b: "Un prototipo que corre sobre tus propios documentos, no una demo genérica.", i: [{ t: "prototipo funcionando con datos reales" }, { t: "suite de evaluación" }, { t: "reglas de escalamiento a una persona" }] },
          { n: "03", t: "Despliega con monitoreo", b: "Entra a producción con una pista de auditoría completa.", i: [{ t: "despliegue en producción" }, { t: "pista de auditoría" }, { t: "manual de operación para tu equipo" }] }
        ],
        faqEyebrow: "Preguntas frecuentes",
        faq: [
          { q: "¿Reemplaza al abogado o al analista de due diligence?", a: "No. El agente redacta y cita sus fuentes; la persona firma, fija precio y libera el título." },
          { q: "¿Qué pasa si el agente se equivoca?", a: "Cada hallazgo cita la página exacta del documento, así que se verifica en segundos. Los casos ambiguos se escalan a una persona por regla, no por accidente." },
          { q: "¿Corre sobre mis documentos o en una nube de terceros?", a: "Se adapta a tu caso: desde modelos más pequeños y predecibles en costo hasta despliegue on-premise, según tus requisitos de seguridad y cumplimiento." },
          { q: "¿Cuánto tarda implementarse?", a: "El mapeo inicial toma alrededor de una semana; un primer flujo piloto corre en 2 a 4 semanas [por confirmar según el volumen documental]." }
        ],
        closeH2a: "Trae tu próxima due diligence ", closeH2b: "a la primera llamada.",
        closeLead: "En 30 minutos mapeamos tus documentos y decidimos si un agente puede quitarte las semanas de lectura.",
        closeCta: "pide una consulta gratuita →",
        related: [{ l: "ver todos los resultados →", h: "/#resultados" }, { l: "rediseño de procesos agéntico →", h: "/rediseno" }, { l: "desarrollo de agentes de IA →", h: "/agentes" }],
        navBack: "← volver a resultados", navCta: "pide tu auditoría →",
        relEyebrow: "Sigue explorando",
        foot: "© 2026 labs.aileverest · [ciudad, país]"
      },
      en: {
        crumb: "Results / Real Estate",
        eyebrow: "Case study · Real Estate",
        h1a: "Real estate due diligence, from weeks to ",
        h1b: "minutes.",
        sub: "Property and legal documents, read and cross-referenced automatically.",
        body: "It's a document-reading bottleneck, not a judgment bottleneck. The agent extracts, classifies and cross-references the information; every cited fact links to its source page, and a person still decides, signs and clears the title.",
        cta1: "get your audit →", cta2: "see how it works",
        svgAlt: "Property and legal documents feed an AI core that delivers three verified outcomes",
        svgL1: "documents", svgL2: "agent", svgL3: "human decision",
        whyEyebrow: "Why agentic", whyH2a: "Due diligence doesn't fail for lack of judgment.", whyH2b: " It fails on reading volume.",
        whyLead: "Three things that change when an agent does the first read.",
        why: [
          { n: "01", p: "A reading bottleneck, not a judgment one.", f: "Re-reading hundreds of pages of deeds, easements, permits and contracts looking for the same thing each time is mechanical work, not a decision." },
          { n: "02", p: "Every fact traces to its source.", f: "Anything the agent extracts links to the exact page it came from: verified in seconds, not by re-reading the whole document." },
          { n: "03", p: "The agent drafts, the person decides.", f: "It doesn't price, sign, or clear titles. It prepares the case so a person can decide with the full context." }
        ],
        useEyebrow: "Use cases", useH2a: "Four ways to apply it", useH2b: " to your operation.",
        useLead: "The same agent, applied to different documents in the acquisition workflow.",
        uses: [
          { t: "Due diligence document review", b: "Extracts, classifies and surfaces key information from property and legal documents." },
          { t: "Lease and contract review", b: "Flags clauses needing attention, with the reasoning attached to each one." },
          { t: "Portfolio document search", b: "Answers questions across large sets of filings, always sourced to the document." },
          { t: "Property document classification", b: "Sorts and tags incoming documents by type automatically." }
        ],
        baEyebrow: "What changes", baH2a: "The same work, ", baH2b: "without the wait.",
        baCol1: "today, by hand", baCol2: "with the agent",
        beforeAfter: [
          { before: "An analyst re-reads every deed, easement, permit and contract line by line.", after: "The agent extracts and cross-references the information in minutes, citing the exact page." },
          { before: "Risk clauses surface weeks later, too late to negotiate.", after: "Clauses needing attention are flagged immediately, with their reasoning." },
          { before: "No one can trace where a cited fact in the report came from.", after: "Every extracted fact links to the page of the document it came from." },
          { before: "Due diligence on one property takes weeks.", after: "The same due diligence takes minutes; a human still signs and decides." }
        ],
        resEyebrow: "Reference result", resH2a: "What this kind of agent delivers", resH2b: " in real estate due diligence.",
        resSector: "Real Estate · document due diligence",
        resMetrics: [{ v: "weeks → minutes", l: "due diligence per property" }, { v: "USD 2k–3k", l: "estimated savings per project" }],
        resNote: "Published figures from a reference deployment in real estate due diligence (Mapline.AI, reported by vstorm.co). Your own result is measured on your own documents during the pilot, before anything goes to production.",
        howEyebrow: "How we build it", howH2a: "Mapped to your documents, ", howH2b: "costed before the build.",
        howLead: "Three stages, each with a deliverable and a go/no-go decision at the end.",
        steps: [
          { n: "01", t: "Map document types and workflow", b: "An audit of the real documents you handle and where they come from.", i: [{ t: "document and systems audit" }, { t: "data access map" }, { t: "prioritized use case" }] },
          { n: "02", t: "Build and validate the agent", b: "A working prototype that runs on your own documents, not a generic demo.", i: [{ t: "working prototype on real data" }, { t: "evaluation suite" }, { t: "escalation rules to a person" }] },
          { n: "03", t: "Deploy with monitoring", b: "Goes to production with a full audit trail.", i: [{ t: "production rollout" }, { t: "audit trail" }, { t: "operator runbook for your team" }] }
        ],
        faqEyebrow: "Frequently asked",
        faq: [
          { q: "Does it replace the lawyer or the due diligence analyst?", a: "No. The agent drafts and cites its sources; the person signs, prices and clears the title." },
          { q: "What happens if the agent gets it wrong?", a: "Every finding cites the exact page it came from, so it's verified in seconds. Ambiguous cases escalate to a person by rule, not by accident." },
          { q: "Does it run on my own documents or a third-party cloud?", a: "It adapts to your case: from smaller, cost-predictable models to on-premise deployment, depending on your security and compliance requirements." },
          { q: "How long does it take to implement?", a: "Initial mapping takes about a week; a first pilot workflow runs in 2 to 4 weeks [to confirm depending on document volume]." }
        ],
        closeH2a: "Bring your next due diligence ", closeH2b: "to the first call.",
        closeLead: "In 30 minutes we map your documents and decide whether an agent can take the weeks of reading off your plate.",
        closeCta: "book a free consultation →",
        related: [{ l: "see all results →", h: "/#resultados" }, { l: "agentic process redesign →", h: "/rediseno" }, { l: "AI agent development →", h: "/agentes" }],
        navBack: "← back to results", navCta: "get your audit →",
        relEyebrow: "Keep exploring",
        foot: "© 2026 labs.aileverest · [city, country]"
      }
    };
  }
  renderVals() {
    const en = (this.props.lang ?? this.state.lang) === "en";
    const d = this.data()[en ? "en" : "es"];
    const on = "border: 0; padding: 9px 13px; background: #1A1A1A; color: #FFF6E6; font-family: inherit; font-size: inherit;";
    const off = "border: 0; padding: 9px 13px; background: transparent; color: #4A4845; font-family: inherit; font-size: inherit;";
    return {
      ...d,
      esStyle: en ? off : on,
      enStyle: en ? on : off,
      setEs: () => { this.setState({ lang: "es" }); this.props.onLangChange?.("es"); },
      setEn: () => { this.setState({ lang: "en" }); this.props.onLangChange?.("en"); }
    };
  }
}

Component.prototype.tpl = tpl;
export default Component;
