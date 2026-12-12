# Hero Swarm v2 — spec funcional y técnica

Estado: **propuesta con decisiones ya tomadas por cris, pendiente de aprobación final
del documento completo.** No se ha tocado código de `src/components/hero-swarm/`
todavía. Este documento recoge el feedback de cris del 2026-12-12 sobre el hero WebGL
actual (merged a `main`, visible en `/`, `/hero-lab` y `/maqueta`), las dos decisiones
de arquitectura que cris ya resolvió, y un requisito nuevo (gobernanza de IA / pulsos
de red neuronal). La §6 (tabla de etapas) es el resumen ejecutable del diseño completo.

**Decisiones de cris (2026-12-12, segunda ronda):**
1. Un patrón de embotellado **distinto por cada área** — "para agregar dramatismo y
   diversidad" (no un patrón único reutilizado).
2. **Sí hay un núcleo propio en cada área**, y además **una capa superior de IA que
   las conecta y gobierna** (no una fusión que las mezcla en un tronco común).
3. Nuevo requisito: **las partículas, también a nivel de enjambre, deben tener
   referencia visual a ser gobernadas por IA — pulsos de red neuronal.**

## 0. Por qué este documento

Feedback textual de cris:

> "evita el efecto de mancha sombreada en toda la pantalla, en cambio inicia el enjambre
> emergiendo de las letras titulo hero, el movimiento enjambre parece mas una mancha que
> un movimiento de particulas orquestadas milimetricamente, revisa el movimiento
> volumetrico en este referente [...], crea un file.md para especificar funcional y
> tecnicamente end to end. ejemplo debe dejar tiempo 5 segundos a mostrar diagrama flujo
> en svg sobre embotellado dentro de cada areas negocio antes, terminado tiempo que se
> pose el enjambre en cada area, ahora no mismo no se divide los organigramas en
> diagramas embotellados. y cuando se integra parece una mancha amorfa, no hay una
> reorganizacion dentro de cada area, de manera que se visualiza en el nucleo de cada
> area un IA nuclear."

Cuatro problemas distintos, cada uno con su propia causa técnica en el código actual.

## 1. Diagnóstico del estado actual

Código de referencia: `src/components/hero-swarm/{engine,layout,shaders}.ts`.

**1.1 Por qué se ve como "mancha" (efecto de stain, no partículas discretas)**

`shaders.ts`:
- `FS_POINTS` dibuja cada grano como un sprite con caída gaussiana amplia
  (`exp(-dot(d,d) * 9.0)`), sin borde definido.
- El resultado se acumula en un buffer HDR (`FS_DECAY`, con `uDecay` como factor de
  desvanecimiento por frame) que deja estelas largas.
- `FS_COMP` convierte densidad acumulada en tinta sobre el papel crema
  (`1.0 - exp(-dns * uGain)`), lo que satura rápido: en cuanto varios granos se solapan,
  la imagen deja de leerse como "muchos puntos" y pasa a leerse como "una zona sombreada".
- Esto es intencional como técnica (ink-wash/HDR trails), pero con el `uPointSize`,
  `uDecay` y `uGain` actuales el umbral de saturación se alcanza demasiado pronto,
  sobre todo en la fase de fusión donde los granos convergen en poco espacio
  (3 núcleos compartidos, `CORES` en `layout.ts`).

**1.2 Por qué la aparición del titular no se lee bien**

`engine.ts` → `titleTargets()` ya usa `titlePoints()` (de `layout.ts`) para que los
granos formen el texto del titular durante `T.titleHold` (1.2 s) antes de dispersarse
(`T.disperse`, 1.0 s). La lógica de emergencia-desde-el-texto **ya existe**. El problema
no es la ausencia del efecto sino que, con el mismo point size/decay saturado de §1.1,
el texto se lee como un bloque difuso en vez de como granos que claramente dibujan letras.

**1.3 Por qué no hay diagramas de embotellado por área con pausa de 5 s**

`layout.ts` → `tangledPath()` genera, por área, una curva cerrada tipo "bowtie" (lazo
anudado) como metáfora visual de atasco — es una única forma orgánica por área, no un
diagrama de flujo (nodos + conexiones + cuellos de botella marcados). `engine.ts` no
tiene ninguna fase de "pausa y mostrar diagrama estático": pasa de `title` a `areas` a
`unified` solo por tiempo transcurrido (`T.titleHold + T.disperse`, luego `T.fusionAt`),
sin un estado dedicado donde el swarm se detenga 5 s sobre una forma reconocible de
diagrama-de-flujo por área.

