// KOS-KU Interactive 3D Graphical Room Diorama (Three.js + OrbitControls)
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

function makeMat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.78,
    metalness: opts.metalness ?? 0.04,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
    side: opts.side ?? THREE.FrontSide,
  });
}

const MATS = {
  woodOak: makeMat(0xD2A97E, { roughness: 0.72 }),
  woodDark: makeMat(0xA47B53, { roughness: 0.74 }),
  woodBirch: makeMat(0xE8CFAF, { roughness: 0.68 }),
  mattress: makeMat(0xFFFDF8, { roughness: 0.88 }),
  blanket: makeMat(0x88C299, { roughness: 0.9 }),
  blanketFold: makeMat(0xEAF5ED, { roughness: 0.88 }),
  pillow: makeMat(0xFFF9EE, { roughness: 0.92 }),
  white: makeMat(0xFAFCFA, { roughness: 0.48 }),
  porcelain: makeMat(0xFFFFFF, { roughness: 0.28, metalness: 0.05 }),
  offWhite: makeMat(0xE9F1EC, { roughness: 0.72 }),
  wallPlaster: makeMat(0xEBF3EC, { roughness: 0.9 }),
  wallEdge: makeMat(0xCFE2D3, { roughness: 0.82 }),
  baseboard: makeMat(0xFAFDF9, { roughness: 0.6 }),
  plinth: makeMat(0xD4E5D8, { roughness: 0.82 }),
  floorA: makeMat(0xF6F0E4, { roughness: 0.82 }),
  floorB: makeMat(0xEFE8D9, { roughness: 0.82 }),
  bathTileA: makeMat(0xCBEAE6, { roughness: 0.42 }),
  bathTileB: makeMat(0xBFE2DD, { roughness: 0.42 }),
  bathWallBase: makeMat(0xE3F3F1, { roughness: 0.52 }),
  bathGlass: makeMat(0xC9ECF2, { roughness: 0.14, transparent: true, opacity: 0.36, side: THREE.DoubleSide }),
  water: makeMat(0x98DCE4, { roughness: 0.16, transparent: true, opacity: 0.68 }),
  drain: makeMat(0x7E9694, { roughness: 0.4, metalness: 0.6 }),
  acBody: makeMat(0xF4F9FA, { roughness: 0.4 }),
  acVent: makeMat(0x3B535C, { roughness: 0.5 }),
  acLed: makeMat(0x4ADE80, { roughness: 0.2 }),
  metal: makeMat(0xB8C6C0, { roughness: 0.3, metalness: 0.72 }),
  brass: makeMat(0xD4AE6A, { roughness: 0.32, metalness: 0.72 }),
  mirror: makeMat(0xDDF0F7, { roughness: 0.1, metalness: 0.55 }),
  laptopScreen: makeMat(0x283834, { roughness: 0.28, metalness: 0.2 }),
  sageAccent: makeMat(0x5E9B75, { roughness: 0.7 }),
  fanBlade: makeMat(0xA6D4B2, { roughness: 0.55 }),
  fanRing: makeMat(0x6C9A7C, { roughness: 0.45, metalness: 0.3 }),
  windowGlass: makeMat(0xBCE3FA, { roughness: 0.12, transparent: true, opacity: 0.56 }),
  plantPot: makeMat(0xD99A73, { roughness: 0.82 }),
  plantLeaf: makeMat(0x5F9F73, { roughness: 0.75 }),
  doormat: makeMat(0x9BC7A7, { roughness: 0.95 }),
};

const SHARED_MATS = new Set(Object.values(MATS));

function disposeObjectTree(group) {
  group.traverse(obj => {
    if (obj.geometry && typeof obj.geometry.dispose === 'function') {
      obj.geometry.dispose();
    }
    if (obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach(mat => {
        if (mat && !SHARED_MATS.has(mat) && typeof mat.dispose === 'function') {
          mat.dispose();
        }
      });
    }
  });
  group.clear();
}

