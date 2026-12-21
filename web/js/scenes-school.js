import {elements} from "./elements.js";
/*
 * 答案群岛 · 原理实验室 — 九间学科社团的原创 3D 原理场景
 * 全部几何体由 Three.js 基础几何与程序化网格构造，无外部图片 / 模型 / 字体。
 * original 3D geometry © 2026 罗天祥
 */
import * as THREE from "../vendor/three.module.min.js";

const TAU = Math.PI * 2;
const PI = Math.PI;
const HALF_PI = Math.PI / 2;
const DEG = Math.PI / 180;
const UP = new THREE.Vector3(0, 1, 0);

/* ------------------------------------------------------------------ *
 * 通用小工具：调色、随机、发光贴图、锚点、动画时钟与资源释放
 * ------------------------------------------------------------------ */

function toColor(value, fallback) {
  if (value && value.isColor) return value.clone();
  try {
    return new THREE.Color(value == null ? fallback : value);
  } catch (err) {
    return new THREE.Color(fallback);
  }
}

function readCtx(ctx) {
  const c = ctx || {};
  return {
    accent: toColor(c.accent, "#7fe3d4"),
    accent2: toColor(c.accent2, "#ff8a6f"),
    reduced: !!c.reduced,
  };
}

function mix(a, b, t) {
  const ca = a && a.isColor ? a : new THREE.Color(a);
  const cb = b && b.isColor ? b : new THREE.Color(b);
  return ca.clone().lerp(cb, Math.max(0, Math.min(1, t)));
}

function lighten(color, t) {
  return mix(color, "#ffffff", t);
}

function darken(color, t) {
  return mix(color, "#02070b", t);
}

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function smooth01(v) {
  const x = clamp(v, 0, 1);
  return x * x * (3 - 2 * x);
}

function wrap(value, min, max) {
  const span = max - min;
  return (((value - min) % span) + span) % span + min;
}

function rng(seed) {
  let a = (seed == null ? 1 : seed) >>> 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function addAnchor(parent, anchors, id, x = 0, y = 0, z = 0) {
  const node = new THREE.Object3D();
  node.name = "anchor:" + id;
  node.position.set(x, y, z);
  parent.add(node);
  anchors[id] = node;
  return node;
}

/* 以 DataTexture 生成柔和径向光晕 / 十字星芒，不触碰 DOM。 */
function makeGlowTexture(size = 64) {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = ((x + 0.5) / size) * 2 - 1;
      const dy = ((y + 0.5) / size) * 2 - 1;
      const d = Math.sqrt(dx * dx + dy * dy);
      const soft = Math.pow(Math.max(0, 1 - d), 2.35);
      const core = Math.pow(Math.max(0, 1 - d * 2.4), 3);
      const i = (y * size + x) * 4;
      data[i] = 255;
      data[i + 1] = 255;
      data[i + 2] = 255;
      data[i + 3] = Math.round(clamp(soft * 0.86 + core * 0.14, 0, 1) * 255);
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function makeSparkTexture(size = 64) {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = ((x + 0.5) / size) * 2 - 1;
      const dy = ((y + 0.5) / size) * 2 - 1;
      const d = Math.sqrt(dx * dx + dy * dy);
      const soft = Math.pow(Math.max(0, 1 - d), 3.2) * 0.7;
      const rayH = Math.exp(-Math.abs(dy) * 21) * Math.pow(Math.max(0, 1 - Math.abs(dx)), 2.2);
      const rayV = Math.exp(-Math.abs(dx) * 21) * Math.pow(Math.max(0, 1 - Math.abs(dy)), 2.2);
      const u = (dx + dy) * 0.7071;
      const v = (dx - dy) * 0.7071;
      const rayD = (Math.exp(-Math.abs(v) * 30) * Math.pow(Math.max(0, 1 - Math.abs(u)), 3) + Math.exp(-Math.abs(u) * 30) * Math.pow(Math.max(0, 1 - Math.abs(v)), 3)) * 0.35;
      const i = (y * size + x) * 4;
      data[i] = 255;
      data[i + 1] = 255;
      data[i + 2] = 255;
      data[i + 3] = Math.round(clamp(soft + rayH * 0.85 + rayV * 0.85 + rayD, 0, 1) * 255);
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function glowMat(color, opacity = 0.65, extra = {}) {
  return new THREE.MeshBasicMaterial({
    color: color && color.isColor ? color : new THREE.Color(color),
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
    ...extra,
  });
}

function glowSprite(tex, color, size, opacity = 0.6) {
  const material = new THREE.SpriteMaterial({
    map: tex,
    color: color && color.isColor ? color : new THREE.Color(color),
    transparent: true,
    opacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(size, size, 1);
  return sprite;
}

function lineObj(points, color, opacity = 0.5, closed = false, extra = {}) {
  const geometry = new THREE.BufferGeometry().setFromPoints(points);
  const material = new THREE.LineBasicMaterial({
    color: color && color.isColor ? color : new THREE.Color(color),
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
    ...extra,
  });
  return closed ? new THREE.LineLoop(geometry, material) : new THREE.Line(geometry, material);
}

function curveThrough(points, closed = false) {
  return new THREE.CatmullRomCurve3(points, closed, "centripetal", 0.5);
}

function tubeMesh(curve, radius, material, tubularSegments = 64, radialSegments = 6, closed = false) {
  return new THREE.Mesh(new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, closed), material);
}

/*
 * 统一的动画节拍：只有 dt > 0 才推进内部时钟，所以引擎“暂停”时场景会静止；
 * reduced 模式完全不播放连续动画。仍保留 t 参数，兼容只传 t 的调用方。
 */
function makeLoop(reduced, animate) {
  let clock = 0;
  let lastT = null;
  return {
    get time() {
      return clock;
    },
    refresh() {
      animate(clock);
    },
    update(t, dt) {
      if (reduced) return;
      let step = 0;
      if (Number.isFinite(dt)) {
        step = clamp(dt, 0, 0.1);
      } else if (Number.isFinite(t)) {
        if (lastT !== null) step = clamp(t - lastT, 0, 0.1);
      }
      if (Number.isFinite(t)) lastT = t;
      clock += step;
      animate(clock);
    },
  };
}

function disposeGroup(root) {
  if (!root) return;
  const geos = new Set();
  const mats = new Set();
  const maps = new Set();
  root.traverse((obj) => {
    if (obj.geometry && !geos.has(obj.geometry)) {
      geos.add(obj.geometry);
      obj.geometry.dispose();
    }
    const materials = Array.isArray(obj.material) ? obj.material : obj.material ? [obj.material] : [];
    for (const mat of materials) {
      if (!mat || mats.has(mat)) continue;
      mats.add(mat);
      for (const key of ["map", "alphaMap", "emissiveMap", "normalMap", "roughnessMap"]) {
        const tex = mat[key];
        if (tex && tex.isTexture && !maps.has(tex)) {
          maps.add(tex);
          tex.dispose();
        }
      }
      mat.dispose();
    }
  });
  root.clear();
}

/* ================================================================== *
 * 01 语文 · 《春望》四幕诗境
 * 四座发光拱门沿一条上扬的折线次第升起，中央是悬浮的纸卷与水墨山河。
 * ================================================================== */

function buildChinese(rawCtx) {
  const { accent, accent2, reduced } = readCtx(rawCtx);
  const group = new THREE.Group();
  group.name = "chinese:four-act-poem";
  group.position.y = -0.14;
  const anchors = {};
  const glowMap = makeGlowTexture();
  const random = rng(0x5c4a2026);

  const coral = mix(accent2, "#ff7864", 0.22);
  const peach = mix(accent, "#ffe3c2", 0.42);
  const paper = mix(accent, "#fff2dc", 0.74);
  const teal = mix("#43c8bf", accent2, 0.04);
  const tealDeep = mix("#17656a", "#0a2b30", 0.22);
  const ink = new THREE.Color("#0b1b21");
  const gold = mix("#ffd489", accent, 0.24);
  const stageColors = [teal, mix(teal, paper, 0.54), coral, gold];
  const stageHalos = [];
  const motifs = [];
  const arcMotes = [];

  /* —— 后景：一轮升起的月弧，把四幕串成圆形时间线 —— */
  const backArcGroup = new THREE.Group();
  group.add(backArcGroup);
  for (let layer = 0; layer < 2; layer++) {
    const pts = [];
    const rx = 2.46 - layer * 0.24;
    const ry = 1.78 - layer * 0.18;
    for (let i = 0; i <= 72; i++) {
      const phi = (0.055 + 0.89 * (i / 72)) * PI;
      pts.push(new THREE.Vector3(Math.cos(phi) * rx, 0.18 + Math.sin(phi) * ry, -0.92 - layer * 0.08));
    }
    const arc = lineObj(pts, layer === 0 ? gold : teal, layer === 0 ? 0.28 : 0.16);
    backArcGroup.add(arc);
    if (layer === 0) {
      for (let i = 0; i < 11; i++) {
        const k = 0.09 + (i / 10) * 0.82;
        const phi = k * PI;
        const sprite = glowSprite(glowMap, i % 3 === 0 ? teal : i % 3 === 1 ? gold : coral, 0.22 + (i % 2) * 0.08, 0.55);
        sprite.position.set(Math.cos(phi) * rx, 0.18 + Math.sin(phi) * ry, -0.88);
        backArcGroup.add(sprite);
        arcMotes.push({ sprite, base: sprite.material.opacity, phase: i * 0.7 });
      }
    }
  }

  /* —— 中央诗卷 —— */
  const scrollRoot = new THREE.Group();
  scrollRoot.position.set(0, 0.12, 0.14);
  scrollRoot.name = "poem-scroll";
  group.add(scrollRoot);
  const SW = 1.62;
  const SH = 1.42;
  const scrollHalo = glowSprite(glowMap, mix(paper, gold, 0.4), 3.3, 0.2);
  scrollHalo.position.set(0, 0.04, -0.38);
  scrollRoot.add(scrollHalo);

  const sheetPoint = (u, v, lift = 0, target = new THREE.Vector3()) => {
    const x = u * SW * 0.5;
    const y = v * SH * 0.5;
    const z = 0.16 - 0.12 * u * u + 0.018 * Math.cos(v * 2.0 + u * 1.4) + lift;
    return target.set(x, y, z);
  };
  const NU = 34;
  const NV = 28;
  const sheetPositions = [];
  const sheetIndices = [];
  for (let j = 0; j <= NV; j++) {
    for (let i = 0; i <= NU; i++) {
      const u = -1 + (2 * i) / NU;
      const v = -1 + (2 * j) / NV;
      const p = sheetPoint(u, v, 0);
      sheetPositions.push(p.x, p.y, p.z);
    }
  }
  for (let j = 0; j < NV; j++) {
    for (let i = 0; i < NU; i++) {
      const a = j * (NU + 1) + i;
      const b = a + 1;
      const c = a + (NU + 1);
      const d = c + 1;
      sheetIndices.push(a, c, b, b, c, d);
    }
  }
  const sheetGeo = new THREE.BufferGeometry();
  sheetGeo.setAttribute("position", new THREE.Float32BufferAttribute(sheetPositions, 3));
  sheetGeo.setIndex(sheetIndices);
  sheetGeo.computeVertexNormals();
  const paperMat = new THREE.MeshPhysicalMaterial({
    color: paper,
    roughness: 0.7,
    metalness: 0.04,
    clearcoat: 0.35,
    clearcoatRoughness: 0.55,
    side: THREE.DoubleSide,
    emissive: mix(paper, coral, 0.16),
    emissiveIntensity: 0.2,
  });
  const sheet = new THREE.Mesh(sheetGeo, paperMat);
  scrollRoot.add(sheet);

  const mapShapeToScroll = (geometry, lift) => {
    const pos = geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const sx = pos.getX(i);
      const sy = pos.getY(i);
      const p = sheetPoint(sx / (SW * 0.5), sy / (SH * 0.5), lift);
      pos.setXYZ(i, p.x, p.y, p.z);
    }
    pos.needsUpdate = true;
    geometry.computeVertexNormals();
    return geometry;
  };
  const addScrollGeometry = (geometry, lift, material) => {
    const geo = mapShapeToScroll(geometry, lift);
    const mesh = new THREE.Mesh(geo, material);
    scrollRoot.add(mesh);
    return mesh;
  };
  const addScrollShape = (shape, lift, material) => addScrollGeometry(new THREE.ShapeGeometry(shape, 18), lift, material);
  const polyShape = (points) => {
    const s = new THREE.Shape();
    s.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) s.lineTo(points[i][0], points[i][1]);
    s.closePath();
    return s;
  };

  /* 纸上水墨：远山、近山、淡日、题诗墨痕、朱印与一道溪光 */
  const farMountains = polyShape([
    [-0.68, -0.62], [-0.68, -0.48], [-0.61, -0.39], [-0.53, -0.43], [-0.43, -0.22],
    [-0.33, -0.34], [-0.21, -0.10], [-0.08, -0.28], [0.05, -0.16], [0.19, -0.34],
    [0.33, -0.22], [0.46, -0.41], [0.60, -0.30], [0.68, -0.47], [0.68, -0.62],
  ]);
  addScrollShape(farMountains, 0.036, new THREE.MeshPhysicalMaterial({
    color: mix(ink, tealDeep, 0.42), roughness: 0.94, metalness: 0, side: THREE.DoubleSide,
    transparent: true, opacity: 0.74,
  }));
  const nearMountains = polyShape([
    [-0.68, -0.64], [-0.59, -0.53], [-0.48, -0.57], [-0.32, -0.43], [-0.17, -0.55],
    [-0.03, -0.42], [0.12, -0.52], [0.27, -0.44], [0.44, -0.55], [0.58, -0.49],
    [0.68, -0.58], [0.68, -0.65],
  ]);
  addScrollShape(nearMountains, 0.048, new THREE.MeshPhysicalMaterial({
    color: mix(tealDeep, ink, 0.28), roughness: 0.92, metalness: 0, side: THREE.DoubleSide,
    transparent: true, opacity: 0.86,
  }));

  const sunGeo = new THREE.CircleGeometry(0.105, 36);
  sunGeo.translate(0.555, 0.38, 0);
  addScrollGeometry(sunGeo, 0.036, new THREE.MeshPhysicalMaterial({
    color: mix(coral, "#ffbf8f", 0.3), emissive: coral, emissiveIntensity: 0.5,
    roughness: 0.8, metalness: 0, side: THREE.DoubleSide, transparent: true, opacity: 0.9,
  }));
  const sunHaloGeo = new THREE.CircleGeometry(0.17, 36);
  sunHaloGeo.translate(0.555, 0.38, 0);
  addScrollGeometry(sunHaloGeo, 0.033, new THREE.MeshBasicMaterial({
    color: coral, transparent: true, opacity: 0.13, blending: THREE.AdditiveBlending,
    depthWrite: false, toneMapped: false, side: THREE.DoubleSide,
  }));

  /* 抽象题诗：两列错落的墨痕，DOM 才是真正可读的诗句 */
  const brushMat = new THREE.MeshPhysicalMaterial({
    color: mix(ink, "#1d4c4e", 0.35), roughness: 0.96, metalness: 0,
    side: THREE.DoubleSide, transparent: true, opacity: 0.84,
  });
  const brushMarks = [
    [-0.435, 0.535, 0.125, 0.033, -0.06], [-0.435, 0.39, 0.095, 0.026, 0.04],
    [-0.435, 0.26, 0.11, 0.03, -0.03], [-0.435, 0.125, 0.08, 0.024, 0.05],
    [0.365, 0.525, 0.10, 0.028, 0.04], [0.365, 0.385, 0.12, 0.031, -0.05],
    [0.365, 0.24, 0.088, 0.024, 0.03], [0.365, 0.105, 0.105, 0.028, -0.04],
  ];
  for (const [cx, cy, len, wid, tilt] of brushMarks) {
    const s = new THREE.Shape();
    s.moveTo(cx, cy + len * 0.5);
    s.bezierCurveTo(cx + wid * 1.2, cy + len * 0.34, cx + wid * 1.05, cy + len * 0.02, cx + wid * 0.72 + tilt, cy - len * 0.18);
    s.bezierCurveTo(cx + wid * 0.52, cy - len * 0.36, cx + wid * 0.16, cy - len * 0.47, cx + tilt, cy - len * 0.5);
    s.bezierCurveTo(cx - wid * 0.66, cy - len * 0.37, cx - wid * 0.96, cy - len * 0.08, cx - wid * 0.82 + tilt, cy + len * 0.15);
    s.bezierCurveTo(cx - wid * 0.66, cy + len * 0.36, cx - wid * 0.22, cy + len * 0.48, cx, cy + len * 0.5);
    addScrollShape(s, 0.045, brushMat);
  }

  /* 朱印 */
  const sealShape = new THREE.Shape();
  const sealX = 0.555;
  const sealY = -0.105;
  const sealS = 0.062;
  sealShape.moveTo(sealX - sealS, sealY - sealS + 0.02);
  sealShape.quadraticCurveTo(sealX - sealS, sealY - sealS, sealX - sealS + 0.02, sealY - sealS);
  sealShape.lineTo(sealX + sealS - 0.02, sealY - sealS);
  sealShape.quadraticCurveTo(sealX + sealS, sealY - sealS, sealX + sealS, sealY - sealS + 0.02);
  sealShape.lineTo(sealX + sealS, sealY + sealS - 0.02);
  sealShape.quadraticCurveTo(sealX + sealS, sealY + sealS, sealX + sealS - 0.02, sealY + sealS);
  sealShape.lineTo(sealX - sealS + 0.02, sealY + sealS);
  sealShape.quadraticCurveTo(sealX - sealS, sealY + sealS, sealX - sealS, sealY + sealS - 0.02);
  sealShape.closePath();
  addScrollShape(sealShape, 0.056, new THREE.MeshPhysicalMaterial({
    color: coral, emissive: coral, emissiveIntensity: 0.36, roughness: 0.68,
    metalness: 0.1, side: THREE.DoubleSide,
  }));

  /* 溪光：一条贴着纸面的微光带 */
  const riverPts = [[-0.48, -0.495], [-0.28, -0.55], [-0.06, -0.5], [0.15, -0.575], [0.36, -0.505], [0.53, -0.55]];
  {
    const positions = [];
    const indices = [];
    for (let i = 0; i < riverPts.length; i++) {
      const prev = riverPts[Math.max(0, i - 1)];
      const next = riverPts[Math.min(riverPts.length - 1, i + 1)];
      const dx = next[0] - prev[0];
      const dy = next[1] - prev[1];
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      for (const side of [-1, 1]) {
        const px = riverPts[i][0] + nx * 0.018 * side;
        const py = riverPts[i][1] + ny * 0.018 * side;
        const p = sheetPoint(px / (SW * 0.5), py / (SH * 0.5), 0.054);
        positions.push(p.x, p.y, p.z);
      }
      if (i < riverPts.length - 1) {
        const a = i * 2;
        indices.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const river = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
      color: mix(teal, "#fff2c7", 0.34), transparent: true, opacity: 0.62,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    }));
    scrollRoot.add(river);
  }

  /* 纸卷上下缘描金 */
  for (const v of [-0.975, 0.975]) {
    const edge = [];
    for (let i = 0; i <= 40; i++) edge.push(sheetPoint(-0.985 + (1.97 * i) / 40, v, 0.008));
    scrollRoot.add(lineObj(edge, gold, 0.55));
  }

  /* 卷轴木杆、轴头与束带 */
  const rodMat = new THREE.MeshPhysicalMaterial({
    color: mix(tealDeep, "#0c1b20", 0.35), roughness: 0.3, metalness: 0.55,
    clearcoat: 0.6, clearcoatRoughness: 0.3, emissive: tealDeep, emissiveIntensity: 0.14,
  });
  const rodBandMat = new THREE.MeshPhysicalMaterial({
    color: gold, emissive: gold, emissiveIntensity: 0.5, metalness: 0.6, roughness: 0.28,
  });
  for (const side of [-1, 1]) {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, SH + 0.24, 18), rodMat);
    rod.position.set(side * (SW * 0.5 + 0.085), 0, 0.055);
    scrollRoot.add(rod);
    for (const yy of [-(SH * 0.5 + 0.1), SH * 0.5 + 0.1]) {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.07, 20), rodBandMat);
      cap.position.set(rod.position.x, yy, rod.position.z);
      scrollRoot.add(cap);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.058, 18, 12), rodBandMat);
      knob.position.set(rod.position.x, yy + Math.sign(yy) * 0.06, rod.position.z);
      scrollRoot.add(knob);
    }
    for (const yy of [-0.45, 0, 0.45]) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.011, 8, 28), rodBandMat);
      band.rotation.x = HALF_PI;
      band.position.set(rod.position.x, yy, rod.position.z);
      scrollRoot.add(band);
    }
  }

  /* —— 四座拱门舞台 —— */
  const stageDefs = [
    { id: "qi", x: -2.02, y: -0.86, z: 0.34, color: stageColors[0], motif: "sprout", phase: 0.2 },
    { id: "cheng", x: 1.86, y: -0.52, z: 0.2, color: stageColors[1], motif: "fan", phase: 1.25 },
    { id: "zhuan", x: -1.55, y: 0.62, z: -0.32, color: stageColors[2], motif: "vortex", phase: 2.35 },
    { id: "he", x: 1.72, y: 1.06, z: -0.3, color: stageColors[3], motif: "moon", phase: 3.4 },
  ];
  const studGeo = new THREE.SphereGeometry(0.024, 10, 8);
  const goldenStudMat = new THREE.MeshPhysicalMaterial({
    color: lighten(gold, 0.25), emissive: gold, emissiveIntensity: 1.1, roughness: 0.3, metalness: 0.4,
  });
  const footGeo = new THREE.SphereGeometry(0.066, 16, 12);

  for (let si = 0; si < stageDefs.length; si++) {
    const def = stageDefs[si];
    const stage = new THREE.Group();
    stage.position.set(def.x, def.y, def.z);
    stage.name = "stage-" + def.id;
    group.add(stage);

    const baseMat = new THREE.MeshPhysicalMaterial({
      color: "#102a31", metalness: 0.72, roughness: 0.32, clearcoat: 0.65, clearcoatRoughness: 0.28,
      emissive: def.color, emissiveIntensity: 0.08,
    });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.63, 0.68, 0.075, 48, 1), baseMat);
    stage.add(base);
    const upperLip = new THREE.Mesh(new THREE.TorusGeometry(0.61, 0.018, 8, 84), new THREE.MeshPhysicalMaterial({
      color: darken(def.color, 0.1), emissive: def.color, emissiveIntensity: 1.2, metalness: 0.5, roughness: 0.28,
    }));
    upperLip.rotation.x = HALF_PI;
    upperLip.position.y = 0.04;
    stage.add(upperLip);
    const inlay = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.007, 6, 72), glowMat(lighten(def.color, 0.3), 0.58));
    inlay.rotation.x = HALF_PI;
    inlay.position.y = 0.044;
    stage.add(inlay);
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * TAU + si * 0.6;
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8), goldenStudMat);
      dot.position.set(Math.cos(a) * 0.54, 0.045, Math.sin(a) * 0.54);
      stage.add(dot);
    }

    const archGeo = new THREE.TorusGeometry(0.72, 0.046, 12, 64, PI);
    const archMat = new THREE.MeshPhysicalMaterial({
      color: mix(def.color, "#fff6e8", 0.12), emissive: def.color, emissiveIntensity: 1.28,
      metalness: 0.42, roughness: 0.28,
    });
    const arch = new THREE.Mesh(archGeo, archMat);
    arch.position.y = 0.05;
    stage.add(arch);
    const ghostArch = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.009, 6, 64, PI), glowMat(lighten(def.color, 0.32), 0.38));
    ghostArch.position.set(0, 0.05, -0.045);
    stage.add(ghostArch);

    for (const side of [-1, 1]) {
      const foot = new THREE.Mesh(footGeo, new THREE.MeshPhysicalMaterial({
        color: mix(def.color, "#fff6e8", 0.16), emissive: def.color, emissiveIntensity: 1.1,
        metalness: 0.5, roughness: 0.25,
      }));
      foot.position.set(side * 0.72, 0.055, 0);
      stage.add(foot);
    }
    for (let k = 0; k < 6; k++) {
      const a = PI * (0.14 + k * 0.144);
      const stud = new THREE.Mesh(studGeo, goldenStudMat);
      stud.position.set(Math.cos(a) * 0.72, 0.05 + Math.sin(a) * 0.72, 0.045);
      stage.add(stud);
    }
    const keystone = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), new THREE.MeshPhysicalMaterial({
      color: lighten(gold, 0.3), emissive: def.color, emissiveIntensity: 1.5, metalness: 0.45, roughness: 0.24,
    }));
    keystone.position.set(0, 0.05 + 0.72 + 0.085, 0.02);
    keystone.rotation.z = PI / 4;
    stage.add(keystone);

    const glow = glowSprite(glowMap, def.color, 1.75, 0.19);
    glow.position.set(0, 0.38, -0.1);
    stage.add(glow);
    stageHalos.push({ mat: glow.material, base: 0.19, phase: def.phase });
    const smallGlow = glowSprite(glowMap, lighten(def.color, 0.3), 0.7, 0.38);
    smallGlow.position.set(0, 0.84, 0.06);
    stage.add(smallGlow);

    /* 四幕各自的中心意象 */
    const motif = new THREE.Group();
    motif.name = "motif-" + def.motif;
    stage.add(motif);
    let spinner = null;
    if (def.motif === "sprout") {
      const stemMat = new THREE.MeshPhysicalMaterial({
        color: mix(teal, "#e8fff4", 0.15), emissive: teal, emissiveIntensity: 0.62, roughness: 0.36, metalness: 0.22,
      });
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.03, 0.37, 9), stemMat);
      stem.position.set(0, 0.245, 0);
      motif.add(stem);
      const leafGeo = new THREE.SphereGeometry(1, 16, 10);
      const leafMat = new THREE.MeshPhysicalMaterial({
        color: mix(teal, paper, 0.26), emissive: teal, emissiveIntensity: 0.42, roughness: 0.26,
        metalness: 0.08, clearcoat: 0.8, clearcoatRoughness: 0.22,
      });
      const leafL = new THREE.Mesh(leafGeo, leafMat);
      leafL.scale.set(0.105, 0.22, 0.035);
      leafL.position.set(-0.105, 0.35, 0.015);
      leafL.rotation.z = 0.62;
      motif.add(leafL);
      const leafR = new THREE.Mesh(leafGeo, leafMat);
      leafR.scale.set(0.115, 0.235, 0.037);
      leafR.position.set(0.112, 0.395, 0.012);
      leafR.rotation.z = -0.66;
      motif.add(leafR);
      const budMat = new THREE.MeshPhysicalMaterial({
        color: gold, emissive: gold, emissiveIntensity: 1.55, roughness: 0.28, metalness: 0.25,
      });
      const bud = new THREE.Mesh(new THREE.SphereGeometry(0.062, 18, 12), budMat);
      bud.position.set(0, 0.475, 0.015);
      motif.add(bud);
      const halo = glowSprite(glowMap, teal, 0.82, 0.34);
      halo.position.set(0, 0.4, -0.02);
      motif.add(halo);
    } else if (def.motif === "fan") {
      const cols = [gold, paper, coral];
      for (let i = 0; i < 3; i++) {
        const arc = new THREE.Mesh(
          new THREE.TorusGeometry(0.205 + i * 0.115, 0.023 - i * 0.003, 8, 44, PI * 1.08),
          new THREE.MeshPhysicalMaterial({
            color: lighten(cols[i], 0.12), emissive: i === 2 ? coral : gold, emissiveIntensity: 0.78,
            metalness: 0.38, roughness: 0.3,
          })
        );
        arc.position.set(0, 0.21, i * 0.028 - 0.035);
        arc.rotation.z = -0.54 - i * 0.055;
        motif.add(arc);
        for (const side of [-1, 1]) {
          const endA = arc.rotation.z + (side < 0 ? PI * 1.08 : 0);
          const bead = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 9), goldenStudMat);
          bead.position.set(Math.cos(endA) * (0.205 + i * 0.115), 0.21 + Math.sin(endA) * (0.205 + i * 0.115), i * 0.028 - 0.005);
          motif.add(bead);
        }
      }
      const halo = glowSprite(glowMap, gold, 0.95, 0.3);
      halo.position.set(0, 0.38, -0.03);
      motif.add(halo);
    } else if (def.motif === "vortex") {
      const pts = [];
      for (let k = 0; k <= 64; k++) {
        const u = k / 64;
        const a = 0.35 + u * TAU * 2.15;
        const r = 0.045 + 0.3 * u;
        pts.push(new THREE.Vector3(Math.cos(a) * r, 0.355 + Math.sin(a) * r * 0.84, 0.045 * Math.sin(u * 9.0)));
      }
      const spiralMat = new THREE.MeshPhysicalMaterial({
        color: lighten(coral, 0.1), emissive: coral, emissiveIntensity: 1.18, metalness: 0.28, roughness: 0.3,
      });
      const spiral = tubeMesh(curveThrough(pts), 0.023, spiralMat, 120, 6, false);
      motif.add(spiral);
      const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.075, 20, 14), new THREE.MeshPhysicalMaterial({
        color: lighten(gold, 0.25), emissive: gold, emissiveIntensity: 1.55, roughness: 0.24, metalness: 0.28,
      }));
      pearl.position.set(0, 0.355, 0);
      motif.add(pearl);
      for (let k = 0; k < 4; k++) {
        const a = 1.1 + k * 1.48;
        const bead = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 8), new THREE.MeshPhysicalMaterial({
          color: lighten(peach, 0.2), emissive: coral, emissiveIntensity: 0.9, roughness: 0.32,
        }));
        bead.position.set(Math.cos(a) * 0.35, 0.355 + Math.sin(a) * 0.29, 0.03);
        motif.add(bead);
      }
      const halo = glowSprite(glowMap, coral, 0.95, 0.34);
      halo.position.set(0, 0.36, -0.03);
      motif.add(halo);
    } else {
      const moonPivot = new THREE.Group();
      moonPivot.position.set(0, 0.425, 0);
      motif.add(moonPivot);
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.195, 32, 22), new THREE.MeshPhysicalMaterial({
        color: mix(paper, gold, 0.48), emissive: gold, emissiveIntensity: 1.15, roughness: 0.22,
        metalness: 0.18, clearcoat: 0.9, clearcoatRoughness: 0.16,
      }));
      moonPivot.add(orb);
      const ringMat = glowMat(lighten(gold, 0.18), 0.84);
      const ringGeo = new THREE.TorusGeometry(0.335, 0.013, 8, 72);
      const ringA = new THREE.Mesh(ringGeo, ringMat);
      ringA.rotation.x = 1.02;
      ringA.rotation.z = 0.22;
      moonPivot.add(ringA);
      const ringB = new THREE.Mesh(ringGeo, ringMat);
      ringB.rotation.x = -0.92;
      ringB.rotation.z = -0.34;
      ringB.scale.setScalar(0.86);
      moonPivot.add(ringB);
      const halo = glowSprite(glowMap, gold, 1.35, 0.5);
      halo.position.set(0, 0.02, -0.04);
      moonPivot.add(halo);
      spinner = moonPivot;
      for (let k = 0; k < 3; k++) {
        const a = k * 2.09 + 0.4;
        const star = glowSprite(glowMap, paper, 0.2, 0.65);
        star.position.set(Math.cos(a) * 0.44, 0.425 + Math.sin(a) * 0.34, 0.06);
        motif.add(star);
        arcMotes.push({ sprite: star, base: 0.6, phase: k * 1.3 + 0.8 });
      }
    }
    motifs.push({ motif, stage, spinner, phase: def.phase, baseY: 0 });
    addAnchor(stage, anchors, def.id, 0, 0.98, 0.11);
  }

  /* —— 落花：34 片带中脉折面的纸色花瓣 —— */
  const petalGeo = new THREE.BufferGeometry();
  petalGeo.setAttribute("position", new THREE.Float32BufferAttribute([
    0, 0.11, 0.012, -0.052, 0.02, 0.0, 0, -0.07, 0.0, 0.052, 0.02, 0.0, 0, 0.022, 0.038,
  ], 3));
  petalGeo.setIndex([0, 1, 4, 0, 4, 3, 1, 2, 4, 4, 2, 3]);
  petalGeo.computeVertexNormals();
  const petalMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, roughness: 0.58, metalness: 0.03, side: THREE.DoubleSide,
    emissive: mix(coral, "#ffe1b8", 0.4), emissiveIntensity: 0.48,
  });
  const PETALS = 36;
  const petals = new THREE.InstancedMesh(petalGeo, petalMat, PETALS);
  petals.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  petals.frustumCulled = false;
  const petalData = [];
  const petalPalette = [coral, mix(coral, paper, 0.55), paper, gold, mix(peach, coral, 0.35)];
  const dummy = new THREE.Object3D();
  for (let i = 0; i < PETALS; i++) {
    petalData.push({
      ang: random() * TAU,
      radius: 0.8 + random() * 1.85,
      y0: -1.15 + random() * 2.9,
      fall: 0.035 + random() * 0.055,
      orbit: (random() < 0.5 ? -1 : 1) * (0.04 + random() * 0.09),
      sway: 0.12 + random() * 0.22,
      phase: random() * TAU,
      rx: random() * 1.2 - 0.6,
      ry: random() * TAU,
      rz: random() * 1.2 - 0.6,
      spin: (random() - 0.5) * 0.8,
      scale: 0.72 + random() * 0.72,
    });
    petals.setColorAt(i, petalPalette[Math.floor(random() * petalPalette.length)]);
  }
  if (petals.instanceColor) petals.instanceColor.needsUpdate = true;
  group.add(petals);
  const putPetals = (time) => {
    for (let i = 0; i < PETALS; i++) {
      const p = petalData[i];
      const a = p.ang + time * p.orbit;
      const y = wrap(p.y0 - 1.3 - time * p.fall, 0, 3.1) + 1.3;
      dummy.position.set(
        Math.cos(a) * p.radius + Math.sin(time * 0.5 + p.phase) * p.sway,
        y + Math.sin(time * 0.65 + p.phase) * 0.12,
        Math.sin(a) * p.radius * 0.68 + 0.08
      );
      dummy.rotation.set(p.rx + time * 0.24 * p.spin, p.ry + time * 0.3 * p.orbit, p.rz + Math.sin(time * 0.5 + p.phase) * 0.6);
      dummy.scale.setScalar(p.scale);
      dummy.updateMatrix();
      petals.setMatrixAt(i, dummy.matrix);
    }
    petals.instanceMatrix.needsUpdate = true;
  };

  /* —— 墨尘：细小的青/金/珊瑚光点，在卷轴周围缓慢上浮 —— */
  const DUST = 42;
  const dustPos = new Float32Array(DUST * 3);
  const dustCol = new Float32Array(DUST * 3);
  const dustData = [];
  const dustPalette = [teal, gold, paper, coral];
  for (let i = 0; i < DUST; i++) {
    const c = dustPalette[i % dustPalette.length];
    dustCol[i * 3] = c.r;
    dustCol[i * 3 + 1] = c.g;
    dustCol[i * 3 + 2] = c.b;
    dustData.push({
      x: (random() - 0.5) * 4.8,
      y: -1.2 + random() * 2.9,
      z: (random() - 0.5) * 2.6 - 0.1,
      phase: random() * TAU,
      speed: 0.06 + random() * 0.08,
      sway: 0.12 + random() * 0.22,
    });
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
  dustGeo.setAttribute("color", new THREE.BufferAttribute(dustCol, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
    size: 0.075, map: glowMap, vertexColors: true, transparent: true, opacity: 0.62,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, toneMapped: false,
  }));
  dust.frustumCulled = false;
  group.add(dust);
  const putDust = (time) => {
    const pos = dustGeo.attributes.position;
    for (let i = 0; i < DUST; i++) {
      const d = dustData[i];
      pos.setXYZ(
        i,
        d.x + Math.sin(time * 0.28 + d.phase) * d.sway,
        wrap(d.y - 1.25 + time * d.speed, 0, 3.0) + 1.25,
        d.z + Math.cos(time * 0.22 + d.phase) * d.sway * 0.6
      );
    }
    pos.needsUpdate = true;
  };

  const animate = (time) => {
    scrollRoot.position.y = 0.12 + Math.sin(time * 0.55) * 0.045;
    scrollRoot.rotation.y = -0.06 + Math.sin(time * 0.3) * 0.04;
    scrollRoot.rotation.z = Math.sin(time * 0.42) * 0.012;

    for (const m of motifs) {
      m.motif.position.y = Math.sin(time * 0.82 + m.phase) * 0.028;
      m.motif.rotation.y = Math.sin(time * 0.44 + m.phase) * 0.2;
      m.motif.rotation.z = Math.sin(time * 0.52 + m.phase * 0.7) * 0.03;
      if (m.spinner) {
        m.spinner.rotation.y = time * 0.25;
        m.spinner.rotation.x = Math.sin(time * 0.6 + m.phase) * 0.22;
      }
    }
    for (const h of stageHalos) {
      h.mat.opacity = h.base + Math.sin(time * 1.1 + h.phase) * 0.045;
    }
    for (const m of arcMotes) {
      m.sprite.material.opacity = m.base * (0.72 + 0.28 * Math.sin(time * 1.4 + m.phase));
      const s = 1 + Math.sin(time * 1.2 + m.phase) * 0.12;
      m.sprite.scale.setScalar(0.22 * s);
    }
    putPetals(time);
    putDust(time);
  };
  const loop = makeLoop(reduced, animate);
  animate(0);

  return {
    group,
    anchors,
    update(t, dt) { loop.update(t, dt); },
    setVariant() {},
    dispose() { disposeGroup(group); },
  };
}

