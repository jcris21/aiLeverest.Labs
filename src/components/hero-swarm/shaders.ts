// Shaders GLSL ES 3.00 del hero "enjambre inteligente".
// Todo el espacio de simulación es normalizado: x,y en [0,1] sobre el canvas.
// Las distancias se corrigen por aspecto (uAspect = ancho/alto) para que las
// fuerzas sean isotrópicas.

/** Triángulo que cubre la pantalla, sin buffers. */
export const VS_QUAD = `#version 300 es
void main() {
  float x = float((gl_VertexID & 1) * 4 - 1);
  float y = float((gl_VertexID & 2) * 2 - 1);
  gl_Position = vec4(x, y, 0.0, 1.0);
}`;

const COMMON = `
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
vec2 hash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash12(i);
  float b = hash12(i + vec2(1.0, 0.0));
  float c = hash12(i + vec2(0.0, 1.0));
  float d = hash12(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
/** Curl 2D del potencial de ruido: da el movimiento de bandada. */
vec2 curl(vec2 p) {
  const float e = 0.09;
  float n1 = vnoise(p + vec2(0.0, e));
  float n2 = vnoise(p - vec2(0.0, e));
  float n3 = vnoise(p + vec2(e, 0.0));
  float n4 = vnoise(p - vec2(e, 0.0));
  return vec2(n1 - n2, -(n3 - n4)) / (2.0 * e);
}
`;

/**
 * Física por partícula. Escribe en dos adjuntos (MRT):
 *   outPos = (x, y, cercaníaNúcleo, 1)
 *   outVel = (vx, vy, calor, u)   u = parámetro sobre el camino [0,1)
 */