function addBox(parent, w, h, d, mat, x = 0, y = 0, z = 0, cast = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function addCyl(parent, rt, rb, h, seg, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function nearestWallRot(r, c, n) {
  // Returns quarter-turn index: 0=South(+Z), 1=East(+X), 2=North(-Z), 3=West(-X)
  const dists = [
    { d: r, rot: 0 },
    { d: n - 1 - r, rot: 2 },
    { d: c, rot: 1 },
    { d: n - 1 - c, rot: 3 },
  ];
  dists.sort((a, b) => a.d - b.d);
  return dists[0].rot;
}

function rotToYaw(rot) {
  const q = ((Number(rot) || 0) % 4 + 4) % 4;
  // 0 -> 0 (+Z), 1 -> +PI/2 (+X), 2 -> PI (-Z), 3 -> -PI/2 (-X)
  return q === 0 ? 0 : q === 1 ? Math.PI / 2 : q === 2 ? Math.PI : -Math.PI / 2;
}

function normalizeCell(val) {
  if (!val) return null;
  if (typeof val === 'string') return { type: val, rot: null };
  if (typeof val === 'object' && val.type) return { type: val.type, rot: val.rot ?? null };
  return null;
}

// ---------- Graphical 3D Bedroom Furniture Builders ----------
function buildBed(spanX, spanZ, rot) {
  const g = new THREE.Group();
  const q = rot == null ? 0 : ((Number(rot) % 4) + 4) % 4;
  const w = spanX - 0.12;
  const d = spanZ - 0.12;

  // Determine which edge holds the headboard
  // 1x1 or 2x2: all 4 rotations supported smoothly via group rotation!
  if (spanX === spanZ) {
    const inner = new THREE.Group();
    addBox(inner, w, 0.14, d, MATS.woodOak, 0, 0.16, 0);
    const lx = w / 2 - 0.06, lz = d / 2 - 0.06;
    [[-lx, -lz], [lx, -lz], [-lx, lz], [lx, lz]].forEach(([x, z]) => {
      addBox(inner, 0.08, 0.12, 0.08, MATS.woodDark, x, 0.06, z);
    });
    addBox(inner, w - 0.06, 0.16, d - 0.06, MATS.mattress, 0, 0.29, 0);
    addBox(inner, w, 0.56, 0.07, MATS.woodOak, 0, 0.42, -d / 2 + 0.035);
    addBox(inner, w - 0.08, 0.05, 0.09, MATS.woodDark, 0, 0.7, -d / 2 + 0.035);

    const bLen = d * 0.64;
    const bZ = d / 2 - bLen / 2 - 0.02;
    addBox(inner, w - 0.03, 0.1, bLen, MATS.blanket, 0, 0.35, bZ);
    addBox(inner, w - 0.02, 0.11, 0.12, MATS.blanketFold, 0, 0.355, bZ - bLen / 2 + 0.05);

    const pCount = spanX >= 2 ? 2 : 1;
    for (let i = 0; i < pCount; i++) {
      const px = pCount === 2 ? (i === 0 ? -w * 0.24 : w * 0.24) : 0;
      const pw = pCount === 2 ? w * 0.4 : Math.min(w * 0.68, 0.62);
      const p = addBox(inner, pw, 0.11, 0.24, MATS.pillow, px, 0.41, -d / 2 + 0.24);
      p.rotation.x = 0.14;
    }
    inner.rotation.y = rotToYaw(q);
    g.add(inner);
    return g;
  }

  // Rectangular merged bed (1x2 or 2x1): build along Z then flip/rotate according to span + rot
  const alongZ = spanZ > spanX;
  const bw = alongZ ? w : d;
  const bd = alongZ ? d : w;
  const inner = new THREE.Group();

  addBox(inner, bw, 0.14, bd, MATS.woodOak, 0, 0.16, 0);
  const lx = bw / 2 - 0.06, lz = bd / 2 - 0.06;
  [[-lx, -lz], [lx, -lz], [-lx, lz], [lx, lz]].forEach(([x, z]) => {
    addBox(inner, 0.08, 0.12, 0.08, MATS.woodDark, x, 0.06, z);
  });
  addBox(inner, bw - 0.06, 0.16, bd - 0.06, MATS.mattress, 0, 0.29, 0);
  addBox(inner, bw, 0.56, 0.07, MATS.woodOak, 0, 0.42, -bd / 2 + 0.035);
  addBox(inner, bw - 0.08, 0.05, 0.09, MATS.woodDark, 0, 0.7, -bd / 2 + 0.035);

  const bLen = bd * 0.66;
  const bZ = bd / 2 - bLen / 2 - 0.02;
  addBox(inner, bw - 0.03, 0.1, bLen, MATS.blanket, 0, 0.35, bZ);
  addBox(inner, bw - 0.02, 0.11, 0.12, MATS.blanketFold, 0, 0.355, bZ - bLen / 2 + 0.05);

  const p = addBox(inner, Math.min(bw * 0.68, 0.62), 0.11, 0.26, MATS.pillow, 0, 0.41, -bd / 2 + 0.24);
  p.rotation.x = 0.14;

  if (alongZ) {
    inner.rotation.y = (q === 2 || q === 3) ? Math.PI : 0;
  } else {
    inner.rotation.y = (q === 2 || q === 3) ? -Math.PI / 2 : Math.PI / 2;
  }
  g.add(inner);
  return g;
}

function buildWardrobe() {
  const g = new THREE.Group();
  addBox(g, 0.8, 0.08, 0.54, MATS.woodDark, 0, 0.04, -0.1);
  addBox(g, 0.84, 1.46, 0.58, MATS.woodOak, 0, 0.81, -0.1);
  addBox(g, 0.88, 0.06, 0.62, MATS.woodDark, 0, 1.56, -0.1);
  addBox(g, 0.38, 1.36, 0.03, MATS.woodBirch, -0.2, 0.81, 0.2);
  addBox(g, 0.38, 1.36, 0.03, MATS.woodBirch, 0.2, 0.81, 0.2);
  addBox(g, 0.025, 0.18, 0.035, MATS.brass, -0.05, 0.84, 0.23);
  addBox(g, 0.025, 0.18, 0.035, MATS.brass, 0.05, 0.84, 0.23);
  return g;
}

function buildDesk() {
  const g = new THREE.Group();
  addBox(g, 0.86, 0.06, 0.54, MATS.woodBirch, 0, 0.6, -0.12);
  [[-0.38, -0.34], [0.38, -0.34], [-0.38, 0.1], [0.38, 0.1]].forEach(([x, z]) => {
    addBox(g, 0.05, 0.58, 0.05, MATS.woodOak, x, 0.29, z);
  });
  addBox(g, 0.26, 0.34, 0.44, MATS.woodOak, 0.24, 0.4, -0.12);
  addBox(g, 0.12, 0.02, 0.03, MATS.brass, 0.24, 0.47, 0.11);
  addBox(g, 0.12, 0.02, 0.03, MATS.brass, 0.24, 0.33, 0.11);

  addBox(g, 0.3, 0.02, 0.22, MATS.metal, -0.08, 0.64, -0.12);
  const lid = addBox(g, 0.3, 0.2, 0.018, MATS.metal, -0.08, 0.74, -0.23);
  lid.rotation.x = -0.2;
  const scr = addBox(g, 0.26, 0.16, 0.02, MATS.laptopScreen, -0.08, 0.74, -0.226);
  scr.rotation.x = -0.2;

  addCyl(g, 0.055, 0.04, 0.09, 10, MATS.plantPot, 0.28, 0.675, -0.24);
  addCyl(g, 0.065, 0.02, 0.09, 8, MATS.plantLeaf, 0.28, 0.745, -0.24);

  const chair = new THREE.Group();
  chair.position.set(-0.08, 0, 0.24);
  addBox(chair, 0.36, 0.05, 0.34, MATS.sageAccent, 0, 0.36, 0);
  addBox(chair, 0.36, 0.32, 0.045, MATS.woodOak, 0, 0.54, 0.15);
  [[-0.14, -0.13], [0.14, -0.13], [-0.14, 0.13], [0.14, 0.13]].forEach(([x, z]) => {
    addBox(chair, 0.04, 0.35, 0.04, MATS.woodDark, x, 0.175, z);
  });
  g.add(chair);
  return g;
}

function buildAC() {
  const g = new THREE.Group();
  const y = 1.44;
  addBox(g, 0.82, 0.24, 0.22, MATS.acBody, 0, y, -0.34);
  addBox(g, 0.76, 0.045, 0.04, MATS.acVent, 0, y - 0.075, -0.22);
  const flap = addBox(g, 0.74, 0.018, 0.06, MATS.white, 0, y - 0.105, -0.21);
  flap.rotation.x = 0.45;
  addBox(g, 0.04, 0.022, 0.02, MATS.acLed, 0.31, y + 0.04, -0.225);
  addBox(g, 0.68, 0.16, 0.03, MATS.wallEdge, 0, y, -0.46, false);
  return g;
}

function buildFan(spinners) {
  const g = new THREE.Group();
  addCyl(g, 0.2, 0.22, 0.05, 18, MATS.white, 0, 0.025, 0);
  addCyl(g, 0.03, 0.035, 0.82, 12, MATS.metal, 0, 0.44, 0);
  addCyl(g, 0.08, 0.08, 0.16, 12, MATS.white, 0, 0.86, -0.02).rotation.x = Math.PI / 2;

  const cage = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.018, 10, 24), MATS.fanRing);
  cage.position.set(0, 0.86, 0.07);
  cage.castShadow = true;
  g.add(cage);

  const rotor = new THREE.Group();
  rotor.position.set(0, 0.86, 0.07);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 12), MATS.sageAccent);
  hub.rotation.x = Math.PI / 2;
  rotor.add(hub);
  for (let i = 0; i < 3; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = (i * Math.PI * 2) / 3;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.19, 0.014), MATS.fanBlade);
    blade.position.y = 0.11;
    blade.rotation.y = 0.28;
    arm.add(blade);
    rotor.add(arm);
  }
  g.add(rotor);
  spinners.push(rotor);
  return g;
}