**1.4 Por qué la fusión se ve como "mancha amorfa" sin reorganización por área**

`layout.ts` → `lanePath()` construye, para el estado "flow", un único recorrido
compartido: las 4 áreas confluyen en un **tronco común** que pasa por **3 núcleos
compartidos** (`CORES`). No hay una fase intermedia donde cada área se reorganice
*dentro de sí misma* alrededor de un núcleo propio — los granos de las 4 áreas se
mezclan directamente en el tronco central, lo que explica por qué se percibe como una
mezcla homogénea en vez de 4 reorganizaciones visibles que luego convergen.

## 2. Sobre el referente (artifact `BLX9wxeep6jEmkUswL3qFv`, "Swarm (Copy)")

El HTML del artifact es casi todo fuentes variables en base64 y no fue posible leer su
JS desde ahí. Cris compartió después una grabación (`T1.mp4`) del referente funcionando
— no puedo reproducir audio/video, pero extraje 31 fotogramas (1/seg, vía `ffmpeg` ya
instalado en esta sesión) y los analicé como imágenes fijas. Es una murmuración de
estorninos interactiva ("At dusk the whole page takes off" / "Keep typing" / botón
"LAND") sobre un fondo degradado dusk con juncos en silueta y luna. Aviso: solo vi esos
31 fotogramas, no el movimiento real entre ellos — las conclusiones sobre densidad y
forma son de las imágenes; las de movimiento son inferencia razonable, no observación
directa.

Lo que sí se puede leer de los fotogramas, y que explica por qué **ese** swarm no se
ve como mancha y el actual sí:

1. **Cada partícula es un trazo pequeño con forma de ave (chevron), no un punto
   redondo.** Da textura orgánica incluso donde se superponen muchas.
2. **Densidad en dos capas, no uniforme.** Hay un núcleo donde la superposición es tan
   alta que se lee casi opaco/sólido, y alrededor una periferia dispersa de puntos
   sueltos que se desvanecen gradualmente hacia el fondo — nunca un borde duro ni una
   mancha de densidad pareja. Esta combinación (núcleo sólido + halo disperso con
   ruido) es la que de verdad lee como "volumen", no un gradiente de opacidad uniforme.
3. **Formas con hueco, no solo rellenas.** Varios fotogramas muestran anillos y arcos
   con el centro vacío (p. ej. fotograma en forma de arco tipo "n", y otro en forma de
   "2"/espiral con un hueco claro en el medio) — el espacio vacío interior es lo que da
   sensación de volumen 3D, más que la silueta exterior.
4. **Las letras se resuelven con núcleo legible + halo de ruido alrededor**, no como
   tipografía nítida: el centro de cada trazo de letra es denso y reconocible, pero el
   contorno se deshace en puntos sueltos — igual que el resto de las formas.
5. **El fondo atmosférico (degradado dusk, juncos en silueta, luna) ayuda a que el
   swarm se lea como una masa de objetos reales en el espacio**, no como un shader
   abstracto sobre fondo plano.

Esto se traduce directamente a cambios concretos en shaders.ts/layout.ts — ver §3.

## 3. Rediseño propuesto — partícula y "mancha"

Cambios en `shaders.ts` / `engine.ts`, sin tocar la arquitectura de fases:

1. **Grano con forma de "chevron" orientado a la velocidad, no punto redondo.** En
   `VS_POINTS`/`FS_POINTS`, en vez de un sprite circular gaussiano, dibujar un trazo
   pequeño y alargado (2-3 px) orientado en la dirección de `V.xy` — puede lograrse con
   un `gl_PointCoord` remapeado a una forma de flecha/chevron en el fragment shader, o
   con un quad orientado si se migra de `gl.POINTS` a instancing. Esto es lo que más
   cambia la lectura de "mancha" a "partículas": referente §2.1.