/* ================================================================== *
 * 09 408 · 存储金字塔与程序局部性
 * 一块悬浮的主板：倾角 CPU 裸片、L1/L2/L3 三层缓存堆、四条 DDR 内存条，
 * 三条并行的数据总线穿过前景，数据包在 CPU 与主存之间往返。
 * ================================================================== */

function buildKaoyan408(rawCtx) {
  const { accent, accent2, reduced } = readCtx(rawCtx);
  const group = new THREE.Group();
  group.name = "kaoyan408:memory-hierarchy";
  group.position.y = 0.02;
  const anchors = {};
  const glowMap = makeGlowTexture();
  const sparkMap = makeSparkTexture();
  const random = rng(0x4082026);

  const cyan = mix("#63edff", accent, 0.12);
  const gold = mix(accent, "#ffe8ae", 0.46);
  const coral = mix(accent2, "#ffa078", 0.28);
  const teal = mix("#62f0d1", accent2, 0.08);
  const violet = mix("#b3a1ff", accent, 0.08);
  const green = mix("#8eeab0", accent2, 0.06);
  const paper = mix("#fff8ea", accent, 0.15);
  const busCol = mix(cyan, "#e9fbff", 0.16);
  const deep = "#06121b";
  const BOARD_TOP = -0.855;

  /* —— 主板 —— */
  const boardMat = new THREE.MeshPhysicalMaterial({
    color: "#0c2029", metalness: 0.66, roughness: 0.35, clearcoat: 0.7, clearcoatRoughness: 0.24,
    emissive: mix(deep, cyan, 0.2), emissiveIntensity: 0.2,
  });
  const board = new THREE.Mesh(roundedPlateGeometry(4.62, 2.28, 0.14, 0.18, 0.012), boardMat);
  board.position.set(-0.12, -0.94, 0.06);
  group.add(board);
  {
    const pts = roundedRectLoopPoints(4.36, 2.02, 0.14, 0, -1).map((p) => new THREE.Vector3(p.x - 0.12, BOARD_TOP + 0.008, p.z + 0.06));
    group.add(lineObj(pts, mix(cyan, "#bffcff", 0.28), 0.42, true));
  }
  for (const [cx, cz] of [[-2.02, -0.74], [1.84, -0.74], [-2.02, 0.86], [1.84, 0.86]]) {
    const hole = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.014, 8, 32), glowMat(gold, 0.58));
    hole.rotation.x = HALF_PI;
    hole.position.set(cx, BOARD_TOP + 0.013, cz);
    group.add(hole);
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.014, 20), new THREE.MeshPhysicalMaterial({
      color: "#1a2a35", metalness: 0.8, roughness: 0.3, emissive: gold, emissiveIntensity: 0.35,
    }));
    pin.position.set(cx, BOARD_TOP + 0.012, cz);
    group.add(pin);
  }
  const backdrop = glowSprite(glowMap, mix(cyan, coral, 0.32), 5.4, 0.15);
  backdrop.position.set(0, 0.12, -0.95);
  group.add(backdrop);

  /* PCB 走线：装饰性的金/青/珊瑚线路与焊盘 */
  {
    const paths = [
      { c: cyan, p: [[-2.12, -0.78], [-1.9, -0.56], [-1.9, -0.38], [-2.02, -0.2], [-2.02, 0.36]] },
      { c: gold, p: [[-1.96, 0.82], [-1.72, 1.02], [-1.3, 1.02], [-1.04, 0.86], [-0.86, 0.76]] },
      { c: cyan, p: [[-0.52, 0.86], [-0.32, 1.02], [0.28, 1.02], [0.56, 0.84], [1.0, 0.66]] },
      { c: coral, p: [[-0.85, -0.7], [-0.62, -0.82], [-0.12, -0.84], [0.12, -0.68], [0.2, -0.36]] },
      { c: gold, p: [[0.52, 0.36], [0.74, 0.58], [1.06, 0.68], [1.36, 0.78], [1.74, 0.84], [2.04, 0.66]] },
      { c: coral, p: [[1.28, -0.74], [1.48, -0.56], [1.74, -0.48], [1.98, -0.34], [2.1, -0.06]] },
      { c: teal, p: [[-2.04, -0.44], [-1.72, -0.62], [-1.46, -0.82], [-1.02, -0.9], [-0.7, -0.78]] },
      { c: cyan, p: [[0.72, -0.56], [1.02, -0.48], [1.24, -0.3], [1.52, -0.16], [1.86, 0.0]] },
    ];
    const segs = [];
    const cols = [];
    const pads = [];
    const padCols = [];
    for (const path of paths) {
      for (let i = 0; i < path.p.length; i++) {
        const [x, z] = path.p[i];
        const yy = BOARD_TOP + 0.007;
        if (i < path.p.length - 1) {
          const [x2, z2] = path.p[i + 1];
          segs.push(new THREE.Vector3(x, yy, z), new THREE.Vector3(x2, yy, z2));
          cols.push(path.c.r, path.c.g, path.c.b, path.c.r, path.c.g, path.c.b);
        }
        if (i === 0 || i === path.p.length - 1) {
          pads.push(x, yy + 0.004, z);
          const cc = lighten(path.c, 0.3);
          padCols.push(cc.r, cc.g, cc.b);
        }
      }
    }
    const lg = new THREE.BufferGeometry().setFromPoints(segs);
    lg.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
    const trace = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({
      vertexColors: true, transparent: true, opacity: 0.48, blending: THREE.AdditiveBlending,
      depthWrite: false, toneMapped: false,
    }));
    trace.renderOrder = 1;
    group.add(trace);
    const pg = new THREE.BufferGeometry();
    pg.setAttribute("position", new THREE.Float32BufferAttribute(pads, 3));
    pg.setAttribute("color", new THREE.Float32BufferAttribute(padCols, 3));
    group.add(new THREE.Points(pg, new THREE.PointsMaterial({
      size: 0.1, map: glowMap, vertexColors: true, transparent: true, opacity: 0.85,
      blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, toneMapped: false,
    })));
  }

  const pulseItems = [];
  const hoverBeams = [];

  /* —— CPU 裸片 —— */
  const cpu = new THREE.Group();
  cpu.position.set(-1.58, 0.28, 0.52);
  cpu.rotation.set(0.36, 0.24, -0.08);
  cpu.name = "cpu";
  group.add(cpu);
  {
    const cpuHalo = glowSprite(glowMap, cyan, 2.5, 0.34);
    cpuHalo.position.set(0, -0.02, -0.1);
    cpu.add(cpuHalo);
    pulseItems.push({ mat: cpuHalo.material, base: 0.34, phase: 0.4 });
    const substrate = new THREE.Mesh(roundedPlateGeometry(1.24, 1.24, 0.1, 0.14, 0.012), new THREE.MeshPhysicalMaterial({
      color: "#0b1c28", metalness: 0.74, roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.22,
      emissive: cyan, emissiveIntensity: 0.09,
    }));
    substrate.position.y = -0.025;
    cpu.add(substrate);
    const goldLoop = lineObj(roundedRectLoopPoints(1.12, 1.12, 0.13, 0.038, -1), gold, 0.68, true);
    cpu.add(goldLoop);
    const die = new THREE.Mesh(roundedPlateGeometry(0.88, 0.88, 0.08, 0.09, 0.012), new THREE.MeshPhysicalMaterial({
      color: "#0d2c3a", emissive: cyan, emissiveIntensity: 0.28, metalness: 0.58, roughness: 0.22,
      clearcoat: 1, clearcoatRoughness: 0.1,
    }));
    die.position.y = 0.06;
    cpu.add(die);
    const tileGeo = roundedPlateGeometry(0.285, 0.285, 0.035, 0.045, 0.008);
    const tileMat = new THREE.MeshPhysicalMaterial({
      color: "#123b4d", emissive: cyan, emissiveIntensity: 0.62, metalness: 0.55, roughness: 0.22,
      clearcoat: 1, clearcoatRoughness: 0.1,
    });
    const tilePos = [[-0.2, -0.17], [0.2, -0.17], [-0.2, 0.17], [0.2, 0.17]];
    for (let i = 0; i < 4; i++) {
      const [tx, tz] = tilePos[i];
      const tile = new THREE.Mesh(tileGeo, tileMat);
      tile.position.set(tx, 0.118, tz);
      cpu.add(tile);
      const coreBar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.012, 0.02), glowMat(i % 2 ? gold : lighten(cyan, 0.3), 0.9));
      coreBar.position.set(tx, 0.142, tz + 0.04);
      cpu.add(coreBar);
      const coreDot = glowSprite(glowMap, i % 2 ? gold : cyan, 0.34, 0.76);
      coreDot.position.set(tx, 0.17, tz - 0.035);
      cpu.add(coreDot);
      pulseItems.push({ mat: coreDot.material, base: 0.76, phase: 0.9 + i * 0.8 });
    }
    const crossMat = glowMat(lighten(cyan, 0.12), 0.88);
    const crossX = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.012, 0.018), crossMat);
    crossX.position.set(0, 0.145, 0);
    cpu.add(crossX);
    const crossZ = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.012, 0.72), crossMat);
    crossZ.position.set(0, 0.145, 0);
    cpu.add(crossZ);
    const emblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), new THREE.MeshPhysicalMaterial({
      color: lighten(gold, 0.3), emissive: gold, emissiveIntensity: 2.0, roughness: 0.2, metalness: 0.4,
    }));
    emblem.position.set(0, 0.195, 0);
    cpu.add(emblem);
    const emblemGlow = glowSprite(sparkMap, lighten(gold, 0.2), 0.52, 0.85);
    emblemGlow.position.set(0, 0.2, 0);
    cpu.add(emblemGlow);
    pulseItems.push({ mat: emblemGlow.material, base: 0.85, phase: 0.2 });
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.1, 14), new THREE.MeshPhysicalMaterial({
        color: "#2a1f15", emissive: gold, emissiveIntensity: 0.62, metalness: 0.68, roughness: 0.28,
      }));
      cap.position.set(sx * 0.5, 0.095, sz * 0.5);
      cpu.add(cap);
      const capTop = glowSprite(glowMap, gold, 0.24, 0.8);
      capTop.position.set(sx * 0.5, 0.155, sz * 0.5);
      cpu.add(capTop);
    }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.012, 8, 72), glowMat(cyan, 0.5));
    ring.rotation.x = HALF_PI;
    ring.position.y = -0.04;
    cpu.add(ring);
  }
  addAnchor(group, anchors, "cpu", -1.62, 0.91, 0.52);

  /* CPU 悬浮光束与主板上的发射环 */
  {
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.44, 0.86, 28, 1, true), new THREE.MeshBasicMaterial({
      color: cyan, transparent: true, opacity: 0.085, blending: THREE.AdditiveBlending, depthWrite: false,
      side: THREE.DoubleSide, toneMapped: false,
    }));
    beam.position.set(-1.58, -0.4, 0.52);
    group.add(beam);
    hoverBeams.push({ mat: beam.material, base: 0.085, phase: 0.4 });
    for (const [r, tube, color, op] of [[0.62, 0.02, cyan, 0.6], [0.46, 0.008, gold, 0.42]]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 8, 64), glowMat(color, op));
      ring.rotation.x = HALF_PI;
      ring.position.set(-1.58, BOARD_TOP + 0.014, 0.52);
      group.add(ring);
      pulseItems.push({ mat: ring.material, base: op, phase: 0.6 });
    }
    const padGlow = glowSprite(glowMap, cyan, 1.5, 0.34);
    padGlow.position.set(-1.58, BOARD_TOP + 0.02, 0.52);
    group.add(padGlow);
    pulseItems.push({ mat: padGlow.material, base: 0.34, phase: 0.8 });
  }

  /* —— 三级缓存堆栈 —— */
  function makeCacheStack(def) {
    const { x, z, baseY, size, layers, color, phase, grid, anchorId, extraAnchor } = def;
    const g = new THREE.Group();
    g.position.set(x, baseY, z);
    g.name = "cache-" + anchorId;
    group.add(g);
    const topSurface = (layers - 1) * 0.092 + 0.025;
    const under = glowSprite(glowMap, color, size * 2.9, 0.28);
    under.position.set(0, -0.08, 0);
    g.add(under);
    pulseItems.push({ mat: under.material, base: 0.28, phase: phase + 0.3 });
    const plinth = new THREE.Mesh(roundedPlateGeometry(size + 0.16, size + 0.16, 0.06, 0.1, 0.01), new THREE.MeshPhysicalMaterial({
      color: "#0c1f2b", metalness: 0.78, roughness: 0.28, clearcoat: 0.7, clearcoatRoughness: 0.22,
      emissive: color, emissiveIntensity: 0.18,
    }));
    plinth.position.y = -0.086;
    g.add(plinth);
    const layerGeo = roundedPlateGeometry(size, size, 0.05, 0.08, 0.009);
    const matA = new THREE.MeshPhysicalMaterial({
      color: mix(darken(color, 0.7), "#0c1a25", 0.28), emissive: color, emissiveIntensity: 0.28,
      metalness: 0.76, roughness: 0.26, clearcoat: 0.85, clearcoatRoughness: 0.2,
    });
    const matB = new THREE.MeshPhysicalMaterial({
      color: mix(darken(color, 0.58), "#10202c", 0.3), emissive: color, emissiveIntensity: 0.44,
      metalness: 0.7, roughness: 0.24, clearcoat: 0.85, clearcoatRoughness: 0.2,
    });
    for (let i = 0; i < layers; i++) {
      const y = i * 0.092;
      const layer = new THREE.Mesh(layerGeo, i % 2 ? matB : matA);
      layer.position.y = y;
      g.add(layer);
      const loop = lineObj(roundedRectLoopPoints(size * 0.94, size * 0.94, 0.07, y + 0.03, -1), lighten(color, 0.26), 0.46, true);
      loop.renderOrder = 3;
      g.add(loop);
    }
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const postH = topSurface + 0.18;
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, postH, 7), glowMat(lighten(color, 0.24), 0.46));
        post.position.set(sx * (size * 0.5 + 0.035), (topSurface + 0.06) * 0.5, sz * (size * 0.5 + 0.035));
        g.add(post);
        const tip = glowSprite(glowMap, lighten(color, 0.25), 0.18, 0.85);
        tip.position.set(post.position.x, topSurface + 0.085, post.position.z);
        g.add(tip);
      }
    }
    const inset = new THREE.Mesh(roundedPlateGeometry(size * 0.56, size * 0.56, 0.022, 0.04, 0.006), new THREE.MeshPhysicalMaterial({
      color: "#081a25", emissive: color, emissiveIntensity: 0.32, metalness: 0.55, roughness: 0.22,
      clearcoat: 0.95, clearcoatRoughness: 0.12,
    }));
    inset.position.y = topSurface + 0.022;
    g.add(inset);
    const crossMat = glowMat(lighten(color, 0.28), 0.86);
    const cx = new THREE.Mesh(new THREE.BoxGeometry(size * 0.46, 0.011, 0.016), crossMat);
    cx.position.set(0, topSurface + 0.042, 0);
    g.add(cx);
    const cz = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.011, size * 0.46), crossMat);
    cz.position.set(0, topSurface + 0.042, 0);
    g.add(cz);
    {
      const gp = [];
      const gc = [];
      const c = lighten(color, 0.35);
      const half = size * 0.2;
      for (let ii = 0; ii < grid; ii++) {
        for (let jj = 0; jj < grid; jj++) {
          const u = grid === 1 ? 0 : -half + (2 * half * ii) / (grid - 1);
          const v = grid === 1 ? 0 : -half + (2 * half * jj) / (grid - 1);
          gp.push(u, topSurface + 0.06, v);
          gc.push(c.r, c.g, c.b);
        }
      }
      const gg = new THREE.BufferGeometry();
      gg.setAttribute("position", new THREE.Float32BufferAttribute(gp, 3));
      gg.setAttribute("color", new THREE.Float32BufferAttribute(gc, 3));
      const ptsMat = new THREE.PointsMaterial({
        size: 0.078, map: glowMap, vertexColors: true, transparent: true, opacity: 0.86,
        blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, toneMapped: false,
      });
      const dots = new THREE.Points(gg, ptsMat);
      g.add(dots);
      pulseItems.push({ mat: ptsMat, base: 0.86, phase: phase + 0.5 });
    }
    addAnchor(g, anchors, anchorId, 0, def.anchorY == null ? topSurface + 0.28 : def.anchorY, def.anchorZ == null ? 0 : def.anchorZ);
    if (extraAnchor) addAnchor(g, anchors, extraAnchor, 0, topSurface + 0.28, 0.04);

    /* 悬浮光束 + 主板发射环 */
    const bottom = baseY - 0.116;
    const height = Math.max(0.15, bottom - BOARD_TOP);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(size * 0.14, size * 0.6, height, 24, 1, true), new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: 0.075, blending: THREE.AdditiveBlending, depthWrite: false,
      side: THREE.DoubleSide, toneMapped: false,
    }));
    beam.position.set(x, BOARD_TOP + height * 0.5, z);
    group.add(beam);
    hoverBeams.push({ mat: beam.material, base: 0.075, phase });
    for (const rr of [size * 0.72, size * 0.52]) {
      const padRing = new THREE.Mesh(new THREE.TorusGeometry(rr, rr > size * 0.6 ? 0.016 : 0.007, 8, 64), glowMat(color, rr > size * 0.6 ? 0.56 : 0.34));
      padRing.rotation.x = HALF_PI;
      padRing.position.set(x, BOARD_TOP + 0.014, z);
      group.add(padRing);
      pulseItems.push({ mat: padRing.material, base: rr > size * 0.6 ? 0.56 : 0.34, phase: phase + 0.7 });
    }
    const padGlow = glowSprite(glowMap, color, size * 2.2, 0.26);
    padGlow.position.set(x, BOARD_TOP + 0.022, z);
    group.add(padGlow);
    pulseItems.push({ mat: padGlow.material, base: 0.26, phase: phase + 0.9 });
    return { g, topSurface };
  }
  makeCacheStack({ x: -0.7, z: 0.22, baseY: 0.4, size: 0.42, layers: 3, color: gold, phase: 0.2, grid: 3, anchorId: "l1", anchorY: 0.76 });
  makeCacheStack({ x: 0.18, z: -0.02, baseY: 0.21, size: 0.58, layers: 4, color: teal, phase: 1.25, grid: 4, anchorId: "l2", anchorY: 0.268, anchorZ: 0.25 });
  makeCacheStack({ x: 1.04, z: -0.16, baseY: 0.02, size: 0.78, layers: 5, color: violet, phase: 2.3, grid: 5, anchorId: "l3" });

  /* —— DRAM：四条立式内存条 —— */
  const dramRoot = new THREE.Group();
  dramRoot.position.set(1.7, -0.22, -0.02);
  dramRoot.name = "dram";
  group.add(dramRoot);
  {
    const sock = new THREE.Mesh(roundedPlateGeometry(1.15, 1.34, 0.13, 0.13, 0.012), new THREE.MeshPhysicalMaterial({
      color: "#0c1d28", metalness: 0.76, roughness: 0.3, clearcoat: 0.7, emissive: coral, emissiveIntensity: 0.16,
    }));
    sock.position.set(1.7, BOARD_TOP + 0.085, 0.01);
    group.add(sock);
    const sockRing = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.012, 8, 72), glowMat(coral, 0.52));
    sockRing.scale.set(0.95, 1.08, 1);
    sockRing.rotation.x = HALF_PI;
    sockRing.position.set(1.7, BOARD_TOP + 0.158, 0.01);
    group.add(sockRing);
    pulseItems.push({ mat: sockRing.material, base: 0.52, phase: 0.4 });
    const dramHalo = glowSprite(glowMap, coral, 2.1, 0.24);
    dramHalo.position.set(1.7, -0.2, -0.05);
    group.add(dramHalo);
    pulseItems.push({ mat: dramHalo.material, base: 0.24, phase: 1.1 });
  }
  {
    const bodyGeo = verticalPlateGeometry(0.68, 0.82, 0.052, 0.055, 0.006);
    const chipGeo = verticalPlateGeometry(0.15, 0.105, 0.018, 0.018, 0.004);
    const pinGeo = new THREE.BoxGeometry(0.025, 0.075, 0.014);
    const pcbMat = new THREE.MeshPhysicalMaterial({
      color: "#0b2029", metalness: 0.56, roughness: 0.36, clearcoat: 0.75, clearcoatRoughness: 0.24,
      emissive: mix(deep, teal, 0.25), emissiveIntensity: 0.25,
    });
    const chipMat = new THREE.MeshPhysicalMaterial({
      color: "#07131c", metalness: 0.5, roughness: 0.34, emissive: cyan, emissiveIntensity: 0.16,
    });
    const pinMat = new THREE.MeshPhysicalMaterial({
      color: lighten(gold, 0.12), metalness: 0.78, roughness: 0.25, emissive: gold, emissiveIntensity: 0.55,
    });
    const accents = [coral, cyan, gold, teal];
    for (let i = 0; i < 4; i++) {
      const g = new THREE.Group();
      g.position.set((i - 1.5) * 0.06, 0, (i - 1.5) * 0.205);
      g.rotation.y = -0.4;
      g.rotation.z = (i - 1.5) * 0.035;
      g.name = "dimm-" + i;
      dramRoot.add(g);
      const body = new THREE.Mesh(bodyGeo, pcbMat);
      g.add(body);
      const accentColor = accents[i];
      const accentMat = new THREE.MeshBasicMaterial({
        color: lighten(accentColor, 0.15), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending,
        depthWrite: false, toneMapped: false,
      });
      const glowEdge = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.68, 0.014), accentMat);
      glowEdge.position.set(0.285, 0.0, 0.038);
      g.add(glowEdge);
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.024, 0.014), accentMat);
      topBar.position.set(-0.06, 0.36, 0.038);
      g.add(topBar);
      for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 2; col++) {
          const cy = 0.235 - row * 0.175;
          const cx = -0.155 + col * 0.3;
          const chip = new THREE.Mesh(chipGeo, chipMat);
          chip.position.set(cx, cy, 0.037);
          g.add(chip);
          const mark = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.012, 0.01), accentMat);
          mark.position.set(cx, cy - 0.028, 0.05);
          g.add(mark);
          const rear = new THREE.Mesh(chipGeo, chipMat);
          rear.scale.set(1.15, 1.15, 1);
          rear.position.set(cx, cy, -0.037);
          rear.rotation.y = PI;
          g.add(rear);
        }
      }
      for (let k = 0; k < 9; k++) {
        const pin = new THREE.Mesh(pinGeo, pinMat);
        pin.position.set(-0.28 + k * 0.07, -0.342, 0.036);
        g.add(pin);
        const pinBack = new THREE.Mesh(pinGeo, pinMat);
        pinBack.position.set(-0.28 + k * 0.07, -0.342, -0.036);
        g.add(pinBack);
      }
      const corner = glowSprite(glowMap, accentColor, 0.34, 0.8);
      corner.position.set(0.3, 0.375, 0.055);
      g.add(corner);
    }
  }
  addAnchor(group, anchors, "ram", 1.78, 0.47, 0.24);

  /* —— 总线：三条并行光轨 + 移动数据包 —— */
  const busBase = [
    new THREE.Vector3(-1.58, -0.5, 0.98), new THREE.Vector3(-1.28, -0.36, 1.03),
    new THREE.Vector3(-0.72, -0.25, 0.95), new THREE.Vector3(-0.14, -0.19, 0.84),
    new THREE.Vector3(0.5, -0.15, 0.73), new THREE.Vector3(1.08, -0.21, 0.64),
    new THREE.Vector3(1.48, -0.34, 0.53), new THREE.Vector3(1.68, -0.45, 0.38),
  ];
  const laneDefs = [
    { offY: 0, offZ: 0, color: busCol, speed: 0.105, radius: 0.019, opacity: 0.64 },
    { offY: 0.06, offZ: 0.16, color: gold, speed: 0.083, radius: 0.015, opacity: 0.64 },
    { offY: -0.06, offZ: -0.16, color: coral, speed: 0.128, radius: 0.015, opacity: 0.64 },
  ];
  const lanes = [];
  const packets = [];
  const packetGeo = new THREE.BoxGeometry(0.088, 0.088, 0.088);
  for (let li = 0; li < laneDefs.length; li++) {
    const def = laneDefs[li];
    const pts = busBase.map((p) => new THREE.Vector3(p.x, p.y + def.offY, p.z + def.offZ));
    const curve = curveThrough(pts);
    const tube = tubeMesh(curve, def.radius, glowMat(def.color, def.opacity), 150, 6, false);
    tube.renderOrder = 4;
    group.add(tube);
    const halo = tubeMesh(curve, 0.066, glowMat(def.color, 0.055), 110, 5, false);
    halo.renderOrder = 3;
    group.add(halo);
    lanes.push({ curve, color: def.color, speed: def.speed });
    for (let k = 0; k < 3; k++) {
      const pg = new THREE.Group();
      const mat = new THREE.MeshPhysicalMaterial({
        color: lighten(def.color, 0.36), emissive: def.color, emissiveIntensity: 1.8, metalness: 0.3, roughness: 0.2,
      });
      const cube = new THREE.Mesh(packetGeo, mat);
      pg.add(cube);
      const haloP = glowSprite(glowMap, lighten(def.color, 0.16), 0.36, 0.8);
      pg.add(haloP);
      group.add(pg);
      packets.push({
        pg, cube, halo: haloP, curve, color: def.color,
        offset: (k / 3 + li * 0.11 + 0.04) % 1, speed: def.speed, phase: k * 2.1 + li,
      });
    }
    for (const u of [0.2, 0.42, 0.63, 0.84]) {
      const j = glowSprite(glowMap, lighten(def.color, 0.2), 0.25, 0.78);
      j.position.copy(curve.getPointAt(u));
      group.add(j);
    }
  }
  {
    const anchorCurve = lanes[0].curve;
    const bp = anchorCurve.getPointAt(0.24);
    addAnchor(group, anchors, "bus", bp.x, bp.y + 0.19, bp.z + 0.02);
  }

  /* 星尘与星芒 */
  const DUST = 86;
  const dpos = new Float32Array(DUST * 3);
  const dcol = new Float32Array(DUST * 3);
  const dpal = [cyan, gold, coral, teal, paper, violet];
  for (let i = 0; i < DUST; i++) {
    const a = random() * TAU;
    const rr = 1.5 + random() * 1.4;
    dpos[i * 3] = Math.cos(a) * rr - 0.1;
    dpos[i * 3 + 1] = -0.75 + random() * 2.05;
    dpos[i * 3 + 2] = Math.sin(a) * rr * 0.8;
    const c = dpal[i % dpal.length];
    dcol[i * 3] = c.r;
    dcol[i * 3 + 1] = c.g;
    dcol[i * 3 + 2] = c.b;
  }
  const dgeo = new THREE.BufferGeometry();
  dgeo.setAttribute("position", new THREE.BufferAttribute(dpos, 3));
  dgeo.setAttribute("color", new THREE.BufferAttribute(dcol, 3));
  const dustMat = new THREE.PointsMaterial({
    size: 0.064, map: glowMap, vertexColors: true, transparent: true, opacity: 0.56,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, toneMapped: false,
  });
  const dust = new THREE.Points(dgeo, dustMat);
  group.add(dust);
  const twinkles = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 0.35;
    const sp = glowSprite(sparkMap, i % 3 === 0 ? gold : i % 3 === 1 ? cyan : coral, 0.52 + (i % 2) * 0.2, 0.8);
    sp.position.set(Math.cos(a) * (2.25 + (i % 3) * 0.2), 0.15 + Math.sin(a * 1.8) * 1.0, Math.sin(a) * 0.85 - 0.4);
    group.add(sp);
    twinkles.push({ sp, base: sp.scale.x, phase: i * 1.33 });
  }

  const TMP = new THREE.Vector3();
  const animate = (time) => {
    for (const p of packets) {
      const u = wrap(p.offset + time * p.speed, 0, 1);
      p.curve.getPointAt(u, TMP);
      p.pg.position.copy(TMP);
      p.cube.rotation.set(time * 0.7 + p.phase, time * 0.9 + p.phase * 0.5, time * 0.5);
      const tw = 0.82 + 0.18 * Math.sin(time * 2.4 + p.phase);
      p.halo.scale.setScalar(0.36 * tw);
      p.halo.material.opacity = 0.62 + 0.22 * tw;
    }
    for (const item of pulseItems) {
      item.mat.opacity = item.base * (0.8 + 0.2 * Math.sin(time * 1.15 + item.phase));
    }
    for (const b of hoverBeams) {
      b.mat.opacity = b.base * (0.82 + 0.18 * Math.sin(time * 1.0 + b.phase));
    }
    for (const t of twinkles) {
      const tw = 0.62 + 0.38 * Math.sin(time * 1.5 + t.phase);
      t.sp.material.opacity = 0.38 + 0.42 * tw;
      t.sp.scale.setScalar(t.base * (0.8 + 0.26 * tw));
    }
    dust.rotation.y = time * 0.026;
    dustMat.opacity = 0.5 + Math.sin(time * 0.85) * 0.07;
    backdrop.material.opacity = 0.14 + Math.sin(time * 0.7) * 0.03;
  };
  const loop = makeLoop(reduced, animate);
  animate(0);

  return {
    group,
    anchors,
    update(t, dt) { loop.update(t, dt); },
    setVariant() {},
    dispose() { disposeGroup(group); },
  };
}