function buildWindow() {
  const g = new THREE.Group();
  const y = 1.06;
  const z = -0.42;
  addBox(g, 0.86, 0.055, 0.09, MATS.white, 0, y + 0.38, z);
  addBox(g, 0.9, 0.06, 0.14, MATS.white, 0, y - 0.38, z + 0.02);
  addBox(g, 0.055, 0.8, 0.09, MATS.white, -0.4, y, z);
  addBox(g, 0.055, 0.8, 0.09, MATS.white, 0.4, y, z);
  addBox(g, 0.035, 0.74, 0.05, MATS.white, 0, y, z);
  addBox(g, 0.76, 0.035, 0.05, MATS.white, 0, y, z);
  addBox(g, 0.76, 0.74, 0.025, MATS.windowGlass, 0, y, z, false);
  addCyl(g, 0.05, 0.038, 0.08, 10, MATS.plantPot, 0.22, y - 0.31, z + 0.05);
  addCyl(g, 0.06, 0.02, 0.08, 8, MATS.plantLeaf, 0.22, y - 0.24, z + 0.05);
  return g;
}

function buildDoor() {
  const g = new THREE.Group();
  const z = -0.42;
  addBox(g, 0.06, 1.56, 0.1, MATS.woodDark, -0.37, 0.78, z);
  addBox(g, 0.06, 1.56, 0.1, MATS.woodDark, 0.37, 0.78, z);
  addBox(g, 0.8, 0.07, 0.1, MATS.woodDark, 0, 1.56, z);
  addBox(g, 0.68, 1.5, 0.06, MATS.woodOak, 0, 0.75, z);
  addCyl(g, 0.035, 0.035, 0.08, 12, MATS.brass, 0.24, 0.76, z + 0.05).rotation.x = Math.PI / 2;
  addBox(g, 0.64, 0.02, 0.36, MATS.doormat, 0, 0.01, -0.08, false);
  return g;
}