2. **Densidad en dos capas (núcleo sólido + halo disperso), no un solo gradiente.**
   Separar la población de granos en dos grupos con comportamiento de render distinto:
   - *núcleo* (p. ej. 70% de los granos activos cerca del centro de masa local): punto
     pequeño, caída dura, `uGain` alto → se ve casi sólido donde se superponen.
   - *halo* (el resto, en el borde de cada forma): punto ligeramente más grande, caída
     más suave, `uGain` más bajo, con algo de jitter extra en su posición objetivo →
     se lee como puntos sueltos dispersándose, nunca como borde duro.
   Esto reemplaza el ajuste genérico de "bajar el gain" por la estructura real
   observada en el referente (§2.2).
3. **Formas con hueco en `layout.ts`.** `tangledPath()`/`lanePath()` deberían producir,
   donde tenga sentido narrativamente, trayectorias en anillo/arco con el centro vacío
   (los granos recorren el borde de la forma, no su interior) en vez de rellenar un
   área sólida — es lo que da la lectura de volumen en el referente (§2.3), más que
   cualquier ajuste de shader por sí solo.
4. **Menos estela / decaimiento (`uDecay`) más corto**, para que el rastro sea breve y
   direccional, consistente con que cada grano se mueve como ave individual y no dejando
   nube acumulada.
5. **Emergencia del titular con el mismo tratamiento núcleo+halo de (2).** El titular ya
   usa `titlePoints()` → el texto se vuelve legible porque el núcleo de cada trazo de
   letra es denso, mientras el halo disperso alrededor (igual que en el referente, §2.4)
   da la sensación orgánica sin perder legibilidad.

Ninguno de estos cambios afecta la arquitectura de fases (`title` → `areas` → `unified`)
ni requiere decisión de cris — son ajustes de shader. Se pueden implementar y mostrar
antes de tocar §4/§5.

## 4. Diagramas de embotellado — un patrón distinto por área (decidido)

Objetivo: durante la fase `bottleneck`, el swarm se posa sobre un diagrama de flujo (no
una mancha orgánica), **distinto para cada una de las 4 áreas** —cris lo pidió así para
dar dramatismo y diversidad— y se mantiene **5 segundos** mostrando el cuello de botella
antes de pasar a la reorganización por núcleo (§5).

Propuesta de los 4 patrones (cada uno cuenta su propio problema de negocio; mismo
tratamiento de render núcleo+halo de §3, pero geometría distinta en `layout.ts`):

| Área | Patrón de cuello de botella | Lectura visual |
|---|---|---|
| Ventas | Embudo que se angosta | Muchos granos entrando ancho, comprimiéndose hacia un cuello cada vez más fino — se "atascan" antes de salir |
| Operaciones | Cruce que se bloquea | Dos o más corrientes de granos que se cruzan y chocan en un punto central, generando un nudo que no fluye |
| Finanzas | Cola serial | Una fila única de granos esperando en serie, con el frente de la cola detenido y el resto acumulándose detrás |
| Atención al cliente | Rueda que se satura | Granos entrando desde varios puntos hacia un anillo central que gira cada vez más lento hasta casi detenerse |

Implementación: `layout.ts` reemplaza `tangledPath()` por 4 funciones (o una función
parametrizada por `area.id`) que generan estas 4 geometrías como curvas cerradas —
mismo mecanismo de `closedSpline()` ya existente, geometría distinta por área. Los
granos deben verse *detenidos* (velocidad ≈ 0, jitter mínimo) durante los 5 s para que
se lea como diagrama estático, no como flujo continuo.

**4.1 Aclaración importante: esto NO es todavía un SVG real (gap detectado 2026-12-12)**

El pedido original de cris fue explícito: *"mostrar diagrama flujo en SVG sobre
embotellado dentro de cada áreas negocio"*. Lo descrito arriba son 4 **geometrías que
siguen los granos del enjambre** (coordenadas en `layout.ts`, renderizadas por el mismo
sistema de partículas WebGL) — se *parecen* a un diagrama de flujo, pero no son
elementos `<svg>` reales (sin nodos, conectores ni etiquetas como estructura propia).
Es una aproximación visual, no un diagrama SVG literal.

**Propuesta para cumplir el pedido literal:** superponer un `<svg>` real (React, fuera
del canvas WebGL) durante la fase `bottleneck`, con:
- **Nodos** (círculos) en los puntos clave de cada patrón de §4 (entrada(s), punto de
  atasco, salida) — posicionados con las mismas coordenadas normalizadas que usa
  `layout.ts` para que coincidan exactamente con donde se posan los granos.