export const SCHOOL_SCENES = {
  chinese: buildChinese,
  math: buildMath,
  english: buildEnglish,
  physics: buildPhysics,
  chemistry: buildChemistry,
  biology: buildBiology,
  history: buildHistory,
  geography: buildGeography,
  kaoyan408: buildKaoyan408,
};

/* ================================================================== *
 * 05 化学 · 原子结构：Na / Cl 电子层排布（旗舰场景）
 * 由静电力学实验室式底座托起：发光核子团、K/L/M 三层倾斜轨道、自转电子、
 * 陀螺仪环与扫描星尘；setVariant("na" | "cl") 切换核子与电子排布。
 * ================================================================== */

function buildChemistry(rawCtx) {
  const { accent, accent2, reduced } = readCtx(rawCtx);
  const group = new THREE.Group();
  group.name = "chemistry:atom-lab";
  group.position.y = -0.12;
  const anchors = {};
  const glowMap = makeGlowTexture();
  const sparkMap = makeSparkTexture();
  const random = rng(0xc1e2026);
  const atomY = 0.32;

  const proton = mix(accent2, "#ff6c5c", 0.36);
  const neutron = mix(accent, "#4aa9ff", 0.44);
  const gold = mix(accent, "#ffe4a4", 0.64);
  const teal = mix(accent, "#66f3ff", 0.34);
  const warm = mix(accent2, "#ffb56d", 0.34);
  const paper = mix("#fff6e7", accent, 0.15);
  const deep = new THREE.Color("#07141f");

  const VARIANTS = elements;
  let variantKey = "na";
  let counts = VARIANTS.na.counts.slice();

  /* —— 底座、圆环与观测台 —— */
  const backdrop = glowSprite(glowMap, mix(teal, warm, 0.3), 5.6, 0.17);
  backdrop.position.set(0, 0.15, -1.1);
  group.add(backdrop);
  const baseMat = new THREE.MeshPhysicalMaterial({
    color: "#0a1924", roughness: 0.28, metalness: 0.82, clearcoat: 0.7, clearcoatRoughness: 0.24,
    emissive: teal, emissiveIntensity: 0.07,
  });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.93, 2.1, 0.13, 80, 1), baseMat);
  base.position.y = -1.47;
  group.add(base);
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(1.52, 1.68, 0.085, 72, 1), new THREE.MeshPhysicalMaterial({
    color: "#102632", roughness: 0.22, metalness: 0.76, clearcoat: 1, clearcoatRoughness: 0.16,
    emissive: gold, emissiveIntensity: 0.07,
  }));
  deck.position.y = -1.375;
  group.add(deck);
  const topY = -1.325;
  const deckRings = [];
  for (const [r, tube, color, op] of [
    [1.7, 0.024, teal, 0.56], [1.42, 0.009, gold, 0.42], [1.08, 0.007, teal, 0.26],
    [0.74, 0.012, warm, 0.4],
  ]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 8, 120), glowMat(color, op));
    ring.rotation.x = HALF_PI;
    ring.position.y = topY + 0.005;
    group.add(ring);
    deckRings.push({ mat: ring.material, base: op, phase: r });
  }
  {
    const tickPos = [];
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * TAU;
      const major = i % 6 === 0;
      const r0 = major ? 1.41 : 1.5;
      const r1 = 1.62;
      tickPos.push(Math.cos(a) * r0, topY + 0.012, Math.sin(a) * r0, Math.cos(a) * r1, topY + 0.012, Math.sin(a) * r1);
    }
    const tg = new THREE.BufferGeometry();
    tg.setAttribute("position", new THREE.Float32BufferAttribute(tickPos, 3));
    group.add(new THREE.LineSegments(tg, glowMat(mix(teal, paper, 0.35), 0.42)));
  }
  /* 三段式边缘能量弧 */
  const arcColors = [teal, gold, warm];
  for (let i = 0; i < 3; i++) {
    const holder = new THREE.Group();
    holder.rotation.y = i * (TAU / 3) + 0.35;
    const arc = new THREE.Mesh(new THREE.TorusGeometry(1.86, 0.03, 8, 56, 1.12), glowMat(arcColors[i], 0.82));
    arc.rotation.x = -HALF_PI;
    arc.position.y = -1.37;
    holder.add(arc);
    for (const a of [0, 1.12]) {
      const cap = glowSprite(glowMap, lighten(arcColors[i], 0.35), 0.34, 0.9);
      cap.position.set(Math.cos(a) * 1.86, -1.37, -Math.sin(a) * 1.86);
      holder.add(cap);
    }
    group.add(holder);
  }
  /* 四个微型发射柱 */
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + PI / 4;
    const px = Math.cos(a) * 1.54;
    const pz = Math.sin(a) * 1.54;
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.072, 0.22, 12), new THREE.MeshPhysicalMaterial({
      color: "#162a36", metalness: 0.78, roughness: 0.28, emissive: i % 2 ? gold : teal, emissiveIntensity: 0.22,
    }));
    pillar.position.set(px, -1.22, pz);
    group.add(pillar);
    const tip = glowSprite(glowMap, i % 2 ? gold : teal, 0.34, 0.85);
    tip.position.set(px, -1.105, pz);
    group.add(tip);
  }

  /* —— 原子核：质子/中子 InstancedMesh + 发光核心 —— */
  const nucleusGroup = new THREE.Group();
  nucleusGroup.position.set(0, atomY, 0);
  nucleusGroup.name = "nucleus";
  group.add(nucleusGroup);
  const coreGlow = glowSprite(glowMap, mix(proton, warm, 0.35), 2.55, 0.52);
  coreGlow.position.z = -0.05;
  nucleusGroup.add(coreGlow);
  const coreGlowCool = glowSprite(glowMap, teal, 1.9, 0.24);
  coreGlowCool.position.set(-0.08, 0.05, -0.18);
  nucleusGroup.add(coreGlowCool);
  const innerLight = new THREE.Mesh(new THREE.SphereGeometry(0.19, 26, 18), new THREE.MeshBasicMaterial({
    color: lighten(mix(proton, paper, 0.4), 0.2), transparent: true, opacity: 0.72,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  }));
  nucleusGroup.add(innerLight);
  const nucleonGeo = new THREE.SphereGeometry(0.106, 20, 14);
  const protonMat = new THREE.MeshPhysicalMaterial({
    color: proton, emissive: proton, emissiveIntensity: 0.92, roughness: 0.21, metalness: 0.32,
    clearcoat: 0.95, clearcoatRoughness: 0.16,
  });
  const neutronMat = new THREE.MeshPhysicalMaterial({
    color: neutron, emissive: neutron, emissiveIntensity: 0.82, roughness: 0.23, metalness: 0.3,
    clearcoat: 0.95, clearcoatRoughness: 0.16,
  });
  const protonMesh = new THREE.InstancedMesh(nucleonGeo, protonMat, 20);
  const neutronMesh = new THREE.InstancedMesh(nucleonGeo, neutronMat, 24);
  for (const m of [protonMesh, neutronMesh]) {
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    nucleusGroup.add(m);
  }
  protonMesh.name = "protons";
  neutronMesh.name = "neutrons";

  function packNucleons(n, seed) {
    const rand = rng(seed);
    const pts = [];
    for (let i = 0; i < n; i++) {
      let v;
      do {
        v = new THREE.Vector3(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1);
      } while (v.lengthSq() > 1 || v.lengthSq() < 0.04);
      v.normalize().multiplyScalar(0.1 + rand() * 0.24);
      pts.push(v);
    }
    const minD = 0.202;
    for (let iter = 0; iter < 160; iter++) {
      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
          const a = pts[i];
          const b = pts[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dz = b.z - a.z;
          const d = Math.hypot(dx, dy, dz) || 1e-5;
          if (d < minD) {
            const push = (minD - d) * 0.46;
            const ux = dx / d;
            const uy = dy / d;
            const uz = dz / d;
            a.x -= ux * push;
            a.y -= uy * push;
            a.z -= uz * push;
            b.x += ux * push;
            b.y += uy * push;
            b.z += uz * push;
          }
        }
      }
      for (const p of pts) {
        const len = p.length();
        const maxR = 0.405;
        if (len > maxR) p.multiplyScalar(maxR / len);
        p.multiplyScalar(0.9965);
      }
    }
    return pts;
  }
  const dummy = new THREE.Object3D();
  let nucleusSeed = 73;
  function updateNucleus(P, N) {
    const pts = packNucleons(P + N, 910 + P * 17 + N);
    const r = rng(5001 + P * 31 + N);
    const order = pts.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      const tmp = order[i];
      order[i] = order[j];
      order[j] = tmp;
    }
    let pi = 0;
    let ni = 0;
    for (let k = 0; k < order.length; k++) {
      const p = pts[order[k]];
      dummy.position.copy(p);
      dummy.rotation.set(p.x * 2.1, p.y * 2.4, p.z * 1.8);
      dummy.scale.setScalar(0.94 + r() * 0.12);
      dummy.updateMatrix();
      if (k < P) protonMesh.setMatrixAt(pi++, dummy.matrix);
      else neutronMesh.setMatrixAt(ni++, dummy.matrix);
    }
    protonMesh.count = P;
    neutronMesh.count = N;
    protonMesh.instanceMatrix.needsUpdate = true;
    neutronMesh.instanceMatrix.needsUpdate = true;
    nucleusSeed++;
  }

  /* 近距离金色笼环 */
  const coreRings = [];
  for (const [r, tilt, speed] of [[0.575, [1.08, 0.2, 0.3], 0.24], [0.64, [-0.52, 0.55, 0.45], -0.2]]) {
    const holder = new THREE.Group();
    holder.rotation.set(tilt[0], tilt[1], tilt[2]);
    nucleusGroup.add(holder);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.011, 8, 72), glowMat(gold, 0.62));
    holder.add(ring);
    const spin = new THREE.Group();
    holder.add(spin);
    const bead = glowSprite(glowMap, lighten(gold, 0.3), 0.2, 0.9);
    bead.position.set(r, 0, 0);
    spin.add(bead);
    coreRings.push({ holder, spin, speed });
  }

  /* —— 三层电子轨道 —— */
  const shellDefs = [
    { name: "K", radius: 0.82, tilt: [1.0, 0.22, 0.18], speed: 0.78, dir: 1, color: gold, cap: 2, thickness: 0.017, meshR: 0.08, haloR: 0.5, phase: 0.3 },
    { name: "L", radius: 1.22, tilt: [-0.62, 0.52, 0.44], speed: 0.5, dir: -1, color: teal, cap: 8, thickness: 0.013, meshR: 0.064, haloR: 0.44, phase: -0.2 },
    { name: "M", radius: 1.62, tilt: [0.54, -0.38, -0.44], speed: 0.33, dir: 1, color: warm, cap: 8, thickness: 0.017, meshR: 0.072, haloR: 0.52, phase: 0.78 },
    { name: "N", radius: 1.96, tilt: [0.12, 0.36, 0.26], speed: 0.26, dir: -1, color: gold, cap: 2, thickness: 0.012, meshR: 0.068, haloR: 0.43, phase: 0.23 },
  ];
  const shells = [];
  const electronGeo = new THREE.SphereGeometry(1, 20, 14);
  for (let si = 0; si < shellDefs.length; si++) {
    const def = shellDefs[si];
    const sg = new THREE.Group();
    sg.position.set(0, atomY, 0);
    sg.rotation.set(def.tilt[0], def.tilt[1], def.tilt[2]);
    sg.name = "shell-" + def.name;
    group.add(sg);
    const ringMat = new THREE.MeshPhysicalMaterial({
      color: darken(def.color, 0.58), emissive: def.color, emissiveIntensity: 1.9, roughness: 0.25, metalness: 0.48,
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(def.radius, def.thickness, 10, 160), ringMat);
    sg.add(ring);
    const haloMat = glowMat(def.color, 0.2);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(def.radius, 0.05, 8, 128), haloMat);
    sg.add(halo);
    const guideMat = glowMat(lighten(def.color, 0.26), 0.36);
    const guide = new THREE.Mesh(new THREE.TorusGeometry(def.radius + 0.072, 0.0045, 6, 144), guideMat);
    sg.add(guide);
    const tickMat = glowMat(lighten(def.color, 0.15), 0.34);
    {
      const tp = [];
      const nTicks = 36;
      for (let i = 0; i < nTicks; i++) {
        const a = (i / nTicks) * TAU;
        const major = i % 3 === 0;
        const r0 = def.radius - (major ? 0.085 : 0.052);
        const r1 = def.radius - 0.032;
        tp.push(Math.cos(a) * r0, Math.sin(a) * r0, 0, Math.cos(a) * r1, Math.sin(a) * r1, 0);
      }
      const tg = new THREE.BufferGeometry();
      tg.setAttribute("position", new THREE.Float32BufferAttribute(tp, 3));
      sg.add(new THREE.LineSegments(tg, tickMat));
    }
    /* 轨道上的微小光点，像被轨道捕获的星屑 */
    {
      const dp = [];
      const dc = [];
      const c = lighten(def.color, 0.15);
      for (let i = 0; i < 30; i++) {
        const a = (i / 30) * TAU + 0.1;
        const rr = def.radius + (random() - 0.5) * 0.12;
        dp.push(Math.cos(a) * rr, Math.sin(a) * rr, (random() - 0.5) * 0.06);
        dc.push(c.r, c.g, c.b);
      }
      const dg = new THREE.BufferGeometry();
      dg.setAttribute("position", new THREE.Float32BufferAttribute(dp, 3));
      dg.setAttribute("color", new THREE.Float32BufferAttribute(dc, 3));
      sg.add(new THREE.Points(dg, new THREE.PointsMaterial({
        size: 0.055, map: glowMap, vertexColors: true, transparent: true, opacity: 0.48,
        blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, toneMapped: false,
      })));
    }
    const electronMat = new THREE.MeshPhysicalMaterial({
      color: lighten(def.color, 0.5), emissive: def.color, emissiveIntensity: 2.75,
      roughness: 0.16, metalness: 0.28,
    });
    const electrons = [];
    for (let i = 0; i < def.cap; i++) {
      const eg = new THREE.Group();
      sg.add(eg);
      const mesh = new THREE.Mesh(electronGeo, electronMat);
      mesh.scale.setScalar(def.meshR);
      eg.add(mesh);
      const haloMatE = new THREE.SpriteMaterial({
        map: glowMap, color: lighten(def.color, 0.32), transparent: true, opacity: 0.9, depthWrite: false,
        blending: THREE.AdditiveBlending, toneMapped: false,
      });
      const haloE = new THREE.Sprite(haloMatE);
      haloE.scale.setScalar(def.haloR * 1.8);
      eg.add(haloE);
      const spark = new THREE.Sprite(new THREE.SpriteMaterial({
        map: sparkMap, color: lighten(def.color, 0.45), transparent: true, opacity: 0.72, depthWrite: false,
        blending: THREE.AdditiveBlending, toneMapped: false,
      }));
      spark.scale.setScalar(def.meshR * 3.3);
      eg.add(spark);
      eg.visible = false;
      electrons.push({ group: eg, mesh, halo: haloE, spark, haloMat: haloMatE, haloBase: def.haloR * 1.8, haloOpacity: 0.9 });
    }
    shells.push({
      def, sg, ringMat, haloMat, guideMat, tickMat, electrons, electronMat, ring, halo, guide,
      baseRotZ: def.tilt[2],
    });
  }

  /* —— 陀螺仪式外层约束环 —— */
  const gyros = [];
  for (const [radius, tilt, color, speed] of [
    [1.86, [1.06, 0.12, 0.32], teal, 0.07],
    [1.98, [-0.42, 0.62, -0.25], gold, -0.055],
  ]) {
    const g = new THREE.Group();
    g.position.set(0, atomY, 0);
    g.rotation.set(tilt[0], tilt[1], tilt[2]);
    group.add(g);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.016, 8, 160), new THREE.MeshPhysicalMaterial({
      color: "#142935", emissive: color, emissiveIntensity: 0.95, metalness: 0.78, roughness: 0.26,
    }));
    g.add(ring);
    const glow = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.036, 6, 128), glowMat(color, 0.15));
    g.add(glow);
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * TAU + 0.4;
      const node = glowSprite(glowMap, lighten(color, 0.25), 0.36, 0.88);
      node.position.set(Math.cos(a) * radius, Math.sin(a) * radius, 0);
      g.add(node);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.038, 12, 9), new THREE.MeshPhysicalMaterial({
        color: lighten(color, 0.35), emissive: color, emissiveIntensity: 1.7, roughness: 0.24, metalness: 0.4,
      }));
      cap.position.copy(node.position);
      g.add(cap);
    }
    gyros.push({ g, baseZ: tilt[2], speed });
  }

  /* —— 扫描星尘 —— */
  const MOTES = 120;
  const mpos = new Float32Array(MOTES * 3);
  const mcol = new Float32Array(MOTES * 3);
  const motePal = [teal, gold, warm, paper, proton, neutron];
  for (let i = 0; i < MOTES; i++) {
    const u = random() * 2 - 1;
    const a = random() * TAU;
    const r = 0.9 + random() * 1.5;
    const s = Math.sqrt(Math.max(0, 1 - u * u));
    mpos[i * 3] = Math.cos(a) * s * r;
    mpos[i * 3 + 1] = atomY + u * 1.45 + Math.sin(a) * 0.2;
    mpos[i * 3 + 2] = Math.sin(a) * s * r;
    const c = motePal[i % motePal.length];
    mcol[i * 3] = c.r;
    mcol[i * 3 + 1] = c.g;
    mcol[i * 3 + 2] = c.b;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute("position", new THREE.BufferAttribute(mpos, 3));
  moteGeo.setAttribute("color", new THREE.BufferAttribute(mcol, 3));
  const moteMat = new THREE.PointsMaterial({
    size: 0.062, map: glowMap, vertexColors: true, transparent: true, opacity: 0.62,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, toneMapped: false,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  group.add(motes);

  /* 悬浮在原子周围的十字星芒 */
  const twinkles = [];
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * TAU + 0.4;
    const r = 1.1 + (i % 3) * 0.42;
    const color = i % 3 === 0 ? warm : i % 3 === 1 ? teal : gold;
    const sp = glowSprite(sparkMap, lighten(color, 0.3), 0.5 + (i % 2) * 0.24, 0.8);
    sp.position.set(Math.cos(a) * r, atomY + Math.sin(a * 2.1) * 1.05, Math.sin(a) * r * 0.6 + 0.35);
    group.add(sp);
    twinkles.push({ sp, base: sp.scale.x, phase: i * 1.37 });
  }

  /* —— 静态锚点（按引擎的左右标注侧布置） —— */
  addAnchor(group, anchors, "nucleus", -0.42, 0.82, 0.16);
  addAnchor(group, anchors, "shells", 1.33, 0.62, 0.34);
  addAnchor(group, anchors, "outer", -1.56, 1.48, 0.32);
  addAnchor(group, anchors, "electrons", 1.2, -0.42, 0.64);
  addAnchor(group, anchors, "protons", -0.24, 0.2, 0.4);
  addAnchor(group, anchors, "neutrons", 0.28, 0.14, 0.4);
  addAnchor(group, anchors, "shellK", 0.66, 0.46, 0.52);
  addAnchor(group, anchors, "shellL", -0.6, 0.98, 0.46);
  addAnchor(group, anchors, "shellM", -1.16, 1.32, 0.3);
  addAnchor(group, anchors, "coreHalo", 0.1, 1.0, 0.15);

  function applyVariantStyle() {
    const isNa = variantKey === "na";
    for (let s = 0; s < shells.length; s++) {
      const sh = shells[s];
      const n = counts[s];
      sh.sg.visible = n > 0;
      const outer = s === counts.filter(Boolean).length - 1;
      const occ = n / sh.def.cap;
      const boost = outer ? (isNa ? 1.05 : 1.68) : 0.96 + occ * 0.14;
      sh.ringMat.emissiveIntensity = (s === 0 ? 2.0 : 1.82) * boost;
      sh.haloMat.opacity = (s === 0 ? 0.2 : 0.19) * (outer ? (isNa ? 0.8 : 1.55) : 1);
      sh.guideMat.opacity = (outer ? (isNa ? 0.25 : 0.55) : 0.34);
      sh.tickMat.opacity = outer ? (isNa ? 0.26 : 0.46) : 0.34;
      sh.electronMat.emissiveIntensity = 2.65 * (outer && isNa ? 1.14 : 1);
      for (let i = 0; i < sh.electrons.length; i++) {
        const el = sh.electrons[i];
        el.group.visible = i < n;
        if (outer) {
          el.haloBase = sh.def.haloR * (isNa ? 2.08 : 1.86) * (i === 0 && isNa ? 1.1 : 1);
          el.haloOpacity = isNa ? 0.98 : 0.92;
          el.spark.scale.setScalar(sh.def.meshR * (isNa ? 4.2 : 3.5));
        } else {
          el.haloBase = sh.def.haloR * 1.8;
          el.haloOpacity = 0.88;
        }
      }
    }
    coreGlow.scale.setScalar(isNa ? 2.45 : 2.62);
    coreGlowCool.material.opacity = isNa ? 0.22 : 0.3;
  }

  function setVariant(id) {
    const key = String(id == null ? "" : id).trim().toLowerCase();
    if (!VARIANTS[key]) return;
    variantKey = key;
    const cfg = VARIANTS[key];
    counts = cfg.counts.slice();
    const radius = shellDefs[counts.filter(Boolean).length - 1].radius;
    anchors.outer.position.set(-radius*.74,radius*.68,.12);
    anchors.shells.position.set(radius*.87,radius*.36,.24);
    updateNucleus(cfg.protons, cfg.neutrons);
    applyVariantStyle();
    loop.refresh();
  }

  const animate = (time) => {
    nucleusGroup.rotation.y = time * 0.13;
    nucleusGroup.rotation.x = Math.sin(time * 0.33) * 0.1;
    nucleusGroup.scale.setScalar(1 + Math.sin(time * 1.5) * 0.016);
    const corePulse = 0.5 + 0.5 * Math.sin(time * 1.35);
    coreGlow.material.opacity = 0.44 + corePulse * 0.13;
    innerLight.material.opacity = 0.58 + corePulse * 0.22;
    for (const cr of coreRings) cr.spin.rotation.z = time * cr.speed + cr.speed * 6;
    protonMat.emissiveIntensity = 0.86 + corePulse * 0.22;
    neutronMat.emissiveIntensity = 0.76 + (1 - corePulse) * 0.2;

    for (let s = 0; s < shells.length; s++) {
      const sh = shells[s];
      const n = counts[s];
      sh.sg.rotation.z = sh.baseRotZ + Math.sin(time * 0.22 + s * 1.4) * 0.035;
      sh.halo.scale.setScalar(1 + Math.sin(time * 1.1 + s * 0.9) * 0.035);
      for (let i = 0; i < sh.electrons.length; i++) {
        const el = sh.electrons[i];
        if (i >= n) continue;
        const a = sh.def.phase + (i / n) * TAU + sh.def.dir * time * sh.def.speed;
        el.group.position.set(
          Math.cos(a) * sh.def.radius,
          Math.sin(a) * sh.def.radius,
          Math.sin(a * 2 + sh.def.phase) * 0.035
        );
        const tw = 0.88 + 0.12 * Math.sin(time * 2.15 + i * 1.47 + s * 0.8);
        el.halo.scale.setScalar(el.haloBase * tw);
        el.haloMat.opacity = el.haloOpacity * (0.78 + 0.22 * tw);
        el.spark.material.opacity = 0.5 + 0.35 * tw;
        const ms = sh.def.meshR * (0.93 + 0.09 * tw);
        el.mesh.scale.setScalar(ms);
      }
    }
    for (const gy of gyros) {
      gy.g.rotation.z = gy.baseZ + time * gy.speed;
      gy.g.rotation.y = gy.g.rotation.y; /* keep explicit for clarity */
    }
    motes.rotation.y = time * 0.035;
    moteMat.opacity = 0.56 + Math.sin(time * 0.9) * 0.07;
    for (const t of twinkles) {
      const tw = 0.62 + 0.38 * Math.sin(time * 1.5 + t.phase);
      t.sp.material.opacity = 0.42 + tw * 0.42;
      t.sp.scale.setScalar(t.base * (0.8 + 0.26 * tw));
    }
    for (const r of deckRings) r.mat.opacity = r.base * (0.82 + 0.18 * Math.sin(time * 0.9 + r.phase));
    backdrop.material.opacity = 0.15 + Math.sin(time * 0.7) * 0.03;
  };

  const loop = makeLoop(reduced, animate);
  setVariant("na");

  return {
    group,
    anchors,
    update(t, dt) { loop.update(t, dt); },
    setVariant,
    dispose() { disposeGroup(group); },
  };
}

/* ================================================================== *
 * 06 生物 · 植物细胞：一座光合工厂
 * 超椭球细胞壁在前右侧切开一扇窗：半透明液泡、带核仁与染色质的细胞核、
 * 含基粒的叶绿体、带嵴的线粒体悬浮其中，像一件会呼吸的植物标本。
 * ================================================================== */

function buildBiology(rawCtx) {
  const { accent, accent2, reduced } = readCtx(rawCtx);
  const group = new THREE.Group();
  group.name = "biology:plant-cell";
  group.position.y = 0.08;
  const anchors = {};
  const glowMap = makeGlowTexture();
  const sparkMap = makeSparkTexture();
  const random = rng(0xb10ce112);

  const leaf = mix(accent, "#59d78d", 0.48);
  const leafLight = mix(leaf, "#eaffd8", 0.45);
  const jade = mix(accent, "#9cf3cf", 0.42);
  const teal = mix("#54dbe4", accent, 0.26);
  const warm = mix(accent2, "#ffb476", 0.34);
  const gold = mix("#ffe1a0", accent, 0.22);
  const violet = mix("#c3a5ff", accent2, 0.2);
  const paper = mix("#fff7e7", accent, 0.16);
  const deep = new THREE.Color("#07171a");

  const cellRig = new THREE.Group();
  cellRig.name = "cell";
  group.add(cellRig);

  /* —— 超椭球切面壳 —— */
  const E = 0.47;
  const GAP_CENTER = 0.74;
  const GAP_HALF = 0.58;
  const GAP_START = GAP_CENTER - GAP_HALF;
  const GAP_END = GAP_CENTER + GAP_HALF;
  const V_START = GAP_END;
  const V_END = GAP_START + TAU;
  const cp = (w) => Math.sign(Math.cos(w)) * Math.pow(Math.abs(Math.cos(w)), E);
  const sp = (w) => Math.sign(Math.sin(w)) * Math.pow(Math.abs(Math.sin(w)), E);
  const superPoint = (a, b, c, u, v, scale = 1) => new THREE.Vector3(
    a * scale * cp(u) * cp(v),
    b * scale * sp(u),
    c * scale * cp(u) * (Math.sign(Math.sin(v)) * Math.pow(Math.abs(Math.sin(v)), E))
  );
  function superGeo(a, b, c, vStart, vEnd, nu = 26, nv = 54) {
    const rows = nu + 1;
    const cols = nv + 1;
    const pos = [];
    const idx = [];
    for (let i = 0; i < rows; i++) {
      const u = -HALF_PI + (PI * i) / nu;
      const cu = cp(u);
      const su = sp(u);
      for (let j = 0; j < cols; j++) {
        const v = vStart + ((vEnd - vStart) * j) / nv;
        pos.push(a * cu * cp(v), b * su, c * cu * (Math.sign(Math.sin(v)) * Math.pow(Math.abs(Math.sin(v)), E)));
      }
    }
    for (let i = 0; i < nu; i++) {
      for (let j = 0; j < nv; j++) {
        const p0 = i * cols + j;
        const p1 = (i + 1) * cols + j;
        const p2 = i * cols + j + 1;
        const p3 = (i + 1) * cols + j + 1;
        idx.push(p0, p1, p2, p1, p3, p2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  }
  function edgeStripGeo(aO, bO, cO, aI, bI, cI, v) {
    const nu = 26;
    const pos = [];
    const idx = [];
    for (let i = 0; i <= nu; i++) {
      const u = -HALF_PI + (PI * i) / nu;
      const cu = cp(u);
      const su = sp(u);
      const cv = cp(v);
      const sv = Math.sign(Math.sin(v)) * Math.pow(Math.abs(Math.sin(v)), E);
      pos.push(aO * cu * cv, bO * su, cO * cu * sv, aI * cu * cv, bI * su, cI * cu * sv);
    }
    for (let i = 0; i < nu; i++) {
      const a = i * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  }
  const WALL = [1.88, 1.28, 1.02];
  const WALL_IN = [1.8, 1.2, 0.94];
  const wallMat = new THREE.MeshPhysicalMaterial({
    color: mix("#c5f2d6", accent, 0.34), emissive: mix(accent, teal, 0.4), emissiveIntensity: 0.15,
    roughness: 0.16, metalness: 0.04, clearcoat: 1, clearcoatRoughness: 0.12,
    transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false,
  });
  const wall = new THREE.Mesh(superGeo(WALL[0], WALL[1], WALL[2], V_START, V_END), wallMat);
  wall.renderOrder = 12;
  cellRig.add(wall);
  const membraneMat = new THREE.MeshPhysicalMaterial({
    color: mix(accent2, "#ffd0a6", 0.42), emissive: warm, emissiveIntensity: 0.18,
    roughness: 0.12, metalness: 0.02, clearcoat: 1, clearcoatRoughness: 0.08,
    transparent: true, opacity: 0.085, side: THREE.DoubleSide, depthWrite: false,
  });
  const membrane = new THREE.Mesh(superGeo(WALL_IN[0], WALL_IN[1], WALL_IN[2], V_START + 0.015, V_END - 0.015), membraneMat);
  membrane.renderOrder = 10;
  cellRig.add(membrane);
  const cutMat = new THREE.MeshPhysicalMaterial({
    color: mix(leaf, "#f5ffe6", 0.42), emissive: mix(leaf, teal, 0.3), emissiveIntensity: 0.5,
    roughness: 0.34, metalness: 0.18, side: THREE.DoubleSide,
  });
  for (const v of [GAP_END, GAP_START]) {
    const strip = new THREE.Mesh(edgeStripGeo(WALL[0], WALL[1], WALL[2], WALL_IN[0], WALL_IN[1], WALL_IN[2], v), cutMat);
    strip.renderOrder = 11;
    cellRig.add(strip);
    const pts = [];
    for (let i = 0; i <= 26; i++) {
      const u = -1.46 + (2.92 * i) / 26;
      pts.push(superPoint(WALL[0], WALL[1], WALL[2], u, v, 1.008));
    }
    const rimMat = new THREE.MeshPhysicalMaterial({
      color: mix(jade, "#f6ffe8", 0.4), emissive: mix(teal, leaf, 0.55), emissiveIntensity: 0.85,
      roughness: 0.3, metalness: 0.22,
    });
    const rim = tubeMesh(curveThrough(pts), 0.032, rimMat, 52, 7, false);
    rim.renderOrder = 11;
    cellRig.add(rim);
  }
  /* 细胞壁上的纤维线 */
  {
    const linePos = [];
    const P = (u, v) => superPoint(WALL[0], WALL[1], WALL[2], u, v, 1.007);
    const push = (p0, p1) => linePos.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z);
    for (const u of [-0.96, -0.52, 0, 0.52, 0.96]) {
      let prev = null;
      for (let i = 0; i <= 52; i++) {
        const v = GAP_END + 0.12 + ((GAP_START + TAU - 0.12 - GAP_END - 0.12) * i) / 52;
        const p = P(u, v);
        if (prev) push(prev, p);
        prev = p;
      }
    }
    for (let li = 0; li < 8; li++) {
      const v = GAP_END + 0.22 + (li / 7) * (GAP_START + TAU - GAP_END - 0.44);
      let prev = null;
      for (let i = 0; i <= 30; i++) {
        const u = -1.46 + (2.92 * i) / 30;
        const p = P(u, v);
        if (prev) push(prev, p);
        prev = p;
      }
    }
    const lg = new THREE.BufferGeometry();
    lg.setAttribute("position", new THREE.Float32BufferAttribute(linePos, 3));
    const lattice = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({
      color: mix(jade, "#f4ffe9", 0.45), transparent: true, opacity: 0.22,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    }));
    lattice.renderOrder = 9;
    cellRig.add(lattice);
  }
  addAnchor(cellRig, anchors, "wall", -1.68, 1.18, 0.08);
  addAnchor(cellRig, anchors, "cutaway", 1.25, 0.92, 0.36);

  /* —— 大液泡 —— */
  const vac = new THREE.Group();
  vac.position.set(-0.38, 0.05, -0.08);
  vac.name = "vacuole";
  cellRig.add(vac);
  const vacGlow = glowSprite(glowMap, teal, 2.3, 0.26);
  vac.add(vacGlow);
  const vacGeo = new THREE.SphereGeometry(1, 48, 32);
  const vacBubble = new THREE.Mesh(vacGeo, new THREE.MeshPhysicalMaterial({
    color: mix("#52d5e6", accent, 0.22), emissive: mix(teal, "#8ff6ff", 0.3), emissiveIntensity: 0.4,
    roughness: 0.045, metalness: 0.02, clearcoat: 1, clearcoatRoughness: 0.06,
    transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false,
  }));
  vacBubble.scale.set(0.88, 0.8, 0.75);
  vacBubble.renderOrder = 5;
  vac.add(vacBubble);
  const vacCore = new THREE.Mesh(vacGeo, new THREE.MeshBasicMaterial({
    color: mix(teal, paper, 0.35), transparent: true, opacity: 0.055,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.BackSide, toneMapped: false,
  }));
  vacCore.scale.set(0.77, 0.7, 0.66);
  vac.add(vacCore);
  for (const rot of [[0, 0, 0], [HALF_PI, 0, 0], [0, HALF_PI, 0]]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.013, 8, 104), glowMat(mix(teal, "#d5ffff", 0.3), 0.4));
    ring.rotation.set(rot[0], rot[1], rot[2]);
    ring.scale.set(0.886, 0.806, 0.756);
    ring.renderOrder = 7;
    vac.add(ring);
  }
  addAnchor(vac, anchors, "vacuole", -0.7, 0.28, 0.12);

  /* —— 细胞核 —— */
  const nuc = new THREE.Group();
  nuc.position.set(0.72, -0.22, 0.24);
  nuc.name = "nucleus";
  cellRig.add(nuc);
  const nucHalo = glowSprite(glowMap, violet, 1.35, 0.34);
  nucHalo.position.z = -0.06;
  nuc.add(nucHalo);
  const nucShell = new THREE.Mesh(new THREE.SphereGeometry(0.445, 44, 30), new THREE.MeshPhysicalMaterial({
    color: mix(violet, "#f3e7ff", 0.22), emissive: violet, emissiveIntensity: 0.52, roughness: 0.055,
    metalness: 0.04, clearcoat: 1, clearcoatRoughness: 0.06, transparent: true, opacity: 0.36,
    side: THREE.DoubleSide, depthWrite: false,
  }));
  nucShell.renderOrder = 6;
  nuc.add(nucShell);
  const nucInner = new THREE.Mesh(new THREE.SphereGeometry(0.27, 32, 22), new THREE.MeshPhysicalMaterial({
    color: mix(violet, "#ffe4cf", 0.38), emissive: violet, emissiveIntensity: 0.7, roughness: 0.18,
    metalness: 0.1, clearcoat: 0.8, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false,
  }));
  nucInner.renderOrder = 5;
  nuc.add(nucInner);
  const nucCage = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(0.475, 1)),
    new THREE.LineBasicMaterial({ color: lighten(violet, 0.2), transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
  );
  nuc.add(nucCage);
  const nucleolus = new THREE.Mesh(new THREE.SphereGeometry(0.155, 28, 20), new THREE.MeshPhysicalMaterial({
    color: mix(gold, warm, 0.35), emissive: mix(warm, gold, 0.45), emissiveIntensity: 1.05,
    roughness: 0.24, metalness: 0.22, clearcoat: 0.8,
  }));
  nucleolus.position.set(-0.055, 0.04, 0.12);
  nuc.add(nucleolus);
  const nucleolusHalo = glowSprite(glowMap, gold, 0.72, 0.44);
  nucleolusHalo.position.copy(nucleolus.position);
  nuc.add(nucleolusHalo);
  const strandMat = new THREE.MeshBasicMaterial({
    color: lighten(violet, 0.35), transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending,
    depthWrite: false, toneMapped: false,
  });
  for (const points of [
    [[-0.32, 0.1, 0.08], [-0.17, 0.27, 0.06], [0.02, 0.14, -0.02], [0.2, 0.24, 0.04], [0.32, 0.05, 0.1], [0.2, -0.16, 0.12], [-0.02, -0.08, 0.1], [-0.22, -0.2, 0.02], [-0.32, 0.1, 0.08]],
    [[-0.24, -0.14, -0.1], [-0.08, -0.27, 0.05], [0.12, -0.22, 0.12], [0.27, -0.05, 0.02], [0.16, 0.18, -0.08], [-0.05, 0.26, 0.06], [-0.2, 0.1, 0.14]],
  ]) {
    nuc.add(tubeMesh(curveThrough(points.map((p) => new THREE.Vector3(...p))), 0.011, strandMat, 42, 5, false));
  }
  // 核孔小点
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const b = ((i * 5) % 11) / 11 * PI - HALF_PI;
    const pore = new THREE.Mesh(new THREE.SphereGeometry(0.023, 8, 6), new THREE.MeshPhysicalMaterial({
      color: lighten(violet, 0.35), emissive: violet, emissiveIntensity: 0.9, roughness: 0.3,
    }));
    pore.position.set(Math.cos(a) * Math.cos(b) * 0.448, Math.sin(b) * 0.448, Math.sin(a) * Math.cos(b) * 0.448);
    nuc.add(pore);
  }
  addAnchor(nuc, anchors, "nucleus", -0.34, 0.3, 0.15);
  addAnchor(nuc, anchors, "nucleolus", -0.055, 0.22, 0.2);

  /* —— 叶绿体 —— */
  const chloroBodyMat = new THREE.MeshPhysicalMaterial({
    color: mix(leaf, "#8af2a8", 0.25), emissive: leaf, emissiveIntensity: 0.4, roughness: 0.2,
    metalness: 0.03, clearcoat: 1, clearcoatRoughness: 0.09, transparent: true, opacity: 0.76, depthWrite: false,
  });
  const chloroRingMat = glowMat(mix(leaf, "#dbffd0", 0.4), 0.4);
  const granaGeo = new THREE.CylinderGeometry(0.047, 0.047, 0.015, 14);
  const granaMat = new THREE.MeshPhysicalMaterial({
    color: "#155f45", emissive: "#72f2a4", emissiveIntensity: 0.78, metalness: 0.34, roughness: 0.28,
  });
  const chloroGeo = new THREE.SphereGeometry(1, 32, 20);
  function makeChloroplast() {
    const g = new THREE.Group();
    const halo = glowSprite(glowMap, leaf, 1.02, 0.24);
    halo.position.z = -0.055;
    g.add(halo);
    const body = new THREE.Mesh(chloroGeo, chloroBodyMat);
    body.scale.set(0.38, 0.175, 0.245);
    body.renderOrder = 4;
    g.add(body);
    for (let s = 0; s < 3; s++) {
      const sx = -0.16 + s * 0.16;
      const sz = 0.025 + (s === 1 ? 0.045 : 0);
      for (let d = 0; d < 3; d++) {
        const disc = new THREE.Mesh(granaGeo, granaMat);
        disc.position.set(sx + Math.sin(d * 2.1 + s) * 0.006, -0.064 + d * 0.064, sz);
        disc.rotation.set(0.08 * Math.sin(s + d), 0.2 * d, 0.1 * Math.cos(s * 2 + d));
        g.add(disc);
      }
    }
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.026, 6, 64), chloroRingMat);
    rim.scale.set(0.386, 0.18, 0.25);
    rim.rotation.x = 0.1;
    rim.renderOrder = 5;
    g.add(rim);
    return g;
  }
  const chloroDefs = [
    { p: [-1.0, 0.62, 0.28], rz: 0.42, ry: 0.22, s: 1.04 },
    { p: [-0.42, 0.9, 0.18], rz: -0.22, ry: 0.35, s: 0.95 },
    { p: [-1.04, -0.58, 0.4], rz: -0.52, ry: -0.25, s: 1.0 },
    { p: [0.22, -0.9, 0.44], rz: 0.28, ry: 0.32, s: 0.98 },
    { p: [1.34, 0.46, 0.24], rz: 1.02, ry: -0.45, s: 1.06, main: true },
    { p: [1.34, -0.78, 0.16], rz: -0.85, ry: 0.2, s: 0.94 },
  ];
  const chloroplasts = [];
  for (let i = 0; i < chloroDefs.length; i++) {
    const def = chloroDefs[i];
    const g = makeChloroplast();
    g.position.set(...def.p);
    g.rotation.set(0.08 * (i % 2 ? -1 : 1), def.ry, def.rz);
    g.scale.setScalar(def.s);
    g.name = "chloroplast-" + i;
    cellRig.add(g);
    chloroplasts.push({ g, base: g.position.clone(), rz: def.rz, phase: i * 1.23 });
    addAnchor(g, anchors, "chloroplast" + (i + 1), 0, 0.19, 0.04);
    if (def.main) addAnchor(g, anchors, "chloroplast", 0, 0.19, 0.04);
  }

  /* —— 线粒体 —— */
  const mitoBodyMat = new THREE.MeshPhysicalMaterial({
    color: mix(warm, "#ffc58a", 0.3), emissive: warm, emissiveIntensity: 0.42, roughness: 0.23,
    metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.1, transparent: true, opacity: 0.82, depthWrite: false,
  });
  const mitoRingMat = glowMat(mix(gold, warm, 0.35), 0.6);
  const mitoCristaeMat = new THREE.MeshPhysicalMaterial({
    color: lighten(gold, 0.15), emissive: gold, emissiveIntensity: 1.0, roughness: 0.3, metalness: 0.24,
  });
  const mitoGeo = new THREE.CapsuleGeometry(0.13, 0.36, 8, 20);
  const cristaePts = [];
  for (let i = 0; i <= 28; i++) {
    const y = -0.225 + (0.45 * i) / 28;
    cristaePts.push(new THREE.Vector3(Math.sin(i * 1.42) * 0.055, y, Math.cos(i * 1.0) * 0.026));
  }
  const cristaeGeo = new THREE.TubeGeometry(curveThrough(cristaePts), 44, 0.016, 5, false);
  function makeMito() {
    const g = new THREE.Group();
    const halo = glowSprite(glowMap, warm, 0.92, 0.26);
    halo.position.z = -0.05;
    g.add(halo);
    const body = new THREE.Mesh(mitoGeo, mitoBodyMat);
    body.renderOrder = 4;
    g.add(body);
    const inner = new THREE.Mesh(cristaeGeo, mitoCristaeMat);
    g.add(inner);
    for (const y of [-0.14, 0.14]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.133, 0.011, 7, 36), mitoRingMat);
      ring.rotation.x = HALF_PI;
      ring.position.y = y;
      g.add(ring);
    }
    return g;
  }
  const mitoDefs = [
    { p: [0.28, 0.52, 0.58], rz: -0.95, ry: 0.35, s: 1.0 },
    { p: [0.26, -0.56, 0.66], rz: 0.95, ry: -0.25, s: 0.95, main: true },
    { p: [-1.22, 0.05, 0.44], rz: -0.35, ry: 0.5, s: 1.0 },
    { p: [1.16, 0.24, 0.58], rz: -0.72, ry: -0.35, s: 1.06 },
  ];
  const mitos = [];
  for (let i = 0; i < mitoDefs.length; i++) {
    const def = mitoDefs[i];
    const g = makeMito();
    g.position.set(...def.p);
    g.rotation.set(0.1 * (i % 2 ? -1 : 1), def.ry, def.rz);
    g.scale.setScalar(def.s);
    g.name = "mitochondria-" + i;
    cellRig.add(g);
    mitos.push({ g, base: g.position.clone(), rz: def.rz, phase: i * 1.71 + 0.5 });
    addAnchor(g, anchors, "mitochondria" + (i + 1), 0, 0.35, 0.03);
    if (def.main) addAnchor(g, anchors, "mitochondria", 0, 0.35, 0.03);
  }

  /* 细胞质中的小泡与尘埃 */
  const dustCount = 68;
  const cdp = new Float32Array(dustCount * 3);
  const cdc = new Float32Array(dustCount * 3);
  const cdPal = [gold, teal, paper, leafLight, warm];
  for (let i = 0; i < dustCount; i++) {
    const u = random() * 2 - 1;
    const a = random() * TAU;
    const rr = 1.2 + random() * 0.5;
    cdp[i * 3] = Math.cos(a) * Math.sqrt(Math.max(0, 1 - u * u)) * 1.45;
    cdp[i * 3 + 1] = u * 0.95;
    cdp[i * 3 + 2] = Math.sin(a) * Math.sqrt(Math.max(0, 1 - u * u)) * 0.72;
    const c = cdPal[i % cdPal.length];
    cdc[i * 3] = c.r;
    cdc[i * 3 + 1] = c.g;
    cdc[i * 3 + 2] = c.b;
  }
  const cdGeo = new THREE.BufferGeometry();
  cdGeo.setAttribute("position", new THREE.BufferAttribute(cdp, 3));
  cdGeo.setAttribute("color", new THREE.BufferAttribute(cdc, 3));
  const cellDust = new THREE.Points(cdGeo, new THREE.PointsMaterial({
    size: 0.07, map: glowMap, vertexColors: true, transparent: true, opacity: 0.56,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, toneMapped: false,
  }));
  cellRig.add(cellDust);
  for (let i = 0; i < 7; i++) {
    const ves = new THREE.Mesh(new THREE.SphereGeometry(0.035 + random() * 0.032, 12, 9), new THREE.MeshPhysicalMaterial({
      color: mix(gold, paper, 0.25), emissive: gold, emissiveIntensity: 0.48, roughness: 0.22, clearcoat: 0.8,
      transparent: true, opacity: 0.72, depthWrite: false,
    }));
    const a = random() * TAU;
    ves.position.set(Math.cos(a) * (0.7 + random() * 0.6), (random() - 0.5) * 1.1, 0.35 + random() * 0.35);
    cellRig.add(ves);
  }

  /* —— 标本悬浮台 —— */
  const specimen = new THREE.Group();
  group.add(specimen);
  const underGlow = glowSprite(glowMap, mix(leaf, teal, 0.45), 4.7, 0.22);
  underGlow.position.set(0, -1.38, -0.2);
  specimen.add(underGlow);
  for (const [r, tube, color, op] of [[1.84, 0.02, mix(leaf, teal, 0.45), 0.5], [1.56, 0.008, gold, 0.32], [1.18, 0.007, teal, 0.24]]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 8, 112), glowMat(color, op));
    ring.rotation.x = HALF_PI;
    ring.position.y = -1.52;
    specimen.add(ring);
  }
  for (let i = 0; i < 3; i++) {
    const holder = new THREE.Group();
    holder.rotation.y = i * (TAU / 3) + 0.3;
    const arc = new THREE.Mesh(new THREE.TorusGeometry(1.84, 0.035, 8, 52, 0.9), glowMat(i === 1 ? gold : mix(leaf, teal, 0.4), 0.76));
    arc.rotation.x = -HALF_PI;
    arc.position.y = -1.5;
    holder.add(arc);
    specimen.add(holder);
  }
  const PM = 46;
  const pmp = new Float32Array(PM * 3);
  const pmc = new Float32Array(PM * 3);
  const pmPal = [leafLight, gold, teal, warm];
  for (let i = 0; i < PM; i++) {
    const a = random() * TAU;
    const r = 1.45 + random() * 0.95;
    pmp[i * 3] = Math.cos(a) * r;
    pmp[i * 3 + 1] = -1.25 + random() * 2.8;
    pmp[i * 3 + 2] = Math.sin(a) * r * 0.75;
    const c = pmPal[i % pmPal.length];
    pmc[i * 3] = c.r;
    pmc[i * 3 + 1] = c.g;
    pmc[i * 3 + 2] = c.b;
  }
  const pmGeo = new THREE.BufferGeometry();
  pmGeo.setAttribute("position", new THREE.BufferAttribute(pmp, 3));
  pmGeo.setAttribute("color", new THREE.BufferAttribute(pmc, 3));
  const pollen = new THREE.Points(pmGeo, new THREE.PointsMaterial({
    size: 0.08, map: glowMap, vertexColors: true, transparent: true, opacity: 0.58,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, toneMapped: false,
  }));
  specimen.add(pollen);
  const sparkPositions = [[-2.1, 0.9, 0.3, 0.9], [2.15, 1.05, -0.2, 0.8], [-1.9, -0.85, 0.4, 0.7], [2.0, -0.9, 0.2, 0.85], [0.3, 1.65, -0.5, 0.72], [-0.5, -1.15, 0.9, 0.62]];
  const twinkles = [];
  for (let i = 0; i < sparkPositions.length; i++) {
    const [x, y, z, s] = sparkPositions[i];
    const sp = glowSprite(sparkMap, i % 2 ? gold : leafLight, s, 0.72);
    sp.position.set(x, y, z);
    group.add(sp);
    twinkles.push({ sp, base: s, phase: i * 1.2 });
  }

  const animate = (time) => {
    cellRig.position.y = Math.sin(time * 0.52) * 0.035;
    cellRig.rotation.y = Math.sin(time * 0.24) * 0.065;
    cellRig.rotation.x = Math.sin(time * 0.21) * 0.014;
    cellRig.rotation.z = Math.sin(time * 0.18) * 0.016;
    const breath = 1 + Math.sin(time * 0.86) * 0.013;
    vac.scale.setScalar(breath);
    vacGlow.material.opacity = 0.22 + Math.sin(time * 0.9) * 0.055;
    vacBubble.material.opacity = 0.235 + Math.sin(time * 0.9 + 0.6) * 0.03;
    nuc.rotation.y = Math.sin(time * 0.28) * 0.38;
    nuc.rotation.x = Math.sin(time * 0.22 + 0.8) * 0.14;
    nucHalo.material.opacity = 0.28 + Math.sin(time * 1.1) * 0.07;
    nucleolusHalo.material.opacity = 0.38 + Math.sin(time * 1.3 + 0.5) * 0.08;
    for (const c of chloroplasts) {
      c.g.position.y = c.base.y + Math.sin(time * 0.72 + c.phase) * 0.026;
      c.g.position.x = c.base.x + Math.sin(time * 0.4 + c.phase) * 0.014;
      c.g.rotation.z = c.rz + Math.sin(time * 0.34 + c.phase) * 0.065;
    }
    for (const m of mitos) {
      m.g.position.y = m.base.y + Math.sin(time * 0.84 + m.phase) * 0.022;
      m.g.rotation.z = m.rz + Math.sin(time * 0.38 + m.phase) * 0.06;
      m.g.rotation.y = m.g.rotation.y + 0; /* keep orientation stable */
    }
    cellDust.rotation.y = time * 0.03;
    cellDust.material.opacity = 0.5 + Math.sin(time * 0.9) * 0.06;
    pollen.rotation.y = time * 0.028;
    pollen.material.opacity = 0.52 + Math.sin(time * 0.8) * 0.06;
    underGlow.material.opacity = 0.19 + Math.sin(time * 0.7) * 0.035;
    for (const t of twinkles) {
      const tw = 0.6 + 0.4 * Math.sin(time * 1.5 + t.phase);
      t.sp.material.opacity = 0.35 + 0.42 * tw;
      t.sp.scale.setScalar(t.base * (0.8 + 0.25 * tw));
    }
  };
  const loop = makeLoop(reduced, animate);
  animate(0);

  return {
    group,
    anchors,
    update(t, dt) { loop.update(t, dt); },
    setVariant() {},
    dispose() { disposeGroup(group); },
  };
}