export const FS_SIM = `#version 300 es
precision highp float;
precision highp sampler2D;

uniform sampler2D uPos;
uniform sampler2D uVel;
uniform sampler2D uTitle;   // destino durante el preámbulo (titular)
uniform sampler2D uPathB;   // rutas del grafo "antes" (flow.ts), una por carril
uniform sampler2D uPathC;   // organización fusionada con núcleos de IA
uniform ivec2 uGrid;
uniform int uLutW;
uniform int uLanes;         // nº de carriles reales de uPathB/uPathC (antes
                            // fijo en 4 vía "id & 3" — con LANES=3 eso leía
                            // una fila fuera de la textura para 1 de cada 4
                            // partículas; ver engine.ts LANES/dataTexture).
uniform float uDt;
uniform float uTime;
uniform float uNoiseTime;   // reloj aparte para el ruido curl: nunca se congela
                            // (ver engine.ts) para que el enjambre no quede
                            // atrapado en un campo de ruido estático al pausar
                            // el tiempo de fase (debug ?seek&hold).
uniform float uDisperse;    // 0 = titular, 1 = diagrama
uniform float uApproach;    // 0 = bandada en espera (observe, §12), 1 = posada en el grafo
uniform vec2 uFlock;        // centro de la bandada en espera (lo mueve engine.ts)
uniform float uFusion;      // 0 = diagrama "antes" atascado, 1 = núcleo formado
uniform float uLiftOff;     // 0 = posado, 1 = elevado y a punto de desvanecerse
uniform float uAspect;
uniform vec2 uPointer;
uniform float uPointerAmt;
uniform float uSpeedBase;
uniform vec4 uRipples[4];   // xy centro, z instante, w fuerza

layout(location = 0) out vec4 outPos;
layout(location = 1) out vec4 outVel;

${COMMON}

/** Muestreo lineal manual de la LUT del camino (evita filtrado de float). */
vec4 lut(sampler2D tex, float u, int lane) {
  float fu = fract(u) * float(uLutW);
  int i0 = int(floor(fu)) % uLutW;
  int i1 = (i0 + 1) % uLutW;
  float f = fract(fu);
  return mix(texelFetch(tex, ivec2(i0, lane), 0), texelFetch(tex, ivec2(i1, lane), 0), f);
}

void main() {
  ivec2 ij = ivec2(gl_FragCoord.xy);
  int id = ij.y * uGrid.x + ij.x;
  int lane = id % uLanes;

  vec4 P = texelFetch(uPos, ij, 0);
  vec4 V = texelFetch(uVel, ij, 0);
  vec2 h = hash22(vec2(ij) + 0.5);
  float dt = uDt;

  // Avance sobre el camino. La velocidad local baja en los cuellos de botella,
  // así que las partículas se amontonan solas donde el flujo se atasca.
  float u = V.w;
  vec4 B = lut(uPathB, u, lane);
  vec4 C = lut(uPathC, u, lane);
  float spd = mix(B.z, C.z, uFusion);
  u = fract(u + dt * uSpeedBase * spd * (0.75 + 0.5 * h.x));

  vec2 jitter = (hash22(vec2(ij) + 7.13) - 0.5) * mix(0.009, 0.005, uFusion);
  vec2 pathTarget = mix(B.xy, C.xy, uFusion) + jitter;
  vec2 titleTarget = texelFetch(uTitle, ij, 0).xy;

  // Observación (§12.1 paso 3): el enjambre NO se posa todavía. Vuela como una
  // bandada compacta que gira sobre sí misma por la franja superior, fuera del
  // grafo, para que el workflow vivo se lea sin tapar. uApproach la trae al
  // grafo después (paso 4). Núcleo denso + halo, como la murmuración de referencia.
  vec2 hf = hash22(vec2(ij) + 3.71);
  float fr = 0.085 * pow(hf.x, 0.7) * (h.y < 0.78 ? 1.0 : 1.7);
  float fa = hf.y * 6.2831 + uNoiseTime * (0.45 + 0.5 * h.x);
  vec2 flockTarget = uFlock + vec2(cos(fa) * fr / uAspect, sin(fa) * fr * 0.55);
  vec2 target = mix(titleTarget, mix(flockTarget, pathTarget, uApproach), uDisperse);

  // Tramo oculto: el grano se teletransporta en vez de perseguir al objetivo,
  // así no cruza la escena en diagonal mientras vuelve a su área.
  // Solo con el enjambre ya posado: en la bandada (o en vuelo hacia el grafo)
  // teletransportar al camino lo haría aparecer sobre el diagrama antes de tiempo.
  float hidden = step(mix(B.w, C.w, uFusion), -0.995) * step(0.98, uApproach);
  P.xy = mix(P.xy, pathTarget, hidden);
  V.xy *= 1.0 - hidden;

  vec2 d = target - P.xy;
  // Resorte casi críticamente amortiguado: los granos se asientan sobre el
  // camino en vez de oscilar alrededor. Al elevarse (§11.0.1/§11.1 paso 4) el
  // resorte se afloja para que el grano deje de perseguir el camino.
  float k = mix(26.0, 55.0, uFusion) * mix(0.55, 1.0, uApproach) * (1.0 - 0.85 * uLiftOff);
  vec2 acc = d * k;
  acc -= V.xy * (1.8 * sqrt(max(k, 1.0)));

  // Bandada: ruido curl, fuerte mientras hay caos y casi nulo ya fusionado.
  // En la bandada en espera se refuerza un poco (vuelo orgánico, no rígido).
  vec2 q = vec2(P.x * uAspect, P.y) * 5.0 + vec2(uNoiseTime * 0.24, -uNoiseTime * 0.17);
  acc += curl(q) * mix(0.30, 0.05, uFusion) * mix(1.35, 1.0, uApproach) * (0.45 + h.y);

  // Puntero: repele de cerca.
  vec2 pd = (P.xy - uPointer) * vec2(uAspect, 1.0);
  float pr = length(pd) + 1e-5;
  acc += (pd / pr) * uPointerAmt * exp(-pr * pr / 0.012);

  // Clics: anillos que se expanden y encienden a su paso.
  float heat = V.z * exp(-dt * 2.4);
  for (int i = 0; i < 4; i++) {
    vec4 R = uRipples[i];
    if (R.w <= 0.0) { continue; }
    float age = uTime - R.z;
    if (age < 0.0 || age > 1.5) { continue; }
    vec2 rd = (P.xy - R.xy) * vec2(uAspect, 1.0);
    float rr = length(rd) + 1e-5;
    float ring = exp(-pow((rr - age * 0.58) / 0.05, 2.0)) * (1.0 - age / 1.5);
    acc += (rd / rr) * ring * R.w * 2.6;
    heat = max(heat, ring * 1.2);
  }

  // Se eleva y se retira: empuje hacia arriba + dispersión lateral leve, no un
  // simple fundido en el sitio (hero-swarm-v2-spec.md §11.1 paso 4).
  acc += vec2(0.0, -0.55) * uLiftOff;
  acc += (h - 0.5) * 0.6 * uLiftOff;

  V.xy += acc * dt;
  V.xy *= 0.992;
  float vm = length(V.xy);
  if (vm > 2.6) { V.xy *= 2.6 / vm; }
  P.xy += V.xy * dt;
  P.xy = clamp(P.xy, vec2(-0.4), vec2(1.4));

  outPos = vec4(P.xy, mix(B.w, C.w, uFusion), 1.0);
  outVel = vec4(V.xy, clamp(heat, 0.0, 1.5), u);
}`;

