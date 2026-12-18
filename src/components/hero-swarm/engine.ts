// Motor WebGL2 del hero "enjambre inteligente".
// Simulación GPGPU con texturas ping-pong (posición y velocidad), acumulación
// HDR con estelas y composición sobre el papel crema de la marca.

import {
  LANES,
  LUT_W,
  buildPaths,
  inputCenters,
  mapX,
  titlePoints,
} from "./layout";
import {
  FS_COMP,
  FS_DECAY,
  FS_POINTS,
  FS_SIM,
  VS_POINTS,
  VS_QUAD,
} from "./shaders";

export type Phase = "title" | "observe" | "before" | "core" | "liftoff" | "after";

export type HeroEngine = {
  replay: () => void;
  destroy: () => void;
  grains: number;
  /** Diagnóstico corto, para ?debug=1 */
  diag: () => string;
  /** Re-mide el titular (p.ej. typewriter) sin tocar la simulación en curso. */
  refreshTitle: () => void;
};

export type HeroOptions = {
  canvas: HTMLCanvasElement;
  /** Elemento del titular: se mide para que los granos lo dibujen. */
  titleEl: HTMLElement;
  onPhase?: (phase: Phase) => void;
  reducedMotion?: boolean;
  /** Adelanta la simulación a ese segundo antes de empezar a animar (pruebas). */
  seek?: number;
  /** Dibuja los puntos en una rejilla fija: prueba del camino de pintado. */
  debugDraw?: boolean;
  /** Persistencia de las estelas (0 = sin estelas). */
  decay?: number;
  /** Congela el reloj en `seek`: la escena sigue viva pero sin avanzar de fase. */
  hold?: boolean;
  /** Tope de granos; por defecto 220.000 en escritorio y 45.000 en móvil. */
  maxGrains?: number;
  /** Se avisa si el navegador pierde el contexto WebGL. */
  onLost?: () => void;
};

// Línea de tiempo, en segundos (hero-swarm-v2-spec.md §11.0.1/§11.1/§12): el
// autoplay recorre esta secuencia UNA vez al cargar — título → se dispersa →
// pausa de OBSERVACIÓN (el enjambre vuela suelto, sin posarse, mientras el
// diagrama "antes" vive por su cuenta) → aterriza y llena el cuello de
// botella → núcleo → se sostiene formado → se eleva y se retira → queda el
// diagrama "después" en reposo, esperando Replay.
export const T = {
  titleHold: 1.2, // los granos forman el titular
  disperse: 1.0, // se dispersan del titular (vuelan sueltos, aún no posados)
  observeHold: 5.0, // §12.1 paso 3: pausa de observación fija, enjambre sin posarse
  fill: 2.5, // §12.4: aterriza y llena el cuello de botella — PLACEHOLDER, pendiente de confirmar con cris
  core: 1.7, // formación del núcleo único de IA
  afterHold: 1.0, // el núcleo formado se sostiene antes de retirarse
  liftOff: 1.3, // el enjambre se eleva y se desvanece
};

/** Instante en que termina la dispersión y empieza la pausa de observación. */
function observeAt() {
  return T.titleHold + T.disperse;
}
/** Instante en que el enjambre empieza a aterrizar sobre el cuello de botella. */
function fillAt() {
  return observeAt() + T.observeHold;
}
/** Instante en que empieza la formación del núcleo (enjambre ya aterrizado). */
function coreAt() {
  return fillAt() + T.fill;
}
/** Instante en que el núcleo ya está formado y empieza a sostenerse. */
function afterAt() {
  return coreAt() + T.core;
}
/** Instante en que el enjambre empieza a elevarse y retirarse. */
function liftOffAt() {
  return afterAt() + T.afterHold;
}

const PAPER: [number, number, number] = [1.0, 0.965, 0.902]; // #FFF6E6

function compile(gl: WebGL2RenderingContext, type: number, src: string) {
  const sh = gl.createShader(type)!;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(sh);
    gl.deleteShader(sh);
    throw new Error("shader: " + log);
  }
  return sh;
}