/* 圆角矩形工具：历史与 408 的台阶、芯片和内存条都会用到 */
function roundedRectShape(w, h, r) {
  const rr = Math.min(r, w * 0.5, h * 0.5);
  const x = -w * 0.5;
  const y = -h * 0.5;
  const s = new THREE.Shape();
  s.moveTo(x + rr, y);
  s.lineTo(x + w - rr, y);
  s.quadraticCurveTo(x + w, y, x + w, y + rr);
  s.lineTo(x + w, y + h - rr);
  s.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  s.lineTo(x + rr, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - rr);
  s.lineTo(x, y + rr);
  s.quadraticCurveTo(x, y, x + rr, y);
  return s;
}

function roundedRectLoopPoints(w, h, r, y = 0, zSign = -1, segments = 5) {
  return roundedRectShape(w, h, r).getPoints(segments).map((p) => new THREE.Vector3(p.x, y, zSign * p.y));
}

/* 水平圆角薄板：宽 X、深 Z、厚 Y，中心在原点 */
function roundedPlateGeometry(w, d, thick, r, bevel = 0.008) {
  const geo = new THREE.ExtrudeGeometry(roundedRectShape(w, d, r), {
    depth: thick, bevelEnabled: bevel > 0, bevelSegments: 2, bevelSize: bevel, bevelThickness: bevel,
    steps: 1, curveSegments: 4,
  });
  geo.rotateX(-HALF_PI);
  geo.translate(0, -thick * 0.5, 0);
  geo.computeVertexNormals();
  return geo;
}

