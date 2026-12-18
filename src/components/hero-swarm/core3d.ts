// Núcleo IA en 3D real (Three.js) para el diagrama "después".
// Referencia de cris: NucleoIA.png — cristal facetado al centro, retícula
// esférica de nodos, esfera de vidrio con círculos máximos y una órbita
// exterior con nodos. Un núcleo grande en el centro del panel + 4 mini
// núcleos alrededor, todos girando sobre sí mismos.
//
// Se carga con import() dinámico: three no entra en el bundle inicial.

import * as THREE from "three";

export type CoreSpec = { x: number; y: number; r: number; big: boolean };

export type Core3D = {
  /** Reposiciona (px CSS del escenario) sin recrear la escena. */
  layout(w: number, h: number, cores: CoreSpec[]): void;
  /** 0 → invisible, 1 → aparecido del todo (escala con rebote). */
  setAppear(t: number): void;
  /** Destello breve de un núcleo cuando le llega un pulso de datos. */
  pulse(i: number): void;
  setRunning(on: boolean): void;
  destroy(): void;
};

const LIME = 0xcdf13b;
const LIME_DEEP = 0x9fc91a;
const PERI = 0x5b8cff;
const PERI_DARK = 0x2f4fb8;
const INK = 0x111111;
const PAPER = 0xfff6e6;

type Unit = {
  root: THREE.Group; // posición + escala de aparición
  spin: THREE.Group; // giro sobre sí mismo
  lattice: THREE.Object3D;
  crystal: THREE.Mesh;
  orbit: THREE.Group;
  flashMat: THREE.MeshBasicMaterial;
  flash: number;
  speed: number;
  phase: number;
};

function greatCircle(radius: number, mat: THREE.LineBasicMaterial, seg = 96) {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(a) * radius, Math.sin(a) * radius, 0));
  }
  return new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mat);
}

/** Vértices únicos de una geometría (para colocar los nodos de la retícula). */
function uniqueVerts(geo: THREE.BufferGeometry) {
  const pos = geo.getAttribute("position");
  const seen = new Map<string, THREE.Vector3>();
  for (let i = 0; i < pos.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(pos, i);
    const k = `${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)}`;
    if (!seen.has(k)) seen.set(k, v);
  }
  return [...seen.values()];
}

function buildUnit(big: boolean, idx: number): Unit {
  // Todo se construye a radio 1; el tamaño real lo da root.scale.
  const root = new THREE.Group();
  const spin = new THREE.Group();
  root.add(spin);

  // Cristal facetado (lime), con aristas en tinta: la lectura neo-brutalista
  // de la marca sobre un objeto 3D iluminado.
  const crystalGeo = new THREE.IcosahedronGeometry(big ? 0.34 : 0.42, 0);
  const crystal = new THREE.Mesh(
    crystalGeo,
    new THREE.MeshStandardMaterial({
      color: LIME,
      emissive: LIME_DEEP,
      emissiveIntensity: 0.45,
      roughness: 0.28,
      metalness: 0.05,
      flatShading: true,
    }),
  );
  crystal.add(
    new THREE.LineSegments(
      new THREE.EdgesGeometry(crystalGeo),
      new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.55 }),
    ),
  );
  spin.add(crystal);

  // Retícula esférica de nodos (como la "red" de la referencia).
  const latGeo = new THREE.IcosahedronGeometry(big ? 0.74 : 0.78, big ? 1 : 0);
  const lattice = new THREE.Group();
  lattice.add(
    new THREE.LineSegments(
      new THREE.WireframeGeometry(latGeo),
      new THREE.LineBasicMaterial({ color: PERI_DARK, transparent: true, opacity: big ? 0.5 : 0.6 }),
    ),
  );
  const verts = uniqueVerts(latGeo);
  const nodeGeo = new THREE.SphereGeometry(big ? 0.045 : 0.07, 12, 8);
  const nodeMat = new THREE.MeshStandardMaterial({ color: PERI, emissive: PERI, emissiveIntensity: 0.35, roughness: 0.4 });
  const nodes = new THREE.InstancedMesh(nodeGeo, nodeMat, verts.length);
  const m = new THREE.Matrix4();
  verts.forEach((v, i) => nodes.setMatrixAt(i, m.makeTranslation(v.x, v.y, v.z)));
  lattice.add(nodes);
  spin.add(lattice);

  // Esfera de vidrio + círculos máximos.
  spin.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(1, 48, 32),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: big ? 0.16 : 0.2,
        roughness: 0.15,
        depthWrite: false,
      }),
    ),
  );
  const ringMat = new THREE.LineBasicMaterial({ color: PERI, transparent: true, opacity: 0.75 });
  const rings = big ? 3 : 2;
  for (let i = 0; i < rings; i++) {
    const c = greatCircle(1, ringMat);
    c.rotation.y = (i / rings) * Math.PI;
    spin.add(c);
  }
  const eq = greatCircle(1, ringMat);
  eq.rotation.x = Math.PI / 2;
  spin.add(eq);

  // Órbita exterior con nodos (gira en sentido contrario).
  const orbit = new THREE.Group();
  const orbitR = big ? 1.24 : 1.22;
  orbit.add(
    new THREE.Mesh(
      new THREE.TorusGeometry(orbitR, big ? 0.008 : 0.014, 6, 128),
      new THREE.MeshBasicMaterial({ color: INK, transparent: true, opacity: 0.45 }),
    ),
  );
  const dots = big ? 8 : 4;
  for (let i = 0; i < dots; i++) {
    const a = (i / dots) * Math.PI * 2;
    const dot = new THREE.Mesh(
      new THREE.SphereGeometry(big ? 0.05 : 0.075, 14, 10),
      new THREE.MeshStandardMaterial({
        color: i % 2 ? PERI : LIME,
        emissive: i % 2 ? PERI : LIME_DEEP,
        emissiveIntensity: 0.4,
      }),
    );
    dot.position.set(Math.cos(a) * orbitR, Math.sin(a) * orbitR, 0);
    orbit.add(dot);
  }
  orbit.rotation.x = Math.PI / 2 - 0.42;
  root.add(orbit);

  // Halo de destello (pulso recibido): disco plano siempre de cara.
  const flashMat = new THREE.MeshBasicMaterial({ color: LIME, transparent: true, opacity: 0, depthWrite: false });
  const flashDisc = new THREE.Mesh(new THREE.CircleGeometry(1.12, 48), flashMat);
  flashDisc.position.z = -1.3;
  root.add(flashDisc);

  spin.rotation.x = 0.38;
  spin.rotation.z = big ? 0.12 : (idx % 2 ? -0.2 : 0.2);

  return {
    root,
    spin,
    lattice,
    crystal,
    orbit,
    flashMat,
    flash: 0,
    speed: big ? 0.32 : 0.55 + idx * 0.07,
    phase: idx * 1.3,
  };
}

