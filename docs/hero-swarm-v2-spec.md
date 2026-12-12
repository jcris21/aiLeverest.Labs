# Hero Swarm v2 — spec funcional y técnica

Estado: **propuesta, pendiente de aprobación de cris.** No se ha tocado código de
`src/components/hero-swarm/` todavía. Este documento recoge el feedback de cris del
2026-12-12 sobre el hero WebGL actual (merged a `main`, visible en `/`, `/hero-lab` y
`/maqueta`) y propone un rediseño. Dos secciones (§4 y §5) necesitan una decisión de
cris antes de implementar.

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

## 4. Diagramas de embotellado por área (necesita decisión de cris)

Objetivo: durante la fase `areas`, el swarm se posa sobre un diagrama de flujo (no una
mancha orgánica) distinto por cada una de las 4 áreas, se mantiene **5 segundos**
mostrando el cuello de botella, y luego pasa a la fase de fusión.

Propuesta de implementación:

1. **Nueva fase explícita `bottleneck`** entre `areas` y `unified` en `engine.ts`
   (`type Phase = "title" | "areas" | "bottleneck" | "unified"`), con duración fija
   `T.bottleneckHold = 5.0`.
2. **Reemplazar `tangledPath()` por 4 diagramas de flujo distintos**, uno por área, en
   `layout.ts`. Cada uno modela un patrón de cuello de botella reconocible como diagrama
   (no como lazo orgánico): ej. varios nodos de entrada convergiendo en un nodo único
   saturado, con las líneas de conexión visibles en la trayectoria de los granos. Las 4
   áreas (`ventas`, `operaciones`, `finanzas`, `atencion`) pueden compartir una misma
   "forma base" de cuello de botella (convergencia N→1) parametrizada con distinto
   ángulo/escala para diferenciarlas visualmente, o tener 4 formas distintas si cris
   quiere que cada área cuente una historia distinta (ej. ventas = embudo que se
   angosta, operaciones = cruce que se bloquea, finanzas = cola serial, atención =
   rueda que se satura). **Esto es una decisión de diseño, no solo técnica** — afecta
   cuánto trabajo de layout por área se necesita.
3. Los granos deben *detenerse visualmente* sobre esa forma (velocidad ≈ 0, jitter
   mínimo) durante los 5 s, no seguir fluyendo — si no, no se lee como "diagrama
   estático que se muestra".

**Pregunta para cris:** ¿un solo patrón de cuello de botella reutilizado en las 4 áreas
(más rápido de construir, consistente visualmente) o un patrón distinto por área (más
trabajo, pero cada área "cuenta su propio problema")?

## 5. Núcleo de IA por área vs. tronco compartido (necesita decisión de cris)

Esta es la pregunta de arquitectura más importante, porque cambia el `layout.ts` de
fondo:

**Lo que existe hoy:** `CORES` define 3 núcleos **compartidos** sobre un tronco único;
las 4 áreas convergen en el mismo recorrido (`lanePath()`).

**Lo que cris pide:** "se visualiza en el núcleo de cada área un IA nuclear" — un núcleo
de IA **propio y visible dentro de cada una de las 4 áreas**, con una reorganización
que ocurre *localmente* antes de (o en vez de) una fusión central.

Esto implica un cambio de arquitectura:

- `AREA_CENTERS` (4 puntos) pasarían a tener, cada uno, su propio núcleo de IA
  (`AREA_CORES: Array<[number,number]>`, 4 núcleos en vez de 3 compartidos).
- `lanePath()` cambiaría de "4 orígenes → 1 tronco → 3 núcleos compartidos" a "4
  reorganizaciones locales (cada área colapsa su propio diagrama de embotellado hacia
  su propio núcleo) → opcionalmente, después, una fase final donde los 4 núcleos de
  área se conectan entre sí (sin perder su identidad individual)".
- Esto es más fiel a la metáfora de negocio (cada área de negocio tiene su propia IA
  que resuelve su cuello de botella) que a la metáfora técnica actual (todo converge en
  un pipeline central).

**Pregunta para cris (bloqueante antes de tocar `layout.ts`):**
¿la fusión final desaparece por completo (cada área queda con su propio núcleo, sin
unificación visual) o se mantiene una fusión ligera al final (los 4 núcleos de área se
acercan/conectan entre sí, pero sin perder su identidad individual como pasa hoy con el
tronco compartido)? La respuesta determina si `unified` sigue existiendo como fase o se
reemplaza por una fase `area-cores` que es el estado final.

## 6. Plan de implementación (una vez resueltas §4 y §5)

1. Shader/partícula (§3) — sin dependencias, se puede hacer primero y mostrar a cris.
2. `layout.ts`: nuevos diagramas de embotellado por área (§4).
3. `engine.ts`: nueva fase `bottleneck` con hold de 5 s.
4. `layout.ts`: núcleos por área y nuevo `lanePath()`/equivalente (§5), según la
   decisión de cris.
5. Integración y ajuste fino de timing (`T` en `engine.ts`).
6. Captura en `/hero-lab` (rama separada, sin tocar `/` hasta aprobación — mismo
   criterio ya usado en la primera versión del hero swarm).

## 7. Fuera de alcance de este documento

- Versión móvil (el layout stacked bajo el texto ya existente se revisa después de
  aprobar la versión desktop).
- Contenido real de cada cuello de botella (textos, métricas) — se define en el mockup
  de cada sección, no en el hero.