/* 竖直圆角薄板：宽 X、高 Y、厚 Z，中心在原点，正面朝 +Z */
function verticalPlateGeometry(w, h, thick, r, bevel = 0.006) {
  const geo = new THREE.ExtrudeGeometry(roundedRectShape(w, h, r), {
    depth: thick, bevelEnabled: bevel > 0, bevelSegments: 2, bevelSize: bevel, bevelThickness: bevel,
    steps: 1, curveSegments: 4,
  });
  geo.translate(0, 0, -thick * 0.5);
  geo.computeVertexNormals();
  return geo;
}

/* ================================================================== *
 * 07 历史 · 朝代螺旋：制度如何累积
 * 一条自下而上、旋入高处的发光时间带，34 级台阶与五颗朝代印章灯；
 * 秦（半两钱）、汉（玉璧）、唐（莲花）、宋（青瓷瓶）、明（日轮）。
 * ================================================================== */

function buildHistory(rawCtx) {
  const { accent, accent2, reduced } = readCtx(rawCtx);
  const group = new THREE.Group();
  group.name = "history:dynasty-helix";
  group.position.y = -0.12;
  const anchors = {};
  const glowMap = makeGlowTexture();
  const sparkMap = makeSparkTexture();
  const random = rng(0x7a1e2026);

  const cQin = mix("#e5b05f", accent, 0.22);
  const cHan = mix("#4ecdb8", accent2, 0.06);
  const cTang = mix("#ff7f6c", accent2, 0.58);
  const cSong = mix("#9cc8ff", accent, 0.12);
  const cMing = mix("#ffd27a", accent2, 0.16);
  const eraColors = [cQin, cHan, cTang, cSong, cMing];
  const gold = mix("#ffe6ab", accent, 0.28);
  const paper = mix("#fff5e4", accent, 0.18);
  const ink = new THREE.Color("#09141c");

  const MARKERS = [
    { id: "qin", theta: 200, color: cQin, motif: "coin" },
    { id: "han", theta: 360, color: cHan, motif: "bi" },
    { id: "tang", theta: 520, color: cTang, motif: "lotus" },
    { id: "song", theta: 680, color: cSong, motif: "vase" },
    { id: "ming", theta: 840, color: cMing, motif: "sun" },
  ];
  const A0 = 140 * DEG;
  const A1 = 890 * DEG;
  const R0 = 1.92;
  const R1 = 1.36;
  const Y0 = -1.36;
  const Y1 = 1.36;
  const KZ = 0.82;
  const sOfTheta = (deg) => (deg * DEG - A0) / (A1 - A0);
  const thetaAt = (s) => A0 + (A1 - A0) * s;
  const helix = (s, out = new THREE.Vector3()) => {
    const th = thetaAt(s);
    const rr = R0 + (R1 - R0) * s;
    return out.set(Math.cos(th) * rr, Y0 + (Y1 - Y0) * s, Math.sin(th) * rr * KZ);
  };
  const markS = MARKERS.map((m) => sOfTheta(m.theta));
  const bounds = [0, (markS[0] + markS[1]) * 0.5, (markS[1] + markS[2]) * 0.5, (markS[2] + markS[3]) * 0.5, (markS[3] + markS[4]) * 0.5, 1];
  function eraColorAt(s) {
    if (s <= markS[0]) return eraColors[0].clone();
    if (s >= markS[4]) return eraColors[4].clone();
    for (let i = 0; i < 4; i++) {
      if (s <= markS[i + 1]) {
        const t = (s - markS[i]) / (markS[i + 1] - markS[i]);
        return eraColors[i].clone().lerp(eraColors[i + 1], smooth01((t - 0.34) / 0.32));
      }
    }
    return eraColors[4].clone();
  }
  function eraIndexAt(s) {
    for (let i = 1; i < bounds.length - 1; i++) if (s < bounds[i]) return i - 1;
    return 4;
  }

  /* —— 时间星盘底座 —— */
  const baseDiscGeo = new THREE.CircleGeometry(2.05, 96);
  baseDiscGeo.rotateX(-HALF_PI);
  const baseDisc = new THREE.Mesh(baseDiscGeo, new THREE.MeshPhysicalMaterial({
    color: mix("#10212b", accent, 0.12), roughness: 0.28, metalness: 0.68, clearcoat: 0.8,
    clearcoatRoughness: 0.2, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false,
    emissive: cQin, emissiveIntensity: 0.08,
  }));
  baseDisc.position.y = -1.49;
  baseDisc.renderOrder = 0;
  group.add(baseDisc);
  for (const [r, tube, color, op] of [[2.07, 0.014, gold, 0.48], [1.46, 0.007, cHan, 0.24], [0.62, 0.008, cTang, 0.28]]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 8, 120), glowMat(color, op));
    ring.rotation.x = HALF_PI;
    ring.position.y = -1.47;
    group.add(ring);
  }
  {
    const ticks = [];
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * TAU;
      const major = i % 6 === 0;
      const r0 = major ? 1.84 : 1.94;
      ticks.push(new THREE.Vector3(Math.cos(a) * r0, -1.465, Math.sin(a) * r0), new THREE.Vector3(Math.cos(a) * 2.04, -1.465, Math.sin(a) * 2.04));
    }
    const tg = new THREE.BufferGeometry().setFromPoints(ticks);
    group.add(new THREE.LineSegments(tg, glowMat(mix(gold, paper, 0.25), 0.36)));
  }
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.2;
    const dot = glowSprite(glowMap, eraColors[i], 0.3, 0.82);
    dot.position.set(Math.cos(a) * 2.0, -1.45, Math.sin(a) * 2.0);
    group.add(dot);
  }
  const backdrop = glowSprite(glowMap, mix(gold, cTang, 0.35), 5.7, 0.14);
  backdrop.position.set(0, 0.15, -1.5);
  group.add(backdrop);

  /* —— 旋转的螺旋装置 —— */
  const rig = new THREE.Group();
  rig.name = "time-helix-rig";
  group.add(rig);

  /* 时间带：顶点色渐变 + 两条发光轨线 */
  const RS = 280;
  const ribPos = [];
  const ribCol = [];
  const ribIdx = [];
  const railTopPts = [];
  const railBotPts = [];
  const railTopCol = [];
  const railBotCol = [];
  const tmpV = new THREE.Vector3();
  for (let i = 0; i <= RS; i++) {
    const s = i / RS;
    helix(s, tmpV);
    const c = eraColorAt(s);
    ribPos.push(tmpV.x, tmpV.y + 0.085, tmpV.z, tmpV.x, tmpV.y - 0.085, tmpV.z);
    ribCol.push(c.r, c.g, c.b, c.r, c.g, c.b);
    railTopPts.push(new THREE.Vector3(tmpV.x, tmpV.y + 0.088, tmpV.z));
    railBotPts.push(new THREE.Vector3(tmpV.x, tmpV.y - 0.088, tmpV.z));
    railTopCol.push(c.r, c.g, c.b);
    railBotCol.push(c.r, c.g, c.b);
    if (i < RS) {
      const a = i * 2;
      ribIdx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    }
  }
  const ribGeo = new THREE.BufferGeometry();
  ribGeo.setAttribute("position", new THREE.Float32BufferAttribute(ribPos, 3));
  ribGeo.setAttribute("color", new THREE.Float32BufferAttribute(ribCol, 3));
  ribGeo.setIndex(ribIdx);
  const ribbon = new THREE.Mesh(ribGeo, new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, opacity: 0.62, blending: THREE.AdditiveBlending,
    depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
  }));
  ribbon.renderOrder = 2;
  rig.add(ribbon);
  for (const [pts, cols] of [[railTopPts, railTopCol], [railBotPts, railBotCol]]) {
    const g = new THREE.BufferGeometry().setFromPoints(pts);
    g.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
    const rail = new THREE.Line(g, new THREE.LineBasicMaterial({
      vertexColors: true, transparent: true, opacity: 0.86, blending: THREE.AdditiveBlending,
      depthWrite: false, toneMapped: false,
    }));
    rail.renderOrder = 3;
    rig.add(rail);
  }

  /* 34 级悬浮台阶与阶沿光点 */
  const treadGeo = roundedPlateGeometry(0.28, 0.36, 0.045, 0.06, 0.009);
  const treadMats = eraColors.map((c) => new THREE.MeshPhysicalMaterial({
    color: darken(c, 0.28), emissive: c, emissiveIntensity: 0.62, metalness: 0.56, roughness: 0.3,
    clearcoat: 0.35,
  }));
  const N_STEP = 34;
  const nosingPos = [];
  const nosingCol = [];
  const rad = new THREE.Vector3();
  for (let i = 0; i < N_STEP; i++) {
    const s = 0.028 + (0.946 * i) / (N_STEP - 1);
    const th = thetaAt(s);
    helix(s, tmpV);
    const step = new THREE.Mesh(treadGeo, treadMats[eraIndexAt(s)]);
    step.position.set(tmpV.x, tmpV.y + 0.108, tmpV.z);
    step.rotation.y = -th;
    rig.add(step);
    rad.set(Math.cos(th), 0, Math.sin(th));
    const c = eraColorAt(s);
    nosingPos.push(tmpV.x + rad.x * 0.15, tmpV.y + 0.136, tmpV.z + rad.z * 0.15);
    nosingCol.push(c.r, c.g, c.b);
  }
  {
    const ng = new THREE.BufferGeometry();
    ng.setAttribute("position", new THREE.Float32BufferAttribute(nosingPos, 3));
    ng.setAttribute("color", new THREE.Float32BufferAttribute(nosingCol, 3));
    rig.add(new THREE.Points(ng, new THREE.PointsMaterial({
      size: 0.095, map: glowMap, vertexColors: true, transparent: true, opacity: 0.9,
      blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, toneMapped: false,
    })));
  }

  /* —— 中央星轴：细光柱、浑天仪环与顶端时间星 —— */
  const axisGroup = new THREE.Group();
  rig.add(axisGroup);
  const axisPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.022, 2.95, 10), new THREE.MeshBasicMaterial({
    color: mix(gold, paper, 0.35), transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  }));
  axisPillar.position.y = 0.1;
  axisGroup.add(axisPillar);
  const axisAura = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.13, 2.95, 20, 1, true), new THREE.MeshBasicMaterial({
    color: gold, transparent: true, opacity: 0.085, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
  }));
  axisAura.position.y = 0.1;
  axisGroup.add(axisAura);
  const axisRings = [];
  for (const [r, y, tilt, color] of [[0.46, -0.32, [1.06, 0.2, 0.2], gold], [0.36, 0.42, [-0.5, 0.5, 0.42], cHan], [0.27, 1.06, [0.42, -0.4, -0.35], cTang]]) {
    const holder = new THREE.Group();
    holder.position.y = y;
    holder.rotation.set(tilt[0], tilt[1], tilt[2]);
    axisGroup.add(holder);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.012, 8, 80), new THREE.MeshPhysicalMaterial({
      color: darken(color, 0.35), emissive: color, emissiveIntensity: 1.5, metalness: 0.5, roughness: 0.26,
    }));
    holder.add(ring);
    const spin = new THREE.Group();
    holder.add(spin);
    const bead = glowSprite(glowMap, lighten(color, 0.3), 0.28, 0.9);
    bead.position.set(r, 0, 0);
    spin.add(bead);
    axisRings.push({ spin, speed: r > 0.4 ? 0.26 : r > 0.3 ? -0.34 : 0.42, phase: r * 8 });
  }
  const topStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), new THREE.MeshPhysicalMaterial({
    color: lighten(gold, 0.35), emissive: gold, emissiveIntensity: 2.0, roughness: 0.2, metalness: 0.35,
  }));
  topStar.position.set(0, 1.64, 0);
  axisGroup.add(topStar);
  const topStarHalo = glowSprite(sparkMap, lighten(gold, 0.25), 0.95, 0.82);
  topStarHalo.position.set(0, 1.64, 0);
  axisGroup.add(topStarHalo);
  addAnchor(rig, anchors, "axis", 0, 1.74, 0.04);

  /* —— 五颗朝代印章灯 —— */
  const markers = [];
  const plinthMatBase = new THREE.MeshPhysicalMaterial({
    color: "#11222b", roughness: 0.3, metalness: 0.74, clearcoat: 0.65, clearcoatRoughness: 0.24,
  });
  const coinMat = new THREE.MeshPhysicalMaterial({ color: lighten(cQin, 0.12), emissive: cQin, emissiveIntensity: 0.62, metalness: 0.74, roughness: 0.27 });
  const hanMat = new THREE.MeshPhysicalMaterial({ color: lighten(cHan, 0.12), emissive: cHan, emissiveIntensity: 0.55, roughness: 0.2, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.1, transparent: true, opacity: 0.92 });
  const lotusMatA = new THREE.MeshPhysicalMaterial({ color: lighten(cTang, 0.18), emissive: cTang, emissiveIntensity: 0.72, roughness: 0.3, metalness: 0.25 });
  const lotusMatB = new THREE.MeshPhysicalMaterial({ color: lighten(gold, 0.12), emissive: gold, emissiveIntensity: 0.64, roughness: 0.28, metalness: 0.32 });
  const celadonMat = new THREE.MeshPhysicalMaterial({ color: lighten(cSong, 0.16), emissive: cSong, emissiveIntensity: 0.34, roughness: 0.12, metalness: 0.14, clearcoat: 1, clearcoatRoughness: 0.07, side: THREE.DoubleSide });
  const sunGoldMat = new THREE.MeshPhysicalMaterial({ color: lighten(cMing, 0.22), emissive: cMing, emissiveIntensity: 1.45, roughness: 0.24, metalness: 0.32 });
  const sunCoralMat = new THREE.MeshPhysicalMaterial({ color: lighten(cTang, 0.15), emissive: cTang, emissiveIntensity: 1.2, roughness: 0.26, metalness: 0.28 });
  const sharedBeadGold = new THREE.MeshPhysicalMaterial({ color: lighten(gold, 0.3), emissive: gold, emissiveIntensity: 1.6, roughness: 0.22, metalness: 0.32 });
  const petalGeo = new THREE.SphereGeometry(1, 16, 10);
  petalGeo.translate(0, 0.16, 0);

  for (let mi = 0; mi < MARKERS.length; mi++) {
    const def = MARKERS[mi];
    const s = markS[mi];
    helix(s, tmpV);
    const mg = new THREE.Group();
    mg.position.set(tmpV.x, tmpV.y + 0.12, tmpV.z);
    mg.name = "dynasty-" + def.id;
    rig.add(mg);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.35, 0.05, 40), new THREE.MeshPhysicalMaterial({
      color: darken(def.color, 0.62), roughness: 0.3, metalness: 0.72, clearcoat: 0.6,
      emissive: def.color, emissiveIntensity: 0.2,
    }));
    base.position.y = 0.015;
    mg.add(base);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.022, 8, 64), new THREE.MeshPhysicalMaterial({
      color: lighten(def.color, 0.12), emissive: def.color, emissiveIntensity: 1.65, metalness: 0.46, roughness: 0.26,
    }));
    rim.rotation.x = HALF_PI;
    rim.position.y = 0.036;
    mg.add(rim);
    const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.225, 0.008, 6, 48), glowMat(lighten(def.color, 0.28), 0.68));
    innerRing.rotation.x = HALF_PI;
    innerRing.position.y = 0.045;
    mg.add(innerRing);
    for (let k = 0; k < 4; k++) {
      const a = k * HALF_PI + 0.35 + mi * 0.2;
      const stud = new THREE.Mesh(new THREE.SphereGeometry(0.027, 10, 8), sharedBeadGold);
      stud.position.set(Math.cos(a) * 0.27, 0.052, Math.sin(a) * 0.27);
      mg.add(stud);
    }
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.16, 0.36, 18, 1, true), new THREE.MeshBasicMaterial({
      color: def.color, transparent: true, opacity: 0.14, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    }));
    beam.position.y = 0.22;
    mg.add(beam);
    const glow = glowSprite(glowMap, def.color, 1.7, 0.34);
    glow.position.set(0, 0.42, -0.05);
    mg.add(glow);

    const motif = new THREE.Group();
    motif.position.set(0, 0.44, 0);
    motif.name = "motif-" + def.motif;
    mg.add(motif);
    if (def.motif === "coin") {
      /* 秦 · 方孔圆钱 */
      const shape = new THREE.Shape();
      shape.absarc(0, 0, 0.215, 0, TAU, false);
      const hole = new THREE.Path();
      const hs = 0.07;
      hole.moveTo(-hs, -hs);
      hole.lineTo(hs, -hs);
      hole.lineTo(hs, hs);
      hole.lineTo(-hs, hs);
      hole.closePath();
      shape.holes.push(hole);
      const coinGeo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.048, bevelEnabled: true, bevelThickness: 0.011, bevelSize: 0.011, bevelSegments: 2,
        curveSegments: 28, steps: 1,
      });
      coinGeo.translate(0, 0, -0.024);
      const coin = new THREE.Mesh(coinGeo, coinMat);
      coin.rotation.x = -0.14;
      coin.rotation.y = 0.2;
      motif.add(coin);
      for (const [bx, by, bw, bh] of [[-0.145, 0.055, 0.09, 0.026], [0.145, 0.055, 0.09, 0.026], [-0.145, -0.055, 0.09, 0.026], [0.145, -0.055, 0.09, 0.026]]) {
        const glyph = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.018), new THREE.MeshPhysicalMaterial({
          color: lighten(cQin, 0.32), emissive: cQin, emissiveIntensity: 0.6, metalness: 0.6, roughness: 0.3,
        }));
        glyph.position.set(bx, by, 0.034);
        motif.add(glyph);
      }
    } else if (def.motif === "bi") {
      /* 汉 · 玉璧 */
      const bi = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.064, 16, 56), hanMat);
      bi.rotation.x = 0.12;
      bi.rotation.y = -0.2;
      motif.add(bi);
      const inner = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.012, 8, 48), sharedBeadGold);
      inner.position.z = 0.03;
      motif.add(inner);
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * TAU;
        const boss = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), sharedBeadGold);
        boss.position.set(Math.cos(a) * 0.19, Math.sin(a) * 0.19, 0.055);
        motif.add(boss);
      }
      const biHalo = glowSprite(glowMap, cHan, 1.0, 0.36);
      biHalo.position.z = -0.06;
      motif.add(biHalo);
    } else if (def.motif === "lotus") {
      /* 唐 · 莲花 */
      const holder = new THREE.Group();
      holder.position.y = 0.08;
      holder.rotation.x = -0.18;
      motif.add(holder);
      for (let ring = 0; ring < 2; ring++) {
        const count = 8;
        for (let k = 0; k < count; k++) {
          const a = (k / count) * TAU + (ring ? PI / 8 : 0);
          const petal = new THREE.Mesh(petalGeo, ring ? lotusMatB : lotusMatA);
          petal.scale.set(ring ? 0.05 : 0.066, ring ? 0.21 : 0.28, 0.024);
          petal.rotation.z = a;
          petal.rotation.y = ring ? 0.15 : 0;
          holder.add(petal);
        }
      }
      const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.095, 22, 16), sharedBeadGold);
      pearl.position.y = 0.03;
      holder.add(pearl);
      const lotusHalo = glowSprite(glowMap, cTang, 1.2, 0.36);
      lotusHalo.position.set(0, 0.06, -0.1);
      motif.add(lotusHalo);
    } else if (def.motif === "vase") {
      /* 宋 · 青瓷梅瓶 */
      const profile = [
        [0.035, -0.24], [0.082, -0.232], [0.108, -0.19], [0.158, -0.085], [0.172, 0.005],
        [0.148, 0.1], [0.095, 0.17], [0.06, 0.22], [0.06, 0.26], [0.088, 0.284], [0.086, 0.302],
        [0.06, 0.298], [0.05, 0.27],
      ].map(([x, y]) => new THREE.Vector2(x, y));
      const vaseGeo = new THREE.LatheGeometry(profile, 44);
      const vase = new THREE.Mesh(vaseGeo, celadonMat);
      vase.position.y = 0.015;
      vase.rotation.y = 0.5;
      motif.add(vase);
      const neckRing = new THREE.Mesh(new THREE.TorusGeometry(0.071, 0.011, 8, 42), sharedBeadGold);
      neckRing.rotation.x = HALF_PI;
      neckRing.position.y = 0.015 + 0.282;
      motif.add(neckRing);
      const footRing = new THREE.Mesh(new THREE.TorusGeometry(0.084, 0.01, 8, 42), sharedBeadGold);
      footRing.rotation.x = HALF_PI;
      footRing.position.y = 0.015 - 0.228;
      motif.add(footRing);
      const vaseHalo = glowSprite(glowMap, cSong, 1.05, 0.36);
      vaseHalo.position.set(0, 0.04, -0.09);
      motif.add(vaseHalo);
    } else {
      /* 明 · 日轮星芒 */
      const holder = new THREE.Group();
      holder.position.y = 0.08;
      holder.rotation.x = -0.12;
      motif.add(holder);
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.112, 24, 18), sharedBeadGold);
      holder.add(core);
      const spikeGeo = new THREE.OctahedronGeometry(0.06, 0);
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * TAU;
        const long = k % 2 === 0;
        const spike = new THREE.Mesh(spikeGeo, k % 3 === 0 ? sunCoralMat : sunGoldMat);
        spike.scale.set(0.52, long ? 2.15 : 1.4, 0.52);
        spike.position.set(Math.cos(a) * (long ? 0.22 : 0.18), Math.sin(a) * (long ? 0.22 : 0.18), 0);
        spike.rotation.z = a + HALF_PI;
        holder.add(spike);
      }
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.012, 8, 64), glowMat(lighten(cMing, 0.28), 0.72));
      ring.rotation.x = 0.4;
      holder.add(ring);
      const sunHalo = glowSprite(sparkMap, lighten(cMing, 0.25), 1.2, 0.78);
      sunHalo.position.set(0, 0.08, -0.02);
      motif.add(sunHalo);
    }
    addAnchor(mg, anchors, def.id, 0, 0.86, 0.05);
    markers.push({ mg, baseY: mg.position.y, phase: mi * 1.17, motif, glow, glowBase: 0.34, spin: (mi % 2 ? -1 : 1) * (0.17 + mi * 0.025) });
  }

  /* —— 时间星尘与十字星芒 —— */
  const MOTES = 130;
  const mpos = new Float32Array(MOTES * 3);
  const mcol = new Float32Array(MOTES * 3);
  const moteData = [];
  const motePal = [gold, paper, cHan, cTang, cSong, cMing];
  for (let i = 0; i < MOTES; i++) {
    const c = motePal[i % motePal.length];
    mcol[i * 3] = c.r;
    mcol[i * 3 + 1] = c.g;
    mcol[i * 3 + 2] = c.b;
    moteData.push({
      ang: random() * TAU,
      rad: 0.45 + random() * 2.05,
      y: -1.3 + random() * 3.1,
      orbit: (0.05 + random() * 0.14) * (random() < 0.5 ? -1 : 1),
      lift: 0.025 + random() * 0.05,
      phase: random() * TAU,
    });
  }
  const mgeo = new THREE.BufferGeometry();
  mgeo.setAttribute("position", new THREE.BufferAttribute(mpos, 3));
  mgeo.setAttribute("color", new THREE.BufferAttribute(mcol, 3));
  const moteMat = new THREE.PointsMaterial({
    size: 0.072, map: glowMap, vertexColors: true, transparent: true, opacity: 0.68,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, toneMapped: false,
  });
  const motes = new THREE.Points(mgeo, moteMat);
  motes.frustumCulled = false;
  group.add(motes);
  const twinkles = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 0.3;
    const rr = 2.25 + (i % 2) * 0.38;
    const sp = glowSprite(sparkMap, i % 3 === 0 ? cTang : i % 3 === 1 ? cHan : gold, 0.62 + (i % 2) * 0.22, 0.8);
    sp.position.set(Math.cos(a) * rr, 0.3 + Math.sin(a * 1.7) * 1.15, Math.sin(a) * rr * 0.52 - 0.45);
    group.add(sp);
    twinkles.push({ sp, base: sp.scale.x, phase: i * 1.31 });
  }

  const animate = (time) => {
    rig.rotation.y = time * 0.055;
    for (const m of markers) {
      m.mg.position.y = m.baseY + Math.sin(time * 0.82 + m.phase) * 0.024;
      m.motif.rotation.y = Math.sin(time * 0.52 + m.phase) * 0.26;
      m.motif.rotation.z = Math.sin(time * 0.43 + m.phase * 0.6) * 0.035;
      m.glow.material.opacity = m.glowBase + Math.sin(time * 1.05 + m.phase) * 0.07;
    }
    for (let i = 0; i < axisRings.length; i++) {
      axisRings[i].spin.rotation.z = axisRings[i].phase + time * axisRings[i].speed;
    }
    topStar.rotation.y = time * 0.6;
    topStar.rotation.x = Math.sin(time * 0.5) * 0.3;
    const starPulse = 0.82 + 0.18 * Math.sin(time * 1.5);
    topStarHalo.material.opacity = 0.72 * starPulse;
    topStarHalo.scale.setScalar(0.95 * (0.85 + 0.25 * starPulse));
    const mp = mgeo.attributes.position;
    for (let i = 0; i < MOTES; i++) {
      const d = moteData[i];
      const a = d.ang + time * d.orbit;
      const y = wrap(d.y + 1.4 + time * d.lift, 0, 3.2) - 1.4;
      mp.setXYZ(i, Math.cos(a) * d.rad, y + Math.sin(time * 0.55 + d.phase) * 0.1, Math.sin(a) * d.rad * 0.78);
    }
    mp.needsUpdate = true;
    moteMat.opacity = 0.62 + Math.sin(time * 0.9) * 0.07;
    for (const t of twinkles) {
      const tw = 0.6 + 0.4 * Math.sin(time * 1.45 + t.phase);
      t.sp.material.opacity = 0.38 + 0.42 * tw;
      t.sp.scale.setScalar(t.base * (0.8 + 0.26 * tw));
    }
    backdrop.material.opacity = 0.13 + Math.sin(time * 0.68) * 0.025;
    ribbon.material.opacity = 0.58 + Math.sin(time * 0.8) * 0.05;
  };
  const loop = makeLoop(reduced, animate);
  animate(0);

  return {
    group,
    anchors,
    update(t, dt) { loop.update(t, dt); },
    setVariant() {},
    dispose() { disposeGroup(group); },
  };
}




/* ================================================================== *
 * 03 数学 · 曲面、切平面与偏导数
 * z = 0.55·sin(x)·cos(y) 的全息地形；切点沿一条闭合轨道游走，切平面与梯度同步
 * 倾斜；下方是真实用 Marching Squares 求出的等高线。
 * ================================================================== */

