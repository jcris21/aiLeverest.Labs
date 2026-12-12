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