/** Dibuja cada grano como "chevron" orientado a su velocidad; acumula en un buffer HDR. */
export const VS_POINTS = `#version 300 es
precision highp float;
uniform sampler2D uPos;
uniform sampler2D uVel;
uniform ivec2 uGrid;
uniform int uStride;
uniform int uCount;
uniform float uPointSize;
uniform float uFusion;
uniform float uApproach; // 0 = bandada en espera (observe), 1 = posada en el grafo
uniform float uAspect;
uniform int uDebug;
out vec3 vCol;
out float vW;
out float vCore;
out vec2 vDir;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

void main() {
  int id = gl_VertexID * uStride;
  if (id >= uCount) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 0.0;
    vCol = vec3(0.0);
    vW = 0.0;
    vCore = 0.0;
    vDir = vec2(0.0, 1.0);
    return;
  }
  ivec2 ij = ivec2(id % uGrid.x, id / uGrid.x);
  vec4 P = texelFetch(uPos, ij, 0);
  vec4 V = texelFetch(uVel, ij, 0);

  vec2 pos = P.xy;
  if (uDebug == 1) { pos = vec2(0.25 + float(ij.x) / float(uGrid.x) * 0.5, 0.4); }
  gl_Position = vec4(pos.x * 2.0 - 1.0, 1.0 - pos.y * 2.0, 0.0, 1.0);

  float sp = length(V.xy * vec2(uAspect, 1.0));
  float stuck = 1.0 - smoothstep(0.015, 0.20, sp);

  vec3 ink  = vec3(0.102, 0.094, 0.094);   // #1A1818
  vec3 jam  = vec3(0.45, 0.28, 0.10);      // atasco: ámbar apagado
  vec3 lime = vec3(0.804, 0.945, 0.231);   // #CDF13B
  vec3 peri = vec3(0.357, 0.549, 1.0);     // #5B8CFF

  vec3 c = mix(ink, jam, stuck * (1.0 - uFusion) * 0.85 * uApproach);
  c = mix(c, lime, clamp(P.z, 0.0, 1.0) * uFusion);
  c = mix(c, peri, clamp(V.z, 0.0, 1.0));
  vCol = c;

  // Dos capas de densidad, como la murmuración de referencia: un núcleo casi
  // sólido (~72%) y un halo disperso (~28%) que nunca forma un borde duro.
  vCore = step(hash12(vec2(ij) + 11.7), 0.72);

  // Dirección de avance (corregida por aspecto) para orientar el chevron.
  vec2 dirRaw = V.xy * vec2(uAspect, 1.0);
  float dl = length(dirRaw);
  vDir = dl > 1e-4 ? dirRaw / dl : vec2(0.0, 1.0);

  // P.z negativo = tramo de retorno fuera de escena: el grano se apaga.
  float vis = 1.0 + min(P.z, 0.0);
  // En la bandada compacta cada grano pinta menos: se lee como murmuración
  // (núcleo + halo de puntos), no como una mancha saturada.
  // En la bandada solo se ve ~6% de los granos, a opacidad plena: se lee como
  // una murmuración de puntos nítidos, no como una mancha gris. El resto
  // aparece a medida que el enjambre baja a posarse sobre el grafo.
  float scout = step(hash12(vec2(ij) + 29.3), 0.06);
  vW = (0.5 + 0.5 * smoothstep(0.0, 0.45, sp)) * clamp(vis, 0.0, 1.0) * mix(scout, 1.0, smoothstep(0.0, 0.6, uApproach));
  float sizeHalo = uPointSize * (0.8 + sp * 1.1);
  float sizeCore = uPointSize * (0.55 + sp * 0.75);
  gl_PointSize = mix(sizeHalo, sizeCore, vCore);
}`;