function buildMath(rawCtx) {
  const { accent, accent2, reduced } = readCtx(rawCtx);
  const group = new THREE.Group();
  group.name = "math:tangent-surface";
  group.position.y = 0.02;
  const anchors = {};
  const glowMap = makeGlowTexture();
  const random = rng(0x3a7f1c02);

  const cyan = mix(accent, "#78f4ff", 0.38);
  const blue = mix("#526dff", accent, 0.32);
  const coral = mix(accent2, "#ffae7c", 0.24);
  const gold = mix("#ffe3a5", accent, 0.22);
  const paper = mix("#fff5e2", accent, 0.16);
  const lowColor = mix("#364fd0", accent, 0.26);
  const highColor = mix(coral, "#ffd27d", 0.34);

  const S = 0.62;
  const HS = 1.28;
  const BASE_Y = 0.32;
  const CONTOUR_Y = -0.91;
  const f = (x, y) => 0.55 * Math.sin(x) * Math.cos(y);
  const posOf = (x, y) => new THREE.Vector3(x * S, BASE_Y + f(x, y) * HS, y * S);
  const elevationColor = (value) => {
    const t = clamp(value / 0.55 * 0.5 + 0.5, 0, 1);
    if (t < 0.5) return mix(lowColor, cyan, smooth01(t * 2));
    return mix(cyan, highColor, smooth01((t - 0.5) * 2));
  };
  const heightAt = (x, y) => BASE_Y + f(x, y) * HS;

  /* —— 主曲面 —— */
  const N = 64;
  const surfacePos = [];
  const surfaceCol = [];
  const surfaceIdx = [];
  const tmpColor = new THREE.Color();
  for (let j = 0; j <= N; j++) {
    const y = -PI + (TAU * j) / N;
    for (let i = 0; i <= N; i++) {
      const x = -PI + (TAU * i) / N;
      const value = f(x, y);
      surfacePos.push(x * S, BASE_Y + value * HS, y * S);
      tmpColor.copy(elevationColor(value));
      surfaceCol.push(tmpColor.r, tmpColor.g, tmpColor.b);
    }
  }
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const a = j * (N + 1) + i;
      const b = a + 1;
      const c = a + N + 1;
      const d = c + 1;
      surfaceIdx.push(a, c, b, b, c, d);
    }
  }
  const surfaceGeo = new THREE.BufferGeometry();
  surfaceGeo.setAttribute("position", new THREE.Float32BufferAttribute(surfacePos, 3));
  surfaceGeo.setAttribute("color", new THREE.Float32BufferAttribute(surfaceCol, 3));
  surfaceGeo.setIndex(surfaceIdx);
  surfaceGeo.computeVertexNormals();
  const surfaceMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, vertexColors: true, roughness: 0.22, metalness: 0.34,
    clearcoat: 0.92, clearcoatRoughness: 0.16, transparent: true, opacity: 0.8,
    side: THREE.DoubleSide, depthWrite: false, emissive: mix(cyan, "#0a1826", 0.55), emissiveIntensity: 0.36,
  });
  const surface = new THREE.Mesh(surfaceGeo, surfaceMat);
  surface.renderOrder = 2;
  group.add(surface);

  /* 曲面的经纬网格线（贴合曲面，顶点着色） */
  const wirePos = [];
  const wireCol = [];
  const GRID = 17;
  const STEPS = 88;
  const WIRE_OFFSET = 0.012;
  const pushWire = (x0, y0, x1, y1, major = false) => {
    const p0 = posOf(x0, y0);
    const p1 = posOf(x1, y1);
    wirePos.push(p0.x, p0.y + WIRE_OFFSET, p0.z, p1.x, p1.y + WIRE_OFFSET, p1.z);
    const c = major ? mix(gold, paper, 0.25) : elevationColor((f(x0, y0) + f(x1, y1)) * 0.5);
    wireCol.push(c.r, c.g, c.b, c.r, c.g, c.b);
  };
  for (let gi = 0; gi < GRID; gi++) {
    const v = -PI + (TAU * gi) / (GRID - 1);
    const major = gi === 0 || gi === GRID - 1 || gi === (GRID - 1) / 2;
    for (let k = 0; k < STEPS; k++) {
      const t0 = -PI + (TAU * k) / STEPS;
      const t1 = -PI + (TAU * (k + 1)) / STEPS;
      pushWire(t0, v, t1, v, major);
      pushWire(v, t0, v, t1, major);
    }
  }
  const wireGeo = new THREE.BufferGeometry();
  wireGeo.setAttribute("position", new THREE.Float32BufferAttribute(wirePos, 3));
  wireGeo.setAttribute("color", new THREE.Float32BufferAttribute(wireCol, 3));
  const wire = new THREE.LineSegments(wireGeo, new THREE.LineBasicMaterial({
    vertexColors: true, transparent: true, opacity: 0.36, blending: THREE.AdditiveBlending,
    depthWrite: false, toneMapped: false,
  }));
  wire.renderOrder = 4;
  group.add(wire);

  /* 主网格交点上的细小光粒，增强全息感 */
  const nodePos = [];
  const nodeCol = [];
  for (let j = 0; j <= N; j += 2) {
    for (let i = 0; i <= N; i += 2) {
      const x = -PI + (TAU * i) / N;
      const y = -PI + (TAU * j) / N;
      const p = posOf(x, y);
      nodePos.push(p.x, p.y + 0.018, p.z);
      const c = lighten(elevationColor(f(x, y)), 0.22);
      nodeCol.push(c.r, c.g, c.b);
    }
  }
  const nodeGeo = new THREE.BufferGeometry();
  nodeGeo.setAttribute("position", new THREE.Float32BufferAttribute(nodePos, 3));
  nodeGeo.setAttribute("color", new THREE.Float32BufferAttribute(nodeCol, 3));
  const gridDots = new THREE.Points(nodeGeo, new THREE.PointsMaterial({
    size: 0.052, map: glowMap, vertexColors: true, transparent: true, opacity: 0.6,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, toneMapped: false,
  }));
  gridDots.renderOrder = 4;
  group.add(gridDots);

  /* —— 全息底盘与刻度 —— */
  const baseGeo = new THREE.CircleGeometry(2.38, 96);
  baseGeo.rotateX(-HALF_PI);
  const base = new THREE.Mesh(baseGeo, new THREE.MeshPhysicalMaterial({
    color: mix("#0c2636", accent, 0.15), roughness: 0.26, metalness: 0.55, clearcoat: 0.8,
    clearcoatRoughness: 0.2, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false,
    emissive: blue, emissiveIntensity: 0.1,
  }));
  base.position.y = -0.985;
  base.renderOrder = 0;
  group.add(base);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(2.36, 0.017, 8, 120), glowMat(cyan, 0.5));
  rim.rotation.x = HALF_PI;
  rim.position.y = -0.965;
  group.add(rim);
  const innerRim = new THREE.Mesh(new THREE.TorusGeometry(2.04, 0.007, 6, 104), glowMat(mix(cyan, gold, 0.35), 0.24));
  innerRim.rotation.x = HALF_PI;
  innerRim.position.y = -0.963;
  group.add(innerRim);
  {
    const tickPos = [];
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * TAU;
      const major = i % 6 === 0;
      const r0 = major ? 2.11 : 2.2;
      const r1 = 2.31;
      tickPos.push(Math.cos(a) * r0, -0.95, Math.sin(a) * r0, Math.cos(a) * r1, -0.95, Math.sin(a) * r1);
    }
    const tickGeo = new THREE.BufferGeometry();
    tickGeo.setAttribute("position", new THREE.Float32BufferAttribute(tickPos, 3));
    group.add(new THREE.LineSegments(tickGeo, glowMat(mix(cyan, gold, 0.3), 0.42)));
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + PI / 4;
    const dot = glowSprite(glowMap, i % 2 ? gold : cyan, 0.18, 0.65);
    dot.position.set(Math.cos(a) * 2.31, -0.94, Math.sin(a) * 2.31);
    group.add(dot);
  }

  /* —— 等高线：Marching Squares，投影到底盘平面 —— */
  const LEVELS = [-0.44, -0.3, -0.16, 0, 0.16, 0.3, 0.44];
  const levelColors = [
    mix(blue, "#8984ff", 0.2), mix(blue, cyan, 0.52), mix(cyan, "#b7fbff", 0.2),
    mix(paper, gold, 0.36),
    mix(coral, "#ffc091", 0.25), mix(coral, gold, 0.46), mix(gold, "#fff3cc", 0.34),
  ];
  const contourPos = [];
  const contourCol = [];
  const contourDotPos = [];
  const contourDotCol = [];
  const CN = 74;
  const cstep = TAU / CN;
  const gridVals = [];
  for (let j = 0; j <= CN; j++) {
    for (let i = 0; i <= CN; i++) {
      gridVals.push(f(-PI + i * cstep, -PI + j * cstep));
    }
  }
  const cellVal = (i, j) => gridVals[j * (CN + 1) + i];
  const segmentId = { count: 0 };
  for (let li = 0; li < LEVELS.length; li++) {
    const level = LEVELS[li];
    const col = levelColors[li];
    for (let j = 0; j < CN; j++) {
      for (let i = 0; i < CN; i++) {
        const x0 = -PI + i * cstep;
        const x1 = x0 + cstep;
        const y0 = -PI + j * cstep;
        const y1 = y0 + cstep;
        const v0 = cellVal(i, j);
        const v1 = cellVal(i + 1, j);
        const v2 = cellVal(i + 1, j + 1);
        const v3 = cellVal(i, j + 1);
        const corners = [
          [x0, y0, v0], [x1, y0, v1], [x1, y1, v2], [x0, y1, v3],
        ];
        const hits = [];
        for (let e = 0; e < 4; e++) {
          const a = corners[e];
          const b = corners[(e + 1) % 4];
          const da = a[2] - level;
          const db = b[2] - level;
          if ((da < 0 && db >= 0) || (da >= 0 && db < 0)) {
            const t = da / (da - db);
            hits.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
          }
        }
        const emit = (a, b) => {
          const p0x = a[0] * S;
          const p0z = a[1] * S;
          const p1x = b[0] * S;
          const p1z = b[1] * S;
          contourPos.push(p0x, CONTOUR_Y, p0z, p1x, CONTOUR_Y, p1z);
          contourCol.push(col.r, col.g, col.b, col.r, col.g, col.b);
          segmentId.count++;
          if (segmentId.count % 8 === 0) {
            const c = lighten(col, 0.35);
            contourDotPos.push(p0x, CONTOUR_Y + 0.006, p0z);
            contourDotCol.push(c.r, c.g, c.b);
          }
        };
        if (hits.length === 2) emit(hits[0], hits[1]);
        else if (hits.length === 4) {
          emit(hits[0], hits[1]);
          emit(hits[2], hits[3]);
        }
      }
    }
  }
  const contourGeo = new THREE.BufferGeometry();
  contourGeo.setAttribute("position", new THREE.Float32BufferAttribute(contourPos, 3));
  contourGeo.setAttribute("color", new THREE.Float32BufferAttribute(contourCol, 3));
  const contourLines = new THREE.LineSegments(contourGeo, new THREE.LineBasicMaterial({
    vertexColors: true, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending,
    depthWrite: false, toneMapped: false,
  }));
  contourLines.renderOrder = 1;
  group.add(contourLines);
  const contourDotGeo = new THREE.BufferGeometry();
  contourDotGeo.setAttribute("position", new THREE.Float32BufferAttribute(contourDotPos, 3));
  contourDotGeo.setAttribute("color", new THREE.Float32BufferAttribute(contourDotCol, 3));
  const contourDots = new THREE.Points(contourDotGeo, new THREE.PointsMaterial({
    size: 0.085, map: glowMap, vertexColors: true, transparent: true, opacity: 0.86,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, toneMapped: false,
  }));
  contourDots.renderOrder = 1;
  group.add(contourDots);

  /* —— 切平面 —— */
  const planeGroup = new THREE.Group();
  planeGroup.name = "tangent-plane";
  group.add(planeGroup);
  const planeGeo = new THREE.PlaneGeometry(1.72, 1.72, 1, 1);
  planeGeo.rotateX(-HALF_PI);
  const planeMat = new THREE.MeshPhysicalMaterial({
    color: mix(gold, paper, 0.35), emissive: gold, emissiveIntensity: 0.42, roughness: 0.08,
    metalness: 0.36, clearcoat: 1, clearcoatRoughness: 0.06, transparent: true, opacity: 0.3,
    side: THREE.DoubleSide, depthWrite: false,
  });
  const plane = new THREE.Mesh(planeGeo, planeMat);
  plane.renderOrder = 6;
  planeGroup.add(plane);
  {
    const edge = [
      new THREE.Vector3(-0.86, 0.012, -0.86), new THREE.Vector3(0.86, 0.012, -0.86),
      new THREE.Vector3(0.86, 0.012, 0.86), new THREE.Vector3(-0.86, 0.012, 0.86),
    ];
    const edgeLoop = lineObj(edge, lighten(gold, 0.2), 0.92, true);
    edgeLoop.renderOrder = 7;
    planeGroup.add(edgeLoop);
    const lattice = [];
    for (const v of [-0.43, 0, 0.43]) {
      lattice.push(new THREE.Vector3(v, 0.014, -0.84), new THREE.Vector3(v, 0.014, 0.84));
      lattice.push(new THREE.Vector3(-0.84, 0.014, v), new THREE.Vector3(0.84, 0.014, v));
    }
    const lgeo = new THREE.BufferGeometry().setFromPoints(lattice);
    const lmat = new THREE.LineBasicMaterial({
      color: lighten(gold, 0.25), transparent: true, opacity: 0.38, blending: THREE.AdditiveBlending,
      depthWrite: false, toneMapped: false,
    });
    const latticeLines = new THREE.LineSegments(lgeo, lmat);
    latticeLines.renderOrder = 7;
    planeGroup.add(latticeLines);
  }
  const planeCornerGeo = new THREE.SphereGeometry(0.032, 10, 8);
  const planeCornerMat = new THREE.MeshPhysicalMaterial({
    color: lighten(gold, 0.35), emissive: gold, emissiveIntensity: 1.7, roughness: 0.24, metalness: 0.3,
  });
  for (const [cx, cz] of [[-0.86, -0.86], [0.86, -0.86], [0.86, 0.86], [-0.86, 0.86]]) {
    const corner = new THREE.Mesh(planeCornerGeo, planeCornerMat);
    corner.position.set(cx, 0.02, cz);
    planeGroup.add(corner);
  }
  const pulseRing = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.012, 8, 52), glowMat(mix(gold, paper, 0.2), 0.86));
  pulseRing.rotation.x = HALF_PI;
  pulseRing.position.y = 0.035;
  planeGroup.add(pulseRing);
  const pulseRingB = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.006, 6, 56), glowMat(coral, 0.5));
  pulseRingB.rotation.x = HALF_PI;
  pulseRingB.position.y = 0.035;
  planeGroup.add(pulseRingB);
  addAnchor(planeGroup, anchors, "tangent", 1.04, 0.08, 0.04);

  /* 曲面上的发光切点 */
  const marker = new THREE.Group();
  group.add(marker);
  const markerMat = new THREE.MeshPhysicalMaterial({
    color: lighten(paper, 0.35), emissive: mix(gold, coral, 0.35), emissiveIntensity: 2.5,
    roughness: 0.18, metalness: 0.28,
  });
  const markerCore = new THREE.Mesh(new THREE.SphereGeometry(0.082, 22, 16), markerMat);
  marker.add(markerCore);
  const markerHalo = glowSprite(glowMap, lighten(gold, 0.15), 0.82, 0.86);
  marker.add(markerHalo);
  const markerHalo2 = glowSprite(glowMap, coral, 0.48, 0.55);
  marker.add(markerHalo2);

  /* 切点到等高线平面的投影杆与落点 */
  const stemMat = glowMat(cyan, 0.36);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 1, 6), stemMat);
  stem.renderOrder = 3;
  group.add(stem);
  const stemDot = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.011, 8, 36), glowMat(gold, 0.72));
  stemDot.rotation.x = HALF_PI;
  stemDot.position.y = CONTOUR_Y + 0.015;
  group.add(stemDot);
  const stemCore = new THREE.Mesh(new THREE.SphereGeometry(0.042, 14, 10), markerMat);
  group.add(stemCore);
  const stemHalo = glowSprite(glowMap, gold, 0.42, 0.6);
  group.add(stemHalo);

  /* —— 梯度箭头（躺在切平面里的最速上升方向） —— */
  const arrowGroup = new THREE.Group();
  arrowGroup.name = "gradient-arrow";
  group.add(arrowGroup);
  const arrowMat = new THREE.MeshPhysicalMaterial({
    color: lighten(coral, 0.18), emissive: coral, emissiveIntensity: 1.9, roughness: 0.24, metalness: 0.32,
  });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.034, 0.55, 12), arrowMat);
  shaft.position.y = 0.275;
  arrowGroup.add(shaft);
  const arrowHead = new THREE.Mesh(new THREE.ConeGeometry(0.092, 0.26, 18), arrowMat);
  arrowHead.position.y = 0.55 + 0.13;
  arrowGroup.add(arrowHead);
  const arrowGlow = glowSprite(glowMap, coral, 0.7, 0.5);
  arrowGlow.position.set(0, 0.45, 0);
  arrowGroup.add(arrowGlow);
  addAnchor(arrowGroup, anchors, "gradient", 0, 1.22, 0);

  /* —— 静态锚点 —— */
  const surfaceAnchor = posOf(-2.16, 1.2);
  surfaceAnchor.y += 0.2;
  addAnchor(group, anchors, "surface", surfaceAnchor.x, surfaceAnchor.y, surfaceAnchor.z);
  addAnchor(group, anchors, "contour", 1.52, -0.79, 0.78);

  /* —— 星尘与背景辉光 —— */
  const backdrop = glowSprite(glowMap, cyan, 5.2, 0.16);
  backdrop.position.set(0, 0.25, -0.9);
  group.add(backdrop);
  const DUST = 62;
  const dustPos = new Float32Array(DUST * 3);
  const dustCol = new Float32Array(DUST * 3);
  const dustPalette = [cyan, gold, coral, paper, blue];
  for (let i = 0; i < DUST; i++) {
    const a = random() * TAU;
    const r = 0.6 + random() * 1.9;
    dustPos[i * 3] = Math.cos(a) * r;
    dustPos[i * 3 + 1] = -0.85 + random() * 2.2;
    dustPos[i * 3 + 2] = Math.sin(a) * r;
    const c = dustPalette[i % dustPalette.length];
    dustCol[i * 3] = c.r;
    dustCol[i * 3 + 1] = c.g;
    dustCol[i * 3 + 2] = c.b;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
  dustGeo.setAttribute("color", new THREE.BufferAttribute(dustCol, 3));
  const dustMat = new THREE.PointsMaterial({
    size: 0.06, map: glowMap, vertexColors: true, transparent: true, opacity: 0.5,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, toneMapped: false,
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  group.add(dust);

  const normal = new THREE.Vector3();
  const tangentDir = new THREE.Vector3();
  const planePos = new THREE.Vector3();
  const animate = (time) => {
    const phase = time * 0.3 + 1.16;
    const x0 = -0.98 + 0.38 * Math.cos(phase);
    const y0 = 0.3 + 0.27 * Math.sin(phase);
    const P = posOf(x0, y0);
    const fx = 0.55 * Math.cos(x0) * Math.cos(y0);
    const fy = -0.55 * Math.sin(x0) * Math.sin(y0);
    const slopeX = (HS * fx) / S;
    const slopeZ = (HS * fy) / S;
    normal.set(-slopeX, 1, -slopeZ).normalize();

    planeGroup.position.copy(P).addScaledVector(normal, 0.045);
    planeGroup.quaternion.setFromUnitVectors(UP, normal);
    marker.position.copy(P).addScaledVector(normal, 0.062);
    const pulse = 0.5 + 0.5 * Math.sin(time * 2.1);
    markerHalo.material.opacity = 0.68 + pulse * 0.25;
    markerHalo.scale.setScalar(0.72 + pulse * 0.22);
    markerCore.scale.setScalar(0.96 + pulse * 0.1);
    markerMat.emissiveIntensity = 2.25 + pulse * 0.55;
    pulseRing.scale.setScalar(0.82 + pulse * 0.48);
    pulseRing.material.opacity = 0.86 - pulse * 0.42;
    pulseRingB.scale.setScalar(1.05 + pulse * 0.34);
    pulseRingB.material.opacity = 0.44 - pulse * 0.22;

    const gradMag = Math.hypot(fx, fy) || 1;
    const dx = fx / gradMag;
    const dz = fy / gradMag;
    const dy = slopeX * dx + slopeZ * dz;
    tangentDir.set(dx, dy, dz).normalize();
    arrowGroup.position.copy(P).addScaledVector(normal, 0.075);
    arrowGroup.quaternion.setFromUnitVectors(UP, tangentDir);
    arrowGroup.scale.setScalar(0.82 + 0.28 * clamp(gradMag / 0.52, 0, 1));

    const stemLen = Math.max(0.05, P.y - CONTOUR_Y);
    stem.position.set(P.x, (P.y + CONTOUR_Y) * 0.5, P.z);
    stem.scale.y = stemLen;
    stemDot.position.x = P.x;
    stemDot.position.z = P.z;
    stemCore.position.set(P.x, CONTOUR_Y + 0.025, P.z);
    stemHalo.position.set(P.x, CONTOUR_Y + 0.03, P.z);
    stemHalo.material.opacity = 0.52 + Math.sin(time * 1.8) * 0.12;
    stemDot.scale.setScalar(0.9 + Math.sin(time * 1.8) * 0.12);

    backdrop.material.opacity = 0.14 + Math.sin(time * 0.7) * 0.03;
    dust.rotation.y = time * 0.024;
    dustMat.opacity = 0.46 + Math.sin(time * 0.85) * 0.06;
    gridDots.material.opacity = 0.56 + Math.sin(time * 1.05) * 0.08;
    contourDots.material.opacity = 0.8 + Math.sin(time * 1.3) * 0.1;
    wire.material.opacity = 0.34 + Math.sin(time * 0.8) * 0.04;
  };
  const loop = makeLoop(reduced, animate);
  animate(0);

  return {
    group,
    anchors,
    update(t, dt) { loop.update(t, dt); },
    setVariant() {},
    dispose() { disposeGroup(group); },
  };
}


/* ================================================================== *
 * 02 英语 · 词根光谱：spect = 看
 * 一颗发光的词根恒星，四颗方向前缀、三颗词性后缀、六颗词族星子沿轨道排布。
 * ================================================================== */

function buildEnglish(rawCtx) {
  const { accent, accent2, reduced } = readCtx(rawCtx);
  const group = new THREE.Group();
  group.name = "english:spect-constellation";
  group.position.y = 0.04;
  const anchors = {};
  const glowMap = makeGlowTexture();
  const sparkMap = makeSparkTexture();
  const random = rng(0x5bec7a11);

  const gold = mix(accent, "#ffe8ae", 0.48);
  const warmWhite = mix(accent, "#fff9ea", 0.76);
  const coral = mix(accent2, "#ff8a6f", 0.16);
  const cool = mix("#69e9ff", accent, 0.14);
  const violet = mix("#b4a2ff", accent, 0.1);
  const paper = mix("#fff1d2", accent, 0.2);
  const deep = new THREE.Color("#06101d");

  const orbitPoint = (angleDeg, radius) => {
    const a = angleDeg * DEG;
    return new THREE.Vector3(
      Math.cos(a) * radius,
      Math.sin(a) * radius * 0.42,
      Math.sin(a) * radius * 0.55
    );
  };

  /* 轨道与背景星尘 */
  const root = new THREE.Group();
  group.add(root);
  const orbitDustGroup = new THREE.Group();
  root.add(orbitDustGroup);

  const orbitDefs = [
    { r: 1.08, color: cool, opacity: 0.26, tube: 0.008 },
    { r: 1.45, color: coral, opacity: 0.24, tube: 0.007 },
    { r: 1.93, color: gold, opacity: 0.34, tube: 0.009 },
  ];
  for (const def of orbitDefs) {
    const pts = [];
    for (let i = 0; i < 120; i++) pts.push(orbitPoint((i / 120) * 360, def.r));
    const ring = tubeMesh(curveThrough(pts, true), def.tube, glowMat(def.color, def.opacity), 180, 5, true);
    root.add(ring);
  }

  /* 大星云光晕 */
  const nebulaA = glowSprite(glowMap, cool, 5.4, 0.12);
  nebulaA.position.set(-0.45, 0.2, -1.5);
  group.add(nebulaA);
  const nebulaB = glowSprite(glowMap, coral, 4.4, 0.1);
  nebulaB.position.set(0.85, -0.4, -1.8);
  group.add(nebulaB);

  /* 遥远星尘 */
  const DUST = 160;
  const dustPos = new Float32Array(DUST * 3);
  const dustCol = new Float32Array(DUST * 3);
  const dustPalette = [paper, gold, cool, coral, violet];
  for (let i = 0; i < DUST; i++) {
    const u = random() * 2 - 1;
    const a = random() * TAU;
    const r = 2.15 + random() * 0.8;
    const s = Math.sqrt(Math.max(0, 1 - u * u));
    dustPos[i * 3] = Math.cos(a) * s * r;
    dustPos[i * 3 + 1] = u * r * 0.72;
    dustPos[i * 3 + 2] = Math.sin(a) * s * r * 0.72;
    const c = dustPalette[i % dustPalette.length];
    dustCol[i * 3] = c.r;
    dustCol[i * 3 + 1] = c.g;
    dustCol[i * 3 + 2] = c.b;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
  dustGeo.setAttribute("color", new THREE.BufferAttribute(dustCol, 3));
  const dustMat = new THREE.PointsMaterial({
    size: 0.06, map: glowMap, vertexColors: true, transparent: true, opacity: 0.58,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, toneMapped: false,
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  root.add(dust);

  /* 轨道上的细小星屑 */
  const odPos = [];
  const odCol = [];
  for (const def of orbitDefs) {
    const n = def.r < 1.2 ? 18 : def.r < 1.7 ? 26 : 44;
    for (let i = 0; i < n; i++) {
      const p = orbitPoint((i / n) * 360 + 4, def.r + (random() - 0.5) * 0.08);
      odPos.push(p.x, p.y, p.z);
      const c = random() < 0.35 ? paper : def.color;
      odCol.push(c.r, c.g, c.b);
    }
  }
  const odGeo = new THREE.BufferGeometry();
  odGeo.setAttribute("position", new THREE.Float32BufferAttribute(odPos, 3));
  odGeo.setAttribute("color", new THREE.Float32BufferAttribute(odCol, 3));
  const orbitDust = new THREE.Points(odGeo, new THREE.PointsMaterial({
    size: 0.07, map: glowMap, vertexColors: true, transparent: true, opacity: 0.55,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, toneMapped: false,
  }));
  root.add(orbitDust);

  /* —— 中央词根恒星 —— */
  const coreGroup = new THREE.Group();
  coreGroup.name = "root-spect";
  root.add(coreGroup);
  const coreGlow = glowSprite(glowMap, gold, 3.5, 0.4);
  coreGlow.position.z = -0.22;
  coreGroup.add(coreGlow);
  const coreGlowInner = glowSprite(glowMap, warmWhite, 1.62, 0.56);
  coreGroup.add(coreGlowInner);
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.3, 36, 24), new THREE.MeshPhysicalMaterial({
    color: lighten(warmWhite, 0.35), emissive: gold, emissiveIntensity: 2.1, roughness: 0.2, metalness: 0.3,
  }));
  coreGroup.add(core);
  const coreGlass = new THREE.Mesh(new THREE.SphereGeometry(0.51, 48, 32), new THREE.MeshPhysicalMaterial({
    color: mix(cool, deep, 0.35), emissive: gold, emissiveIntensity: 0.22, roughness: 0.05, metalness: 0.16,
    clearcoat: 1, clearcoatRoughness: 0.06, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.FrontSide,
  }));
  coreGroup.add(coreGlass);
  const cage = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(0.68, 1)),
    new THREE.LineBasicMaterial({ color: lighten(cool, 0.22), transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
  );
  coreGroup.add(cage);

  /* 核心的三道倾斜光环 */
  const gyroDefs = [
    { r: 0.77, tube: 0.011, color: gold, tilt: [1.02, 0.2, 0.22], speed: 0.28, beads: 2 },
    { r: 0.9, tube: 0.009, color: cool, tilt: [-0.56, 0.58, 0.38], speed: -0.22, beads: 2 },
    { r: 1.04, tube: 0.011, color: coral, tilt: [0.34, -0.5, -0.56], speed: 0.17, beads: 3 },
  ];
  const gyros = [];
  for (let gi = 0; gi < gyroDefs.length; gi++) {
    const def = gyroDefs[gi];
    const tilt = new THREE.Group();
    tilt.rotation.set(def.tilt[0], def.tilt[1], def.tilt[2]);
    coreGroup.add(tilt);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(def.r, def.tube, 8, 96), glowMat(def.color, 0.56));
    tilt.add(ring);
    const spin = new THREE.Group();
    tilt.add(spin);
    for (let b = 0; b < def.beads; b++) {
      const a = (b / def.beads) * TAU + gi * 0.8;
      const bead = glowSprite(glowMap, lighten(def.color, 0.35), 0.26, 0.9);
      bead.position.set(Math.cos(a) * def.r, Math.sin(a) * def.r, 0);
      spin.add(bead);
    }
    gyros.push({ spin, speed: def.speed, phase: gi * 1.2 });
  }
  addAnchor(coreGroup, anchors, "root", 0, 0.8, 0.02);

  /* —— 前缀、后缀、词族节点 —— */
  const prefixDefs = [
    { id: "in", angle: 150, tint: cool, target: "inspect" },
    { id: "re", angle: 38, tint: gold, target: "respect" },
    { id: "pro", angle: 305, tint: violet, target: "prospect" },
    { id: "per", angle: 220, tint: coral, target: "perspective" },
  ];
  const suffixDefs = [
    { id: "or", angle: 102, tint: coral, target: "spectator" },
    { id: "ive", angle: 254, tint: coral, target: "perspective" },
    { id: "acle", angle: 294, tint: cool, target: "spectacle" },
  ];
  const wordDefs = [
    { id: "inspect", angle: 170, tint: cool },
    { id: "respect", angle: 22, tint: gold },
    { id: "prospect", angle: 332, tint: violet },
    { id: "perspective", angle: 246, tint: coral },
    { id: "spectator", angle: 84, tint: gold },
    { id: "spectacle", angle: 282, tint: cool },
  ];

  const nodes = [];
  const nodeByKey = {};
  const octaGeo = new THREE.OctahedronGeometry(1, 0);
  const prefixNodes = {};
  const suffixNodes = {};
  const wordNodes = {};

  for (let i = 0; i < prefixDefs.length; i++) {
    const def = prefixDefs[i];
    const g = new THREE.Group();
    g.position.copy(orbitPoint(def.angle, 1.08));
    g.name = "prefix-" + def.id;
    root.add(g);
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.17, 0), new THREE.MeshPhysicalMaterial({
      color: lighten(def.tint, 0.22), emissive: def.tint, emissiveIntensity: 1.32, metalness: 0.45,
      roughness: 0.2, flatShading: true,
    }));
    crystal.scale.set(0.88, 1.16, 0.88);
    g.add(crystal);
    const ringA = new THREE.Mesh(new THREE.TorusGeometry(0.265, 0.011, 8, 54), glowMat(def.tint, 0.82));
    ringA.rotation.x = 0.35;
    g.add(ringA);
    const ringB = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.007, 6, 48), glowMat(lighten(def.tint, 0.3), 0.58));
    ringB.rotation.set(0.9, 0.7, 0.3);
    g.add(ringB);
    const halo = glowSprite(glowMap, def.tint, 0.95, 0.46);
    halo.position.z = -0.04;
    g.add(halo);
    const base = g.position.clone();
    nodes.push({ g, base, phase: i * 1.3 + 0.4, crystal, rings: [ringA, ringB], spin: 0.34 + i * 0.03 });
    prefixNodes[def.id] = g;
    addAnchor(g, anchors, "prefix" + def.id[0].toUpperCase() + def.id.slice(1), 0, 0.36, 0.03);
  }

  for (let i = 0; i < suffixDefs.length; i++) {
    const def = suffixDefs[i];
    const g = new THREE.Group();
    g.position.copy(orbitPoint(def.angle, 1.45));
    g.name = "suffix-" + def.id;
    root.add(g);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.036, 12, 44), new THREE.MeshPhysicalMaterial({
      color: lighten(def.tint, 0.16), emissive: def.tint, emissiveIntensity: 1.38, metalness: 0.42,
      roughness: 0.24, clearcoat: 0.5,
    }));
    g.add(ring);
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.068, 18, 12), new THREE.MeshPhysicalMaterial({
      color: lighten(warmWhite, 0.2), emissive: gold, emissiveIntensity: 1.6, roughness: 0.22, metalness: 0.28,
    }));
    bead.position.z = 0.03;
    g.add(bead);
    const haloRing = new THREE.Mesh(new THREE.TorusGeometry(0.265, 0.008, 6, 54), glowMat(def.tint, 0.62));
    haloRing.rotation.x = 0.7;
    g.add(haloRing);
    const halo = glowSprite(glowMap, def.tint, 0.92, 0.4);
    halo.position.z = -0.03;
    g.add(halo);
    const base = g.position.clone();
    nodes.push({ g, base, phase: i * 1.7 + 1.1, crystal: ring, rings: [haloRing], spin: -0.28 });
    suffixNodes[def.id] = g;
    addAnchor(g, anchors, "suffix" + def.id[0].toUpperCase() + def.id.slice(1), 0, 0.31, 0.03);
  }

  for (let i = 0; i < wordDefs.length; i++) {
    const def = wordDefs[i];
    const g = new THREE.Group();
    g.position.copy(orbitPoint(def.angle, 1.93));
    g.name = "word-" + def.id;
    root.add(g);
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.165, 0), new THREE.MeshPhysicalMaterial({
      color: lighten(mix(warmWhite, def.tint, 0.35), 0.1), emissive: def.tint, emissiveIntensity: 1.55,
      metalness: 0.38, roughness: 0.2, flatShading: true,
    }));
    crystal.scale.set(0.92, 1.38, 0.92);
    g.add(crystal);
    const inner = new THREE.Mesh(new THREE.SphereGeometry(0.062, 16, 12), new THREE.MeshPhysicalMaterial({
      color: lighten(warmWhite, 0.4), emissive: warmWhite, emissiveIntensity: 2.4, roughness: 0.18,
    }));
    g.add(inner);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.009, 8, 56), glowMat(def.tint, 0.66));
    ring.rotation.x = 0.8;
    ring.rotation.y = 0.25;
    g.add(ring);
    const halo = glowSprite(glowMap, def.tint, 1.25, 0.42);
    halo.position.z = -0.04;
    g.add(halo);
    const flare = glowSprite(sparkMap, lighten(mix(warmWhite, def.tint, 0.35), 0.25), 0.88 + (i % 2) * 0.14, 0.85);
    flare.position.z = 0.05;
    g.add(flare);
    const base = g.position.clone();
    nodes.push({ g, base, phase: i * 1.17 + 2.0, crystal, rings: [ring], spin: 0.22 + (i % 3) * 0.04 });
    wordNodes[def.id] = g;
    addAnchor(g, anchors, "word" + def.id[0].toUpperCase() + def.id.slice(1), 0, 0.39, 0.03);
  }

  /* 主锚点：按引擎的左右标注侧选择相应方位的节点 */
  addAnchor(prefixNodes.re, anchors, "prefix", 0, 0.36, 0.03);
  addAnchor(suffixNodes.ive, anchors, "suffix", 0, 0.31, 0.03);
  addAnchor(wordNodes.spectacle, anchors, "words", 0, 0.39, 0.03);

  /* —— 连接弧：词根→前缀→词族，词根→后缀→词族，以及淡淡的词根星线 —— */
  const linksGroup = new THREE.Group();
  root.add(linksGroup);
  const pulses = [];
  const pulseColors = [gold, cool, coral, violet, paper];
  let pulseIdx = 0;

  const addArc = (curve, radius, color, opacity, withPulse = false, speed = 0.16) => {
    const arc = tubeMesh(curve, radius, glowMat(color, opacity), 64, 5, false);
    linksGroup.add(arc);
    if (withPulse) {
      const c = pulseColors[pulseIdx % pulseColors.length];
      pulseIdx++;
      const sprite = glowSprite(glowMap, lighten(c, 0.35), 0.34, 0.95);
      linksGroup.add(sprite);
      pulses.push({ curve, sprite, offset: (pulseIdx * 0.173) % 1, speed });
    }
  };

  const coreTo = (target, lift) => {
    const dir = target.clone().normalize();
    const start = dir.clone().multiplyScalar(0.62);
    const end = target.clone().multiplyScalar(0.82);
    const mid = start.clone().lerp(end, 0.5);
    mid.y += lift;
    mid.x += Math.sign(target.x || 1) * 0.06;
    return curveThrough([start, mid, end]);
  };
  const linkTo = (from, to, lift, fromPad = 0.2, toPad = 0.18) => {
    const start = from.clone().lerp(to, fromPad);
    const end = to.clone().lerp(from, toPad);
    const mid = start.clone().lerp(end, 0.5);
    mid.y += lift;
    mid.z += 0.08;
    return curveThrough([start, mid, end]);
  };

  for (let i = 0; i < prefixDefs.length; i++) {
    const def = prefixDefs[i];
    const pPos = prefixNodes[def.id].position;
    const wPos = wordNodes[def.target].position;
    addArc(coreTo(pPos, 0.24 + i * 0.025), 0.015, def.tint, 0.58, true, 0.16 + i * 0.015);
    addArc(linkTo(pPos, wPos, 0.26 + i * 0.02, 0.22, 0.17), 0.013, def.tint, 0.62, true, 0.21 + i * 0.012);
  }
  for (let i = 0; i < suffixDefs.length; i++) {
    const def = suffixDefs[i];
    const sPos = suffixNodes[def.id].position;
    const wPos = wordNodes[def.target].position;
    addArc(coreTo(sPos, 0.3), 0.011, def.tint, 0.48, i !== 0, 0.18 + i * 0.02);
    addArc(linkTo(sPos, wPos, 0.19, 0.25, 0.18), 0.012, def.tint, 0.55, true, 0.23 + i * 0.012);
  }
  for (let i = 0; i < wordDefs.length; i++) {
    const def = wordDefs[i];
    addArc(coreTo(wordNodes[def.id].position, 0.12), 0.006, lighten(def.tint, 0.15), 0.25, false);
  }

  /* —— 星芒：几颗十字闪星与缓慢明灭的微光 —— */
  const sparkles = [];
  const sparkleSpecs = [
    [-2.15, 0.72, 0.15, 0.9, 0.8], [2.2, 0.98, -0.2, 1.1, 1.5], [-1.35, -1.08, 0.6, 0.7, 2.2],
    [1.2, -1.18, 0.5, 0.8, 0.3], [0.2, 1.55, -0.55, 0.85, 1.9], [-0.55, 0.3, -1.25, 0.7, 2.8],
    [0.8, 0.45, -1.1, 0.75, 0.9], [1.75, -0.25, 0.45, 0.6, 1.2], [-1.85, 0.1, -0.45, 0.62, 0.5],
    [-0.85, 1.18, 0.9, 0.56, 2.5], [2.45, 0.25, 0.35, 0.52, 1.8], [-2.5, -0.3, -0.15, 0.58, 0.2],
    [0.25, -1.42, -0.45, 0.7, 1.1],
  ];
  for (let i = 0; i < sparkleSpecs.length; i++) {
    const [x, y, z, s, phase] = sparkleSpecs[i];
    const color = i % 3 === 0 ? cool : i % 3 === 1 ? gold : coral;
    const sprite = glowSprite(sparkMap, lighten(color, 0.3), s, 0.82);
    sprite.position.set(x, y, z);
    group.add(sprite);
    sparkles.push({ sprite, base: s, opacity: 0.82, phase });
  }

  const animate = (time) => {
    coreGroup.position.y = Math.sin(time * 0.66) * 0.03;
    coreGroup.scale.setScalar(1 + Math.sin(time * 1.12) * 0.015);
    core.rotation.y = time * 0.25;
    cage.rotation.y = -time * 0.08;
    cage.rotation.x = Math.sin(time * 0.3) * 0.16;
    coreGlow.material.opacity = 0.38 + Math.sin(time * 1.2) * 0.06;
    coreGlow.scale.setScalar(3.5 + Math.sin(time * 0.9) * 0.14);
    for (const gy of gyros) gy.spin.rotation.z = gy.phase + time * gy.speed;

    for (const node of nodes) {
      node.g.position.y = node.base.y + Math.sin(time * 0.82 + node.phase) * 0.035;
      node.g.position.x = node.base.x + Math.sin(time * 0.36 + node.phase) * 0.012;
      node.crystal.rotation.y = time * node.spin + node.phase;
      node.crystal.rotation.z = Math.sin(time * 0.5 + node.phase) * 0.08;
      if (node.rings[0]) node.rings[0].rotation.z = node.phase + time * (0.22 + node.spin * 0.2);
      if (node.rings[1]) node.rings[1].rotation.x = 0.9 + Math.sin(time * 0.36 + node.phase) * 0.25;
    }

    for (const p of pulses) {
      const u = wrap(p.offset + time * p.speed, 0, 1);
      p.curve.getPointAt(u, p.sprite.position);
      const s = 0.3 + Math.sin((u * 16 + time) * 1.3) * 0.04;
      p.sprite.scale.setScalar(s);
      p.sprite.material.opacity = 0.6 + Math.sin(u * PI) * 0.38;
    }
    for (const s of sparkles) {
      const tw = 0.62 + 0.38 * Math.sin(time * 1.55 + s.phase);
      s.sprite.material.opacity = s.opacity * tw;
      s.sprite.scale.setScalar(s.base * (0.82 + 0.24 * tw));
    }
    orbitDustGroup.rotation.y = time * 0.028;
    dust.rotation.y = time * 0.014;
    dustMat.opacity = 0.52 + Math.sin(time * 0.9) * 0.06;
    orbitDust.rotation.y = time * 0.035;
  };
  const loop = makeLoop(reduced, animate);
  animate(0);

  return {
    group,
    anchors,
    update(t, dt) { loop.update(t, dt); },
    setVariant() {},
    dispose() { disposeGroup(group); },
  };
}