- **Conectores** (`<path>`, líneas con una leve curva) entre esos nodos, trazando la
  forma del diagrama (embudo / cruce / cola / rueda) — mismo trazo que sigue el
  enjambre, pero como línea SVG nítida y permanente, no aproximada por partículas.
- El `<svg>` se desvanece (`opacity` 0→1) al entrar a `bottleneck` y se desvanece de
  vuelta (1→0) al pasar a `core-formation`, sincronizado con `T.bottleneckHold`.
- El enjambre (WebGL) se sigue posando sobre esas mismas coordenadas por encima del
  SVG — el resultado es un diagrama de líneas nítido con el enjambre "atascado" sobre
  él, que es más fiel al pedido original que solo partículas aproximando una forma.
- Etiquetas de texto (nombre del cuello de botella) son opcionales y quedan fuera de
  alcance de este documento (ver §8) — se pueden agregar después con contenido real.

Esto no cambia la tabla de §6 en su timing, solo añade una capa `<svg>` (fuera del
canvas) sincronizada con la fase `bottleneck`.

## 5. Núcleo propio por área + capa de gobernanza de IA (decidido)

**Lo que existía antes (v1, merged a `main`):** `CORES` define 3 núcleos compartidos
sobre un tronco único; las 4 áreas convergían en el mismo recorrido (`lanePath()`),
mezclándose en una sola masa.

**Decisión de cris:** cada una de las 4 áreas tiene su **propio núcleo de IA**
(`AREA_CORES`, 4 núcleos — uno por área, no 3 compartidos), y por encima de los 4
existe **una capa superior de IA que las conecta y gobierna**, sin fusionarlas en una
sola masa. Los 4 núcleos mantienen su identidad individual (forma en anillo/arco
hueco, §3.3) en todo momento; lo que los une es la capa de gobernanza de §5.1, no una
mezcla física de los granos.

**5.1 Capa de gobernanza — pulsos de red neuronal**

Requisito nuevo de cris: tanto el enjambre como la capa de gobernanza deben tener
referencia visual explícita a estar "gobernados por IA" mediante **pulsos de red
neuronal** — líneas finas tipo grafo con pulsos de luz viajando por ellas, no granos.

Dos niveles de este motivo:

1. **A nivel de enjambre** (dentro de cada núcleo de área): líneas finas y tenues que
   conectan ocasionalmente granos cercanos dentro del mismo núcleo, con un pulso breve
   de luz que viaja por la línea y se apaga — sensación de que el movimiento de los
   granos responde a señales, no a física libre. Esto refuerza la lectura de
   "orquestado milimétricamente" que pidió cris desde el primer feedback, y es
   coherente con que el núcleo ya se ve casi sólido (§3.2): las líneas se dibujan por
   encima, con blending aditivo, para no competir con la densidad del núcleo.
2. **A nivel de gobernanza** (entre los 4 núcleos de área, fase final): líneas
   permanentes y más visibles que conectan los 4 `AREA_CORES` entre sí formando un
   grafo (no necesariamente todos-con-todos; puede ser un ciclo o una estrella con un
   punto de convergencia virtual), con pulsos de luz viajando a intervalos regulares
   de un núcleo a otro — esta es la "capa superior que las conecta y gobierna" que
   pidió cris. Los núcleos de área no se mueven entre sí ni se mezclan; solo las
   líneas y pulsos comunican que están gobernados desde un nivel superior.

Paleta sugerida (consistente con la marca, ver memoria del proyecto): pulsos en
periwinkle `#5B8CFF` (ya usado como color de "foco/estado activo" en la marca) sobre
el núcleo en lime `#CDF13B`; líneas en reposo muy tenues (bajo alpha), el pulso las
ilumina brevemente al pasar.

Implementación técnica: nuevo render pass ligero (líneas con `gl.LINES` o
`gl.LINE_STRIP`, position attribute tomado de `AREA_CORES`/posiciones de grano
muestreadas, con un uniform de tiempo para animar la posición del pulso a lo largo de
cada línea vía `fract(t - distanciaALoLargoDeLaLinea)`), compuesto sobre el framebuffer
de partículas antes de `FS_COMP`. No reemplaza el sistema GPGPU de partículas, es una
capa adicional.