// ---------- Graphical 3D Kamar Mandi Furniture Builders ----------
function buildToilet() {
  const g = new THREE.Group();
  // Porcelain cistern tank against back (-Z)
  addBox(g, 0.38, 0.44, 0.19, MATS.porcelain, 0, 0.48, -0.3);
  addBox(g, 0.41, 0.04, 0.22, MATS.porcelain, 0, 0.71, -0.3);
  // Chrome dual-flush button on top
  addCyl(g, 0.035, 0.035, 0.02, 12, MATS.metal, 0, 0.74, -0.3);
  // Pedestal base
  addCyl(g, 0.14, 0.18, 0.24, 16, MATS.porcelain, 0, 0.12, -0.06);
  // Curved bowl
  addCyl(g, 0.2, 0.14, 0.18, 18, MATS.porcelain, 0, 0.29, 0.0);
  // Closed lid + seat rim
  addCyl(g, 0.205, 0.205, 0.035, 18, MATS.offWhite, 0, 0.395, 0.0);
  addBox(g, 0.32, 0.04, 0.16, MATS.porcelain, 0, 0.37, -0.18);
  return g;
}

function buildShower() {
  const g = new THREE.Group();
  // Low white shower tray + metal floor drain
  addBox(g, 0.86, 0.05, 0.86, MATS.white, 0, 0.025, 0);
  addCyl(g, 0.06, 0.06, 0.015, 14, MATS.drain, 0, 0.055, 0.05);
  // Vertical chrome shower column against -Z wall
  addCyl(g, 0.022, 0.022, 1.46, 12, MATS.metal, 0, 0.78, -0.37);
  // Mixer valve bar & handles
  addBox(g, 0.22, 0.05, 0.07, MATS.metal, 0, 0.72, -0.33);
  addCyl(g, 0.028, 0.028, 0.06, 10, MATS.metal, -0.12, 0.72, -0.33).rotation.z = Math.PI / 2;
  addCyl(g, 0.028, 0.028, 0.06, 10, MATS.metal, 0.12, 0.72, -0.33).rotation.z = Math.PI / 2;
  // Overhead rainfall shower arm + flat disc head
  addBox(g, 0.036, 0.036, 0.28, MATS.metal, 0, 1.5, -0.24);
  addCyl(g, 0.12, 0.1, 0.032, 18, MATS.metal, 0, 1.47, -0.1);
  // Small soap shelf caddy
  addBox(g, 0.24, 0.025, 0.11, MATS.white, 0.22, 0.9, -0.35);
  addCyl(g, 0.03, 0.03, 0.1, 10, MATS.sageAccent, 0.18, 0.96, -0.35);
  return g;
}