/* ================================================================== *
 * 04 物理 · 电场线与等势面
 * 等量异号点电荷：RK2 积分出 70 条三维电场线，势函数反解出两组嵌套等势壳，
 * 中垂面是 V = 0 的等势面，发光场线粒子沿曲线持续流动。
 * ================================================================== */

function buildPhysics(rawCtx) {
  const { accent, accent2, reduced } = readCtx(rawCtx);
  const group = new THREE.Group();
  group.name = "physics:dipole-field";
  group.position.y = -0.12;
  const anchors = {};
  const glowMap = makeGlowTexture();
  const random = rng(0x77d1f01d);

  const chargeY = 0.15;
  const A_X = -1.06;
  const B_X = 1.06;
  const positive = mix(accent2, "#ff7d68", 0.28);
  const negative = mix(accent, "#55cfff", 0.56);
  const fieldWarm = mix(positive, "#ffe3a6", 0.42);
  const fieldCool = mix(negative, "#d9f6ff", 0.42);
  const gold = mix("#ffe4ae", accent, 0.2);
  const paper = mix("#fff7e8", accent, 0.14);
  const ink = new THREE.Color("#07121d");

  /* —— 2D 场线积分（等量异号，位于电荷轴平面内） —— */
  const FIELD_A = -1.06;
  const FIELD_B = 1.06;
  const SEED_R = 0.46;
  const STOP_R = 0.48;
  const STEP_H = 0.032;
  function fieldAt(x, y) {
    const ax = x - FIELD_A;
    const bx = x - FIELD_B;
    const ra = Math.hypot(ax, y);
    const rb = Math.hypot(bx, y);
    const ra3 = ra * ra * ra || 1e-9;
    const rb3 = rb * rb * rb || 1e-9;
    return [ax / ra3 - bx / rb3, y / ra3 - y / rb3];
  }
  function traceField(angleDeg) {
    const alpha = angleDeg * DEG;
    let x = FIELD_A + SEED_R * Math.cos(alpha);
    let y = SEED_R * Math.sin(alpha);
    const pts = [[x, y]];
    for (let step = 0; step < 520; step++) {
      const [ex, ey] = fieldAt(x, y);
      const m = Math.hypot(ex, ey);
      if (m < 1e-9) break;
      const k1x = ex / m;
      const k1y = ey / m;
      const [ex2, ey2] = fieldAt(x + k1x * STEP_H * 0.5, y + k1y * STEP_H * 0.5);
      const m2 = Math.hypot(ex2, ey2) || 1e-9;
      x += (ex2 / m2) * STEP_H;
      y += (ey2 / m2) * STEP_H;
      pts.push([x, y]);
      if (Math.hypot(x - FIELD_B, y) < STOP_R) break;
      if (Math.hypot(x, y) > 2.72) break;
    }
    return pts;
  }
  const SEED_ANGLES = [];
  for (const a of [34, 44, 54, 64, 72, 80, 87]) {
    SEED_ANGLES.push(a, 360 - a);
  }
  const PLANE_ANGLES = [0, 36, 72, 108, 144];
  const fieldLines = [];
  for (let pi = 0; pi < PLANE_ANGLES.length; pi++) {
    const phi = PLANE_ANGLES[pi] * DEG;
    const c = Math.cos(phi);
    const s = Math.sin(phi);
    for (let ai = 0; ai < SEED_ANGLES.length; ai++) {
      const alpha = SEED_ANGLES[ai];
      const raw = traceField(alpha);
      const pts = raw.map(([x, v]) => new THREE.Vector3(x, chargeY + v * c, v * s));
      fieldLines.push({ pts, alpha, phi, pi, ai });
    }
  }

  /* 将全部场线合成一份带顶点色的管束网格（一次绘制） */
  function buildFieldGeometry(lines, radius, radialSegments) {
    const positions = [];
    const colors = [];
    const indices = [];
    for (const line of lines) {
      const pts = line.pts;
      const m0 = pts.length;
      const sample = [];
      for (let k = 0; k < m0; k += 2) sample.push(k);
      if (sample[sample.length - 1] !== m0 - 1) sample.push(m0 - 1);
      const rings = sample.length;
      const base = positions.length / 3;
      for (let a = 0; a < rings; a++) {
        const k = sample[a];
        const p = pts[k];
        const prev = pts[Math.max(0, k - 2)];
        const next = pts[Math.min(m0 - 1, k + 2)];
        const tx = next.x - prev.x;
        const ty = next.y - prev.y;
        const tz = next.z - prev.z;
        const tl = Math.hypot(tx, ty, tz) || 1;
        const ux = tx / tl;
        const uy = ty / tl;
        const uz = tz / tl;
        let sx;
        let sy;
        let sz;
        if (Math.abs(uy) > 0.92) {
          sx = 1;
          sy = 0;
          sz = 0;
        } else {
          sx = uz;
          sy = 0;
          sz = -ux;
        }
        const sl = Math.hypot(sx, sy, sz) || 1;
        sx /= sl;
        sy /= sl;
        sz /= sl;
        const bx = uy * sz - uz * sy;
        const by = uz * sx - ux * sz;
        const bz = ux * sy - uy * sx;
        const u = smooth01(a / Math.max(1, rings - 1));
        const col = mix(fieldWarm, fieldCool, u);
        for (let j = 0; j < radialSegments; j++) {
          const ang = (j / radialSegments) * TAU;
          const ca = Math.cos(ang) * radius;
          const sa = Math.sin(ang) * radius;
          positions.push(p.x + sx * ca + bx * sa, p.y + sy * ca + by * sa, p.z + sz * ca + bz * sa);
          colors.push(col.r, col.g, col.b);
        }
        if (a < rings - 1) {
          for (let j = 0; j < radialSegments; j++) {
            const j2 = (j + 1) % radialSegments;
            const r0 = base + a * radialSegments + j;
            const r1 = base + a * radialSegments + j2;
            const r2 = base + (a + 1) * radialSegments + j;
            const r3 = base + (a + 1) * radialSegments + j2;
            indices.push(r0, r2, r1, r1, r2, r3);
          }
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    geo.computeBoundingSphere();
    return geo;
  }
  const fieldGeo = buildFieldGeometry(fieldLines, 0.0125, 4);
  const fieldMesh = new THREE.Mesh(fieldGeo, new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, opacity: 0.66, blending: THREE.AdditiveBlending,
    depthWrite: false, toneMapped: false,
  }));
  fieldMesh.renderOrder = 2;
  group.add(fieldMesh);

  /* 沿部分场线流动的亮点 */
  const packets = [];
  const packetPos = [];
  const packetCol = [];
  let fieldAnchorPoint = null;
  for (let li = 0; li < fieldLines.length; li++) {
    const line = fieldLines[li];
    if (line.pi === 0 && line.alpha === 80 && !fieldAnchorPoint) {
      let top = line.pts[0];
      for (const p of line.pts) if (p.y > top.y) top = p;
      fieldAnchorPoint = top.clone();
    }
    if (line.pi % 2 === 0 && line.alpha < 180 && (line.ai % 2 === 0)) {
      const curve = curveThrough(line.pts.filter((_, k) => k % 2 === 0 || k === line.pts.length - 1));
      const isWarm = packets.length % 2 === 0;
      const col = isWarm ? lighten(fieldWarm, 0.3) : lighten(fieldCool, 0.28);
      packetCol.push(col.r, col.g, col.b);
      packets.push({
        curve,
        offset: (packets.length * 0.217 + 0.08) % 1,
        speed: 0.15 + (packets.length % 5) * 0.025,
      });
      packetPos.push(0, 0, 0);
    }
  }
  const packetGeo = new THREE.BufferGeometry();
  packetGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(packetPos), 3));
  packetGeo.setAttribute("color", new THREE.Float32BufferAttribute(packetCol, 3));
  const packetMat = new THREE.PointsMaterial({
    size: 0.19, map: glowMap, vertexColors: true, transparent: true, opacity: 0.95,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, toneMapped: false,
  });
  const packetPoints = new THREE.Points(packetGeo, packetMat);
  packetPoints.frustumCulled = false;
  packetPoints.renderOrder = 3;
  group.add(packetPoints);

  addAnchor(group, anchors, "field", fieldAnchorPoint.x, fieldAnchorPoint.y + 0.13, fieldAnchorPoint.z + 0.04);

  /* —— 等势壳：在势函数上按方向反解等势面半径 —— */
  function potential(x, y, z) {
    const ra = Math.hypot(x + 1.06, y - chargeY, z);
    const rb = Math.hypot(x - 1.06, y - chargeY, z);
    return 1 / Math.max(ra, 0.0001) - 1 / Math.max(rb, 0.0001);
  }
  function shellRadius(dir, centerSign, target) {
    const cx = centerSign * 1.06;
    const partnerX = -centerSign * 1.06;
    const f = (r) => potential(cx + dir.x * r, chargeY + dir.y * r, dir.z * r) - target;
    let prev = 0.03;
    let fprev = f(prev);
    for (let r = 0.035; r < 1.55; r += 0.025) {
      const pd = Math.hypot(cx + dir.x * r - partnerX, dir.y * r, dir.z * r);
      if (pd < 0.62) return null;
      const fv = f(r);
      if (fv === 0 || (fv < 0) !== (fprev < 0)) {
        let lo = prev;
        let hi = r;
        let flo = fprev;
        for (let k = 0; k < 26; k++) {
          const mid = (lo + hi) * 0.5;
          const fm = f(mid);
          if ((fm < 0) === (flo < 0)) {
            lo = mid;
            flo = fm;
          } else hi = mid;
        }
        return (lo + hi) * 0.5;
      }
      prev = r;
      fprev = fv;
    }
    return null;
  }
  function buildShellGeometry(centerSign, target, widthSeg, heightSeg) {
    const geo = new THREE.SphereGeometry(1, widthSeg, heightSeg);
    const pos = geo.attributes.position;
    const dir = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      dir.set(pos.getX(i), pos.getY(i), pos.getZ(i)).normalize();
      const r = shellRadius(dir, centerSign, target);
      const rr = r == null ? 0.24 : r;
      pos.setXYZ(i, dir.x * rr, dir.y * rr, dir.z * rr);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    return geo;
  }
  const shellLevels = [
    { v: 1.0, opacity: 0.085, wire: true, wireOpacity: 0.105 },
    { v: 1.55, opacity: 0.115, wire: false },
    { v: 2.4, opacity: 0.17, wire: false },
  ];
  const shellMats = [];
  for (const sign of [-1, 1]) {
    const color = sign < 0 ? positive : negative;
    for (let li = 0; li < shellLevels.length; li++) {
      const lv = shellLevels[li];
      const geo = buildShellGeometry(sign, sign * lv.v, 44, 28);
      const mat = new THREE.MeshPhysicalMaterial({
        color: mix(color, "#ffffff", 0.16), emissive: color, emissiveIntensity: 0.62, roughness: 0.07,
        metalness: 0.02, clearcoat: 1, clearcoatRoughness: 0.06, transparent: true, opacity: lv.opacity,
        side: THREE.FrontSide, depthWrite: false,
      });
      mat.userData.baseOpacity = lv.opacity;
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(sign * 1.06, chargeY, 0);
      mesh.renderOrder = 1 + li;
      group.add(mesh);
      shellMats.push({ mat, base: lv.opacity, phase: li * 1.2 + (sign > 0 ? 1.1 : 0) });
      if (lv.wire) {
        const wgeo = buildShellGeometry(sign, sign * lv.v, 24, 15);
        const wmat = new THREE.MeshBasicMaterial({
          color, wireframe: true, transparent: true, opacity: lv.wireOpacity,
          blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
        });
        const wmesh = new THREE.Mesh(wgeo, wmat);
        wmesh.position.set(sign * 1.06, chargeY, 0);
        wmesh.renderOrder = 4 + li;
        group.add(wmesh);
        shellMats.push({ mat: wmat, base: lv.wireOpacity, phase: li * 1.7 + (sign > 0 ? 0.6 : 1.8) });
      }
    }
  }
  addAnchor(group, anchors, "equipotential", 1.56, 0.24, 0.26);
  addAnchor(group, anchors, "equipotentialA", -1.06, chargeY + 0.82, 0.08);

  /* —— V = 0 的中垂面：半透明圆面与刻度 —— */
  const zeroGroup = new THREE.Group();
  zeroGroup.position.set(0, chargeY, 0);
  group.add(zeroGroup);
  const zeroGeo = new THREE.CircleGeometry(1.52, 72);
  zeroGeo.rotateY(HALF_PI);
  const zeroPlane = new THREE.Mesh(zeroGeo, new THREE.MeshPhysicalMaterial({
    color: mix(paper, accent, 0.36), emissive: accent, emissiveIntensity: 0.2, roughness: 0.12,
    metalness: 0.28, clearcoat: 1, transparent: true, opacity: 0.055, side: THREE.DoubleSide, depthWrite: false,
  }));
  zeroPlane.renderOrder = 0;
  zeroGroup.add(zeroPlane);
  for (const [r, opacity] of [[1.52, 0.42], [1.18, 0.2], [0.82, 0.16], [0.46, 0.13]]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, r === 1.52 ? 0.012 : 0.006, 6, 88), glowMat(r === 1.52 ? gold : accent, opacity));
    ring.rotation.y = HALF_PI;
    zeroGroup.add(ring);
  }
  {
    const ticks = [];
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU;
      const major = i % 3 === 0;
      const r0 = major ? 1.36 : 1.43;
      ticks.push(new THREE.Vector3(0, Math.cos(a) * r0, Math.sin(a) * r0), new THREE.Vector3(0, Math.cos(a) * 1.52, Math.sin(a) * 1.52));
    }
    const tickGeo = new THREE.BufferGeometry().setFromPoints(ticks);
    zeroGroup.add(new THREE.LineSegments(tickGeo, glowMat(mix(accent, gold, 0.35), 0.35)));
  }
  addAnchor(zeroGroup, anchors, "zeroPlane", 0.02, 1.62, 0.22);

  /* —— 点电荷 —— */
  const ringMatGold = new THREE.MeshPhysicalMaterial({
    color: lighten(gold, 0.28), emissive: gold, emissiveIntensity: 1.7, roughness: 0.22, metalness: 0.3,
  });
  function makeCharge(sign, color, px, label) {
    const cg = new THREE.Group();
    cg.position.set(px, chargeY, 0);
    cg.name = sign > 0 ? "positive-charge" : "negative-charge";
    group.add(cg);
    const halo = glowSprite(glowMap, color, 2.15, 0.54);
    halo.position.z = -0.06;
    cg.add(halo);
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.25, 32, 22), new THREE.MeshPhysicalMaterial({
      color: lighten(color, 0.42), emissive: color, emissiveIntensity: 2.35, roughness: 0.2, metalness: 0.3,
    }));
    cg.add(core);
    const glass = new THREE.Mesh(new THREE.SphereGeometry(0.445, 44, 30), new THREE.MeshPhysicalMaterial({
      color: mix(color, ink, 0.38), emissive: color, emissiveIntensity: 0.36, roughness: 0.045, metalness: 0.1,
      clearcoat: 1, clearcoatRoughness: 0.05, transparent: true, opacity: 0.3, depthWrite: false,
    }));
    cg.add(glass);
    const rings = [];
    for (const tilt of [[1.08, 0.3, 0.2], [-0.48, 0.65, 0.58]]) {
      const rg = new THREE.Group();
      rg.rotation.set(tilt[0], tilt[1], tilt[2]);
      cg.add(rg);
      const tm = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.011, 8, 72), glowMat(lighten(color, 0.3), 0.58));
      rg.add(tm);
      const spin = new THREE.Group();
      rg.add(spin);
      const bead = glowSprite(glowMap, lighten(color, 0.4), 0.2, 0.9);
      bead.position.set(0.54, 0, 0);
      spin.add(bead);
      rings.push({ rg, spin });
    }
    const badge = new THREE.Group();
    badge.position.set(0, 0, 0.425);
    cg.add(badge);
    const badgePlate = new THREE.Mesh(new THREE.CircleGeometry(0.158, 36), new THREE.MeshPhysicalMaterial({
      color: "#08131d", roughness: 0.22, metalness: 0.45, clearcoat: 1, transparent: true, opacity: 0.88, side: THREE.DoubleSide,
    }));
    badge.add(badgePlate);
    const badgeRing = new THREE.Mesh(new THREE.TorusGeometry(0.163, 0.013, 8, 48), ringMatGold);
    badge.add(badgeRing);
    const barGeo = new THREE.CapsuleGeometry(0.03, 0.165, 6, 14);
    const barMat = new THREE.MeshPhysicalMaterial({
      color: lighten(paper, 0.25), emissive: sign > 0 ? lighten(positive, 0.25) : lighten(negative, 0.35),
      emissiveIntensity: 2.35, roughness: 0.22, metalness: 0.2,
    });
    const hbar = new THREE.Mesh(barGeo, barMat);
    hbar.rotation.z = HALF_PI;
    hbar.position.z = 0.035;
    badge.add(hbar);
    if (sign > 0) {
      const vbar = new THREE.Mesh(barGeo, barMat);
      vbar.position.z = 0.035;
      badge.add(vbar);
    }
    addAnchor(cg, anchors, label, 0, 0.68, 0.05);

    /* 底部发射环与光柱 */
    const padRing = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.015, 8, 64), glowMat(color, 0.62));
    padRing.rotation.x = HALF_PI;
    padRing.position.set(px, -1.315, 0);
    group.add(padRing);
    const padRing2 = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.007, 6, 48), glowMat(color, 0.38));
    padRing2.rotation.x = HALF_PI;
    padRing2.position.set(px, -1.31, 0);
    group.add(padRing2);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.42, 1.44, 28, 1, true), new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: 0.075, blending: THREE.AdditiveBlending, depthWrite: false,
      side: THREE.DoubleSide, toneMapped: false,
    }));
    beam.position.set(px, -0.585, 0);
    group.add(beam);
    const padGlow = glowSprite(glowMap, color, 1.35, 0.32);
    padGlow.position.set(px, -1.31, 0.04);
    group.add(padGlow);
    return { cg, core, halo, rings, badge };
  }
  const chargeA = makeCharge(-1, positive, A_X, "chargeA");
  const chargeB = makeCharge(1, negative, B_X, "chargeB");

  /* 偶极轴上一根极细的连接光线 */
  {
    const axisLine = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 2.24, 6), glowMat(mix(gold, paper, 0.4), 0.34));
    axisLine.rotation.z = HALF_PI;
    axisLine.position.set(0, chargeY, 0);
    group.add(axisLine);
  }

  /* —— 观测底盘 —— */
  const base = new THREE.Mesh(new THREE.CylinderGeometry(2.24, 2.34, 0.085, 84, 1), new THREE.MeshPhysicalMaterial({
    color: "#0b1b28", roughness: 0.3, metalness: 0.74, clearcoat: 0.65, clearcoatRoughness: 0.24,
    emissive: negative, emissiveIntensity: 0.08,
  }));
  base.position.y = -1.38;
  group.add(base);
  const baseTop = -1.335;
  for (const [r, tube, color, op] of [[2.24, 0.017, mix(negative, accent, 0.4), 0.55], [1.95, 0.007, gold, 0.24], [1.48, 0.006, accent, 0.18]]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 8, 112), glowMat(color, op));
    ring.rotation.x = HALF_PI;
    ring.position.y = baseTop + 0.012;
    group.add(ring);
  }
  {
    const ticks = [];
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * TAU;
      const major = i % 5 === 0;
      const r0 = major ? 2.04 : 2.12;
      ticks.push(new THREE.Vector3(Math.cos(a) * r0, baseTop + 0.016, Math.sin(a) * r0), new THREE.Vector3(Math.cos(a) * 2.22, baseTop + 0.016, Math.sin(a) * 2.22));
    }
    const tg = new THREE.BufferGeometry().setFromPoints(ticks);
    group.add(new THREE.LineSegments(tg, glowMat(mix(negative, paper, 0.35), 0.36)));
  }
  const backdrop = glowSprite(glowMap, mix(negative, positive, 0.35), 5.3, 0.16);
  backdrop.position.set(0, 0.2, -1.05);
  group.add(backdrop);

  /* 星尘 */
  const DUST = 72;
  const dpos = new Float32Array(DUST * 3);
  const dcol = new Float32Array(DUST * 3);
  const dustPalette = [fieldWarm, fieldCool, paper, positive, negative];
  for (let i = 0; i < DUST; i++) {
    const a = random() * TAU;
    const r = 1.2 + random() * 1.25;
    dpos[i * 3] = Math.cos(a) * r;
    dpos[i * 3 + 1] = -1.05 + random() * 2.6;
    dpos[i * 3 + 2] = Math.sin(a) * r * 0.85;
    const c = dustPalette[i % dustPalette.length];
    dcol[i * 3] = c.r;
    dcol[i * 3 + 1] = c.g;
    dcol[i * 3 + 2] = c.b;
  }
  const dgeo = new THREE.BufferGeometry();
  dgeo.setAttribute("position", new THREE.BufferAttribute(dpos, 3));
  dgeo.setAttribute("color", new THREE.BufferAttribute(dcol, 3));
  const dustMat = new THREE.PointsMaterial({
    size: 0.065, map: glowMap, vertexColors: true, transparent: true, opacity: 0.52,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, toneMapped: false,
  });
  const dust = new THREE.Points(dgeo, dustMat);
  group.add(dust);

  const animate = (time) => {
    const pos = packetGeo.attributes.position;
    for (let i = 0; i < packets.length; i++) {
      const p = packets[i];
      const u = wrap(p.offset + time * p.speed, 0, 1);
      p.curve.getPointAt(u, PACKET_TMP);
      pos.setXYZ(i, PACKET_TMP.x, PACKET_TMP.y, PACKET_TMP.z);
    }
    pos.needsUpdate = true;
    packetMat.opacity = 0.86 + Math.sin(time * 2.2) * 0.08;
    packetMat.size = 0.17 + Math.sin(time * 1.6) * 0.025;

    for (const sh of shellMats) {
      sh.mat.opacity = sh.base * (0.86 + 0.14 * Math.sin(time * 0.8 + sh.phase));
    }
    for (let i = 0; i < chargeA.rings.length; i++) {
      chargeA.rings[i].spin.rotation.z = time * (0.24 + i * 0.08) + i * 1.2;
      chargeB.rings[i].spin.rotation.z = -time * (0.22 + i * 0.07) + i * 2.1;
    }
    const pulseA = 0.5 + 0.5 * Math.sin(time * 1.5);
    const pulseB = 0.5 + 0.5 * Math.sin(time * 1.5 + 1.4);
    chargeA.core.scale.setScalar(0.96 + pulseA * 0.08);
    chargeB.core.scale.setScalar(0.96 + pulseB * 0.08);
    chargeA.halo.material.opacity = 0.46 + pulseA * 0.14;
    chargeB.halo.material.opacity = 0.46 + pulseB * 0.14;
    backdrop.material.opacity = 0.14 + Math.sin(time * 0.7) * 0.03;
    dust.rotation.y = time * 0.028;
    dustMat.opacity = 0.48 + Math.sin(time * 0.85) * 0.06;
    zeroGroup.rotation.x = Math.sin(time * 0.3) * 0.02;
    fieldMesh.material.opacity = 0.62 + Math.sin(time * 0.9) * 0.055;
  };
  const PACKET_TMP = new THREE.Vector3();
  const loop = makeLoop(reduced, animate);
  animate(0);

  return {
    group,
    anchors,
    update(t, dt) { loop.update(t, dt); },
    setVariant() {},
    dispose() { disposeGroup(group); },
  };
}