## 6. Tabla de etapas de la animación — funcional + specs técnicos

Resumen ejecutable del diseño completo. `T.*` son las nuevas constantes de timing en
`engine.ts` (reemplazan las `T.titleHold/disperse/fusionAt/fusion` actuales).

| # | Etapa (`Phase`) | Qué ve el usuario (funcional) | Duración | Geometría / `layout.ts` | Render / `shaders.ts` | Notas |
|---|---|---|---|---|---|---|
| 1 | `title` | El enjambre emerge y dibuja las letras del titular hero | `T.titleHold` ≈ 1.2s | `titlePoints()` (ya existe) | núcleo+halo (§3.1-§3.2), chevron orientado a velocidad (§3.1) | Sin cambio de lógica, solo de render |
| 2 | `disperse` | Los granos se dispersan del titular hacia las 4 áreas de negocio | `T.disperse` ≈ 1.0s | interpolación hacia `AREA_CENTERS` (ya existe) | igual que (1) | Sin cambio de lógica |
| 3 | `bottleneck` (nueva) | Cada área muestra su propio diagrama de cuello de botella (SVG real con nodos+conectores, §4.1) con el enjambre posado encima, detenido 5s | `T.bottleneckHold` = 5.0s (fijo) | 4 geometrías distintas por área (§4) en vez de `tangledPath()`, + capa `<svg>` sincronizada (§4.1) | núcleo+halo sobre el SVG, forma con hueco donde aplique, velocidad ≈ 0 | Reemplaza el actual paso directo de `areas` a `unified`; el SVG resuelve el pedido original de "diagrama en SVG" |
| 4 | `core-formation` (nueva) | Dentro de cada área, los granos se reorganizan alrededor de su propio núcleo de IA (anillo/arco hueco); aparecen pulsos de red neuronal locales | ≈ 1.5-2.0s | nuevo `areaCorePath()` por área, hacia `AREA_CORES[i]` (4 núcleos, no 3 compartidos) | núcleo sólido + halo disperso (§3.2), líneas+pulsos locales (§5.1.1) | Los 4 núcleos no se mezclan entre sí en ningún momento |
| 5 | `governance` (nueva, reemplaza `unified`) | Los 4 núcleos de área quedan fijos con su identidad propia, conectados por una capa de líneas con pulsos de luz viajando entre ellos — estado final / loop suave | estado estable (loop) | `AREA_CORES` fijos; grafo de conexión entre los 4 (ciclo o estrella) | líneas+pulsos de gobernanza (§5.1.2), paleta periwinkle sobre núcleo lime | Reemplaza la fusión en tronco común de v1; no hay mezcla física de granos entre áreas |

## 7. Plan de implementación

1. Shader/partícula: chevron + núcleo/halo (§3.1-§3.2) — sin dependencias de las
   decisiones de §4/§5, se puede hacer primero y mostrar a cris.
2. `layout.ts`: 4 geometrías de embotellado por área (§4).
3. `engine.ts`: nuevas fases `bottleneck` (hold 5s) y `core-formation`.
4. `layout.ts`: `AREA_CORES` (4, no 3) y `areaCorePath()` por área (§5).
5. Nuevo render pass de líneas+pulsos de red neuronal, dos niveles: local (dentro de
   cada núcleo) y de gobernanza (entre los 4 núcleos) — §5.1.
6. Fase `governance` como estado final/loop, reemplazando `unified`.
7. Integración y ajuste fino de timing (`T` en `engine.ts`).
8. Captura en `/hero-lab` (rama separada, sin tocar `/` hasta aprobación — mismo
   criterio ya usado en la primera versión del hero swarm).

## 8. Fuera de alcance de este documento

- Versión móvil (el layout stacked bajo el texto ya existente se revisa después de
  aprobar la versión desktop).
- Contenido real de cada cuello de botella (textos, métricas) — se define en el mockup
  de cada sección, no en el hero.

## 9. Upgrades premium — ronda 3 (feedback de cris sobre el preview de PR #4)

**Estado: PENDIENTE DE APROBACIÓN. No tocar código hasta que cris confirme esta
sección.** La §4.1/§5.1 ya se implementaron (PR #4, rama `feat/hero-swarm-v2`,
preview en Vercel) pero el acabado visual no pasó la revisión de cris:

> "los diagramas de cada area esta horribles, dije diagrama de flujos svg, la fusion
> final parece un horrible juego de pinpong, porfavor debe ser acabado premium,
> especificar a detalle los upgrades en el doc."

Dos problemas distintos, cada uno con causa concreta en `HeroSwarm.tsx` (la
implementación actual de PR #4):

**9.1 Por qué los diagramas de embotellado se ven "horribles"**

`BottleneckGlyph` en `HeroSwarm.tsx` dibuja los 4 patrones de §4 con primitivas SVG
desnudas: círculos rellenos (`<circle fill={stroke}>`) de un solo color sólido (ink),
unidos por una única línea recta/polilínea fina (`strokeWidth 0.32`), sin relleno de
fondo, sin tipografía, sin dirección de flujo marcada y sin ningún tratamiento que lo
vincule a la identidad visual de la marca (neo-brutalista: borde 2px `#111` + sombra
dura desplazada, ya usado en los CTA y en el chip "núcleos de IA operando"). El
resultado es un diagrama de nodos de programador ("dots and lines"), no un diagrama de
producto con acabado premium.

**Upgrade específico (reemplaza `BottleneckGlyph` por completo):**

1. **Nodos como chips de marca, no círculos planos.** Cada nodo es una cápsula/círculo
   con el mismo tratamiento que el resto del hero: relleno `#FFF6E6` (papel) para nodos
   normales, relleno `#CDF13B` (lime) para el nodo de cuello de botella (el que se
   atasca), borde `2px #111111`, sombra dura desplazada `2px 2px 0 #111111` (más sutil
   que la del CTA por el tamaño, pero mismo lenguaje). Radio ligeramente mayor que el
   actual (1.6-2.2 unidades de viewBox en vez de 0.6-1.15) para que se lean como objetos,
   no como puntos.
2. **Conectores con dirección y adelgazamiento real, no una polilínea fina uniforme.**
   Usar `<path>` con curvas (`Q`/`C`, no solo `L`) y un `<marker>` de flecha en el
   extremo que apunta hacia el cuello de botella; el grosor del trazo se interpola de
   más grueso (entrada) a más fino (cuello) usando 2-3 segmentos de distinto
   `strokeWidth` en vez de un solo path de grosor constante — refuerza visualmente "se
   angosta/se bloquea" en vez de solo sugerirlo con la posición de los nodos.
3. **Un glifo simple (no emoji) en el nodo de cuello de botella** que varíe por área y
   dé lectura inmediata del problema de negocio, trazado como path SVG propio (mismo
   grosor de línea que el resto del diagrama, sin relleno):
   - Ventas (embudo): un pequeño triángulo invertido dentro del nodo.
   - Operaciones (cruce): una "X" fina dentro del nodo.
   - Finanzas (cola): tres líneas horizontales cortas apiladas (ícono de "lista/cola").
   - Atención (rueda): un arco incompleto (3/4 de círculo) dentro del nodo.
4. **Etiqueta corta en JetBrains Mono** bajo el nodo de cuello de botella (p. ej.
   "cuello de botella", en minúsculas, `fontSize` ≈9-10, `letterSpacing` 0.08em, color
   `MUTED` #6B675F) — texto genérico de diagnóstico, no copy de producto (sigue fuera
   de alcance el copy real, §8).
5. **Fondo de tarjeta sutil detrás de cada diagrama**: un rectángulo redondeado muy
   tenue (`fill: rgba(255,255,255,.35)`, sin borde, `rx` grande) del tamaño del
   bounding box del diagrama, para que no flote directamente sobre la textura de
   granos — separa visualmente "diagrama de producto" de "efecto de partículas detrás".
6. El enjambre WebGL se sigue posando exactamente igual, por encima de este SVG
   mejorado (sin cambios en `layout.ts` ni en los shaders para esta sección).

**9.2 Por qué la fusión final se ve como "un juego de pinpong"**

`GovernanceLayer` conecta los 4 `AREA_CORES` con **líneas rectas lisas** que, como
`GOVERNANCE_EDGES` forma el perímetro de un rectángulo 2x2, literalmente dibuja un
rectángulo periwinkle — y el pulso es un `<circle>` sólido de un solo color viajando
en línea recta de una esquina a otra. Un rectángulo con una pelota sólida rebotando en
sus lados *es*, literalmente, una mesa de pinpong. Además cada núcleo (`AREA_CORES`)
se renderiza en el canvas WebGL como una nube de partículas lime sin ningún elemento
que lo identifique como "núcleo de IA" más allá del color — se lee como una mancha
verde, no como un objeto con entidad propia.

**Upgrade específico:**

1. **Líneas de gobernanza curvas, no un rectángulo literal.** Cada arista de
   `GOVERNANCE_EDGES` se dibuja como una curva cuadrática (`Q`) con el punto de control
   desplazado perpendicularmente al segmento recto (≈8-12% de la longitud de la
   arista, alternando el lado — hacia afuera del cuadrado — para que el conjunto se lea
   como una red orgánica, nunca como un polígono cerrado reconocible).
2. **El pulso deja estela de luz (comet), no es una bola sólida.** En vez de un único
   `<circle>` animado con `animateMotion`, renderizar 4-5 círculos superpuestos de
   radio y opacidad decrecientes detrás de la posición actual del pulso (o un
   `<linearGradient>` a lo largo de un segmento corto del `path` que se desplaza), para
   que se vea como una partícula de luz viajando con desvanecimiento, no un objeto
   sólido rebotando.
3. **Glow real vía filtro SVG**, no solo color plano: envolver la capa de gobernanza
   (línea + pulso) en un `<filter>` con `feGaussianBlur` (`stdDeviation` ≈0.6-0.8)
   duplicado detrás de la versión nítida (técnica glow-por-duplicado: una copia
   desenfocada y más ancha debajo, la copia nítida encima) — es lo que da sensación de
   "energía/señal" en vez de "línea vectorial plana".
4. **Cada núcleo de área necesita una marca de identidad propia**, no solo ser una nube
   de partículas lime. Añadir, en el mismo overlay SVG (sincronizado con fases `core` y
   `governance`), un pequeño glifo "núcleo de IA" centrado en cada `AREA_CORES[i]`:
   un anillo delgado doble (dos círculos concéntricos finos, sin relleno, en
   `#111111` con opacidad baja) más un glow lime detrás (mismo filtro de (3)) — dando
   la lectura de "objeto con entidad" en vez de "mancha de color de fondo".
5. **Pulsos locales (`LocalPulse`) con el mismo tratamiento de glow/estela de (2)/(3)**,
   no solo opacidad reducida — hoy usan el mismo `<circle>` sólido que el pulso de
   gobernanza y heredan el mismo problema a menor escala.

**9.3 Alcance de esta ronda**

Solo afecta `HeroSwarm.tsx` (la capa SVG de overlay): `BottleneckGlyph`,
`LocalPulse`, `GovernanceLayer`. No requiere cambios en `layout.ts`, `shaders.ts` ni
`engine.ts` — las coordenadas, fases y timing ya aprobados en §4-§6 no cambian, solo el
tratamiento visual de los elementos que se dibujan sobre ellas.

**9.4 Plan de implementación (bloqueado hasta aprobación de cris)**

1. Reescribir `BottleneckGlyph` con nodos-chip + conectores con flecha/adelgazamiento +
   glifo de diagnóstico + etiqueta mono + tarjeta de fondo (§9.1).
2. Añadir filtro SVG de glow reutilizable (`<filter id="aiGlow">`) y aplicarlo a
   `LocalPulse` y `GovernanceLayer`.
3. Cambiar `GovernanceLayer` a curvas cuadráticas + pulso con estela (§9.2.1-9.2.2).
4. Añadir el glifo de "núcleo de IA" (anillo doble + glow) en cada `AREA_CORES[i]`,
   visible en fases `core` y `governance` (§9.2.4).
5. Capturas en `/hero-lab` (mismas rutas de prueba `?debug=1&seek=…&hold=1` de §7.8) y
   enlace al preview de Vercel del PR para que cris lo revise con GPU real antes de
   pensar en reemplazar el hero de `/`.

## 10. Contraste concreto antes/después (requisito nuevo, pendiente de aprobación)

**Estado: PENDIENTE DE APROBACIÓN**, igual que §9 — no tocar código hasta que cris
confirme esta sección. Feedback de cris sobre esta misma ronda:

> "referencia s demasiado abstractas, visualiza en concreto la ganancia en velocidad,
> agilidad y capacidad del previos vs post organizacion con nucleos de ia en sus
> inciales procesos."

Hoy el hero solo comunica el cambio de estado "antes/después" con geometría y color
(embotellado detenido vs. núcleo+gobernanza activos) — no hay ningún dato o cifra que
cuantifique la ganancia. Cris pide que esa ganancia (velocidad, agilidad, capacidad) se
vea en concreto, por área, en el momento en que cada una pasa de su proceso inicial
embotellado a operar con su núcleo de IA.

**10.1 Propuesta de diseño**

Un chip de métrica por área (mismo lenguaje visual que los nodos de §9.1: papel/lime,
borde 2px, sombra dura), anclado cerca de `AREA_CENTERS[i]`, con dos estados:

- **Durante `bottleneck`** (5 s fijos, §6 fila 3): chip en tono apagado/muted (sin
  relleno lime, borde más tenue) mostrando el valor "antes" de una sola métrica
  representativa por área — p. ej. un tiempo o volumen típico del proceso embotellado
  de esa área (Ventas: tiempo de respuesta a un lead; Operaciones: tiempo de
  resolución de un cruce/bloqueo; Finanzas: tiempo de una conciliación en cola;
  Atención: tickets atendidos por hora antes de saturarse). Valores ilustrativos,
  explícitamente marcados como placeholder (ver §10.3).
- **Al entrar a `core`/`governance`** (§6 filas 4-5): el chip transiciona (color →
  lime, borde nítido) y el valor cambia a la cifra "después", con una pequeña
  animación de conteo (`number` interpolado, ≈0.6-0.8s) del valor antes → después, más
  un indicador de multiplicador (p. ej. "×4" en periwinkle) al lado — la ganancia debe
  leerse como número concreto, no solo como "ahora se ve más ordenado".
- Las 3 dimensions que pidió cris (velocidad, agilidad, capacidad) no caben las tres a
  la vez en un chip pequeño por área sin saturar el hero visualmente: se propone **una
  métrica primaria distinta por área** (de la lista de arriba, cada una ya implica
  velocidad o capacidad) y, en el estado final (`governance`), una fila compacta de 3
  cifras agregadas (velocidad/agilidad/capacidad a nivel organización, no por área) en
  la zona donde ya viven las métricas actuales del hero (15+, 120k, 4 sem) — evita
  duplicar estructura y aprovecha un patrón que cris ya aprobó.

**10.2 Qué NO se propone (para no sobrecargar el hero)**

- No se añade una métrica por cada una de las 3 dimensiones × 4 áreas (12 cifras) — es
  demasiado ruido visual para un hero; se concentra en 1 métrica concreta por área +
  3 cifras agregadas al final.
- No se anima un gráfico/chart completo (barras, líneas) — son chips de texto con
  transición de color y conteo numérico, consistente con el resto del hero (tipografía
  Fraunces/JetBrains Mono, sin gráficos adicionales).

**10.3 Valores: placeholder explícito, no dato real**

Igual que el resto del hero (§8), los valores numéricos de "antes/después" son
ilustrativos hasta que cris los confirme o los reemplace por datos reales de un caso.
Esta sección no define las cifras finales, solo el mecanismo de visualización
(antes muted + después lime con conteo y multiplicador). Cris puede aportar las cifras
reales por área, o aprobar valores de ejemplo razonables para el preview.

**10.4 Plan de implementación (bloqueado hasta aprobación, se suma al plan de §9.4)**

1. Chip de métrica por área en `HeroSwarm.tsx`, con los dos estados (muted/bottleneck,
   lime+conteo/core-governance), posicionado junto a cada `AREA_CENTERS[i]`.
2. Fila de 3 cifras agregadas (velocidad/agilidad/capacidad) en la zona de métricas del
   hero, visibles solo en fase `governance` (o siempre, con el valor "después" fijo —
   a decidir con cris si prefiere que conviva con las 3 métricas actuales o las
   reemplace momentáneamente durante la demo del hero).
3. Confirmar con cris las 4 métricas por área + las 3 agregadas (texto y valores) antes
   de implementar, o aprobar placeholders ilustrativos para el preview.
