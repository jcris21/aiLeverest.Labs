# Hero interactivo: enjambre inteligente (ideas, v0)

Secuencia base común a las 3 ideas:

1. **0–3 s, "el caos":** un enjambre de partículas (agentes) rodea un flujo de negocio largo y enredado (ej. conciliación de facturas: 9 pasos, bucles, esperas). El enjambre lo envuelve y lo "escanea".
2. **A los 3 s, "apertura":** el centro se abre como un iris. Aparece el flujo simplificado (3 pasos) asistido por IA, corriendo mucho más rápido (contador de tiempo por caso baja de ~4 h a ~4 min).
3. **Después, "interactivo":** el enjambre sigue vivo y reacciona al cursor y a los clics. Cada clic lanza una "decisión" que viaja por la red neuronal central.

Stack técnico común: `<canvas>` 2D (Next.js, componente cliente), bucle con `requestAnimationFrame`, ~800–1500 partículas, spatial hash para vecinos, `prefers-reduced-motion` = versión estática, pausa fuera de pantalla (IntersectionObserver), degradado a menos partículas en móvil. Paleta de marca: lima #CDF13B, periwinkle #5B8CFF, marco #111, fondo crema.

---

## Idea 1: "Murmuración" (boids + flujo)

- **Visual:** bandada tipo estorninos (boids: cohesión, alineación, separación) que orbita el flujo dibujado como un diagrama de nodos grises. Las partículas dejan estelas.
- **Apertura:** a los 3 s la bandada se divide, abre un anillo en el centro y los nodos viejos se disuelven; quedan 3 nodos lima conectados por una línea que pulsa rápido.
- **Interacción:** el cursor es un depredador/atractor (las partículas se apartan o lo siguen según el modo); clic = onda expansiva que reordena la bandada y dispara una decisión.
- **Técnica:** canvas 2D, boids con spatial hash, blending aditivo para estelas.
- **Fuerte:** muy orgánico, se entiende "enjambre" al instante. **Riesgo:** puede parecer decorativo si no se ve la red neuronal.

## Idea 2: "Red neuronal viva" (grafo + propagación)

- **Visual:** una red neuronal en capas (entrada → ocultas → salida) hecha de nodos y sinapsis, envuelta por el enjambre que actúa como "datos" entrando. El flujo de negocio caótico está dibujado como un nudo de líneas al fondo.
- **Apertura:** a los 3 s la red se contrae hacia el centro y se despliega en el flujo simple de 3 pasos; la señal viaja de izquierda a derecha rápido.
- **Interacción:** clic en un nodo = activación que se propaga por las sinapsis (brillo lima que viaja); arrastrar = "entrena": las conexiones se engrosan donde pasa más señal.
- **Técnica:** canvas 2D + pequeña simulación de propagación (no una red real), curvas bézier animadas, glow con `shadowBlur` o doble pasada.
- **Fuerte:** comunica "red neuronal operando" literalmente. **Riesgo:** cliché visual de IA si no se cuida el estilo (aquí: neo-brutalista, líneas limpias).

## Idea 3: "Fábrica de enjambre" (física + flujo real de datos)

- **Visual:** el flujo de negocio es una línea de montaje con "documentos" (rectángulos pequeños) que se atoran; el enjambre son agentes-hormiga que cargan cada documento. Estilo isométrico/plano con el marco negro de la marca.
- **Apertura:** a los 3 s los agentes se reorganizan, se abre un hueco central y aparece una banda rápida: documentos pasan sin atascos y el KPI (casos/hora) sube en vivo.
- **Interacción:** clic suelta un documento nuevo en la línea; el cursor "reasigna" agentes (arrastrar un grupo a otra etapa); un control de velocidad opcional.
- **Técnica:** canvas 2D + una cola de eventos simple; opcional `matter-js` si queremos colisiones; el KPI es DOM sincronizado con el canvas.
- **Fuerte:** cuenta el negocio (ROI) además de lucir bien. **Riesgo:** más complejo de pulir y menos "wow" visual inmediato.

---

## Mi recomendación

Combinar **1 + 2**: el enjambre de la idea 1 como entrada y la red de la idea 2 como núcleo, con el KPI de la idea 3 como remate (un contador "4 h → 4 min"). Es una sola escena, con una línea de tiempo clara.

## Preguntas para afinar

1. **Flujo mostrado:** ¿usamos conciliación de facturas (ya es el agente del hero actual) o prefieres uno más universal (aprobaciones, onboarding de clientes)?
2. **Estilo:** ¿neo-brutalista de marca (líneas negras, lima, planos) o más "orgánico/luminoso" con glow sobre fondo oscuro? Hoy el sitio es crema; un hero oscuro sería un contraste fuerte.
3. **Texto:** ¿el titular y los botones se quedan sobre el canvas o el canvas ocupa una columna y el texto otra, como ahora?
4. **Interacción mínima:** ¿cursor que repele/atrae, clic que dispara decisión, ambos? ¿Algo que el visitante pueda *configurar* (ej. elegir el flujo)?
5. **Peso:** ¿priorizamos que cargue ligero (canvas 2D puro, ~30 KB) o aceptamos WebGL/three.js para algo más espectacular (más peso, más riesgo en móvil)?
6. **Móvil:** ¿versión simplificada (menos partículas, sin hover) o una versión estática con animación corta?
7. **Cifras:** ¿mostramos números reales/ejemplo en el KPI (4 h → 4 min) o los dejamos como `[por confirmar]` hasta tener casos?