/* ================================================================== *
 * 08 地理 · 三圈环流与地球的呼吸
 * 倾斜 23.5° 的数据地球：程序化大陆色块 + 陆地点阵 + 经纬网；左侧太阳，
 * 右侧一条穿过北半球大气剖面的三维环流带：哈得来、费雷尔、极地三圈。
 * ================================================================== */

function buildGeography(rawCtx) {
  const { accent, accent2, reduced } = readCtx(rawCtx);
  const group = new THREE.Group();
  group.name = "geography:three-cell-circulation";
  group.position.set(0.28, 0.05, 0.02);
  const anchors = {};
  const glowMap = makeGlowTexture();
  const sparkMap = makeSparkTexture();
  const random = rng(0x6e02026);

  const R = 1.32;
  const GLOBE = new THREE.Vector3(0.35, -0.1, 0.05);
  const ice = mix("#b8d5ff", accent, 0.25);
  const oceanDeep = mix("#0b2942", accent, 0.16);
  const oceanLift = mix("#15678a", accent, 0.36);
  const landGreen = mix(mix("#2bb98c", accent, 0.25), accent, 0.2);
  const landGold = mix("#f3d58f", accent2, 0.18);
  const snow = mix("#e8f7ff", accent, 0.25);
  const warm = mix(accent2, "#ffd178", 0.42);
  const teal = mix(accent, "#77fff0", 0.35);
  const polarBlue = mix("#9db4ff", accent2, 0.08);
  const gold = mix("#ffe8ad", accent, 0.24);
  const paper = mix("#fff8ea", accent, 0.14);
  const deep = new THREE.Color("#06131f");

  /* 简化的大陆轮廓，经度 -180..180，纬度 -90..90 */
  const LANDS = [
    [[-168, 66], [-158, 71], [-140, 70], [-125, 70], [-110, 68], [-95, 72], [-82, 68], [-72, 60], [-60, 52], [-66, 45], [-75, 40], [-80, 32], [-81, 25], [-90, 29], [-97, 26], [-97, 19], [-88, 18], [-83, 10], [-78, 8], [-83, 15], [-91, 18], [-105, 22], [-112, 30], [-118, 34], [-124, 42], [-131, 53], [-145, 60], [-158, 58], [-166, 62]],
    [[-52, 60], [-48, 68], [-38, 77], [-22, 82], [-18, 74], [-24, 67], [-36, 61]],
    [[-80, 10], [-72, 12], [-62, 10], [-52, 5], [-44, 2], [-35, -6], [-38, -15], [-40, -22], [-48, -30], [-55, -38], [-62, -48], [-68, -55], [-74, -52], [-72, -42], [-71, -30], [-75, -18], [-79, -8], [-81, 0]],
    [[-17, 35], [-8, 36], [0, 36], [10, 37], [11, 33], [22, 32], [32, 31], [35, 23], [42, 12], [51, 12], [43, 2], [41, -8], [38, -17], [34, -25], [28, -33], [20, -35], [15, -28], [12, -16], [9, -1], [8, 4], [1, 5], [-8, 5], [-13, 10], [-16, 16], [-12, 24], [-17, 30]],
    [[-10, 36], [-9, 43], [-2, 44], [0, 49], [-5, 51], [2, 52], [8, 54], [10, 58], [5, 60], [12, 65], [20, 70], [30, 71], [40, 66], [42, 58], [40, 49], [32, 46], [28, 41], [22, 40], [14, 45], [10, 44], [5, 43], [-1, 42], [-4, 36]],
    [[30, 42], [42, 45], [52, 46], [60, 42], [70, 42], [80, 46], [90, 50], [100, 50], [110, 52], [120, 50], [130, 52], [140, 58], [150, 59], [160, 64], [172, 66], [178, 68], [170, 72], [155, 72], [140, 74], [120, 74], [100, 77], [80, 75], [60, 71], [45, 68], [35, 65], [30, 58], [35, 50], [42, 46]],
    [[34, 31], [42, 31], [50, 28], [58, 24], [60, 16], [53, 13], [44, 12], [37, 18], [34, 25]],
    [[68, 24], [72, 32], [80, 32], [88, 28], [98, 28], [105, 24], [112, 21], [120, 22], [122, 28], [120, 15], [110, 10], [103, 1], [99, 7], [95, 16], [92, 22], [88, 21], [83, 7], [78, 8], [73, 18]],
    [[130, 32], [136, 35], [140, 38], [143, 43], [145, 45], [141, 42], [138, 37], [133, 34]],
    [[114, -22], [121, -16], [128, -13], [136, -12], [143, -11], [148, -19], [153, -27], [151, -35], [144, -38], [137, -36], [127, -32], [117, -34], [113, -28]],
    [[166, -46], [170, -44], [174, -40], [178, -37], [174, -34], [172, -40], [168, -43]],
  ];
  function inPoly(poly, lon, lat) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i][0];
      const yi = poly[i][1];
      const xj = poly[j][0];
      const yj = poly[j][1];
      if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }
  function isLand(lat, lon) {
    if (lat < -71.5) return true;
    for (let i = 0; i < LANDS.length; i++) {
      const poly = LANDS[i];
      let minLon = 999;
      let maxLon = -999;
      let minLat = 999;
      let maxLat = -999;
      for (const p of poly) {
        if (p[0] < minLon) minLon = p[0];
        if (p[0] > maxLon) maxLon = p[0];
        if (p[1] < minLat) minLat = p[1];
        if (p[1] > maxLat) maxLat = p[1];
      }
      if (lon < minLon - 1 || lon > maxLon + 1 || lat < minLat - 1 || lat > maxLat + 1) continue;
      if (inPoly(poly, lon, lat)) return true;
    }
    return false;
  }
  function surfaceColor(lat, lon) {
    const absLat = Math.abs(lat);
    let c;
    if (isLand(lat, lon)) {
      const desert = Math.exp(-Math.pow((absLat - 23) / 10, 2)) * (0.45 + 0.25 * Math.sin(lon * 0.11 + lat * 0.17));
      c = mix(landGreen, landGold, clamp(desert + 0.08, 0, 0.82));
      if (absLat > 64) c = mix(c, snow, clamp((absLat - 64) / 16, 0, 0.85));
      if (lat < -71.5) c = mix(snow, ice, 0.35);
    } else {
      c = mix(oceanDeep, oceanLift, clamp(1 - absLat / 125 + 0.08 * Math.sin(lon * 0.08), 0, 1));
    }
    return c;
  }
  const latLonVec = (latDeg, lonDeg, rad = 1, out = new THREE.Vector3()) => {
    const la = latDeg * DEG;
    const lo = lonDeg * DEG;
    return out.set(Math.cos(la) * Math.sin(lo) * rad, Math.sin(la) * rad, Math.cos(la) * Math.cos(lo) * rad);
  };

  /* —— 倾斜地球 —— */
  const tiltGroup = new THREE.Group();
  tiltGroup.position.copy(GLOBE);
  tiltGroup.rotation.z = -23.5 * DEG;
  group.add(tiltGroup);
  const earthSpin = new THREE.Group();
  tiltGroup.add(earthSpin);

  const earthGeo = new THREE.SphereGeometry(R, 156, 92);
  {
    const pos = earthGeo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const lat = Math.asin(clamp(y / R, -1, 1)) / DEG;
      const lon = Math.atan2(x, z) / DEG;
      const c = surfaceColor(lat, lon);
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    earthGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    earthGeo.computeVertexNormals();
  }
  const earth = new THREE.Mesh(earthGeo, new THREE.MeshPhysicalMaterial({
    color: 0xffffff, vertexColors: true, roughness: 0.5, metalness: 0.12, clearcoat: 0.55,
    clearcoatRoughness: 0.28, emissive: mix("#0b2737", accent, 0.25), emissiveIntensity: 0.28,
  }));
  earthSpin.add(earth);

  /* 大陆点阵：让海岸线变成一片会发光的星图 */
  const landPos = [];
  const landCol = [];
  for (let lat = -82; lat <= 82; lat += 3) {
    const lonStep = 3.3 / Math.max(0.35, Math.cos(lat * DEG));
    for (let lon = -180; lon < 180; lon += lonStep) {
      const jla = lat + (random() - 0.5) * 1.5;
      const jlo = lon + (random() - 0.5) * 1.8;
      if (!isLand(jla, jlo)) continue;
      const c = surfaceColor(jla, jlo);
      const cc = lighten(mix(c, random() < 0.28 ? gold : "#c9fff1", 0.3), 0.18);
      const v = latLonVec(jla, jlo, R + 0.02);
      landPos.push(v.x, v.y, v.z);
      landCol.push(cc.r, cc.g, cc.b);
    }
  }
  const landGeo = new THREE.BufferGeometry();
  landGeo.setAttribute("position", new THREE.Float32BufferAttribute(landPos, 3));
  landGeo.setAttribute("color", new THREE.Float32BufferAttribute(landCol, 3));
  const landDots = new THREE.Points(landGeo, new THREE.PointsMaterial({
    size: 0.058, map: glowMap, vertexColors: true, transparent: true, opacity: 0.88,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, toneMapped: false,
  }));
  landDots.renderOrder = 3;
  earthSpin.add(landDots);

  /* 经纬网（随地球自转） */
  {
    const segs = [];
    const pushArc = (pts, closed = false) => {
      for (let i = 0; i < pts.length - 1; i++) segs.push(pts[i], pts[i + 1]);
      if (closed) segs.push(pts[pts.length - 1], pts[0]);
    };
    for (let lon = -150; lon <= 180; lon += 30) {
      const pts = [];
      for (let lat = -86; lat <= 86; lat += 4) pts.push(latLonVec(lat, lon, R + 0.012));
      pushArc(pts);
    }
    for (const lat of [-75, -60, -45, -30, -15, 15, 30, 45, 60, 75]) {
      const pts = [];
      for (let lon = 0; lon < 360; lon += 4) pts.push(latLonVec(lat, lon, R + 0.012));
      pushArc(pts, true);
    }
    const gg = new THREE.BufferGeometry().setFromPoints(segs);
    const grid = new THREE.LineSegments(gg, new THREE.LineBasicMaterial({
      color: mix(accent, "#e9ffff", 0.35), transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending,
      depthWrite: false, toneMapped: false,
    }));
    grid.renderOrder = 2;
    earthSpin.add(grid);
  }

  /* 关键纬线：赤道、南北回归线、南北极圈（不随自转转动） */
  const specialRings = [];
  {
    const defs = [
      [0, 0.019, mix("#ffecb8", accent2, 0.2), 0.92, "equator"],
      [23.5, 0.013, accent2, 0.86, "tropicN"], [-23.5, 0.01, accent2, 0.6, "tropicS"],
      [66.5, 0.013, polarBlue, 0.86, "polarN"], [-66.5, 0.01, polarBlue, 0.55, "polarS"],
    ];
    for (const [lat, tube, color, op, name] of defs) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(Math.cos(lat * DEG) * (R + 0.035), tube, 8, 132), glowMat(color, op));
      ring.rotation.x = HALF_PI;
      ring.position.y = Math.sin(lat * DEG) * (R + 0.02);
      ring.name = name;
      tiltGroup.add(ring);
      specialRings.push({ mat: ring.material, base: op, phase: lat * 0.07 + 0.5 });
    }
  }

  /* 大气层光晕 */
  for (const [rad, op] of [[R + 0.11, 0.075], [R + 0.24, 0.032]]) {
    const atmo = new THREE.Mesh(new THREE.SphereGeometry(rad, 48, 32), new THREE.MeshBasicMaterial({
      color: mix(accent, "#b7ffff", 0.3), transparent: true, opacity: op, side: THREE.BackSide,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    }));
    tiltGroup.add(atmo);
  }
  const globeAura = glowSprite(glowMap, mix(accent, teal, 0.35), 4.9, 0.19);
  globeAura.position.set(GLOBE.x, GLOBE.y, GLOBE.z - 0.55);
  group.add(globeAura);

  /* 地轴与极星 */
  {
    const axisMat = new THREE.MeshPhysicalMaterial({
      color: lighten(gold, 0.22), emissive: gold, emissiveIntensity: 0.68, metalness: 0.64, roughness: 0.24,
    });
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 3.2, 12), axisMat);
    rod.position.y = 0.02;
    tiltGroup.add(rod);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.062, 0.17, 14), axisMat);
    tip.position.y = 1.76;
    tiltGroup.add(tip);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), axisMat);
    knob.position.y = 1.88;
    tiltGroup.add(knob);
    for (const yy of [-1.56, 1.5, 1.28]) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.012, 8, 30), axisMat);
      band.rotation.x = HALF_PI;
      band.position.y = yy;
      tiltGroup.add(band);
    }
    const poleGlow = glowSprite(sparkMap, lighten(gold, 0.25), 0.65, 0.82);
    poleGlow.position.y = 1.9;
    tiltGroup.add(poleGlow);
    addAnchor(tiltGroup, anchors, "axis", 0.16, 1.92, 0.12);
  }

  /* —— 三圈环流：位于经度 38° 的子午面剖面，自赤道向极地排布 —— */
  const LON_C = 38 * DEG;
  const CELLS = [
    { id: "hadley", latMid: 15, color: warm, dir: 1, speed: 0.085, anchorId: "hadley" },
    { id: "ferrel", latMid: 45, color: teal, dir: -1, speed: 0.075, anchorId: "ferrel" },
    { id: "polarCell", latMid: 75, color: polarBlue, dir: 1, speed: 0.065, anchorId: "polarCell" },
  ];
  const LAT_HALF = 12.5;
  const RHO_MID = 1.74;
  const RHO_HALF = 0.24;
  const loopCurves = [];
  const flowData = [];
  const flowPos = [];
  const flowCol = [];
  for (const cell of CELLS) {
    const pts = [];
    const NS = 80;
    for (let i = 0; i < NS; i++) {
      const th = (i / NS) * TAU;
      const lat = (cell.latMid - LAT_HALF * Math.cos(th)) * DEG;
      const rho = RHO_MID + RHO_HALF * Math.sin(th);
      pts.push(new THREE.Vector3(
        rho * Math.cos(lat) * Math.sin(LON_C),
        rho * Math.sin(lat),
        rho * Math.cos(lat) * Math.cos(LON_C)
      ));
    }
    const curve = curveThrough(pts, true);
    loopCurves.push({ curve, cell });
    const tubeMat = new THREE.MeshPhysicalMaterial({
      color: darken(cell.color, 0.32), emissive: cell.color, emissiveIntensity: 1.9, metalness: 0.36,
      roughness: 0.24, clearcoat: 0.55,
    });
    const tube = tubeMesh(curve, 0.026, tubeMat, 150, 8, true);
    tube.renderOrder = 6;
    tiltGroup.add(tube);
    const halo = tubeMesh(curve, 0.075, glowMat(cell.color, 0.13), 110, 6, true);
    halo.renderOrder = 5;
    tiltGroup.add(halo);
    const arrowMat = new THREE.MeshPhysicalMaterial({
      color: lighten(cell.color, 0.42), emissive: cell.color, emissiveIntensity: 2.1, roughness: 0.24,
      metalness: 0.3, clearcoat: 0.5,
    });
    const arrowGeo = new THREE.ConeGeometry(0.074, 0.18, 14);
    for (const u of [0.045, 0.295, 0.545, 0.795]) {
      const p = curve.getPointAt(u);
      const tan = curve.getTangentAt(u).multiplyScalar(cell.dir).normalize();
      const cone = new THREE.Mesh(arrowGeo, arrowMat);
      cone.position.copy(p).addScaledVector(tan, 0.055);
      cone.quaternion.setFromUnitVectors(UP, tan);
      cone.renderOrder = 7;
      tiltGroup.add(cone);
    }
    const apos = curve.getPointAt(0.25).clone().add(new THREE.Vector3(0.13, 0.13, 0.1));
    addAnchor(tiltGroup, anchors, cell.anchorId, apos.x, apos.y, apos.z);
    for (let k = 0; k < 4; k++) {
      flowData.push({ curve, dir: cell.dir, offset: k / 4 + (cell.id === "ferrel" ? 0.12 : 0), speed: cell.speed + k * 0.008 });
      const c = lighten(cell.color, 0.48);
      flowCol.push(c.r, c.g, c.b);
      flowPos.push(0, 0, 0);
    }
  }
  const flowGeo = new THREE.BufferGeometry();
  flowGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(flowPos), 3));
  flowGeo.setAttribute("color", new THREE.Float32BufferAttribute(flowCol, 3));
  const flowMat = new THREE.PointsMaterial({
    size: 0.2, map: glowMap, vertexColors: true, transparent: true, opacity: 0.95,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, toneMapped: false,
  });
  const flow = new THREE.Points(flowGeo, flowMat);
  flow.frustumCulled = false;
  flow.renderOrder = 8;
  tiltGroup.add(flow);

  /* —— 太阳与光芒 —— */
  const sunGroup = new THREE.Group();
  sunGroup.position.set(-1.85, 0.92, 0.25);
  sunGroup.name = "sun";
  group.add(sunGroup);
  const sunHaloOuter = glowSprite(glowMap, mix(accent2, "#ffc65f", 0.55), 3.3, 0.42);
  sunGroup.add(sunHaloOuter);
  const sunHaloInner = glowSprite(glowMap, "#fff3c7", 1.85, 0.8);
  sunGroup.add(sunHaloInner);
  const sunSphere = new THREE.Mesh(new THREE.SphereGeometry(0.34, 40, 28), new THREE.MeshPhysicalMaterial({
    color: "#fff1bd", emissive: mix("#ffd27a", accent2, 0.3), emissiveIntensity: 2.25, roughness: 0.34, metalness: 0.1,
  }));
  sunGroup.add(sunSphere);
  const sunCore = new THREE.Mesh(new THREE.SphereGeometry(0.24, 32, 22), new THREE.MeshBasicMaterial({
    color: "#fffbe8", transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  }));
  sunGroup.add(sunCore);
  const raysGroup = new THREE.Group();
  sunGroup.add(raysGroup);
  {
    const rayGeo = new THREE.ConeGeometry(0.027, 0.24, 6);
    const rayMat = new THREE.MeshBasicMaterial({
      color: mix("#ffdd94", accent2, 0.25), transparent: true, opacity: 0.84,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    });
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      const long = i % 2 === 0;
      const len = long ? 0.62 : 0.4;
      const ray = new THREE.Mesh(rayGeo, rayMat);
      const dir = new THREE.Vector3(Math.cos(a), Math.sin(a), 0);
      ray.position.copy(dir).multiplyScalar(0.42 + len * 0.5);
      ray.scale.y = len / 0.24;
      ray.quaternion.setFromUnitVectors(UP, dir);
      raysGroup.add(ray);
    }
    const sunRing = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.009, 6, 72), glowMat(mix(gold, "#fff1c8", 0.3), 0.55));
    sunRing.rotation.x = 1.06;
    sunGroup.add(sunRing);
  }
  addAnchor(sunGroup, anchors, "sun", 0, 0.78, 0.03);

  /* 三道射向地球的暖光 */
  for (let i = 0; i < 3; i++) {
    const end = latLonVec(38 - i * 24, -66 + i * 14, R + 0.32).applyEuler(new THREE.Euler(0, 0, -23.5 * DEG)).add(GLOBE);
    const start = sunGroup.position.clone().add(new THREE.Vector3(0.45, 0.1 - i * 0.24, 0.08));
    const mid = start.clone().lerp(end, 0.5);
    mid.y += 0.32 + i * 0.08;
    const curve = curveThrough([start, mid, end]);
    const ray = tubeMesh(curve, 0.008, glowMat(mix("#ffe2a0", accent2, 0.2), 0.24), 48, 5, false);
    ray.renderOrder = 1;
    group.add(ray);
  }

  /* —— 表面锚点 —— */
  function surfaceAnchor(id, lat, lon, extra = 0.12) {
    const p = latLonVec(lat, lon, R + extra);
    addAnchor(tiltGroup, anchors, id, p.x, p.y, p.z);
  }
  surfaceAnchor("globe", -20, -84, 0.15);
  surfaceAnchor("equator", 0, 16, 0.11);
  surfaceAnchor("tropics", 23.5, -68, 0.13);
  surfaceAnchor("polar", 66.5, 32, 0.14);

  /* 背景星尘 */
  const DUST = 96;
  const dpos = new Float32Array(DUST * 3);
  const dcol = new Float32Array(DUST * 3);
  const dustPal = [gold, teal, paper, accent2, polarBlue];
  for (let i = 0; i < DUST; i++) {
    const a = random() * TAU;
    const rr = 1.8 + random() * 1.25;
    dpos[i * 3] = Math.cos(a) * rr;
    dpos[i * 3 + 1] = -1.25 + random() * 3.15;
    dpos[i * 3 + 2] = Math.sin(a) * rr * 0.7 - 0.5;
    const c = dustPal[i % dustPal.length];
    dcol[i * 3] = c.r;
    dcol[i * 3 + 1] = c.g;
    dcol[i * 3 + 2] = c.b;
  }
  const dgeo = new THREE.BufferGeometry();
  dgeo.setAttribute("position", new THREE.BufferAttribute(dpos, 3));
  dgeo.setAttribute("color", new THREE.BufferAttribute(dcol, 3));
  const dustMat = new THREE.PointsMaterial({
    size: 0.06, map: glowMap, vertexColors: true, transparent: true, opacity: 0.5,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, toneMapped: false,
  });
  const dust = new THREE.Points(dgeo, dustMat);
  group.add(dust);
  const twinkles = [];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + 0.5;
    const sp = glowSprite(sparkMap, i % 3 === 0 ? gold : i % 3 === 1 ? teal : paper, 0.58 + (i % 2) * 0.22, 0.8);
    sp.position.set(Math.cos(a) * (2.2 + (i % 3) * 0.2), 0.1 + Math.sin(a * 1.6) * 1.35, Math.sin(a) * 0.95 - 0.85);
    group.add(sp);
    twinkles.push({ sp, base: sp.scale.x, phase: i * 1.4 });
  }

  const TMP = new THREE.Vector3();
  const animate = (time) => {
    earthSpin.rotation.y = time * 0.078;
    raysGroup.rotation.z = time * 0.07;
    const sunPulse = 0.5 + 0.5 * Math.sin(time * 1.25);
    sunHaloOuter.material.opacity = 0.36 + sunPulse * 0.13;
    sunHaloOuter.scale.setScalar(3.3 + sunPulse * 0.22);
    sunHaloInner.material.opacity = 0.7 + sunPulse * 0.18;
    sunSphere.scale.setScalar(0.98 + sunPulse * 0.045);
    sunCore.material.opacity = 0.64 + sunPulse * 0.18;
    globeAura.material.opacity = 0.17 + Math.sin(time * 0.72) * 0.035;
    landDots.material.opacity = 0.82 + Math.sin(time * 1.1) * 0.08;
    for (const s of specialRings) s.mat.opacity = s.base * (0.84 + 0.16 * Math.sin(time * 0.95 + s.phase));
    const fp = flowGeo.attributes.position;
    for (let i = 0; i < flowData.length && i < 12; i++) {
      const f = flowData[i];
      const u = wrap(f.offset + f.dir * time * f.speed, 0, 1);
      f.curve.getPointAt(u, TMP);
      fp.setXYZ(i, TMP.x, TMP.y + Math.sin(time * 2.0 + i) * 0.025, TMP.z);
    }
    fp.needsUpdate = true;
    flowMat.opacity = 0.86 + Math.sin(time * 2.0) * 0.09;
    flowMat.size = 0.19 + Math.sin(time * 1.6) * 0.025;
    dust.rotation.y = time * 0.025;
    dustMat.opacity = 0.46 + Math.sin(time * 0.85) * 0.06;
    for (const t of twinkles) {
      const tw = 0.62 + 0.38 * Math.sin(time * 1.5 + t.phase);
      t.sp.material.opacity = 0.38 + 0.42 * tw;
      t.sp.scale.setScalar(t.base * (0.8 + 0.25 * tw));
    }
  };
  const loop = makeLoop(reduced, animate);
  animate(0);

  return {
    group,
    anchors,
    update(t, dt) { loop.update(t, dt); },
    setVariant() {},
    dispose() { disposeGroup(group); },
  };
}