export function createCore3D(canvas: HTMLCanvasElement, opts: { reducedMotion: boolean }): Core3D | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, premultipliedAlpha: true });
  } catch {
    return null;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  // Niebla del color del papel: la cara trasera de cada esfera se funde con el
  // fondo y la delantera queda nítida → lectura de profundidad sobre crema.
  scene.fog = new THREE.Fog(PAPER, 900, 1300);
  scene.add(new THREE.AmbientLight(0xffffff, 1.25));
  const key = new THREE.DirectionalLight(0xffffff, 2.1);
  key.position.set(-0.7, 0.9, 1);
  scene.add(key);
  const rim = new THREE.DirectionalLight(PERI, 1.2);
  rim.position.set(0.9, -0.6, -0.4);
  scene.add(rim);

  const camera = new THREE.OrthographicCamera(0, 1, 0, -1, 1, 3000);
  camera.position.z = 1000;

  const units: Unit[] = [];
  let specs: CoreSpec[] = [];
  let appear = 0;
  let running = true;
  let raf = 0;
  let last = performance.now();
  let t = 0;

  const ensureUnits = (n: number) => {
    while (units.length < n) {
      const u = buildUnit(units.length === 0, units.length);
      units.push(u);
      scene.add(u.root);
    }
  };

  const easeOutBack = (x: number) => {
    const c1 = 1.5;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
  };

  const place = () => {
    const s = appear <= 0 ? 0.0001 : Math.max(0.0001, easeOutBack(Math.min(1, appear)));
    specs.forEach((c, i) => {
      const u = units[i];
      u.root.position.set(c.x, -c.y, 0);
      u.root.scale.setScalar(c.r * s);
      u.root.visible = appear > 0.001;
    });
    // Rango de niebla ajustado al núcleo grande.
    const R = specs[0]?.r ?? 100;
    (scene.fog as THREE.Fog).near = 1000 - R * 0.15;
    (scene.fog as THREE.Fog).far = 1000 + R * 2.6;
  };

  const frame = (now: number) => {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!opts.reducedMotion) t += dt;
    units.forEach((u, i) => {
      u.spin.rotation.y = t * u.speed + u.phase;
      u.lattice.rotation.y = -t * u.speed * 0.6;
      u.crystal.rotation.y = t * u.speed * 1.8;
      u.crystal.rotation.x = Math.sin(t * 0.7 + i) * 0.35;
      u.orbit.rotation.z = -t * u.speed * 0.9;
      u.flash = Math.max(0, u.flash - dt * 2.4);
      u.flashMat.opacity = u.flash * (i === 0 ? 0.22 : 0.35);
    });
    renderer.render(scene, camera);
    if (running && !opts.reducedMotion) raf = requestAnimationFrame(frame);
  };
  const kick = () => {
    if (!raf) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
  };

  return {
    layout(w, h, cores) {
      specs = cores;
      ensureUnits(cores.length);
      renderer.setSize(w, h, false);
      camera.left = 0;
      camera.right = w;
      camera.top = 0;
      camera.bottom = -h;
      camera.updateProjectionMatrix();
      place();
      kick();
    },
    setAppear(v) {
      appear = v;
      place();
      kick();
    },
    pulse(i) {
      const u = units[i];
      if (u) u.flash = 1;
    },
    setRunning(on) {
      running = on;
      if (on) kick();
    },
    destroy() {
      cancelAnimationFrame(raf);
      scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        mesh.geometry?.dispose();
        const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
        else mat?.dispose();
      });
      renderer.dispose();
    },
  };
}