export const FS_POINTS = `#version 300 es
precision mediump float;
in vec3 vCol;
in float vW;
in float vCore;
in vec2 vDir;
out vec4 frag;
void main() {
  vec2 d = gl_PointCoord - 0.5;
  // Marco local alineado con la velocidad: fwd = sentido de avance (la "nariz"
  // del chevron), side = perpendicular (el "ancho de ala").
  vec2 fwd = vDir;
  vec2 side = vec2(-fwd.y, fwd.x);
  vec2 r = vec2(dot(d, side), dot(d, fwd));

  // t=0 en la cola (ancha, blanda), t=1 en la nariz (angosta, nítida) — da la
  // lectura de un trazo tipo ave/cometa, no un punto redondo.
  float t = clamp(r.y + 0.5, 0.0, 1.0);
  float halfW = mix(mix(0.40, 0.10, t), mix(0.30, 0.07, t), vCore);
  float body = exp(-pow(r.x / max(halfW, 0.02), 2.0));
  float env = exp(-pow((r.y - 0.06) * mix(1.9, 2.3, vCore), 2.0));
  float a = body * env;

  float gain = mix(0.42, 0.9, vCore);
  frag = vec4(vCol * a * vW * gain, a * vW * gain);
}`;

/** Desvanece el acumulador: produce las estelas. */
export const FS_DECAY = `#version 300 es
precision mediump float;
uniform sampler2D uSrc;
uniform vec2 uInvSize;
uniform float uDecay;
out vec4 frag;
void main() {
  frag = texture(uSrc, gl_FragCoord.xy * uInvSize) * uDecay;
}`;

/** Composición final: la densidad de granos "entinta" el papel crema. */
export const FS_COMP = `#version 300 es
precision mediump float;
uniform sampler2D uAccum;
uniform vec2 uInvSize;
uniform vec3 uPaper;
uniform float uGain;
uniform float uFade; // 1 = enjambre visible, 0 = ya retirado del todo (§11.0.1)
out vec4 frag;
void main() {
  vec2 uv = gl_FragCoord.xy * uInvSize;
  vec4 a = texture(uAccum, uv);
  float dns = a.a;
  vec3 ink = a.rgb / max(dns, 1e-4);
  float k = 1.0 - exp(-dns * uGain);
  vec3 col = mix(uPaper, ink, clamp(k, 0.0, 1.0));
  vec2 c = uv - 0.5;
  col *= 1.0 - 0.16 * dot(c, c);
  col = mix(uPaper, col, uFade);
  float dth = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
  col += (dth - 0.5) / 255.0;
  frag = vec4(col, 1.0);
}`;