function buildBathtub(spanX, spanZ, rot) {
  const g = new THREE.Group();
  const q = rot == null ? 0 : ((Number(rot) % 4) + 4) % 4;
  const w = spanX - 0.14;
  const d = spanZ - 0.14;
  const alongZ = spanZ >= spanX;
  const bw = alongZ ? w : d;
  const bd = alongZ ? d : w;
  const h = 0.46;
  const rim = 0.08;

  const inner = new THREE.Group();
  // Solid tub floor
  addBox(inner, bw, 0.1, bd, MATS.porcelain, 0, 0.05, 0);
  // 4 sculpted white porcelain walls forming a hollow soaking tub
  addBox(inner, bw, h, rim, MATS.porcelain, 0, h / 2, -bd / 2 + rim / 2);
  addBox(inner, bw, h, rim, MATS.porcelain, 0, h / 2, bd / 2 - rim / 2);
  addBox(inner, rim, h, bd - rim * 2, MATS.porcelain, -bw / 2 + rim / 2, h / 2, 0);
  addBox(inner, rim, h, bd - rim * 2, MATS.porcelain, bw / 2 - rim / 2, h / 2, 0);

  // Calm pastel aqua water inside basin
  addBox(inner, bw - rim * 2 - 0.01, 0.24, bd - rim * 2 - 0.01, MATS.water, 0, 0.22, 0, false);

  // Chrome gooseneck faucet & taps on the head (-Z) rim
  const fz = -bd / 2 + rim * 0.65;
  addCyl(inner, 0.022, 0.026, 0.16, 10, MATS.metal, 0, h + 0.08, fz);
  addBox(inner, 0.035, 0.032, 0.14, MATS.metal, 0, h + 0.15, fz + 0.06);
  addCyl(inner, 0.025, 0.025, 0.05, 10, MATS.metal, -0.1, h + 0.025, fz);
  addCyl(inner, 0.025, 0.025, 0.05, 10, MATS.metal, 0.1, h + 0.025, fz);

  if (spanX === spanZ) {
    inner.rotation.y = rotToYaw(q);
  } else if (alongZ) {
    inner.rotation.y = (q === 2 || q === 3) ? Math.PI : 0;
  } else {
    inner.rotation.y = (q === 2 || q === 3) ? -Math.PI / 2 : Math.PI / 2;
  }
  g.add(inner);
  return g;
}

function buildSink() {
  const g = new THREE.Group();
  // Compact light-wood bathroom vanity cabinet
  addBox(g, 0.64, 0.56, 0.42, MATS.woodBirch, 0, 0.3, -0.2);
  addBox(g, 0.58, 0.04, 0.38, MATS.woodDark, 0, 0.02, -0.2);
  addBox(g, 0.16, 0.022, 0.03, MATS.brass, 0, 0.46, 0.02);
  // White porcelain countertop + raised washbasin
  addBox(g, 0.68, 0.05, 0.46, MATS.porcelain, 0, 0.605, -0.2);
  addCyl(g, 0.17, 0.13, 0.1, 16, MATS.porcelain, 0, 0.68, -0.17);
  addCyl(g, 0.14, 0.14, 0.02, 16, MATS.water, 0, 0.725, -0.17);
  // Chrome faucet
  addCyl(g, 0.018, 0.02, 0.14, 10, MATS.metal, 0, 0.7, -0.35);
  addBox(g, 0.028, 0.025, 0.11, MATS.metal, 0, 0.76, -0.3);
  // Framed bathroom mirror on wall above vanity
  addBox(g, 0.56, 0.6, 0.04, MATS.woodOak, 0, 1.24, -0.43);
  addBox(g, 0.48, 0.52, 0.045, MATS.mirror, 0, 1.24, -0.422, false);
  return g;
}

// Merge connected rectangular tiles of a given type (used for bed & bathtub)
function extractMergedGroups(size, cells, targetType) {
  const visited = new Set();
  const groups = [];
  const get = (r, c) => normalizeCell(cells[`${r},${c}`]);

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const key = `${r},${c}`;
      const cell = get(r, c);
      if (!cell || cell.type !== targetType || visited.has(key)) continue;

      const right = get(r, c + 1)?.type === targetType && !visited.has(`${r},${c + 1}`);
      const down = get(r + 1, c)?.type === targetType && !visited.has(`${r + 1},${c}`);
      const diag = get(r + 1, c + 1)?.type === targetType && !visited.has(`${r + 1},${c + 1}`);

      if (targetType === 'bed' && right && down && diag) {
        [key, `${r},${c + 1}`, `${r + 1},${c}`, `${r + 1},${c + 1}`].forEach(k => visited.add(k));
        groups.push({ r, c, spanX: 2, spanZ: 2, rot: cell.rot });
      } else if (down) {
        [key, `${r + 1},${c}`].forEach(k => visited.add(k));
        groups.push({ r, c, spanX: 1, spanZ: 2, rot: cell.rot });
      } else if (right) {
        [key, `${r},${c + 1}`].forEach(k => visited.add(k));
        groups.push({ r, c, spanX: 2, spanZ: 1, rot: cell.rot });
      } else {
        visited.add(key);
        groups.push({ r, c, spanX: 1, spanZ: 1, rot: cell.rot });
      }
    }
  }
  return groups;
}

// ---------- Interactive Three.js Room Scene Controller ----------
class Room3DViewer {
  constructor(container, opts) {
    this.container = container;
    this.onCellClick = opts.onCellClick || (() => {});
    this.onCellHover = opts.onCellHover || (() => {});
    this.size = opts.size || 5;
    this.zones = opts.zones || {};
    this.cells = opts.cells || {};
    this.brushRot = opts.brushRot ?? 0;
    this.spinners = [];
    this.walls = {};
    this.disposed = false;

    const w = Math.max(container.clientWidth, 320);
    const h = Math.max(container.clientHeight, 480);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xEFF7F1);