function program(gl: WebGL2RenderingContext, vs: string, fs: string) {
  const p = gl.createProgram()!;
  const v = compile(gl, gl.VERTEX_SHADER, vs);
  const f = compile(gl, gl.FRAGMENT_SHADER, fs);
  gl.attachShader(p, v);
  gl.attachShader(p, f);
  gl.linkProgram(p);
  gl.deleteShader(v);
  gl.deleteShader(f);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(p);
    gl.deleteProgram(p);
    throw new Error("program: " + log);
  }
  return p;
}

function uniforms(gl: WebGL2RenderingContext, p: WebGLProgram) {
  const map: Record<string, WebGLUniformLocation | null> = {};
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) as number;
  for (let i = 0; i < n; i++) {
    const info = gl.getActiveUniform(p, i);
    if (!info) continue;
    const name = info.name.replace(/\[0\]$/, "");
    map[name] = gl.getUniformLocation(p, name);
  }
  return map;
}

function dataTexture(
  gl: WebGL2RenderingContext,
  w: number,
  h: number,
  data: Float32Array | null,
  internal: number,
) {
  const t = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, gl.RGBA, gl.FLOAT, data);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}

let instances = 0;

export function createHeroSwarm(opts: HeroOptions): HeroEngine | null {
  const myId = ++instances;
  const { canvas, titleEl } = opts;
  const gl = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    premultipliedAlpha: false,
    powerPreference: "high-performance",
  });
  if (!gl) return null;

  // Sin buffers de color flotantes no hay simulación posible: mejor el hero plano.
  const extFloat = gl.getExtension("EXT_color_buffer_float");
  const extHalf = gl.getExtension("EXT_color_buffer_half_float");
  if (!extFloat && !extHalf) return null;
  // Algunos drivers anuncian la extensión pero no pueden pintar en RGBA32F con
  // dos adjuntos: se comprueba de verdad y, si falla, se baja a RGBA16F.
  let SIM_FMT = extFloat ? gl.RGBA32F : gl.RGBA16F;
  let diagMsg = extFloat ? "RGBA32F" : "RGBA16F";

  let progSim: WebGLProgram;
  let progPoints: WebGLProgram;
  let progDecay: WebGLProgram;
  let progComp: WebGLProgram;
  try {
    progSim = program(gl, VS_QUAD, FS_SIM);
    progPoints = program(gl, VS_POINTS, FS_POINTS);
    progDecay = program(gl, VS_QUAD, FS_DECAY);
    progComp = program(gl, VS_QUAD, FS_COMP);
  } catch {
    return null;
  }
  const uSim = uniforms(gl, progSim);
  const uPts = uniforms(gl, progPoints);
  const uDec = uniforms(gl, progDecay);
  const uCmp = uniforms(gl, progComp);

  const vao = gl.createVertexArray()!; // vacío: todo sale de gl_VertexID
  const reduced = !!opts.reducedMotion;
  const mobile = window.matchMedia("(max-width: 860px)").matches;
  const MAX_GRAINS = Math.max(1000, opts.maxGrains ?? (mobile ? 45000 : 220000));

  // ---- estado -------------------------------------------------------------
  let gw = 0;
  let gh = 0;
  let count = 0;
  let cssW = 1;
  let cssH = 1;
  let pxW = 1;
  let pxH = 1;
  let accW = 1;
  let accH = 1;
  let accScale = 1;
  let stride = 1;
  let level = 0;
  let frameEma = 16;
  let frames = 0;
  let lastErr = "";
  // Reloj del ruido curl: avanza con cada paso de física sin importar si el
  // tiempo de fase está congelado (debug ?seek&hold), para que el enjambre
  // nunca quede atrapado en un campo de ruido estático (ver shaders.ts).
  let noiseClock = 0;
  let running = true;
  let visible = true;
  let destroyed = false;
  let t0 = performance.now() / 1000;
  let last = t0;
  let phase: Phase = "title";
  let pointer: [number, number] = [-9, -9];
  let pointerAmt = 0;
  const ripples = new Float32Array(16);
  let rippleSlot = 0;

  let posTex: [WebGLTexture, WebGLTexture] | null = null;
  let velTex: [WebGLTexture, WebGLTexture] | null = null;
  let simFbo: [WebGLFramebuffer, WebGLFramebuffer] | null = null;
  let titleTex: WebGLTexture | null = null;
  let accTex: [WebGLTexture, WebGLTexture] | null = null;
  let accFbo: [WebGLFramebuffer, WebGLFramebuffer] | null = null;
  let src = 0;
  let accSrc = 0;

  const centers = inputCenters(mobile);
  const pathB = buildPaths("before", mobile);
  const pathC = buildPaths("core", mobile);
  const texPathB = dataTexture(gl, LUT_W, LANES, pathB, gl.RGBA32F);
  const texPathC = dataTexture(gl, LUT_W, LANES, pathC, gl.RGBA32F);

  function freeSim() {
    if (posTex) posTex.forEach((t) => gl!.deleteTexture(t));
    if (velTex) velTex.forEach((t) => gl!.deleteTexture(t));
    if (simFbo) simFbo.forEach((f) => gl!.deleteFramebuffer(f));
    if (titleTex) gl!.deleteTexture(titleTex);
    posTex = velTex = simFbo = null;
    titleTex = null;
  }
  function freeAcc() {
    if (accTex) accTex.forEach((t) => gl!.deleteTexture(t));
    if (accFbo) accFbo.forEach((f) => gl!.deleteFramebuffer(f));
    accTex = accFbo = null;
  }

  /** Reparte los granos: posición inicial, carril y punto del titular. */
  /** Destinos del preámbulo: los puntos con tinta del titular, ya medido. */
  function titleTargets(total: number): Float32Array {
    const tit = new Float32Array(total * 4);
    const cs = getComputedStyle(titleEl);
    const rect = titleEl.getBoundingClientRect();
    const host = canvas.getBoundingClientRect();
    const fontSize = parseFloat(cs.fontSize) || 48;
    const lineHeight = parseFloat(cs.lineHeight) || fontSize * 1.05;
    const font = `${cs.fontStyle} ${cs.fontWeight} ${fontSize}px ${cs.fontFamily}`;

    // Reparte el texto en líneas con el ancho real del titular.
    const meas = document.createElement("canvas").getContext("2d");
    const words = (titleEl.textContent || "").trim().split(/\s+/);
    const lines: string[] = [];
    if (meas && words.length) {
      meas.font = font;
      let line = words[0];
      for (let i = 1; i < words.length; i++) {
        const probe = line + " " + words[i];
        if (meas.measureText(probe).width > rect.width && line) {
          lines.push(line);
          line = words[i];
        } else {
          line = probe;
        }
      }
      lines.push(line);
    }

    // En móvil el titular queda fuera del lienzo (va encima, no detrás): sin
    // solape no hay preámbulo y los granos arrancan ya en las cuatro áreas.
    const offCanvas = rect.bottom <= host.top + 8 || rect.top >= host.bottom - 8;

    const pts = offCanvas
      ? []
      : titlePoints(
          lines,
          font,
          lineHeight,
          rect.left - host.left,
          rect.top - host.top,
          cssW,
          cssH,
          total,
        );

    for (let i = 0; i < total; i++) {
      if (pts.length) {
        const p = pts[i % pts.length];
        tit[i * 4 + 0] = p[0] + (Math.random() - 0.5) * 0.004;
        tit[i * 4 + 1] = p[1] + (Math.random() - 0.5) * 0.004;
      } else {
        // Sin titular medible, el preámbulo arranca ya en las áreas.
        const c = centers[i % centers.length];
        tit[i * 4 + 0] = c[0];
        tit[i * 4 + 1] = c[1];
      }
      tit[i * 4 + 3] = 1;
    }
    return tit;
  }

  /** Recalcula el titular sin tocar la simulación en curso. */
  function refreshTitle() {
    if (!titleTex) return;
    const tit = titleTargets(gw * gh);
    gl!.bindTexture(gl!.TEXTURE_2D, titleTex);
    gl!.texSubImage2D(gl!.TEXTURE_2D, 0, 0, 0, gw, gh, gl!.RGBA, gl!.FLOAT, tit);
  }

  /** Reparte los granos: posición inicial, carril y punto del titular. */
  function seed(): number {
    const total = gw * gh;
    const pos = new Float32Array(total * 4);
    const vel = new Float32Array(total * 4);
    const tit = titleTargets(total);

    for (let i = 0; i < total; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 0.35 + Math.random() * 0.9;
      pos[i * 4 + 0] = 0.5 + Math.cos(a) * r;
      pos[i * 4 + 1] = 0.5 + Math.sin(a) * r * 0.7;
      pos[i * 4 + 3] = 1;
      vel[i * 4 + 3] = Math.random(); // u inicial sobre el camino
    }

    posTex = [
      dataTexture(gl!, gw, gh, pos, SIM_FMT),
      dataTexture(gl!, gw, gh, pos, SIM_FMT),
    ];
    velTex = [
      dataTexture(gl!, gw, gh, vel, SIM_FMT),
      dataTexture(gl!, gw, gh, vel, SIM_FMT),
    ];
    titleTex = dataTexture(gl!, gw, gh, tit, gl!.RGBA32F);

    simFbo = [0, 1].map((i) => {
      const f = gl!.createFramebuffer()!;
      gl!.bindFramebuffer(gl!.FRAMEBUFFER, f);
      gl!.framebufferTexture2D(gl!.FRAMEBUFFER, gl!.COLOR_ATTACHMENT0, gl!.TEXTURE_2D, posTex![i], 0);
      gl!.framebufferTexture2D(gl!.FRAMEBUFFER, gl!.COLOR_ATTACHMENT1, gl!.TEXTURE_2D, velTex![i], 0);
      return f;
    }) as [WebGLFramebuffer, WebGLFramebuffer];
    const status = gl!.checkFramebufferStatus(gl!.FRAMEBUFFER);
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, null);
    src = 0;
    return status;
  }

  /** Siembra comprobando que el formato elegido sea realmente pintable. */
  function seedChecked(): boolean {
    let status = seed();
    if (status !== gl!.FRAMEBUFFER_COMPLETE && SIM_FMT === gl!.RGBA32F && extHalf !== null) {
      freeSim();
      SIM_FMT = gl!.RGBA16F;
      diagMsg = "RGBA16F (32F incompleto)";
      status = seed();
    }
    if (status !== gl!.FRAMEBUFFER_COMPLETE) {
      diagMsg += " · FBO incompleto 0x" + status.toString(16);
      return false;
    }
    return true;
  }

  function buildAcc() {
    freeAcc();
    accW = Math.max(2, Math.round(pxW * accScale));
    accH = Math.max(2, Math.round(pxH * accScale));
    accTex = [0, 1].map(() => {
      const t = gl!.createTexture()!;
      gl!.bindTexture(gl!.TEXTURE_2D, t);
      gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA16F, accW, accH, 0, gl!.RGBA, gl!.HALF_FLOAT, null);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MAG_FILTER, gl!.LINEAR);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE);
      return t;
    }) as [WebGLTexture, WebGLTexture];
    accFbo = [0, 1].map((i) => {
      const f = gl!.createFramebuffer()!;
      gl!.bindFramebuffer(gl!.FRAMEBUFFER, f);
      gl!.framebufferTexture2D(gl!.FRAMEBUFFER, gl!.COLOR_ATTACHMENT0, gl!.TEXTURE_2D, accTex![i], 0);
      gl!.clearColor(0, 0, 0, 0);
      gl!.clear(gl!.COLOR_BUFFER_BIT);
      return f;
    }) as [WebGLFramebuffer, WebGLFramebuffer];
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, null);
    accSrc = 0;
  }

  function resize(w: number, h: number) {
    if (destroyed || w < 2 || h < 2) return;
    // Asignar canvas.width vuelve a disparar el ResizeObserver: sin esta guarda
    // la escena se resembraría en cada frame y nunca avanzaría.
    if (w === pxW && h === pxH) return;
    pxW = w;
    pxH = h;
    canvas.width = w;
    canvas.height = h;
    const r = canvas.getBoundingClientRect();
    cssW = r.width || w;
    cssH = r.height || h;

    // Densidad objetivo: un grano cada ~2,4 px de CSS.
    const want = Math.min(MAX_GRAINS, Math.round((cssW * cssH) / 5.8));
    const prevW = gw;
    const prevH = gh;
    gw = 512;
    gh = Math.max(1, Math.ceil(want / gw));
    count = gw * gh;

    if (posTex && gw === prevW && gh === prevH) {
      // Misma rejilla: se conserva la escena en marcha y solo se rehace el lienzo.
      refreshTitle();
      buildAcc();
      return;
    }
    freeSim();
    ok = seedChecked();
    buildAcc();
  }

  function setPhase(p: Phase) {
    if (p !== phase) {
      phase = p;
      opts.onPhase?.(p);
    }
  }

  function bindTex(unit: number, tex: WebGLTexture, loc: WebGLUniformLocation | null) {
    gl!.activeTexture(gl!.TEXTURE0 + unit);
    gl!.bindTexture(gl!.TEXTURE_2D, tex);
    if (loc) gl!.uniform1i(loc, unit);
  }

  function step(dt: number, elapsed: number, draw = true) {
    if (!posTex || !velTex || !simFbo || !titleTex || !accFbo || !accTex) return;

    const disperse = clamp01((elapsed - T.titleHold) / T.disperse);
    // 0 mientras el enjambre vuela suelto (observe), 1 cuando ya aterrizó y
    // llenó el cuello de botella (hero-swarm-v2-spec.md §12.1 pasos 3-4).
    const approach = smooth(clamp01((elapsed - fillAt()) / T.fill));
    const fusion = smooth(clamp01((elapsed - coreAt()) / T.core));
    const liftP = clamp01((elapsed - liftOffAt()) / T.liftOff);
    const liftOff = smooth(liftP);
    // Mientras la bandada espera (observe) se atenúa un poco: el protagonista
    // de esos 5s es el workflow vivo, no el enjambre (§12.1 paso 3).
    const fade = (1 - smooth(clamp01((liftP - 0.25) / 0.75))) * (1 - 0.3 * disperse * (1 - approach));
    // Centro de la bandada en espera: un "8" lento por la franja superior del
    // escenario, sobre el grafo pero sin taparlo.
    const w = (Math.PI * 2) / 7;
    const ft = noiseClock;
    const flock: [number, number] = [mapX(0.74 + 0.16 * Math.cos(w * ft), mobile), 0.08 + 0.025 * Math.sin(2 * w * ft)];
    setPhase(
      elapsed < T.titleHold + T.disperse * 0.6
        ? "title"
        : liftP >= 1
          ? "after"
          : elapsed >= liftOffAt()
            ? "liftoff"
            : fusion > 0.02
              ? "core"
              : elapsed >= fillAt()
                ? "before"
                : "observe",
    );

    const aspect = cssW / Math.max(cssH, 1);
    noiseClock += dt;

    // --- simulación ---
    const dst = 1 - src;
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, simFbo[dst]);
    gl!.drawBuffers([gl!.COLOR_ATTACHMENT0, gl!.COLOR_ATTACHMENT1]);
    gl!.viewport(0, 0, gw, gh);
    gl!.disable(gl!.BLEND);
    gl!.useProgram(progSim);
    bindTex(0, posTex[src], uSim.uPos);
    bindTex(1, velTex[src], uSim.uVel);
    bindTex(2, titleTex, uSim.uTitle);
    bindTex(3, texPathB, uSim.uPathB);
    bindTex(4, texPathC, uSim.uPathC);
    gl!.uniform2i(uSim.uGrid!, gw, gh);
    gl!.uniform1i(uSim.uLutW!, LUT_W);
    gl!.uniform1i(uSim.uLanes!, LANES);
    gl!.uniform1f(uSim.uDt!, dt);
    gl!.uniform1f(uSim.uTime!, elapsed);
    gl!.uniform1f(uSim.uNoiseTime!, noiseClock);
    gl!.uniform1f(uSim.uDisperse!, disperse);
    gl!.uniform1f(uSim.uApproach!, approach);
    gl!.uniform2f(uSim.uFlock!, flock[0], flock[1]);
    gl!.uniform1f(uSim.uFusion!, fusion);
    gl!.uniform1f(uSim.uLiftOff!, liftOff);
    gl!.uniform1f(uSim.uAspect!, aspect);
    gl!.uniform2f(uSim.uPointer!, pointer[0], pointer[1]);
    gl!.uniform1f(uSim.uPointerAmt!, pointerAmt);
    gl!.uniform1f(uSim.uSpeedBase!, 0.16);
    if (uSim.uRipples) gl!.uniform4fv(uSim.uRipples, ripples);
    gl!.bindVertexArray(vao);
    gl!.drawArrays(gl!.TRIANGLES, 0, 3);
    src = dst;

    // --- estelas: copia atenuada del acumulador ---
    // Se omite durante los saltos gruesos de fastForward (dt grande): ese
    // rastro no es el que dejaría la física real y mancharía el acumulador
    // antes de que arranque el cuadro a cuadro real (ver fastForward).
    if (draw) {
      const aDst = 1 - accSrc;
      gl!.bindFramebuffer(gl!.FRAMEBUFFER, accFbo[aDst]);
      gl!.drawBuffers([gl!.COLOR_ATTACHMENT0]);
      gl!.viewport(0, 0, accW, accH);
      gl!.useProgram(progDecay);
      bindTex(0, accTex[accSrc], uDec.uSrc);
      gl!.uniform2f(uDec.uInvSize!, 1 / accW, 1 / accH);
      gl!.uniform1f(uDec.uDecay!, reduced ? 0 : (opts.decay ?? 0.74));
      gl!.drawArrays(gl!.TRIANGLES, 0, 3);

      // --- granos, con mezcla aditiva ---
      gl!.useProgram(progPoints);
      gl!.enable(gl!.BLEND);
      gl!.blendFunc(gl!.ONE, gl!.ONE);
      bindTex(0, posTex[src], uPts.uPos);
      bindTex(1, velTex[src], uPts.uVel);
      gl!.uniform2i(uPts.uGrid!, gw, gh);
      gl!.uniform1i(uPts.uStride!, stride);
      gl!.uniform1i(uPts.uCount!, count);
      gl!.uniform1f(uPts.uPointSize!, Math.max(1, 1.25 * accScale * (pxW / Math.max(cssW, 1))));
      gl!.uniform1f(uPts.uFusion!, fusion);
      if (uPts.uApproach) gl!.uniform1f(uPts.uApproach, approach);
      gl!.uniform1f(uPts.uAspect!, aspect);
      if (uPts.uDebug) gl!.uniform1i(uPts.uDebug, opts.debugDraw ? 1 : 0);
      gl!.drawArrays(gl!.POINTS, 0, Math.ceil(count / stride));
      gl!.disable(gl!.BLEND);
      accSrc = aDst;
    }

    // --- composición sobre el papel ---
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, null);
    gl!.viewport(0, 0, pxW, pxH);
    gl!.useProgram(progComp);
    bindTex(0, accTex[accSrc], uCmp.uAccum);
    gl!.uniform2f(uCmp.uInvSize!, 1 / pxW, 1 / pxH);
    gl!.uniform3f(uCmp.uPaper!, PAPER[0], PAPER[1], PAPER[2]);
    gl!.uniform1f(uCmp.uGain!, 2.6 / Math.max(stride, 1) ** 0.5);
    gl!.uniform1f(uCmp.uFade!, fade);
    gl!.drawArrays(gl!.TRIANGLES, 0, 3);
  }

  function frame(now: number) {
    if (destroyed) return;
    const t = now / 1000;
    const dt = Math.min(t - last, 1 / 30);
    last = t;

    if (running && visible) {
      frames++;
      const started = performance.now();
      try {
        step(Math.max(dt, 1 / 240), opts.hold && opts.seek ? opts.seek : t - t0);
      } catch (err) {
        lastErr = String(err);
        running = false;
      }
      // Nivel de detalle adaptativo.
      frameEma = frameEma * 0.9 + (performance.now() - started) * 0.1;
      if (frameEma > 21 && level < 4) {
        level++;
        applyLevel();
      } else if (frameEma < 10 && level > 0) {
        level--;
        applyLevel();
      }
      pointerAmt *= 0.94;
    }
    raf = requestAnimationFrame(frame);
  }

  function applyLevel() {
    stride = [1, 2, 2, 3, 4][level];
    const s = [1, 1, 0.8, 0.7, 0.6][level];
    if (s !== accScale) {
      accScale = s;
      buildAcc();
    }
    frameEma = 16;
  }

  // ---- entrada ------------------------------------------------------------
  const onMove = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    pointer = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
    pointerAmt = 0.55;
  };
  const onLeave = () => {
    pointer = [-9, -9];
    pointerAmt = 0;
  };
  const onDown = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    const i = rippleSlot % 4;
    ripples[i * 4 + 0] = (e.clientX - r.left) / r.width;
    ripples[i * 4 + 1] = (e.clientY - r.top) / r.height;
    ripples[i * 4 + 2] = performance.now() / 1000 - t0;
    ripples[i * 4 + 3] = 1;
    rippleSlot++;
  };

  const host = canvas.parentElement ?? canvas;
  if (!reduced) {
    host.addEventListener("pointermove", onMove, { passive: true });
    host.addEventListener("pointerleave", onLeave, { passive: true });
    host.addEventListener("pointerdown", onDown, { passive: true });
  }

  const onLost = (e: Event) => {
    e.preventDefault();
    running = false;
    opts.onLost?.();
  };
  canvas.addEventListener("webglcontextlost", onLost);

  const io = new IntersectionObserver(
    (entries) => {
      visible = entries[0]?.isIntersecting ?? true;
    },
    { threshold: 0.02 },
  );
  io.observe(canvas);

  const ro = new ResizeObserver((entries) => {
    const e = entries[0];
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w: number;
    let h: number;
    const box = (e as ResizeObserverEntry & {
      devicePixelContentBoxSize?: ReadonlyArray<ResizeObserverSize>;
    }).devicePixelContentBoxSize;
    if (box && box[0]) {
      w = box[0].inlineSize;
      h = box[0].blockSize;
    } else {
      const r = canvas.getBoundingClientRect();
      w = Math.round(r.width * dpr);
      h = Math.round(r.height * dpr);
    }
    resize(w, h);
  });
  try {
    ro.observe(canvas, { box: "device-pixel-content-box" });
  } catch {
    ro.observe(canvas);
  }

  let raf = 0;
  let ok = true;

  // Arranque.
  {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const r = canvas.getBoundingClientRect();
    resize(Math.max(2, Math.round(r.width * dpr)), Math.max(2, Math.round(r.height * dpr)));
  }

  if (!ok) {
    io.disconnect();
    ro.disconnect();
    freeSim();
    freeAcc();
    return null;
  }


  /**
   * Adelanta la física hasta `to` segundos. El grueso usa un paso FIJO Y
   * PEQUEÑO (nunca uno grande proporcional a `to`: con el resorte casi
   * crítico (k hasta 55) un paso grande es numéricamente inestable y deja
   * al enjambre "revotando" contra los topes de velocidad — eso, no el
   * rastro en sí, era la causa real de la "mancha" al usar ?seek=) y no
   * dibuja rastro (adelantar a 60 Hz con draw sería más caro de lo
   * necesario); el último tramo se recorre a paso real CON rastro, para que
   * el acumulador llegue a `to` tal como quedaría tras una reproducción
   * normal.
   */
  function fastForward(to: number) {
    const settle = Math.min(1.0, to);
    const coarseTo = Math.max(0, to - settle);
    try {
      if (coarseTo > 0) {
        const h = 1 / 90; // muy por debajo del límite de estabilidad del resorte
        const steps = Math.max(1, Math.ceil(coarseTo / h));
        const realH = coarseTo / steps;
        for (let i = 0; i < steps; i++) step(realH, (i / steps) * coarseTo, false);
      }
      const fineDt = 1 / 60;
      const fineSteps = Math.max(1, Math.round(settle / fineDt));
      const fh = settle / fineSteps;
      for (let i = 0; i < fineSteps; i++) step(fh, coarseTo + (i / fineSteps) * settle, true);
    } catch (err) {
      lastErr = "ff: " + String(err);
    }
    t0 = performance.now() / 1000 - to;
    last = performance.now() / 1000;
  }

  if (reduced) {
    // Sin animación: se calcula el estado final ("después") y se dibuja una
    // sola vez, con el enjambre ya retirado.
    fastForward(liftOffAt() + T.liftOff + 0.1);
    setPhase("after");
    running = false;
  } else {
    if (opts.seek && opts.seek > 0) fastForward(opts.seek);
    raf = requestAnimationFrame(frame);
  }

  /** Lee un grano de la textura de posición: sirve para ver si la física avanza. */
  function probe(): string {
    const g = gl;
    if (!g || !simFbo) return "sin fbo";
    const summary = (idx: number) => {
      const n = gw * gh;
      const all = new Float32Array(n * 4);
      g.bindFramebuffer(g.FRAMEBUFFER, simFbo![idx]);
      g.readBuffer(g.COLOR_ATTACHMENT0);
      g.readPixels(0, 0, gw, gh, g.RGBA, g.FLOAT, all);
      g.bindFramebuffer(g.FRAMEBUFFER, null);
      let mid = 0;
      let out = 0;
      let sx = 0;
      for (let i = 0; i < n; i++) {
        const x = all[i * 4];
        const y = all[i * 4 + 1];
        sx += x;
        if (x < 0 || x > 1 || y < 0 || y > 1) out++;
        else if (x > 0.3 && x < 0.9 && y > 0.25 && y < 0.78) mid++;
      }
      return `t${idx}: medio=${Math.round((mid / n) * 100)}% fuera=${Math.round((out / n) * 100)}% mx=${(sx / n).toFixed(2)}`;
    };
    const accSummary = () => {
      if (!accFbo) return "sin acc";
      const w = Math.min(accW, 320);
      const h = Math.min(accH, 200);
      const px = new Float32Array(w * h * 4);
      g.bindFramebuffer(g.FRAMEBUFFER, accFbo[accSrc]);
      g.readBuffer(g.COLOR_ATTACHMENT0);
      g.readPixels(0, 0, w, h, g.RGBA, g.FLOAT, px);
      const accErr = g.getError();
      g.bindFramebuffer(g.FRAMEBUFFER, null);
      const COLS = 8;
      const ROWS = 4;
      const hist = new Array(COLS * ROWS).fill(0);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          if (px[(y * w + x) * 4 + 3] > 0.001) {
            // y de readPixels va de abajo arriba: se invierte para leerlo igual que la pantalla.
            hist[Math.floor(((h - 1 - y) / h) * ROWS) * COLS + Math.floor((x / w) * COLS)]++;
          }
        }
      }
      const per = (w * h) / (COLS * ROWS);
      return (
        "e" + accErr.toString(16) + ":" + hist.map((v) => String(Math.min(9, Math.round((v / per) * 9)))).join("")
      );
    };
    try {
      return `#${myId}/${instances} src=${src} ${summary(0)} ${summary(1)} acc=${accSummary()}`;
    } catch (err) {
      return "probe: " + String(err);
    }
  }

  return {
    grains: count,
    refreshTitle,
    diag: () =>
      `${lastErr || "ok"} · ${probe()} · ${diagMsg} · ${count} granos · ${gw}x${gh} · n${level} p${stride} · ${frameEma.toFixed(1)}ms · f${frames} · t${(performance.now() / 1000 - t0).toFixed(1)} · vis${visible ? 1 : 0} · err0x${gl.getError().toString(16)}`,
    replay() {
      if (destroyed) return;
      freeSim();
      ok = seedChecked();
      buildAcc();
      ripples.fill(0);
      t0 = performance.now() / 1000;
      last = t0;
      phase = "after";
      setPhase("title");
      running = true;
    },
    destroy() {
      destroyed = true;
      instances--;
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerleave", onLeave);
      host.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("webglcontextlost", onLost);
      freeSim();
      freeAcc();
      gl.deleteTexture(texPathB);
      gl.deleteTexture(texPathC);
      gl.deleteProgram(progSim);
      gl.deleteProgram(progPoints);
      gl.deleteProgram(progDecay);
      gl.deleteProgram(progComp);
      gl.deleteVertexArray(vao);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}

function clamp01(x: number) {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}
function smooth(x: number) {
  return x * x * (3 - 2 * x);
}