    this.camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 100);
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;

    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    // Cozy studio lighting
    this.scene.add(new THREE.HemisphereLight(0xF8FCF9, 0xD8CBB8, 1.05));

    const sun = new THREE.DirectionalLight(0xFFF9F0, 1.15);
    sun.position.set(7.5, 12.5, 8.5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 36;
    sun.shadow.camera.left = -8.5;
    sun.shadow.camera.right = 8.5;
    sun.shadow.camera.top = 8.5;
    sun.shadow.camera.bottom = -8.5;
    sun.shadow.bias = -0.0005;
    this.scene.add(sun);

    const fill = new THREE.DirectionalLight(0xD8EFE1, 0.38);
    fill.position.set(-7, 6, -6);
    this.scene.add(fill);

    // Smooth 360° OrbitControls
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.enablePan = true;
    this.controls.minPolarAngle = 0.18;
    this.controls.maxPolarAngle = Math.PI / 2.06;
    this.controls.target.set(0, 0.35, 0);

    this.roomGroup = new THREE.Group();
    this.floorTilesGroup = new THREE.Group();
    this.furnitureGroup = new THREE.Group();
    this.scene.add(this.roomGroup);
    this.scene.add(this.floorTilesGroup);
    this.scene.add(this.furnitureGroup);

    // 3D Floor Hover Cursor + Facing Direction Arrow
    this.hoverGroup = new THREE.Group();
    const hoverGeo = new THREE.PlaneGeometry(0.92, 0.92);
    hoverGeo.rotateX(-Math.PI / 2);
    this.hoverMat = new THREE.MeshBasicMaterial({ color: 0x4B8B66, transparent: true, opacity: 0.24, depthWrite: false });
    this.hoverGroup.add(new THREE.Mesh(hoverGeo, this.hoverMat));
    // Small front-facing triangle pointer (points toward +Z at rot=0)
    const arrowShape = new THREE.Shape();
    arrowShape.moveTo(0, 0.36);
    arrowShape.lineTo(-0.14, 0.18);
    arrowShape.lineTo(0.14, 0.18);
    arrowShape.closePath();
    const arrowGeo = new THREE.ShapeGeometry(arrowShape);
    arrowGeo.rotateX(Math.PI / 2);
    this.hoverArrow = new THREE.Mesh(
      arrowGeo,
      new THREE.MeshBasicMaterial({ color: 0x266341, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false })
    );
    this.hoverArrow.position.y = 0.008;
    this.hoverGroup.add(this.hoverArrow);
    this.hoverGroup.position.y = 0.05;
    this.hoverGroup.visible = false;
    this.scene.add(this.hoverGroup);

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.downPos = null;

    this.buildShell(this.size);
    this.rebuildFloorAndZones(this.zones);
    this.rebuildFurniture(this.cells, this.zones);
    this.setBrushRot(this.brushRot);
    this.setHoverStyle(opts.brush || 'bed');
    this.resetCamera();

    this._bindEvents();
    this._animate();
  }

  setBrushRot(rot) {
    this.brushRot = ((Number(rot) || 0) % 4 + 4) % 4;
    if (this.hoverArrow) {
      this.hoverArrow.rotation.y = rotToYaw(this.brushRot);
    }
  }

  setHoverStyle(brush) {
    const isNonDir = ['zone_bath', 'zone_bedroom', 'rotate', 'empty'].includes(brush);
    if (this.hoverArrow) this.hoverArrow.visible = !isNonDir;
    if (this.hoverMat) {
      const hex = brush === 'zone_bath' ? 0x3A9E94
        : brush === 'zone_bedroom' ? 0xC69A65
        : brush === 'empty' ? 0xD65A5A
        : 0x4B8B66;
      this.hoverMat.color.setHex(hex);
    }
  }

  resetCamera() {
    const dist = this.size * 1.48 + 1.4;
    this.camera.position.set(dist, dist * 0.94, dist);
    this.controls.target.set(0, 0.35, 0);
    this.controls.minDistance = Math.max(3.2, this.size * 0.8);
    this.controls.maxDistance = this.size * 3.4 + 4;
    this.controls.update();
  }

  gridToWorld(r, c, spanX = 1, spanZ = 1) {
    const half = (this.size - 1) / 2;
    return {
      x: c + (spanX - 1) / 2 - half,
      z: r + (spanZ - 1) / 2 - half,
    };
  }

  buildShell(size) {
    this.size = size;
    disposeObjectTree(this.roomGroup);
    const half = size / 2;

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 40),
      new THREE.ShadowMaterial({ opacity: 0.08 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.245;
    ground.receiveShadow = true;
    this.roomGroup.add(ground);

    addBox(this.roomGroup, size + 0.26, 0.24, size + 0.26, MATS.plinth, 0, -0.125, 0, true);

    const gridHelper = new THREE.GridHelper(size, size, 0xBED6C4, 0xD2E3D6);
    gridHelper.position.y = 0.012;
    this.roomGroup.add(gridHelper);

    const wallH = 1.85;
    const wallT = 0.1;

    const makeWall = (w, d, x, z, baseW, baseD, bx, bz) => {
      const wg = new THREE.Group();
      addBox(wg, w, wallH, d, MATS.wallPlaster, x, wallH / 2, z, true);
      addBox(wg, w + 0.01, 0.05, d + 0.01, MATS.wallEdge, x, wallH + 0.025, z, false);
      addBox(wg, baseW, 0.1, baseD, MATS.baseboard, bx, 0.05, bz, false);
      this.roomGroup.add(wg);
      return wg;
    };

    this.walls = {
      north: makeWall(size + wallT * 2, wallT, 0, -half - wallT / 2, size, 0.03, 0, -half + 0.015),
      south: makeWall(size + wallT * 2, wallT, 0, half + wallT / 2, size, 0.03, 0, half - 0.015),
      west: makeWall(wallT, size + wallT * 2, -half - wallT / 2, 0, 0.03, size, -half + 0.015, 0),
      east: makeWall(wallT, size + wallT * 2, half + wallT / 2, 0, 0.03, size, half - 0.015, 0),
    };
  }

  rebuildFloorAndZones(zones) {
    this.zones = zones || {};
    disposeObjectTree(this.floorTilesGroup);
    const n = this.size;
    const isBath = (r, c) => this.zones[`${r},${c}`] === 'bath';

    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const { x, z } = this.gridToWorld(r, c);
        const bath = isBath(r, c);
        const alt = (r + c) % 2 === 0;
        const h = bath ? 0.045 : 0.02;
        const tile = new THREE.Mesh(
          new THREE.BoxGeometry(0.97, h, 0.97),
          bath ? (alt ? MATS.bathTileA : MATS.bathTileB) : (alt ? MATS.floorA : MATS.floorB)
        );
        tile.position.set(x, bath ? 0.016 : -0.005, z);
        tile.receiveShadow = true;
        this.floorTilesGroup.add(tile);

        // Automatic subtle frosted-glass + tiled partition along boundary between Kamar Mandi & Bedroom
        if (bath) {
          const edges = [
            { nr: r - 1, nc: c, w: 0.98, d: 0.045, dx: 0, dz: -0.49 },
            { nr: r + 1, nc: c, w: 0.98, d: 0.045, dx: 0, dz: 0.49 },
            { nr: r, nc: c - 1, w: 0.045, d: 0.98, dx: -0.49, dz: 0 },
            { nr: r, nc: c + 1, w: 0.045, d: 0.98, dx: 0.49, dz: 0 },
          ];
          edges.forEach(e => {
            if (e.nr < 0 || e.nr >= n || e.nc < 0 || e.nc >= n) return;
            if (isBath(e.nr, e.nc)) return;
            // Skip partition if either side has a door so entry stays open
            const cHere = normalizeCell(this.cells[`${r},${c}`]);
            const cNext = normalizeCell(this.cells[`${e.nr},${e.nc}`]);
            if (cHere?.type === 'door' || cNext?.type === 'door') return;

            // Low ceramic curb + translucent frosted glass upper panel
            addBox(this.floorTilesGroup, e.w, 0.24, e.d, MATS.bathWallBase, x + e.dx, 0.14, z + e.dz, true);
            addBox(this.floorTilesGroup, e.w * 0.94, 1.15, e.d * 0.72, MATS.bathGlass, x + e.dx, 0.83, z + e.dz, false);
            addBox(this.floorTilesGroup, e.w, 0.03, e.d, MATS.metal, x + e.dx, 1.42, z + e.dz, false);
          });
        }
      }
    }
  }

  rebuildFurniture(cells, zones) {
    this.cells = cells || {};
    if (zones) this.zones = zones;
    disposeObjectTree(this.furnitureGroup);
    this.spinners = [];

    const n = this.size;
    const isBath = (r, c) => this.zones[`${r},${c}`] === 'bath';

    // 1) Smart merged beds & bathtubs
    extractMergedGroups(n, this.cells, 'bed').forEach(b => {
      const mesh = buildBed(b.spanX, b.spanZ, b.rot);
      const { x, z } = this.gridToWorld(b.r, b.c, b.spanX, b.spanZ);
      const y = isBath(b.r, b.c) ? 0.036 : 0;
      mesh.position.set(x, y, z);
      this.furnitureGroup.add(mesh);
    });

    extractMergedGroups(n, this.cells, 'bathtub').forEach(b => {
      const mesh = buildBathtub(b.spanX, b.spanZ, b.rot);
      const { x, z } = this.gridToWorld(b.r, b.c, b.spanX, b.spanZ);
      const y = isBath(b.r, b.c) ? 0.036 : 0;
      mesh.position.set(x, y, z);
      this.furnitureGroup.add(mesh);
    });

    // 2) Single-tile bedroom & bathroom furniture
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const entry = normalizeCell(this.cells[`${r},${c}`]);
        if (!entry || entry.type === 'empty' || entry.type === 'bed' || entry.type === 'bathtub') continue;

        let obj = null;
        if (entry.type === 'wardrobe') obj = buildWardrobe();
        else if (entry.type === 'desk') obj = buildDesk();
        else if (entry.type === 'ac') obj = buildAC();
        else if (entry.type === 'fan') obj = buildFan(this.spinners);
        else if (entry.type === 'window') obj = buildWindow();
        else if (entry.type === 'door') obj = buildDoor();
        else if (entry.type === 'toilet') obj = buildToilet();
        else if (entry.type === 'shower') obj = buildShower();
        else if (entry.type === 'sink') obj = buildSink();

        if (!obj) continue;
        const { x, z } = this.gridToWorld(r, c);
        const y = isBath(r, c) ? 0.036 : 0;
        obj.position.set(x, y, z);
        const rotIdx = entry.rot !== null && entry.rot !== undefined ? entry.rot : nearestWallRot(r, c, n);
        obj.rotation.y = rotToYaw(rotIdx);
        this.furnitureGroup.add(obj);
      }
    }
  }

  update(size, zones, cells, brushRot) {
    const sizeChanged = size !== this.size;
    if (sizeChanged) {
      this.buildShell(size);
      this.resetCamera();
    }
    this.cells = cells || {};
    this.rebuildFloorAndZones(zones);
    this.rebuildFurniture(this.cells, zones);
    if (brushRot !== undefined) this.setBrushRot(brushRot);
  }

  _hitCell(ev) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hit = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(this.floorPlane, hit)) return null;

    const half = this.size / 2;
    const c = Math.floor(hit.x + half);
    const r = Math.floor(hit.z + half);
    if (r < 0 || r >= this.size || c < 0 || c >= this.size) return null;
    return { r, c };
  }

  _bindEvents() {
    const dom = this.renderer.domElement;

    this._onPointerDown = ev => {
      this.downPos = { x: ev.clientX, y: ev.clientY, button: ev.button };
    };

    this._onPointerMove = ev => {
      const cell = this._hitCell(ev);
      if (cell) {
        const { x, z } = this.gridToWorld(cell.r, cell.c);
        this.hoverGroup.position.set(x, this.zones[`${cell.r},${cell.c}`] === 'bath' ? 0.052 : 0.025, z);
        this.hoverGroup.visible = true;
        this.onCellHover(cell.r, cell.c);
      } else {
        this.hoverGroup.visible = false;
        this.onCellHover(null, null);
      }
    };

    this._onPointerUp = ev => {
      if (!this.downPos) return;
      const dist = Math.hypot(ev.clientX - this.downPos.x, ev.clientY - this.downPos.y);
      const btn = this.downPos.button;
      this.downPos = null;
      if (dist <= 5 && (btn === 0 || btn === 2)) {
        const cell = this._hitCell(ev);
        if (cell) this.onCellClick(cell.r, cell.c, btn === 2);
      }
    };

    this._onPointerLeave = () => {
      this.hoverGroup.visible = false;
      this.onCellHover(null, null);
    };

    this._onContextMenu = ev => ev.preventDefault();

    dom.addEventListener('pointerdown', this._onPointerDown);
    dom.addEventListener('pointermove', this._onPointerMove);
    dom.addEventListener('pointerup', this._onPointerUp);
    dom.addEventListener('pointerleave', this._onPointerLeave);
    dom.addEventListener('contextmenu', this._onContextMenu);

    this._ro = new ResizeObserver(() => {
      if (this.disposed) return;
      const w = Math.max(this.container.clientWidth, 260);
      const h = Math.max(this.container.clientHeight, 440);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    });
    this._ro.observe(this.container);
  }

  _animate = () => {
    if (this.disposed) return;
    this._raf = requestAnimationFrame(this._animate);
    this.controls.update();

    for (const rotor of this.spinners) {
      rotor.rotation.z -= 0.14;
    }

    const cp = this.camera.position;
    if (this.walls.north) this.walls.north.visible = cp.z > -0.15;
    if (this.walls.south) this.walls.south.visible = cp.z < 0.15;
    if (this.walls.west) this.walls.west.visible = cp.x > -0.15;
    if (this.walls.east) this.walls.east.visible = cp.x < 0.15;

    this.renderer.render(this.scene, this.camera);
  };

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this._raf);
    if (this._ro) this._ro.disconnect();
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this._onPointerDown);
    dom.removeEventListener('pointermove', this._onPointerMove);
    dom.removeEventListener('pointerup', this._onPointerUp);
    dom.removeEventListener('pointerleave', this._onPointerLeave);
    dom.removeEventListener('contextmenu', this._onContextMenu);
    disposeObjectTree(this.roomGroup);
    disposeObjectTree(this.floorTilesGroup);
    disposeObjectTree(this.furnitureGroup);
    disposeObjectTree(this.hoverGroup);
    this.controls.dispose();
    this.renderer.dispose();
  }
}

window.Room3D = {
  mount(container, opts) {
    return new Room3DViewer(container, opts);
  },
};
window.dispatchEvent(new CustomEvent('room3d-ready'));
