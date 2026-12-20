/**
 * Answer Isles · 原理实验室 — 11 组原创 Three.js 3D 原理场景
 *
 * 全部几何体、材质、发光、粒子与画布标签均由本文件程序化生成。
 * 不包含任何官方游戏素材、角色、标识、外部模型、图片或网络字体。
 * 仅使用项目内置的 Three.js r160，可在透明背景与引擎自带灯光下工作。
 *
 * 原创几何与代码 © 2026 罗天祥
 */

import * as THREE from "../vendor/three.module.min.js";

const TAU = Math.PI * 2;
const WHITE = new THREE.Color("#ffffff");

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a || 1e-6), 0, 1);
  return t * t * (3 - 2 * t);
};

/* ------------------------------------------------------------------ */
/*  Shared construction helpers                                        */
/* ------------------------------------------------------------------ */

function seeded(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function safeCSS(value, fallback) {
  if (typeof value !== "string") return fallback;
  const v = value.trim();
  if (/^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(v)) return v;
  if (/^rgba?\(\s*[\d.]+%?\s*,\s*[\d.]+%?\s*,\s*[\d.]+%?(?:\s*,\s*[\d.]+%?)?\s*\)$/i.test(v)) return v;
  if (/^hsla?\(/i.test(v)) return v;
  return fallback;
}

function colorOf(value, fallback = "#ffffff") {
  if (value && value.isColor) return value.clone();
  const c = new THREE.Color();
  try {
    c.set(safeCSS(value, fallback));
  } catch (error) {
    c.set(fallback);
  }
  return c;
}

function shade(color, amount = 0.2) {
  const c = colorOf(color, "#ffffff");
  const target = amount >= 0 ? WHITE : colorOf("#000000", "#000000");
  return c.lerp(target, Math.abs(amount));
}

function mixColor(a, b, t = 0.5) {
  return colorOf(a, "#ffffff").lerp(colorOf(b, "#ffffff"), clamp(t, 0, 1));
}

function std(color, options = {}) {
  const c = colorOf(color, "#ffffff");
  const {
    emissive = c,
    emissiveIntensity = 0.24,
    roughness = 0.46,
    metalness = 0.12,
    opacity = 1,
    transparent = opacity < 1,
    ...rest
  } = options;
  return new THREE.MeshStandardMaterial({
    color: c,
    emissive: colorOf(emissive, "#000000"),
    emissiveIntensity,
    roughness,
    metalness,
    opacity,
    transparent,
    ...rest,
  });
}

function basic(color, options = {}) {
  const c = colorOf(color, "#ffffff");
  const {
    opacity = 1,
    transparent = opacity < 1,
    depthWrite = opacity >= 1,
    toneMapped = false,
    ...rest
  } = options;
  return new THREE.MeshBasicMaterial({
    color: c,
    opacity,
    transparent,
    depthWrite,
    toneMapped,
    ...rest,
  });
}

function addMat(color, opacity = 0.42, options = {}) {
  return basic(color, {
    opacity,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
    ...options,
  });
}

function glassMat(color, opacity = 0.2, options = {}) {
  return basic(color, {
    opacity,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
    ...options,
  });
}

function lineMat(color, opacity = 0.6, additive = false) {
  return new THREE.LineBasicMaterial({
    color: colorOf(color, "#ffffff"),
    transparent: opacity < 1,
    opacity,
    depthWrite: false,
    toneMapped: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
}

function addMesh(parent, geometry, material, position = [0, 0, 0], rotation = [0, 0, 0], scale = null) {
  const mesh = new THREE.Mesh(geometry, material);
  if (position && position.isVector3) {
    mesh.position.copy(position);
  } else {
    mesh.position.set(position[0] || 0, position[1] || 0, position[2] || 0);
  }
  mesh.rotation.set(rotation[0] || 0, rotation[1] || 0, rotation[2] || 0);
  if (scale == null) {
    // keep unit scale
  } else if (typeof scale === "number") {
    mesh.scale.setScalar(scale);
  } else {
    mesh.scale.set(scale[0] ?? 1, scale[1] ?? scale[0] ?? 1, scale[2] ?? scale[0] ?? 1);
  }
  const mats = Array.isArray(material) ? material : [material];
  mesh.castShadow = mats.every((m) => !(m.transparent && m.depthWrite === false) && !m.isLineBasicMaterial);
  mesh.receiveShadow = mats.some((m) => m.isMeshStandardMaterial);
  parent.add(mesh);
  return mesh;
}

function addBox(parent, size, material, position = [0, 0, 0], rotation = [0, 0, 0]) {
  return addMesh(parent, new THREE.BoxGeometry(size[0], size[1], size[2]), material, position, rotation);
}

function addCyl(parent, radiusTop, radiusBottom, height, material, position = [0, 0, 0], rotation = [0, 0, 0], radial = 24, openEnded = false) {
  return addMesh(parent, new THREE.CylinderGeometry(radiusTop, radiusBottom, height, radial, 1, openEnded), material, position, rotation);
}

function addFlatArc(parent, radius, tube, material, position = [0, 0, 0], arc = TAU, start = 0, radial = 8) {
  const seg = Math.max(12, Math.ceil(arc * 28));
  const geo = new THREE.TorusGeometry(radius, tube, radial, seg, arc);
  geo.rotateX(Math.PI / 2);
  geo.rotateY(-start);
  return addMesh(parent, geo, material, position);
}

function addBeam(parent, a, b, radius, material, radial = 8, radiusB = radius) {
  const start = Array.isArray(a) ? new THREE.Vector3(a[0], a[1], a[2]) : a.clone();
  const end = Array.isArray(b) ? new THREE.Vector3(b[0], b[1], b[2]) : b.clone();
  const dir = end.clone().sub(start);
  const len = dir.length() || 0.001;
  const geo = new THREE.CylinderGeometry(radiusB, radius, len, radial, 1);
  const mesh = addMesh(parent, geo, material);
  mesh.position.copy(start).add(end).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return mesh;
}

function vector(p) {
  if (p && p.isVector3) return p.clone();
  if (Array.isArray(p)) return new THREE.Vector3(p[0] || 0, p[1] || 0, p[2] || 0);
  return new THREE.Vector3(0, 0, 0);
}

function smoothCurve(points, closed = false, tension = 0.5) {
  const pts = points.map((p) => {
    const v = vector(p);
    return new THREE.Vector3(v.x, v.y, v.z);
  });
  if (pts.length === 2) return new THREE.LineCurve3(pts[0], pts[1]);
  return new THREE.CatmullRomCurve3(pts, closed, "catmullrom", tension);
}

function addTube(parent, points, radius, material, options = {}) {
  const { closed = false, segments = 48, radial = 6, tension = 0.5 } = options;
  const curve = smoothCurve(points, closed, tension);
  const geo = new THREE.TubeGeometry(curve, segments, radius, radial, closed);
  const mesh = addMesh(parent, geo, material);
  return mesh;
}

function addTubeCurve(parent, curve, radius, material, options = {}) {
  const { segments = 48, radial = 6 } = options;
  return addMesh(parent, new THREE.TubeGeometry(curve, segments, radius, radial, false), material);
}

function addLine(parent, points, material, closed = false) {
  const pts = points.map((p) => vector(p));
  const geo = new THREE.BufferGeometry().setFromPoints(pts);
  const line = new THREE.Line(geo, material);
  line.frustumCulled = false;
  parent.add(line);
  return line;
}

function polyline(points, closed = false) {
  return points.map((p) => vector(p));
}

function polar(radius, angleDeg, y = 0) {
  const a = THREE.MathUtils.degToRad(angleDeg);
  return new THREE.Vector3(Math.cos(a) * radius, y, Math.sin(a) * radius);
}

function ribbonGeometry(points, width, y = 0, options = {}) {
  const { samples = 64, offset = 0, closed = false } = options;
  const ctrl = points.map((p) => {
    const v = vector(p);
    return new THREE.Vector3(v.x, 0, v.z);
  });
  const curve = ctrl.length === 2
    ? new THREE.LineCurve3(ctrl[0], ctrl[1])
    : new THREE.CatmullRomCurve3(ctrl, closed, "catmullrom", 0.5);
  const positions = [];
  const uvs = [];
  const indices = [];
  for (let i = 0; i <= samples; i++) {
    const u = i / samples;
    const p = curve.getPointAt(u);
    const tan = curve.getTangentAt(u);
    const len = Math.hypot(tan.x, tan.z) || 1;
    const nx = -tan.z / len;
    const nz = tan.x / len;
    const cx = p.x + nx * offset;
    const cz = p.z + nz * offset;
    positions.push(cx - nx * width * 0.5, y, cz - nz * width * 0.5);
    positions.push(cx + nx * width * 0.5, y, cz + nz * width * 0.5);
    uvs.push(0, u, 1, u);
    if (i < samples) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return { geometry: geo, curve };
}

function flatCurve(points) {
  const ctrl = points.map((p) => {
    const v = vector(p);
    return new THREE.Vector3(v.x, 0, v.z);
  });
  return ctrl.length === 2
    ? new THREE.LineCurve3(ctrl[0], ctrl[1])
    : new THREE.CatmullRomCurve3(ctrl, false, "catmullrom", 0.5);
}

function roundRectPath(g, x, y, w, h, r) {
  const rr = Math.min(r, w * 0.5, h * 0.5);
  g.beginPath();
  g.moveTo(x + rr, y);
  g.arcTo(x + w, y, x + w, y + h, rr);
  g.arcTo(x + w, y + h, x, y + h, rr);
  g.arcTo(x, y + h, x, y, rr);
  g.arcTo(x, y, x + w, y, rr);
  g.closePath();
}

function roundedRectShape(width, depth, radius) {
  const s = new THREE.Shape();
  const x = -width / 2;
  const y = -depth / 2;
  const r = Math.min(radius, width * 0.5, depth * 0.5);
  s.moveTo(x + r, y);
  s.lineTo(x + width - r, y);
  s.quadraticCurveTo(x + width, y, x + width, y + r);
  s.lineTo(x + width, y + depth - r);
  s.quadraticCurveTo(x + width, y + depth, x + width - r, y + depth);
  s.lineTo(x + r, y + depth);
  s.quadraticCurveTo(x, y + depth, x, y + depth - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  s.closePath();
  return s;
}

function roundedSlabGeometry(width, depth, radius, height, bevel = 0.025) {
  const shape = roundedRectShape(width, depth, radius);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, bevel, 0);
  return geo;
}

function addRoundedSlab(parent, width, depth, radius, height, yTop, material, bevel = 0.025) {
  const geo = roundedSlabGeometry(width, depth, radius, height, bevel);
  return addMesh(parent, geo, material, [0, yTop - (height + bevel * 2), 0]);
}

/* ------------------------------------------------------------------ */
/*  Per-scene kit: keys, anchors, canvas glows/labels, disposal        */
/* ------------------------------------------------------------------ */

class Kit {
  constructor(ctx, preset = {}) {
    this.ctx = ctx && typeof ctx === "object" ? ctx : {};
    this.id = preset.id || "island";
    this.reduced = Boolean(this.ctx.reduced);
    this.accent = colorOf(this.ctx.accent, preset.accent || "#67e8f9");
    this.accent2 = colorOf(this.ctx.accent2, preset.accent2 || "#fbbf24");
    this.group = new THREE.Group();
    this.group.name = `island:${this.id}`;
    this.group.position.set(0, preset.offsetY ?? 0, 0);
    this.group.userData = {
      island: this.id,
      radius: preset.radius || 3,
      original: "© 2026 罗天祥",
    };
    this.anchors = {};
    this.textures = new Set();
    this._glowTex = null;
    this._disposed = false;
  }

  anchor(id, position = [0, 0, 0], options = {}) {
    const { parent = this.group, space = false } = options;
    const pivot = new THREE.Group();
    pivot.name = id;
    pivot.position.set(position[0] || 0, position[1] || 0, position[2] || 0);
    pivot.userData = { islandAnchor: id };
    parent.add(pivot);
    this.anchors[id] = pivot;
    if (!space) return pivot;
    const content = new THREE.Group();
    content.name = `${id}:content`;
    content.position.set(-(position[0] || 0), -(position[1] || 0), -(position[2] || 0));
    pivot.add(content);
    return content;
  }

  spaceAnchor(id, position = [0, 0, 0]) {
    return this.anchor(id, position, { space: true });
  }

  glowTexture() {
    if (this._glowTex) return this._glowTex;
    if (typeof document === "undefined") return null;
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 128;
    const g = canvas.getContext("2d");
    if (!g) return null;
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(0.16, "rgba(255,255,255,0.92)");
    grad.addColorStop(0.42, "rgba(255,255,255,0.36)");
    grad.addColorStop(0.72, "rgba(255,255,255,0.08)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    this._glowTex = tex;
    this.textures.add(tex);
    return tex;
  }

  sprite(parent, color, size, opacity = 0.55, position = [0, 0, 0], options = {}) {
    const map = this.glowTexture();
    if (!map) return null;
    const { depthTest = true, renderOrder = 4 } = options;
    const material = new THREE.SpriteMaterial({
      map,
      color: colorOf(color, "#ffffff"),
      transparent: true,
      opacity,
      depthWrite: false,
      depthTest,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    const sprite = new THREE.Sprite(material);
    const s = Array.isArray(size) ? size : [size, size];
    sprite.scale.set(s[0], s[1], 1);
    sprite.position.set(position[0] || 0, position[1] || 0, position[2] || 0);
    sprite.renderOrder = renderOrder;
    parent.add(sprite);
    return sprite;
  }

  label(text, options = {}) {
    if (typeof document === "undefined") return null;
    const {
      position = [0, 0, 0],
      width = 1.1,
      parent = this.group,
      sub = "",
      accent = "#67e8f9",
      color = "#eefaff",
      background = "rgba(4, 13, 22, 0.86)",
      border = "rgba(125, 211, 252, 0.42)",
      depthTest = false,
      renderOrder = 60,
      opacity = 1,
    } = options;
    const canvas = document.createElement("canvas");
    const g = canvas.getContext("2d");
    if (!g) return null;
    const font = '700 60px ui-sans-serif, system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    const subFont = '600 26px ui-sans-serif, system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    g.font = font;
    const mainW = g.measureText(String(text)).width;
    g.font = subFont;
    const subW = sub ? g.measureText(String(sub)).width : 0;
    const W = Math.max(260, Math.ceil(Math.max(mainW, subW) + 128));
    const H = sub ? 190 : 140;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.clearRect(0, 0, W, H);
    roundRectPath(ctx, 3, 3, W - 6, H - 6, 26);
    ctx.fillStyle = background;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = border;
    ctx.stroke();
    roundRectPath(ctx, 27, H * 0.24, 7, H * 0.52, 3.5);
    ctx.fillStyle = accent;
    ctx.fill();
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = color;
    ctx.font = font;
    ctx.fillText(String(text), 58, sub ? 86 : H * 0.62);
    if (sub) {
      ctx.font = subFont;
      ctx.fillStyle = accent;
      ctx.globalAlpha = 0.86;
      ctx.fillText(String(sub), 60, 143);
      ctx.globalAlpha = 1;
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    this.textures.add(tex);
    const material = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      opacity,
      depthTest,
      depthWrite: false,
      toneMapped: false,
    });
    const sprite = new THREE.Sprite(material);
    sprite.scale.set(width, width * (H / W), 1);
    sprite.position.set(position[0] || 0, position[1] || 0, position[2] || 0);
    sprite.renderOrder = renderOrder;
    sprite.userData.label = text;
    parent.add(sprite);
    return sprite;
  }

  points(parent, coords, color, size = 0.07, opacity = 0.75) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(coords, 3));
    const material = new THREE.PointsMaterial({
      color: colorOf(color, "#ffffff"),
      size,
      map: this.glowTexture() || null,
      transparent: true,
      opacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
      toneMapped: false,
      alphaTest: 0.01,
    });
    const points = new THREE.Points(geo, material);
    points.frustumCulled = false;
    points.renderOrder = 5;
    parent.add(points);
    return points;
  }

  dispose() {
    if (this._disposed) return;
    this._disposed = true;
    const geos = new Set();
    const mats = new Set();
    this.group.traverse((obj) => {
      if (obj.geometry) geos.add(obj.geometry);
      if (obj.material) {
        const list = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of list) if (m) mats.add(m);
      }
    });
    geos.forEach((g) => {
      try { g.dispose(); } catch (error) { /* already disposed */ }
    });
    mats.forEach((m) => {
      for (const key of Object.keys(m)) {
        const value = m[key];
        if (value && value.isTexture) this.textures.add(value);
      }
      try { m.dispose(); } catch (error) { /* already disposed */ }
    });
    this.textures.forEach((t) => {
      try { t.dispose(); } catch (error) { /* already disposed */ }
    });
    this.textures.clear();
    this._glowTex = null;
  }
}

/**
 * Build the public scene object. `animate(time, step)` must be a pure function
 * of the accumulated time so the reduced-motion pose (t = 0) is deterministic.
 */
function finishScene(K, animate, onVariant) {
  let time = 0;
  let lastT = null;
  let disposed = false;
  const draw = () => {
    if (typeof animate === "function") animate(time, 0);
  };
  draw();
  return {
    group: K.group,
    anchors: K.anchors,
    update(t, dt) {
      if (disposed || K.reduced || typeof animate !== "function") return;
      let step = 0;
      if (Number.isFinite(dt) && dt > 0) {
        step = clamp(dt, 0, 0.05);
      } else if (Number.isFinite(t)) {
        step = clamp(t - (lastT == null ? t : lastT), 0, 0.05);
      }
      if (Number.isFinite(t)) lastT = t;
      time += step;
      animate(time, step);
    },
    setVariant(id) {
      if (disposed || typeof onVariant !== "function") return;
      const normalized = String(id ?? "").trim().toLowerCase();
      const handled = onVariant(normalized);
      if (handled !== false) draw();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      K.dispose();
    },
  };
}

/* ------------------------------------------------------------------ */
/*  01 · 政治 / 生产力—生产关系—上层建筑                                  */
/* ------------------------------------------------------------------ */

function buildPolitics(ctx) {
  const K = new Kit(ctx, {
    id: "politics",
    accent: "#ff8164",
    accent2: "#2dd4bf",
    offsetY: -0.34,
    radius: 3.0,
  });
  const coral = K.accent;
  const teal = K.accent2;
  const gold = colorOf("#f1cb85");
  const cream = colorOf("#f7e9d2");

  const mStone = std("#263c40", { emissive: "#0b1d21", emissiveIntensity: 0.34, roughness: 0.62, metalness: 0.22 });
  const mStoneWarm = std("#3f3032", { emissive: "#241417", emissiveIntensity: 0.34, roughness: 0.58, metalness: 0.2 });
  const mCoralStone = std(mixColor(coral, "#7b2f2a", 0.35), { emissive: coral, emissiveIntensity: 0.18, roughness: 0.5, metalness: 0.16 });
  const mGold = std(gold, { emissive: gold, emissiveIntensity: 0.42, roughness: 0.32, metalness: 0.44 });
  const mGoldDim = std("#9b7a4d", { emissive: gold, emissiveIntensity: 0.16, roughness: 0.5, metalness: 0.35 });
  const mCream = std(cream, { emissive: "#6a5a48", emissiveIntensity: 0.22, roughness: 0.55, metalness: 0.08 });
  const mTealMetal = std(mixColor(teal, "#0f3338", 0.55), { emissive: teal, emissiveIntensity: 0.3, roughness: 0.38, metalness: 0.42 });
  const mCoral = std(coral, { emissive: coral, emissiveIntensity: 0.55, roughness: 0.34, metalness: 0.22 });
  const mTeal = std(teal, { emissive: teal, emissiveIntensity: 0.62, roughness: 0.3, metalness: 0.2 });
  const mGlowCoral = addMat(coral, 0.62);
  const mGlowTeal = addMat(teal, 0.62);
  const mGlowGold = addMat(gold, 0.55);
  const mRimTeal = addMat(teal, 0.34);
  const mRimCoral = addMat(coral, 0.3);

  /* ----- Cradle / plinth ----- */
  const base = new THREE.Group();
  base.name = "politics:cradle";
  K.group.add(base);
  addCyl(base, 2.28, 2.42, 0.16, mStone, [0, -0.97, 0], [0, 0, 0], 64);
  addCyl(base, 2.16, 2.28, 0.10, mStoneWarm, [0, -0.84, 0], [0, 0, 0], 64);
  addFlatArc(base, 2.25, 0.034, mGold, [0, -0.792, 0], TAU, 0, 10);
  addFlatArc(base, 2.06, 0.016, mRimTeal, [0, -0.786, 0], TAU * 0.62, 0.4, 6);
  addFlatArc(base, 2.06, 0.016, mRimCoral, [0, -0.786, 0], TAU * 0.28, 3.25, 6);
  addFlatArc(base, 1.72, 0.012, mRimCoral, [0, -0.784, 0], TAU * 0.77, 2.2, 6);
  addMesh(base, new THREE.CircleGeometry(2.62, 64), addMat(teal, 0.1), [0, -1.07, 0], [-Math.PI / 2, 0, 0]);
  addFlatArc(base, 2.48, 0.024, addMat(teal, 0.3), [0, -1.075, 0], TAU, 0, 6);
  addFlatArc(base, 2.7, 0.012, addMat(coral, 0.2), [0, -1.078, 0], TAU * 0.72, 0.6, 6);
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * TAU;
    const p = polar(2.31, (a * 180) / Math.PI, -0.865);
    addBox(base, [0.12, 0.035, 0.045], i % 5 === 0 ? mGold : mGoldDim, [p.x, p.y, p.z], [0, -(a + Math.PI / 2), 0]);
  }
  // low steps at the front foot of the tower
  for (let i = 0; i < 3; i++) {
    addBox(base, [0.62 - i * 0.12, 0.065, 0.2], mStoneWarm, [0, -0.79 + i * 0.065, 2.05 - i * 0.14], [0, 0, 0]);
    addBox(base, [0.5 - i * 0.12, 0.012, 0.03], mGoldDim, [0, -0.755 + i * 0.065, 2.15 - i * 0.14]);
  }

  /* ----- Outer monumental arch ----- */
  const arch = new THREE.Group();
  arch.name = "politics:arch";
  K.group.add(arch);
  const archZ = -0.64;
  for (const side of [-1, 1]) {
    const x = side * 1.56;
    addBox(arch, [0.34, 0.28, 0.38], mStoneWarm, [x, -0.77, archZ]);
    addBox(arch, [0.4, 0.06, 0.44], mGold, [x, -0.62, archZ]);
    addBox(arch, [0.15, 1.34, 0.17], mGoldDim, [x, 0.06, archZ]);
    addBox(arch, [0.07, 0.92, 0.03], mTealMetal, [x, 0.02, archZ + 0.095]);
    addBox(arch, [0.23, 0.09, 0.25], mGold, [x, 0.63, archZ]);
    // slim inner blue-green light channel
    addBox(arch, [0.034, 0.8, 0.018], mGlowTeal, [x, -0.02, archZ + 0.115]);
  }
  addMesh(arch, new THREE.TorusGeometry(1.56, 0.064, 10, 64, Math.PI), mGold, [0, 0.55, archZ]);
  addMesh(arch, new THREE.TorusGeometry(1.49, 0.021, 6, 56, Math.PI), mGlowTeal, [0, 0.55, archZ + 0.06]);
  addMesh(arch, new THREE.TorusGeometry(1.66, 0.018, 6, 64, Math.PI * 0.86), addMat(coral, 0.34), [0, 0.55, archZ], [0, 0, 0.06]);
  // keystone and arch studs
  const keystone = addMesh(arch, new THREE.OctahedronGeometry(0.14, 0), mCoral, [0, 2.13, archZ + 0.03], [0, 0, 0], [1, 1.25, 0.8]);
  K.sprite(arch, coral, 1.1, 0.62, [0, 2.13, archZ + 0.08]);
  K.sprite(arch, gold, 0.7, 0.4, [0, 2.13, archZ + 0.08]);
  const archGems = [];
  for (const deg of [28, 56, 124, 152]) {
    const a = THREE.MathUtils.degToRad(deg);
    const x = Math.cos(a) * 1.56;
    const y = 0.55 + Math.sin(a) * 1.56;
    const gem = addMesh(arch, new THREE.OctahedronGeometry(0.065, 0), deg < 90 ? mTeal : mCoral, [x, y, archZ + 0.075], [0.3, 0.4, 0.2]);
    archGems.push({ mesh: gem, phase: deg * 0.07, base: 0.065 });
    K.sprite(arch, deg < 90 ? teal : coral, 0.55, 0.45, [x, y, archZ + 0.1]);
  }
  // little lanterns hanging from the shoulders of the arch
  for (const side of [-1, 1]) {
    const lx = side * 1.36;
    addBeam(arch, [lx, 0.97, archZ + 0.02], [lx, 0.7, archZ + 0.02], 0.012, mGoldDim, 6);
    addCyl(arch, 0.06, 0.075, 0.13, mCoral, [lx, 0.61, archZ + 0.02], [0, 0, 0], 10);
    addMesh(arch, new THREE.ConeGeometry(0.095, 0.07, 8), mGold, [lx, 0.71, archZ + 0.02]);
    K.sprite(arch, coral, 0.65, 0.6, [lx, 0.61, archZ + 0.08]);
  }

  /* ----- Tier 1 · 生产力 productive ----- */
  const pSpace = K.spaceAnchor("productive", [0, -0.48, 0]);
  const productive = new THREE.Group();
  productive.name = "productive:content";
  pSpace.add(productive);
  // reuse scene-space coordinates by cancelling the space anchor offset
  productive.position.set(0, -0.48 - (-0.48), 0);
  // (spaceAnchor already maps scene coordinates; the inner group is only a semantic label)
  addCyl(productive, 1.34, 1.46, 0.24, mStone, [0, -0.72, 0], [0, 0, 0], 12);
  addCyl(productive, 1.2, 1.28, 0.07, mStoneWarm, [0, -0.582, 0], [0, 0, 0], 12);
  addFlatArc(productive, 1.22, 0.024, mGold, [0, -0.544, 0], TAU, 0, 8);
  addFlatArc(productive, 1.38, 0.014, mRimTeal, [0, -0.652, 0], TAU * 0.78, 0.6, 6);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const r = 1.39;
    addBox(productive, [0.15, 0.07, 0.07], i % 3 === 0 ? mCoral : mGoldDim, [Math.cos(a) * r, -0.68, Math.sin(a) * r], [0, -a, 0]);
  }
  // big driving gear around the central shaft
  const hubGear = new THREE.Group();
  hubGear.position.set(0, -0.475, 0);
  productive.add(hubGear);
  addMesh(hubGear, new THREE.TorusGeometry(0.43, 0.058, 8, 40), mGold, [0, 0, 0], [Math.PI / 2, 0, 0]);
  addCyl(hubGear, 0.19, 0.21, 0.08, mCoralStone, [0, 0, 0], [0, 0, 0], 20);
  addCyl(hubGear, 0.11, 0.13, 0.11, mGold, [0, 0.035, 0], [0, 0, 0], 18);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    addBox(hubGear, [0.1, 0.065, 0.09], mGoldDim, [Math.cos(a) * 0.505, 0, Math.sin(a) * 0.505], [0, -(a + Math.PI / 2), 0]);
  }
  addCyl(productive, 0.125, 0.17, 0.66, mTealMetal, [0, -0.16, 0], [0, 0, 0], 16);
  addFlatArc(productive, 0.2, 0.022, mGold, [0, -0.49, 0], TAU, 0, 8);
  // three upright cogs at the rim
  const cogs = [];
  const cogSpecs = [
    { deg: 37, r: 1.05, radius: 0.222, color: mGold, speed: 0.5 },
    { deg: 127, r: 1.04, radius: 0.25, color: mCoral, speed: -0.38 },
    { deg: 199, r: 1.04, radius: 0.185, color: mGold, speed: 0.62 },
  ];
  for (const spec of cogSpecs) {
    const p = polar(spec.r, spec.deg, -0.545 + spec.radius - 0.02);
    const gear = new THREE.Group();
    gear.position.copy(p);
    productive.add(gear);
    addMesh(gear, new THREE.TorusGeometry(spec.radius, 0.046, 8, 28), spec.color, [0, 0, 0]);
    addCyl(gear, spec.radius * 0.32, spec.radius * 0.36, 0.115, mStoneWarm, [0, 0, 0], [Math.PI / 2, 0, 0], 14);
    addCyl(gear, spec.radius * 0.13, spec.radius * 0.13, 0.14, mGold, [0, 0, 0], [Math.PI / 2, 0, 0], 10);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      addBox(gear, [0.07, 0.095, 0.075], spec.color, [Math.cos(a) * (spec.radius + 0.035), Math.sin(a) * (spec.radius + 0.035), 0], [0, 0, a]);
    }
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU;
      addBox(gear, [spec.radius * 1.28, 0.035, 0.035], mGoldDim, [0, 0, 0], [0, 0, a + Math.PI / 2]);
    }
    cogs.push({ mesh: gear, speed: spec.speed, phase: spec.deg });
  }
  // four slim pistons / rising productive columns
  for (const [deg, h, col] of [[76, 0.27, mTealMetal], [158, 0.22, mGoldDim], [278, 0.25, mTealMetal], [330, 0.2, mGoldDim]]) {
    const p = polar(1.24, deg, -0.545);
    addCyl(productive, 0.075, 0.095, 0.08, mStoneWarm, [p.x, p.y + 0.04, p.z], [0, 0, 0], 12);
    addCyl(productive, 0.042, 0.055, h, col, [p.x, p.y + 0.08 + h / 2, p.z], [0, 0, 0], 10);
    addCyl(productive, 0.075, 0.075, 0.04, mGold, [p.x, p.y + 0.09 + h, p.z], [0, 0, 0], 12);
    addMesh(productive, new THREE.SphereGeometry(0.045, 10, 8), col === mTealMetal ? mTeal : mCoral, [p.x, p.y + 0.135 + h, p.z]);
    K.sprite(productive, col === mTealMetal ? teal : coral, 0.42, 0.42, [p.x, p.y + 0.14 + h, p.z]);
  }
  // low inlaid bars on the front of the tier
  for (let i = -2; i <= 2; i++) {
    addBox(productive, [0.07, 0.028, 0.03], i === 0 ? mCoral : mGoldDim, [i * 0.19, -0.592, 1.07 - Math.abs(i) * 0.035], [-0.72, 0, 0]);
  }

  /* ----- Tier 2 · 生产关系 relations ----- */
  const rSpace = K.spaceAnchor("relations", [0, 0.17, 0]);
  addCyl(rSpace, 0.97, 1.06, 0.18, mStoneWarm, [0, -0.075, 0], [0, 0, 0], 12);
  addCyl(rSpace, 0.88, 0.95, 0.065, mCoralStone, [0, 0.035, 0], [0, 0, 0], 12);
  addFlatArc(rSpace, 0.91, 0.024, mGold, [0, 0.074, 0], TAU, 0, 8);
  addFlatArc(rSpace, 1.0, 0.014, mRimTeal, [0, -0.01, 0], TAU * 0.64, 0.9, 6);
  for (let i = 0; i < 8; i++) {
    const p = polar(0.865, i * 45 + 22.5, 0.085);
    addBox(rSpace, [0.09, 0.035, 0.055], i % 2 ? mGold : mCoral, [p.x, p.y, p.z], [0, -(THREE.MathUtils.degToRad(i * 45 + 22.5) + Math.PI / 2), 0]);
  }
  // a chain of interlocking links circling the tier
  const chain = new THREE.Group();
  chain.position.set(0, 0.21, 0);
  rSpace.add(chain);
  const linkGeometryA = new THREE.TorusGeometry(0.135, 0.032, 7, 20);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + 0.08;
    const link = new THREE.Group();
    link.position.set(Math.cos(a) * 0.72, 0, Math.sin(a) * 0.72);
    link.rotation.y = -(a + Math.PI / 2);
    const torus = addMesh(link, linkGeometryA, i % 3 === 0 ? mGold : mCoral, [0, 0, 0]);
    torus.scale.set(1.3, 0.78, 1);
    if (i % 2) torus.rotation.x = Math.PI / 2;
    addMesh(link, new THREE.SphereGeometry(0.025, 8, 6), mGold, [0.175, 0, 0]);
    chain.add(link);
  }
  // central hub and the interlocked "relations knot"
  addCyl(rSpace, 0.24, 0.29, 0.13, mStoneWarm, [0, 0.15, 0], [0, 0, 0], 20);
  addFlatArc(rSpace, 0.26, 0.025, mGold, [0, 0.225, 0], TAU, 0, 8);
  addCyl(rSpace, 0.11, 0.14, 0.46, mTealMetal, [0, 0.36, 0], [0, 0, 0], 16);
  const knot = new THREE.Group();
  knot.position.set(0, 0.42, 0);
  rSpace.add(knot);
  const knotA = addMesh(knot, new THREE.TorusGeometry(0.235, 0.06, 9, 36), mGold, [0, 0, 0], [0.92, 0.2, 0.08]);
  const knotB = addMesh(knot, new THREE.TorusGeometry(0.235, 0.055, 9, 36), mCoral, [0, 0, 0], [-0.64, 0.95, 0.32]);
  addMesh(knot, new THREE.SphereGeometry(0.068, 14, 10), mTeal, [0, 0, 0]);
  K.sprite(knot, teal, 0.8, 0.5, [0, 0, 0]);
  K.sprite(knot, coral, 0.55, 0.36, [0, 0, 0]);
  // small glowing pins around the hub
  for (let i = 0; i < 6; i++) {
    const p = polar(0.43, i * 60 + 30, 0.275);
    addCyl(rSpace, 0.04, 0.055, 0.12, mGoldDim, [p.x, p.y, p.z], [0, 0, 0], 10);
    addMesh(rSpace, new THREE.OctahedronGeometry(0.045, 0), i % 2 ? mTeal : mCoral, [p.x, p.y + 0.085, p.z]);
    K.sprite(rSpace, i % 2 ? teal : coral, 0.4, 0.45, [p.x, p.y + 0.09, p.z]);
  }

  /* ----- Tier 3 · 上层建筑 superstructure ----- */
  const sSpace = K.spaceAnchor("superstructure", [0, 1.24, 0]);
  addCyl(sSpace, 0.68, 0.78, 0.16, mStone, [0, 0.76, 0], [0, 0, 0], 8);
  addCyl(sSpace, 0.61, 0.66, 0.06, mCoralStone, [0, 0.87, 0], [0, 0, 0], 8);
  addFlatArc(sSpace, 0.635, 0.024, mGold, [0, 0.905, 0], TAU, 0, 8);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI / 4;
    addBeam(sSpace, polar(0.73, (a * 180) / Math.PI, 0.77), polar(0.57, (a * 180) / Math.PI, 0.86), 0.022, mGoldDim, 6);
  }
  // four classical columns
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const x = sx * 0.36;
      const z = sz * 0.23;
      addBox(sSpace, [0.125, 0.055, 0.125], mGold, [x, 0.915, z]);
      addCyl(sSpace, 0.044, 0.052, 0.42, mCream, [x, 1.14, z], [0, 0, 0], 14);
      addFlatArc(sSpace, 0.061, 0.016, mGold, [x, 1.1, z], TAU, 0, 12);
      addBox(sSpace, [0.115, 0.055, 0.115], mGold, [x, 1.385, z]);
    }
  }
  // little volutes/bands on the front columns
  for (const sx of [-1, 1]) {
    addBox(sSpace, [0.105, 0.028, 0.105], mCoral, [sx * 0.36, 1.07, 0.23]);
    addBox(sSpace, [0.105, 0.028, 0.105], mCoral, [sx * 0.36, 1.22, 0.23]);
    addBox(sSpace, [0.035, 0.28, 0.02], mTealMetal, [sx * 0.36, 1.2, 0.266]);
  }
  // entablature
  addBox(sSpace, [1.03, 0.08, 0.58], mStoneWarm, [0, 1.455, 0]);
  addBox(sSpace, [1.11, 0.05, 0.64], mTealMetal, [0, 1.515, 0]);
  addBox(sSpace, [0.98, 0.026, 0.03], mGold, [0, 1.455, 0.3]);
  addBox(sSpace, [0.98, 0.026, 0.03], mGold, [0, 1.455, -0.3]);
  for (const sx of [-1, 1]) {
    addBox(sSpace, [0.028, 0.075, 0.56], mGold, [sx * 0.51, 1.46, 0]);
  }
  // pediment
  const pedShape = new THREE.Shape();
  pedShape.moveTo(-0.57, 0);
  pedShape.lineTo(0, 0.39);
  pedShape.lineTo(0.57, 0);
  pedShape.closePath();
  const pedGeo = new THREE.ExtrudeGeometry(pedShape, {
    depth: 0.34,
    bevelEnabled: true,
    bevelSize: 0.018,
    bevelThickness: 0.018,
    bevelSegments: 2,
    curveSegments: 4,
  });
  pedGeo.translate(0, 0, -0.17);
  addMesh(sSpace, pedGeo, mCoralStone, [0, 1.54, 0]);
  addBeam(sSpace, [-0.575, 1.54, 0.195], [0, 1.945, 0.195], 0.024, mGold, 8);
  addBeam(sSpace, [0, 1.945, 0.195], [0.575, 1.54, 0.195], 0.024, mGold, 8);
  addBeam(sSpace, [-0.39, 1.57, 0.2], [0, 1.84, 0.2], 0.012, mCoral, 6);
  addBeam(sSpace, [0, 1.84, 0.2], [0.39, 1.57, 0.2], 0.012, mCoral, 6);
  // medallion in the pediment
  addMesh(sSpace, new THREE.TorusGeometry(0.105, 0.028, 8, 30), mGold, [0, 1.705, 0.208]);
  const medallion = addMesh(sSpace, new THREE.OctahedronGeometry(0.072, 0), mCoral, [0, 1.705, 0.225], [0, 0.2, 0], [1, 1.15, 0.7]);
  K.sprite(sSpace, coral, 0.8, 0.55, [0, 1.705, 0.25]);
  K.sprite(sSpace, gold, 0.42, 0.38, [0, 1.705, 0.25]);
  // top finial
  addMesh(sSpace, new THREE.OctahedronGeometry(0.09, 0), mGold, [0, 2.015, 0], [0, 0.3, 0], [0.85, 1.35, 0.85]);
  addMesh(sSpace, new THREE.ConeGeometry(0.045, 0.16, 8), mCoral, [0, 2.15, 0]);
  K.sprite(sSpace, gold, 0.85, 0.44, [0, 2.05, 0]);
  // crown halo behind the temple
  const halo = addMesh(sSpace, new THREE.TorusGeometry(0.5, 0.02, 7, 56), addMat(teal, 0.55), [0, 1.72, -0.36]);
  const haloInner = addMesh(sSpace, new THREE.TorusGeometry(0.38, 0.012, 6, 44), addMat(gold, 0.5), [0, 1.72, -0.37]);
  for (const deg of [55, 90, 125, 150, 30]) {
    const a = THREE.MathUtils.degToRad(deg);
    addMesh(sSpace, new THREE.OctahedronGeometry(0.035, 0), mGold, [Math.cos(a) * 0.5, 1.72 + Math.sin(a) * 0.5, -0.35], [0, 0, 0.4]);
  }

  /* ----- Structural struts between tiers ----- */
  const struts = new THREE.Group();
  struts.name = "politics:struts";
  K.group.add(struts);
  for (const deg of [20, 142, 258]) {
    const a = polar(1.13, deg, -0.545);
    const b = polar(0.87, deg + 8, -0.165);
    addBeam(struts, a, b, 0.034, mGoldDim, 7);
    addMesh(struts, new THREE.SphereGeometry(0.06, 10, 8), mGold, [a.x, a.y, a.z]);
    addMesh(struts, new THREE.SphereGeometry(0.055, 10, 8), mGold, [b.x, b.y, b.z]);
  }
  for (const deg of [68, 186, 306]) {
    const a = polar(0.83, deg, 0.03);
    const b = polar(0.57, deg + 10, 0.7);
    addBeam(struts, a, b, 0.028, mGoldDim, 7);
    addMesh(struts, new THREE.SphereGeometry(0.05, 10, 8), mGold, [a.x, a.y, a.z]);
    addMesh(struts, new THREE.SphereGeometry(0.045, 10, 8), mGold, [b.x, b.y, b.z]);
  }

  /* ----- Rising energy links ----- */
  const linkRoot = new THREE.Group();
  linkRoot.name = "politics:rising-links";
  K.group.add(linkRoot);
  const linkPulses = [];
  const linkCones = [];
  const linkSpecs = [
    { deg: 34, color: coral, mat: mGlowCoral, phase: 0.0 },
    { deg: 148, color: teal, mat: mGlowTeal, phase: 0.32 },
    { deg: 264, color: gold, mat: mGlowGold, phase: 0.62 },
  ];
  for (const spec of linkSpecs) {
    const a = THREE.MathUtils.degToRad(spec.deg);
    const pts = [
      polar(1.47, spec.deg, -0.58),
      polar(1.82, spec.deg + 7, -0.1),
      polar(1.55, spec.deg + 15, 0.52),
      polar(0.96, spec.deg + 20, 1.06),
    ];
    const curve = smoothCurve(pts, false, 0.55);
    addTubeCurve(linkRoot, curve, 0.064, addMat(spec.color, 0.11), { segments: 64, radial: 6 });
    addTubeCurve(linkRoot, curve, 0.023, addMat(spec.color, 0.82), { segments: 72, radial: 6 });
    for (const u of [0.33, 0.63, 0.87]) {
      const p = curve.getPointAt(u);
      const tan = curve.getTangentAt(u).normalize();
      const cone = addMesh(linkRoot, new THREE.ConeGeometry(0.07, 0.19, 6), basic(spec.color, { opacity: 0.9, transparent: true }), p);
      cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan);
      linkCones.push({ mesh: cone, base: 0.07, phase: spec.phase + u * 3 });
    }
    for (let j = 0; j < 2; j++) {
      const glow = K.sprite(linkRoot, spec.color, 0.34, 0.68, [0, 0, 0]);
      const bead = addMesh(linkRoot, new THREE.SphereGeometry(0.035, 10, 8), basic(shade(spec.color, 0.4), { opacity: 1, transparent: false }), [0, 0, 0]);
      linkPulses.push({ curve, sprite: glow, bead, offset: spec.phase + j * 0.5, speed: 0.11, color: spec.color });
    }
  }

  /* ----- Dialectical spiral ----- */
  const dSpace = K.spaceAnchor("dialectic", [1.46, 0.42, 0.86]);
  const turns = 1.14;
  const helix = (u, phase = 0, extra = 0) => {
    const a = 0.45 + u * TAU * turns + phase;
    const r = lerp(1.93, 0.93, smoothstep(0, 1, u)) + extra;
    return new THREE.Vector3(Math.cos(a) * r, lerp(-0.56, 1.56, u), Math.sin(a) * r);
  };
  const helixPts = [];
  const helixPtsB = [];
  for (let i = 0; i <= 96; i++) {
    const u = i / 96;
    helixPts.push(helix(u));
    helixPtsB.push(helix(u, 0.13, 0.065));
  }
  const helixCurve = smoothCurve(helixPts, false, 0.5);
  const helixCurveB = smoothCurve(helixPtsB, false, 0.5);
  addTubeCurve(dSpace, helixCurve, 0.058, addMat(teal, 0.13), { segments: 150, radial: 6 });
  addTubeCurve(dSpace, helixCurve, 0.024, mGlowTeal, { segments: 160, radial: 6 });
  addTubeCurve(dSpace, helixCurveB, 0.04, addMat(coral, 0.1), { segments: 150, radial: 6 });
  addTubeCurve(dSpace, helixCurveB, 0.018, mGlowCoral, { segments: 160, radial: 6 });
  const spiralBeads = [];
  for (let i = 0; i < 13; i++) {
    const u = 0.045 + (i / 12) * 0.9;
    const p = helix(u);
    const col = i % 3 === 0 ? mGold : i % 3 === 1 ? mTeal : mCoral;
    const bead = addMesh(dSpace, new THREE.OctahedronGeometry(0.052, 0), col, p, [0.4, i * 0.6, 0.2]);
    spiralBeads.push({ mesh: bead, base: 0.052, phase: i * 0.7 });
    if (i % 2 === 0) K.sprite(dSpace, i % 4 === 0 ? teal : coral, 0.44, 0.42, p);
  }
  const spiralPulses = [];
  for (let j = 0; j < 4; j++) {
    const glow = K.sprite(dSpace, j % 2 ? coral : teal, 0.42, 0.75, [0, 0, 0]);
    const bead = addMesh(dSpace, new THREE.SphereGeometry(0.042, 10, 8), basic("#fff6e4", { opacity: 0.95, transparent: false }), [0, 0, 0]);
    spiralPulses.push({ sprite: glow, bead, offset: j * 0.25, speed: 0.065 });
  }
  // arrowheads climbing the spiral
  for (const u of [0.31, 0.62, 0.88]) {
    const p = helix(u);
    const tan = helix(u + 0.01).sub(helix(u - 0.01)).normalize();
    const con = addMesh(dSpace, new THREE.ConeGeometry(0.05, 0.14, 6), mGold, p);
    con.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan);
  }
  // three "thesis / antithesis / synthesis" turning stones
  const turning = [
    { u: 0.18, col: mCoral, label: "thesis" },
    { u: 0.5, col: mTeal, label: "antithesis" },
    { u: 0.82, col: mGold, label: "synthesis" },
  ];
  for (const item of turning) {
    const p = helix(item.u);
    const gem = addMesh(dSpace, new THREE.OctahedronGeometry(0.095, 0), item.col, p, [0.3, 0.7, 0.2], [1, 1.2, 1]);
    K.sprite(dSpace, item.col === mGold ? gold : item.col === mTeal ? teal : coral, 0.8, 0.56, p);
    addMesh(dSpace, new THREE.TorusGeometry(0.17, 0.018, 6, 28), mGold, p, [1.1, 0.2, 0.4]);
  }
  // synthesis tip
  const tipPos = helix(1.02);
  const tip = addMesh(dSpace, new THREE.OctahedronGeometry(0.115, 0), mTeal, tipPos, [0.3, 0.2, 0.4], [0.9, 1.45, 0.9]);
  addMesh(dSpace, new THREE.TorusGeometry(0.21, 0.022, 8, 34), mGold, tipPos, [0.7, 0.25, 0.1]);
  K.sprite(dSpace, teal, 1.3, 0.65, tipPos);
  K.sprite(dSpace, coral, 0.65, 0.42, tipPos);

  /* ----- Ambience ----- */
  const rnd = seeded(4317);
  const dust = [];
  const dustCols = [];
  for (let i = 0; i < 52; i++) {
    const a = rnd() * TAU;
    const r = 0.7 + rnd() * 1.75;
    dust.push(Math.cos(a) * r, -0.8 + rnd() * 2.3, Math.sin(a) * r);
    dustCols.push(rnd() > 0.5 ? coral : teal);
  }
  const ambient = K.points(K.group, dust, gold, 0.055, 0.55);
  // per-particle color is subtle; use additive dust with a warm gold base

  const halos = [];
  const registerHalo = (sprite, baseOpacity, phase, speed) => {
    if (sprite) halos.push({ sprite, baseOpacity, phase, speed });
  };
  registerHalo(K.sprite(arch, coral, 1.4, 0.3, [0, 1.05, archZ - 0.02]), 0.3, 0.4, 0.7);

  /* ----- Animation ----- */
  const animate = (time) => {
    for (const c of cogs) c.mesh.rotation.z = c.phase + time * c.speed;
    hubGear.rotation.y = time * 0.22;
    chain.rotation.y = time * 0.075;
    knot.rotation.y = time * 0.14;
    knotA.rotation.z = 0.08 + Math.sin(time * 0.45) * 0.05;
    halo.rotation.z = time * 0.1;
    haloInner.rotation.z = -time * 0.14;
    ambient.rotation.y = time * 0.022;
    for (const g of archGems) {
      const s = 1 + Math.sin(time * 1.7 + g.phase) * 0.16;
      g.mesh.scale.setScalar(s);
      g.mesh.rotation.y = time * 0.35 + g.phase;
    }
    for (const b of spiralBeads) {
      const s = 1 + Math.sin(time * 1.9 + b.phase) * 0.16;
      b.mesh.scale.setScalar(s);
    }
    for (const p of linkPulses) {
      const u = (time * p.speed + p.offset) % 1;
      const pt = p.curve.getPointAt(u);
      p.bead.position.copy(pt);
      if (p.sprite) {
        p.sprite.position.copy(pt);
        const edge = Math.sin(Math.PI * clamp(u, 0, 1));
        p.sprite.material.opacity = 0.2 + 0.55 * edge;
        p.sprite.scale.setScalar(0.22 + 0.2 * edge);
        p.bead.scale.setScalar(0.65 + 0.55 * edge);
      }
    }
    for (const p of spiralPulses) {
      const u = (time * p.speed + p.offset) % 1;
      const pt = helix(u);
      p.bead.position.copy(pt);
      if (p.sprite) {
        p.sprite.position.copy(pt);
        const edge = Math.sin(Math.PI * clamp(u, 0, 1));
        p.sprite.material.opacity = 0.18 + 0.62 * edge;
        p.sprite.scale.setScalar(0.24 + 0.22 * edge);
        p.bead.scale.setScalar(0.6 + 0.5 * edge);
      }
    }
    for (const c of linkCones) {
      const s = 1 + Math.sin(time * 2.1 + c.phase) * 0.25;
      c.mesh.scale.set(0.75 + s * 0.2, 0.85 + s * 0.15, 0.75 + s * 0.2);
    }
    for (const h of halos) {
      const pulse = 0.8 + 0.2 * Math.sin(time * h.speed + h.phase);
      h.sprite.material.opacity = h.baseOpacity * pulse;
    }
    const ms = 1 + Math.sin(time * 1.2) * 0.08;
    medallion.scale.set(ms, ms * 1.15, ms * 0.7);
    tip.scale.set(0.9 * (1 + Math.sin(time * 1.8) * 0.08), 1.4 * (1 + Math.sin(time * 1.8) * 0.06), 0.9);
  };
  // Kept medallion material hue gently synced to the accent pair.
  medallion.material.emissive.copy(coral);
  keystone.material.emissive.copy(coral);

  return finishScene(K, animate);
}

/* ------------------------------------------------------------------ */
/*  02 · 离散数学 / BFS 图网络                                           */
/* ------------------------------------------------------------------ */

function buildDiscrete(ctx) {
  const K = new Kit(ctx, {
    id: "discrete",
    accent: "#5eead4",
    accent2: "#fbbf24",
    offsetY: -0.1,
    radius: 2.95,
  });
  const teal = K.accent;
  const gold = K.accent2;
  const blue = colorOf("#60a5fa");
  const violet = colorOf("#a78bfa");
  const white = colorOf("#f2fbff");
  const layerColors = [white, teal, blue, violet];

  const mBase = std("#091d29", { emissive: "#04121a", emissiveIntensity: 0.38, roughness: 0.65, metalness: 0.24 });
  const mBaseTop = std("#102e3d", { emissive: "#071c27", emissiveIntensity: 0.35, roughness: 0.6, metalness: 0.22 });
  const mBaseRim = std("#386878", { emissive: teal, emissiveIntensity: 0.26, roughness: 0.4, metalness: 0.35 });

  /* ----- Holographic table base ----- */
  const base = new THREE.Group();
  base.name = "discrete:base";
  K.group.add(base);
  addCyl(base, 2.42, 2.52, 0.16, mBase, [0, -1.0, 0], [0, 0, 0], 64);
  addCyl(base, 2.33, 2.4, 0.1, mBaseTop, [0, -0.89, 0], [0, 0, 0], 64);
  addFlatArc(base, 2.37, 0.034, mBaseRim, [0, -0.915, 0], TAU, 0, 10);
  addFlatArc(base, 2.25, 0.015, addMat(teal, 0.3), [0, -0.83, 0], TAU, 0, 6);
  addMesh(base, new THREE.CircleGeometry(2.62, 64), addMat(teal, 0.09), [0, -1.09, 0], [-Math.PI / 2, 0, 0]);
  addFlatArc(base, 2.6, 0.02, addMat(teal, 0.18), [0, -1.095, 0], TAU, 0, 6);
  addFlatArc(base, 2.8, 0.012, addMat(blue, 0.16), [0, -1.1, 0], TAU * 0.72, 0.6, 6);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU;
    const p = polar(2.44, (a * 180) / Math.PI, -0.9);
    addBox(base, [0.09, 0.028, 0.04], i % 4 === 0 ? mBaseRim : std("#355462", { emissive: teal, emissiveIntensity: 0.22 }), [p.x, p.y, p.z], [0, -(a + Math.PI / 2), 0]);
  }

  /* ----- Node registry ----- */
  const nodeData = [
    { id: "s", deg: 0, r: 0, y: 0.84, layer: 0, radius: 0.2 },
    { id: "a1", deg: 22, r: 1.0, y: 0.62, layer: 1, radius: 0.15 },
    { id: "a2", deg: 140, r: 1.0, y: 0.56, layer: 1, radius: 0.135 },
    { id: "a3", deg: 245, r: 1.0, y: 0.6, layer: 1, radius: 0.13 },
    { id: "b1", deg: 70, r: 1.62, y: 0.48, layer: 2, radius: 0.155 },
    { id: "b2", deg: 345, r: 1.62, y: 0.52, layer: 2, radius: 0.13 },
    { id: "b3", deg: 190, r: 1.58, y: 0.5, layer: 2, radius: 0.13 },
    { id: "b4", deg: 275, r: 1.58, y: 0.46, layer: 2, radius: 0.125 },
    { id: "b5", deg: 125, r: 1.58, y: 0.44, layer: 2, radius: 0.14 },
    { id: "c1", deg: 52, r: 2.12, y: 0.4, layer: 3, radius: 0.165 },
    { id: "c2", deg: 104, r: 2.18, y: 0.38, layer: 3, radius: 0.12 },
    { id: "c3", deg: 165, r: 2.15, y: 0.32, layer: 3, radius: 0.12 },
    { id: "c4", deg: 225, r: 2.15, y: 0.3, layer: 3, radius: 0.115 },
    { id: "c5", deg: 310, r: 2.15, y: 0.36, layer: 3, radius: 0.12 },
  ];
  const nodes = {};
  for (const d of nodeData) {
    const p = d.r === 0 ? new THREE.Vector3(-0.02, d.y, 0.05) : polar(d.r, d.deg, d.y);
    nodes[d.id] = { ...d, pos: p };
  }
  // detached secondary component, to show that BFS only covers one component
  nodes.d1 = { id: "d1", layer: 0, radius: 0.085, pos: new THREE.Vector3(-2.42, 0.92, 0.75), detached: true };
  nodes.d2 = { id: "d2", layer: 0, radius: 0.08, pos: new THREE.Vector3(-1.94, 1.12, 1.36), detached: true };
  const pathIds = ["s", "a1", "b1", "c1"];
  const pathSet = new Set(pathIds);
  const edgesList = [
    ["s", "a2"], ["s", "a3"],
    ["a1", "b2"], ["a2", "b5"], ["a2", "b3"], ["a3", "b3"], ["a3", "b4"], ["a3", "b2"],
    ["b1", "c2"], ["b2", "c5"], ["b3", "c4"], ["b4", "c5"], ["b5", "c3"],
  ];
  const pathPairs = new Set(["s|a1", "a1|b1", "b1|c1"]);

  const vertices = K.spaceAnchor("vertices", [-0.02, 0.84, 0.05]);
  const edgesAnchor = K.spaceAnchor("edges", [-0.84, 0.64, 0.97]);
  const pathAnchor = K.spaceAnchor("path", [0.78, 0.57, 0.78]);
  const compSpace = K.spaceAnchor("component", [0, -0.8, 0]);

  /* ----- BFS layer rings / sweeps / tick marks ----- */
  const ringRadii = [0.58, 1.08, 1.68, 2.32];
  const sweeps = [];
  const ringGroup = new THREE.Group();
  ringGroup.name = "component:bfs-rings";
  compSpace.add(ringGroup);
  for (let l = 0; l < 4; l++) {
    const col = layerColors[l];
    const mat = addMat(col, l === 0 ? 0.46 : 0.36);
    addFlatArc(ringGroup, ringRadii[l], 0.021, mat, [0, -0.815 + l * 0.004, 0], TAU, 0, 8);
    addFlatArc(ringGroup, ringRadii[l], 0.052, addMat(col, 0.055), [0, -0.818 + l * 0.004, 0], TAU, 0, 6);
    // tick marks at 24 positions
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU;
      const p = polar(ringRadii[l] + 0.055, (a * 180) / Math.PI, -0.812 + l * 0.004);
      addBox(ringGroup, [0.055, 0.013, 0.014], addMat(col, 0.45), [p.x, p.y, p.z], [0, -(a + Math.PI / 2), 0]);
    }
    // a single scanning arc per layer
    const arc = addFlatArc(ringGroup, ringRadii[l] + 0.02, 0.036, addMat(col, 0.72), [0, -0.803 + l * 0.004, 0], 0.62, 0, 6);
    sweeps.push({ mesh: arc, phase: l * 1.34, speed: 0.15 + l * 0.045, dir: l % 2 ? -1 : 1 });
  }
  // radial etchings and a soft plate glow within the connected component
  addMesh(compSpace, new THREE.CircleGeometry(2.34, 48), addMat(teal, 0.022), [0, -0.829, 0], [-Math.PI / 2, 0, 0]);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    addBox(compSpace, [1.7, 0.009, 0.011], addMat(teal, 0.12), [Math.cos(a) * 1.38, -0.833, Math.sin(a) * 1.38], [0, -a, 0]);
  }
  // outer component boundary loop
  addFlatArc(compSpace, 2.47, 0.018, addMat(gold, 0.36), [0, -0.807, 0], TAU * 0.83, 0.5, 6);
  addFlatArc(compSpace, 2.47, 0.018, addMat(teal, 0.24), [0, -0.807, 0], TAU * 0.11, 3.5, 6);
  // small "BRIDGE" / layer indicator nodes along a radial
  for (let l = 0; l < 4; l++) {
    const p = polar(ringRadii[l], 0, -0.8);
    addMesh(compSpace, new THREE.OctahedronGeometry(0.045, 0), basic(layerColors[l], { opacity: 0.9, transparent: true }), [p.x, p.y + 0.03, p.z]);
  }

  /* ----- Build nodes ----- */
  const nodeEntries = [];
  const pathNodeExtras = [];
  for (const d of Object.values(nodes)) {
    if (d.detached) continue;
    const isPath = pathSet.has(d.id);
    const isSource = d.layer === 0;
    const col = layerColors[d.layer];
    const group = new THREE.Group();
    group.position.copy(d.pos);
    group.name = `node:${d.id}`;
    vertices.add(group);
    const coreColor = mixColor(col, "#ffffff", isSource ? 0.45 : 0.18);
    const coreMat = std(coreColor, { emissive: col, emissiveIntensity: isSource ? 0.95 : 0.72, roughness: 0.26, metalness: 0.18, flatShading: true });
    addMesh(group, new THREE.IcosahedronGeometry(d.radius, 2), coreMat);
    const shell = addMesh(group, new THREE.IcosahedronGeometry(d.radius * 1.5, 1), basic(col, { wireframe: true, transparent: true, opacity: 0.2, depthWrite: false }), [0, 0, 0]);
    const ring = addMesh(group, new THREE.TorusGeometry(d.radius * 1.95, 0.014, 6, 30), addMat(isPath ? gold : col, isPath ? 0.74 : 0.42), [0, 0, 0], [1.1, 0.3, 0.2]);
    const halo = K.sprite(group, isPath ? gold : col, d.radius * (isPath ? 6.6 : 5.6), isPath ? 0.36 : 0.26, [0, 0, 0]);
    if (isPath) {
      addMesh(group, new THREE.TorusGeometry(d.radius * 2.25, 0.018, 6, 34), addMat(gold, 0.78), [0, 0, 0], [1.35, 0.1, -0.4]);
      K.sprite(group, shade(gold, 0.4), d.radius * 2.8, 0.32, [0, 0, 0]);
    }
    nodeEntries.push({
      id: d.id, group, baseY: d.pos.y, phase: d.deg * 0.05 + d.layer * 0.7, shell, ring, halo,
      isPath, radius: d.radius, col, spriteBase: halo ? halo.material.opacity : 0,
    });
    // vertical projection stem + glowing footprint on the BFS plate
    const stemMat = addMat(col, 0.1);
    addBeam(vertices, [d.pos.x, -0.79, d.pos.z], [d.pos.x, d.pos.y - d.radius * 0.95, d.pos.z], 0.009, stemMat, 5);
    const fp = addMesh(vertices, new THREE.CircleGeometry(d.radius * 2.4, 24), addMat(col, 0.09), [d.pos.x, -0.8, d.pos.z], [-Math.PI / 2, 0, 0]);
    addFlatArc(vertices, d.radius * 2.35, 0.013, addMat(col, 0.4), [d.pos.x, -0.797, d.pos.z], TAU, 0, 6);
    if (isPath) {
      const pathRing = addMesh(pathAnchor, new THREE.TorusGeometry(d.radius * 2.2, 0.026, 6, 38), addMat(gold, 0.78), d.pos, [1.2, 0.22, 0.35]);
      const pulseRing = addMesh(pathAnchor, new THREE.TorusGeometry(d.radius * 2.8, 0.016, 6, 38), addMat("#fff1c7", 0.55), d.pos, [1.15, -0.4, 0.1]);
      const glow = K.sprite(pathAnchor, gold, d.radius * 6.4, 0.36, d.pos);
      pathNodeExtras.push({ ring: pathRing, pulseRing, glow, phase: nodeEntries.length * 0.9 });
    }
  }

  /* ----- Detached two-node component ----- */
  for (const id of ["d1", "d2"]) {
    const d = nodes[id];
    const group = new THREE.Group();
    group.position.copy(d.pos);
    vertices.add(group);
    addMesh(group, new THREE.IcosahedronGeometry(d.radius, 1), std(mixColor(teal, "#334155", 0.55), { emissive: teal, emissiveIntensity: 0.55, roughness: 0.4 }), [0, 0, 0]);
    K.sprite(group, teal, 0.55, 0.3, [0, 0, 0]);
    addMesh(group, new THREE.TorusGeometry(d.radius * 2.1, 0.011, 6, 24), addMat(teal, 0.35), [0, 0, 0], [1.2, 0.4, 0.1]);
    nodeEntries.push({ id, group, baseY: d.pos.y, phase: 2.1, shell: null, ring: null, halo: null, isPath: false, detached: true, radius: d.radius, col: teal, spriteBase: 0 });
  }

  /* ----- Edges ----- */
  const edgeCurves = [];
  const edgeMats = [];
  for (const [fromId, toId] of edgesList) {
    const A = nodes[fromId];
    const B = nodes[toId];
    if (pathPairs.has(`${fromId}|${toId}`)) continue;
    const a = A.pos;
    const b = B.pos;
    const mid = a.clone().add(b).multiplyScalar(0.5);
    const dist = a.distanceTo(b);
    const lift = 0.16 + dist * 0.13 + (A.layer === B.layer ? 0.14 : 0);
    const ctrl = mid.clone().add(new THREE.Vector3(0, lift, 0));
    const curve = new THREE.QuadraticBezierCurve3(a, ctrl, b);
    const col = mixColor(layerColors[A.layer], layerColors[B.layer], 0.5);
    const mat = addMat(col, 0.36);
    edgeMats.push({ mat, base: 0.36, phase: edgeCurves.length * 0.7 });
    addTubeCurve(edgesAnchor, curve, 0.022, mat, { segments: Math.max(28, Math.round(dist * 24)), radial: 6 });
    addTubeCurve(edgesAnchor, curve, 0.052, addMat(col, 0.05), { segments: 28, radial: 5 });
    edgeCurves.push({ curve, fromId, toId, col, dist });
  }
  // detached edge: a dashed-looking chain of short beads
  {
    const a = nodes.d1.pos;
    const b = nodes.d2.pos;
    const curve = smoothCurve([a, a.clone().add(b).multiplyScalar(0.5).add(new THREE.Vector3(0, 0.12, 0)), b], false, 0.5);
    for (let i = 1; i <= 5; i++) {
      const p = curve.getPointAt(i / 6);
      addMesh(edgesAnchor, new THREE.OctahedronGeometry(0.03, 0), addMat(teal, 0.38), p);
    }
    addTubeCurve(edgesAnchor, curve, 0.011, addMat(teal, 0.2), { segments: 24, radial: 5 });
  }

  /* ----- Highlighted path ----- */
  const pathEdges = [];
  const pathPairsList = [["s", "a1"], ["a1", "b1"], ["b1", "c1"]];
  const pathPulses = [];
  for (const [fromId, toId] of pathPairsList) {
    const a = nodes[fromId].pos;
    const b = nodes[toId].pos;
    const dist = a.distanceTo(b);
    const mid = a.clone().add(b).multiplyScalar(0.5);
    const ctrl = mid.clone().add(new THREE.Vector3(0, 0.17 + dist * 0.13, 0));
    const curve = new THREE.QuadraticBezierCurve3(a, ctrl, b);
    addTubeCurve(pathAnchor, curve, 0.095, addMat(gold, 0.065), { segments: 64, radial: 7 });
    addTubeCurve(pathAnchor, curve, 0.042, addMat(gold, 0.68), { segments: 64, radial: 8 });
    addTubeCurve(pathAnchor, curve, 0.017, basic("#fff7d8", { opacity: 0.62, transparent: true }), { segments: 64, radial: 6 });
    pathEdges.push(curve);
    for (let j = 0; j < 2; j++) {
      const bead = addMesh(pathAnchor, new THREE.SphereGeometry(0.058, 12, 10), basic("#fff8df", { opacity: 0.98, transparent: true }), [0, 0, 0]);
      const sprite = K.sprite(pathAnchor, gold, 0.48, 0.58, [0, 0, 0]);
      pathPulses.push({ bead, sprite, curve, offset: j * 0.52 + pathEdges.length * 0.11, speed: 0.28 });
    }
    // a fine gold direction chevron at mid-curve
    const p = curve.getPointAt(0.52);
    const tan = curve.getTangentAt(0.52).normalize();
    const con = addMesh(pathAnchor, new THREE.ConeGeometry(0.06, 0.16, 6), basic("#fff0bd", { opacity: 0.92, transparent: true }), p);
    con.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan);
  }
  // non-path BFS layer-jump markers: tiny rings at the source's 3 first-hop edges
  for (const id of ["a1", "a2", "a3"]) {
    const n = nodes[id];
    addFlatArc(pathAnchor, 0.04, 0.01, addMat(teal, 0.6), [n.pos.x, -0.78, n.pos.z], TAU, 0, 6);
  }
  // moving packets along selected ordinary edges
  const packetCurves = edgeCurves.slice(0, 6);
  const packets = [];
  for (let i = 0; i < 7; i++) {
    const ec = packetCurves[i % packetCurves.length];
    const sprite = K.sprite(edgesAnchor, ec.col, 0.36, 0.7, [0, 0, 0]);
    const bead = addMesh(edgesAnchor, new THREE.SphereGeometry(0.034, 8, 6), basic(shade(ec.col, 0.45), { opacity: 0.95, transparent: false }), [0, 0, 0]);
    packets.push({ curve: ec.curve, bead, sprite, offset: i / 7 + ec.dist * 0.04, speed: 0.19 + (i % 3) * 0.025 });
  }

  /* ----- Ambient motes ----- */
  const rnd = seeded(814);
  const moteCoords = [];
  for (let i = 0; i < 42; i++) {
    const a = rnd() * TAU;
    const r = 0.9 + rnd() * 1.55;
    moteCoords.push(Math.cos(a) * r, -0.55 + rnd() * 1.7, Math.sin(a) * r);
  }
  const motes = K.points(K.group, moteCoords, teal, 0.05, 0.5);

  const animate = (time) => {
    for (const n of nodeEntries) {
      const bob = Math.sin(time * 1.35 + n.phase) * 0.035;
      n.group.position.y = n.baseY + bob;
      if (!n.detached) {
        n.group.rotation.y = time * 0.16 + n.phase;
        if (n.shell) n.shell.rotation.y = -time * 0.3 + n.phase;
        if (n.ring) n.ring.rotation.z = time * 0.25 + n.phase;
        if (n.halo) n.halo.material.opacity = n.spriteBase * (0.84 + 0.16 * Math.sin(time * 1.8 + n.phase));
      } else {
        n.group.rotation.y = time * 0.18 + n.phase;
      }
    }
    for (const s of sweeps) {
      s.mesh.rotation.y = s.phase + s.dir * time * s.speed;
    }
    for (const p of pathPulses) {
      const u = (time * p.speed + p.offset) % 1;
      const pt = p.curve.getPointAt(u);
      p.bead.position.copy(pt);
      if (p.sprite) {
        p.sprite.position.copy(pt);
        const k = Math.sin(Math.PI * clamp(u, 0, 1));
        p.sprite.material.opacity = 0.16 + 0.48 * k;
        p.sprite.scale.setScalar(0.28 + 0.28 * k);
        p.bead.scale.setScalar(0.6 + 0.55 * k);
      }
    }
    for (const p of packets) {
      const u = (time * p.speed + p.offset) % 1;
      const pt = p.curve.getPointAt(u);
      p.bead.position.copy(pt);
      if (p.sprite) {
        p.sprite.position.copy(pt);
        const k = Math.sin(Math.PI * clamp(u, 0, 1));
        p.sprite.material.opacity = 0.08 + 0.58 * k;
        p.sprite.scale.setScalar(0.16 + 0.25 * k);
      }
    }
    for (const ex of pathNodeExtras) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 2.1 + ex.phase);
      ex.ring.rotation.z = time * 0.35 + ex.phase;
      ex.pulseRing.scale.setScalar(0.86 + 0.26 * pulse);
      ex.pulseRing.material.opacity = 0.25 + 0.45 * pulse;
      ex.pulseRing.rotation.z = -time * 0.24 + ex.phase;
      if (ex.glow) ex.glow.material.opacity = 0.24 + 0.18 * pulse;
    }
    for (const e of edgeMats) {
      e.mat.opacity = e.base * (0.82 + 0.18 * Math.sin(time * 1.2 + e.phase));
    }
    motes.rotation.y = time * 0.025;
  };

  return finishScene(K, animate);
}

/* ------------------------------------------------------------------ */
/*  03 · 植物大战僵尸 / 草坪防线                                         */
/* ------------------------------------------------------------------ */

function buildPvz(ctx) {
  const K = new Kit(ctx, {
    id: "pvz",
    accent: "#ffd166",
    accent2: "#7ee787",
    offsetY: -0.16,
    radius: 2.9,
  });
  const gold = mixColor(K.accent, "#ffd166", 0.45);
  const leaf = mixColor(K.accent2, "#6bd477", 0.55);
  const tileTop = -0.44;

  const mSoil = std("#3a2a22", { emissive: "#1b110d", emissiveIntensity: 0.32, roughness: 0.78, metalness: 0.08 });
  const mGrassBed = std("#3f7b47", { emissive: "#17351d", emissiveIntensity: 0.28, roughness: 0.8, metalness: 0.04 });
  const mTrim = std("#c18d49", { emissive: "#5f3b17", emissiveIntensity: 0.26, roughness: 0.58, metalness: 0.16 });
  const mDarkGreen = std("#2f6d3d", { emissive: "#12301b", emissiveIntensity: 0.3, roughness: 0.78, metalness: 0.05 });
  const mLeaf = std(leaf, { emissive: leaf, emissiveIntensity: 0.22, roughness: 0.66, metalness: 0.05 });
  const mLeafDeep = std(mixColor(leaf, "#124a2c", 0.5), { emissive: leaf, emissiveIntensity: 0.14, roughness: 0.72, metalness: 0.04 });
  const mLeafLight = std(shade(leaf, 0.28), { emissive: leaf, emissiveIntensity: 0.26, roughness: 0.6, metalness: 0.04 });
  const mOrange = std("#ff9b42", { emissive: "#ff8b2e", emissiveIntensity: 0.45, roughness: 0.42, metalness: 0.1 });
  const mGold = std(gold, { emissive: gold, emissiveIntensity: 0.68, roughness: 0.3, metalness: 0.22 });
  const mSunCore = std(shade(gold, 0.3), { emissive: gold, emissiveIntensity: 1.05, roughness: 0.3, metalness: 0.14, flatShading: true });
  const mWalnut = std("#c8965c", { emissive: "#6a3f1d", emissiveIntensity: 0.26, roughness: 0.82, metalness: 0.04, flatShading: true });
  const mWalnutDark = std("#7b4c29", { emissive: "#3d2411", emissiveIntensity: 0.2, roughness: 0.85, metalness: 0.03 });
  const mWood = std("#6f4b2d", { emissive: "#2e1c0e", emissiveIntensity: 0.24, roughness: 0.78, metalness: 0.06 });
  const mWalnutLight = std("#e2b578", { emissive: "#7f542b", emissiveIntensity: 0.22, roughness: 0.78, metalness: 0.03 });

  /* ----- Lawn board ----- */
  const board = new THREE.Group();
  board.name = "pvz:lawn";
  K.group.add(board);
  addRoundedSlab(board, 4.98, 3.4, 0.46, 0.14, -0.55, mSoil, 0.04);
  addRoundedSlab(board, 4.82, 3.24, 0.42, 0.07, -0.48, mGrassBed, 0.03);
  addMesh(board, new THREE.CircleGeometry(2.42, 48), addMat(gold, 0.07), [0, -0.79, 0], [-Math.PI / 2, 0, 0]);
  addFlatArc(board, 2.46, 0.022, addMat(gold, 0.26), [0, -0.795, 0], TAU, 0, 6);
  addFlatArc(board, 2.66, 0.012, addMat(leaf, 0.2), [0, -0.8, 0], TAU * 0.7, 0.6, 6);
  // timber edge rails
  for (const z of [-1.66, 1.66]) {
    addBox(board, [3.98, 0.075, 0.11], mWood, [0, -0.53, z]);
    addBox(board, [3.9, 0.02, 0.035], mGold, [0, -0.486, z]);
  }
  for (const x of [-2.35, 2.35]) {
    addBox(board, [0.11, 0.075, 2.7], mWood, [x, -0.53, 0]);
    addBox(board, [0.035, 0.02, 2.62], mGold, [x, -0.486, 0]);
  }
  // 5 x 3 grid of lawn tiles
  const tileCols = [-1.56, -0.78, 0, 0.78, 1.56];
  const tileLanes = [-1.0, 0.0, 1.0];
  const tileMats = [
    std("#6fc168", { emissive: "#245a2c", emissiveIntensity: 0.26, roughness: 0.84, metalness: 0.02 }),
    std("#5eb25b", { emissive: "#1f4f28", emissiveIntensity: 0.24, roughness: 0.86, metalness: 0.02 }),
    std("#7ace70", { emissive: "#2a612f", emissiveIntensity: 0.26, roughness: 0.82, metalness: 0.02 }),
  ];
  const mTileRim = std("#356d3d", { emissive: "#14301a", emissiveIntensity: 0.3, roughness: 0.8, metalness: 0.04 });
  const mTileTop = [
    std("#88d47b", { emissive: "#2e6e34", emissiveIntensity: 0.22, roughness: 0.86, metalness: 0.01 }),
    std("#7acd73", { emissive: "#296531", emissiveIntensity: 0.22, roughness: 0.86, metalness: 0.01 }),
    std("#93db84", { emissive: "#35783a", emissiveIntensity: 0.22, roughness: 0.84, metalness: 0.01 }),
  ];
  for (let col = 0; col < 5; col++) {
    for (let lane = 0; lane < 3; lane++) {
      const x = tileCols[col];
      const z = tileLanes[lane];
      addBox(board, [0.73, 0.05, 0.88], mTileRim, [x, -0.472, z]);
      addBox(board, [0.66, 0.026, 0.8], tileMats[(col + lane * 2) % 3], [x, -0.449, z]);
      addBox(board, [0.6, 0.018, 0.74], mTileTop[(col * 2 + lane) % 3], [x, -0.434, z]);
      // soft mown grass flecks
      addBox(board, [0.07, 0.012, 0.025], mLeafLight, [x - 0.18 + ((col * 7 + lane * 3) % 4) * 0.08, -0.424, z - 0.23 + ((col + lane * 5) % 3) * 0.11], [0, (col * 31 + lane * 17) % 30 * 0.03, 0]);
    }
  }

  /* ----- Garden dressing ----- */
  const mBush = std("#3e8d51", { emissive: "#173d25", emissiveIntensity: 0.24, roughness: 0.82, metalness: 0.04 });
  const mBushLight = std("#62b968", { emissive: "#24542e", emissiveIntensity: 0.22, roughness: 0.82, metalness: 0.03 });
  const mFlower = std("#fff1b8", { emissive: "#ffd166", emissiveIntensity: 0.42, roughness: 0.5, metalness: 0.02 });
  const mFlowerPink = std("#ffb2a0", { emissive: "#ff7e70", emissiveIntensity: 0.32, roughness: 0.55, metalness: 0.02 });
  const garden = new THREE.Group();
  garden.name = "pvz:garden";
  K.group.add(garden);
  const bushSpots = [[-2.12, -1.46, 1.0], [2.0, -1.48, 0.86], [-2.26, 1.3, 0.68], [2.23, -0.75, 0.62]];
  for (const [bx, bz, sc] of bushSpots) {
    const g = new THREE.Group();
    g.position.set(bx, -0.43, bz);
    g.scale.setScalar(sc);
    garden.add(g);
    addMesh(g, new THREE.SphereGeometry(0.18, 12, 9), mBush, [0, 0.15, 0], [0, 0, 0], [1.15, 0.92, 1.0]);
    addMesh(g, new THREE.SphereGeometry(0.15, 12, 9), mBushLight, [0.17, 0.13, 0.04], [0, 0, 0], [1.0, 0.9, 1.0]);
    addMesh(g, new THREE.SphereGeometry(0.13, 12, 9), mBush, [-0.16, 0.11, 0.08], [0, 0, 0], [1.0, 0.86, 1.0]);
    addMesh(g, new THREE.OctahedronGeometry(0.045, 0), mFlower, [0.08, 0.3, 0.1]);
    addMesh(g, new THREE.OctahedronGeometry(0.035, 0), mFlowerPink, [-0.14, 0.25, 0.09]);
  }
  const flowerSpots = [
    [-2.04, 1.52, mFlower], [-1.26, 1.56, mFlowerPink], [-0.42, 1.53, mFlower], [0.98, 1.55, mFlowerPink],
    [1.86, 1.48, mFlower], [-1.96, -0.2, mFlower], [2.02, 0.72, mFlower], [1.34, -1.53, mFlowerPink],
  ];
  for (const [fx, fz, mat] of flowerSpots) {
    const g = new THREE.Group();
    g.position.set(fx, -0.45, fz);
    garden.add(g);
    addCyl(g, 0.01, 0.014, 0.15, mLeafDeep, [0, 0.075, 0], [0, 0, 0], 6);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      addMesh(g, new THREE.SphereGeometry(0.036, 8, 6), mat, [Math.cos(a) * 0.05, 0.17, Math.sin(a) * 0.05], [0, 0, 0], [1, 0.55, 1]);
    }
    addMesh(g, new THREE.SphereGeometry(0.028, 8, 6), mOrange, [0, 0.18, 0]);
  }
  // corner lantern posts
  const lanterns = [];
  for (const [lx, lz] of [[-2.37, 1.56], [2.37, 1.56], [-2.37, -1.56], [2.37, -1.56]]) {
    const g = new THREE.Group();
    g.position.set(lx, -0.55, lz);
    garden.add(g);
    addBox(g, [0.16, 0.09, 0.16], mWood, [0, 0.045, 0]);
    addCyl(g, 0.03, 0.045, 0.48, mWood, [0, 0.32, 0], [0, 0, 0], 8);
    addMesh(g, new THREE.ConeGeometry(0.095, 0.09, 6), mWood, [0, 0.61, 0]);
    addMesh(g, new THREE.OctahedronGeometry(0.075, 0), mGold, [0, 0.53, 0], [0, 0.2, 0], [0.9, 1.15, 0.9]);
    const halo = K.sprite(g, gold, 0.55, 0.42, [0, 0.53, 0.03]);
    lanterns.push({ halo, base: 0.42, phase: lx + lz });
  }

  /* ----- Sun orb ----- */
  const sunAnchorPos = [-1.5, 1.03, 0.14];
  const sun = K.anchor("sun", sunAnchorPos);
  const sunFloat = new THREE.Group();
  sunFloat.position.set(0, 0, 0);
  sun.add(sunFloat);
  addMesh(sunFloat, new THREE.SphereGeometry(0.24, 20, 14), addMat(gold, 0.2));
  addMesh(sunFloat, new THREE.IcosahedronGeometry(0.21, 1), mSunCore);
  addMesh(sunFloat, new THREE.TorusGeometry(0.305, 0.026, 7, 40), mGold, [0, 0, 0], [0.3, 0.15, 0.15]);
  addMesh(sunFloat, new THREE.TorusGeometry(0.36, 0.011, 6, 44), addMat(gold, 0.72), [0, 0, 0], [1.05, 0.2, 0.3]);
  const petals = new THREE.Group();
  sunFloat.add(petals);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU;
    const petal = addMesh(petals, new THREE.SphereGeometry(0.09, 10, 8), i % 2 ? mGold : mOrange, [Math.cos(a) * 0.37, Math.sin(a) * 0.37, 0], [0, 0, a], [1.55, 0.62, 0.55]);
    petal.castShadow = false;
  }
  const petals2 = new THREE.Group();
  sunFloat.add(petals2);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.3;
    addMesh(petals2, new THREE.OctahedronGeometry(0.048, 0), mSunCore, [Math.cos(a) * 0.48, Math.sin(a) * 0.48, 0.015], [0, 0, a], [1, 1.4, 0.7]);
  }
  // a small original smiling face on the sun
  const mFace = std("#5c3b18", { emissive: "#3a210b", emissiveIntensity: 0.25, roughness: 0.5 });
  for (const ex of [-0.068, 0.068]) {
    addMesh(sunFloat, new THREE.SphereGeometry(0.028, 10, 8), mFace, [ex, 0.045, 0.197], [0, 0, ex * 2], [0.9, 1.15, 0.5]);
    addMesh(sunFloat, new THREE.SphereGeometry(0.009, 6, 5), basic("#fff6dd"), [ex - 0.008, 0.054, 0.215]);
  }
  addMesh(sunFloat, new THREE.TorusGeometry(0.052, 0.012, 6, 18, Math.PI), mFace, [0, -0.035, 0.2], [0, 0, Math.PI]);
  K.sprite(sunFloat, gold, 1.9, 0.46, [0, 0, 0]);
  K.sprite(sunFloat, "#fff3c4", 0.8, 0.32, [0, 0, 0]);
  const sunMotes = [];
  for (let i = 0; i < 4; i++) {
    const bead = addMesh(sunFloat, new THREE.OctahedronGeometry(i % 2 ? 0.035 : 0.045, 0), i % 2 ? mGold : mOrange, [0, 0, 0]);
    const halo = K.sprite(sunFloat, gold, 0.34, 0.46, [0, 0, 0]);
    sunMotes.push({ bead, halo, phase: i * 1.57, radius: 0.6 + (i % 2) * 0.13, y: (i - 1.5) * 0.08 });
  }

  /* ----- Shooters ----- */
  const shooters = K.anchor("shooters", [-1.56, tileTop, 0]);
  const plantHeads = [];
  const projectileGroup = new THREE.Group();
  shooters.add(projectileGroup);
  const plantSpecs = [
    { lane: -1.0, scale: 0.93, phase: 0.2, color: "#79d866" },
    { lane: 0.0, scale: 1.06, phase: 1.5, color: "#8be178" },
    { lane: 1.0, scale: 0.98, phase: 2.8, color: "#6dce6e" },
  ];
  for (const spec of plantSpecs) {
    const plant = new THREE.Group();
    plant.position.set(0, 0, spec.lane);
    plant.scale.setScalar(spec.scale);
    shooters.add(plant);
    // rosette of soft leaves at the foot
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU + spec.lane * 0.4;
      addMesh(plant, new THREE.SphereGeometry(0.13, 10, 8), i % 2 ? mLeaf : mLeafDeep, [Math.cos(a) * 0.16, 0.055 + (i % 2) * 0.03, Math.sin(a) * 0.13], [-0.15, -a, 0.25], [1.35, 0.26, 0.7]);
    }
    addCyl(plant, 0.052, 0.078, 0.34, mLeafDeep, [0, 0.23, 0], [0, 0, 0], 10);
    // stem leaves
    addMesh(plant, new THREE.SphereGeometry(0.12, 10, 8), mLeaf, [0.14, 0.25, 0.02], [0.1, 0.25, 0.82], [1.3, 0.26, 0.62]);
    addMesh(plant, new THREE.SphereGeometry(0.115, 10, 8), mLeaf, [-0.13, 0.31, -0.02], [-0.1, -0.2, -0.8], [1.25, 0.25, 0.6]);
    const head = new THREE.Group();
    head.position.set(0, 0.57, 0);
    plant.add(head);
    const mHead = std(spec.color, { emissive: spec.color, emissiveIntensity: 0.28, roughness: 0.56, metalness: 0.04 });
    const mSnout = std(shade(spec.color, -0.16), { emissive: spec.color, emissiveIntensity: 0.2, roughness: 0.58, metalness: 0.04 });
    addMesh(head, new THREE.SphereGeometry(0.195, 20, 14), mHead, [0, 0, 0], [0, 0, 0], [1.02, 0.98, 1.0]);
    addMesh(head, new THREE.TorusGeometry(0.18, 0.018, 6, 28), mLeafDeep, [0.035, -0.01, 0], [0, Math.PI / 2, 0.2]);
    addCyl(head, 0.078, 0.108, 0.27, mSnout, [0.275, -0.005, 0], [0, 0, -Math.PI / 2], 16);
    addMesh(head, new THREE.TorusGeometry(0.088, 0.028, 7, 24), mLeafDeep, [0.405, -0.005, 0], [0, Math.PI / 2, 0]);
    addMesh(head, new THREE.CircleGeometry(0.062, 16), basic("#0c2b1a"), [0.412, -0.005, 0], [0, Math.PI / 2, 0]);
    // leafy forehead tuft
    addCyl(head, 0.008, 0.014, 0.11, mLeafDeep, [0.02, 0.2, 0], [0, 0, -0.2], 6);
    addMesh(head, new THREE.SphereGeometry(0.065, 9, 7), mLeafLight, [0.09, 0.245, 0.02], [0, 0, 0.7], [1.3, 0.32, 0.7]);
    addMesh(head, new THREE.SphereGeometry(0.055, 9, 7), mLeaf, [-0.05, 0.235, 0.035], [0, 0, -0.6], [1.2, 0.3, 0.65]);
    // eyes and cheek spots looking toward the viewer
    for (const ex of [-0.058, 0.078]) {
      addMesh(head, new THREE.SphereGeometry(0.032, 10, 8), std("#143020", { emissive: "#08170e", emissiveIntensity: 0.2 }), [ex, 0.052, 0.177], [0, 0, ex * 3], [0.9, 1.18, 0.55]);
      addMesh(head, new THREE.SphereGeometry(0.011, 6, 5), basic("#fffbe9"), [ex - 0.012, 0.062, 0.198]);
    }
    for (const cx of [-0.125, 0.128]) {
      addMesh(head, new THREE.SphereGeometry(0.03, 8, 6), std("#ffcf8a", { emissive: "#ffb258", emissiveIntensity: 0.2 }), [cx, -0.02, 0.15], [0, 0, 0], [1.0, 0.7, 0.35]);
    }
    plantHeads.push({ head, baseY: 0.57, phase: spec.phase });
  }
  const mPea = std("#dfff8f", { emissive: leaf, emissiveIntensity: 1.0, roughness: 0.24, metalness: 0.08 });
  const projectiles = [];
  for (let laneIndex = 0; laneIndex < 3; laneIndex++) {
    const laneZ = tileLanes[laneIndex];
    for (let j = 0; j < 2; j++) {
      const bead = addMesh(projectileGroup, new THREE.SphereGeometry(0.054, 12, 10), mPea, [0, 0, 0]);
      const halo = K.sprite(projectileGroup, leaf, 0.4, 0.55, [0, 0, 0]);
      projectiles.push({ bead, halo, laneZ, offset: j * 0.5 + laneIndex * 0.13 });
    }
  }

  /* ----- Wall-nuts ----- */
  const wallnuts = K.anchor("wallnuts", [0.1, tileTop, 0]);
  const wallnutEntries = [];
  const nutSpecs = [
    { pos: [0.08, 0, 1.0], s: 1.0, rot: -0.26, phase: 0.2 },
    { pos: [0.01, 0, -1.0], s: 0.92, rot: 0.3, phase: 1.8 },
    { pos: [0.34, 0, -0.02], s: 0.79, rot: -0.08, phase: 2.9 },
  ];
  for (const spec of nutSpecs) {
    const g = new THREE.Group();
    g.position.set(spec.pos[0], 0, spec.pos[2]);
    g.rotation.y = spec.rot;
    g.scale.setScalar(spec.s);
    wallnuts.add(g);
    addMesh(g, new THREE.CircleGeometry(0.26, 18), glassMat("#0a1a10", 0.26), [0, 0.012, 0.02], [-Math.PI / 2, 0, 0]);
    addMesh(g, new THREE.IcosahedronGeometry(0.27, 2), mWalnut, [0, 0.3, 0], [0.02, 0.3, 0], [1.0, 1.13, 0.94]);
    addMesh(g, new THREE.TorusGeometry(0.281, 0.014, 5, 28, Math.PI * 1.05), mWalnutDark, [0.005, 0.3, 0.005], [1.25, 0.35, 0.12]);
    addMesh(g, new THREE.TorusGeometry(0.28, 0.012, 5, 26, Math.PI * 0.86), mWalnutDark, [0, 0.3, 0], [-0.92, 1.05, 0.5]);
    addMesh(g, new THREE.TorusGeometry(0.27, 0.011, 5, 24, Math.PI * 0.7), mWalnutDark, [0, 0.3, 0], [0.35, 0.25, 1.3]);
    // little knobby ridges on top / side
    addMesh(g, new THREE.SphereGeometry(0.06, 9, 7), mWalnutLight, [0.13, 0.58, 0.06], [0, 0, 0], [1.2, 0.7, 1]);
    addMesh(g, new THREE.SphereGeometry(0.045, 8, 6), mWalnutLight, [-0.17, 0.52, 0.04]);
    addMesh(g, new THREE.SphereGeometry(0.04, 8, 6), mWalnutLight, [0.09, 0.43, 0.21]);
    // sprout at the top
    addCyl(g, 0.009, 0.018, 0.16, mLeafDeep, [0.04, 0.72, 0], [0, 0, -0.3], 6);
    addMesh(g, new THREE.SphereGeometry(0.085, 10, 7), mLeaf, [0.13, 0.79, 0], [0.1, 0.3, 0.85], [1.35, 0.3, 0.68]);
    addMesh(g, new THREE.SphereGeometry(0.07, 9, 7), mLeafLight, [-0.03, 0.81, 0.02], [0, 0, -0.55], [1.25, 0.3, 0.66]);
    // warm little face
    for (const ex of [-0.078, 0.072]) {
      addMesh(g, new THREE.SphereGeometry(0.034, 10, 8), std("#2a1b11", { emissive: "#160d07", emissiveIntensity: 0.2 }), [ex, 0.39, 0.245], [0, 0, ex * 3.0], [0.92, 1.2, 0.52]);
      addMesh(g, new THREE.SphereGeometry(0.011, 6, 5), basic("#fff4d6"), [ex - 0.011, 0.4, 0.27]);
      addBox(g, [0.075, 0.016, 0.025], mWalnutDark, [ex, 0.462, 0.238], [0, 0, ex * 4.2]);
    }
    for (const cx of [-0.16, 0.155]) {
      addMesh(g, new THREE.SphereGeometry(0.038, 8, 6), mWalnutLight, [cx, 0.31, 0.215], [0, 0, 0], [1.1, 0.6, 0.35]);
    }
    addMesh(g, new THREE.TorusGeometry(0.034, 0.011, 5, 12, Math.PI), mWalnutDark, [0, 0.295, 0.268], [0, 0, Math.PI]);
    wallnutEntries.push({ group: g, phase: spec.phase, baseY: 0 });
  }

  /* ----- Frontline beacon fence ----- */
  const frontline = K.anchor("frontline", [0.98, tileTop, 0]);
  const mFrontGlow = addMat(gold, 0.8);
  addBox(frontline, [0.07, 0.012, 2.74], glassMat(gold, 0.18), [0, 0.018, 0]);
  for (let i = 0; i < 12; i++) {
    const z = -1.32 + i * 0.24;
    addBox(frontline, [0.065, 0.026, 0.15], mFrontGlow, [0, 0.045, z]);
    if (i % 2 === 0) addMesh(frontline, new THREE.OctahedronGeometry(0.033, 0), basic("#fff0b6"), [0, 0.058, z + 0.11], [0, 0.3, 0], [0.8, 0.7, 0.8]);
  }
  const frontPosts = [];
  for (const [z, col] of [[-1.0, leaf], [0.0, gold], [1.0, leaf]]) {
    const g = new THREE.Group();
    g.position.set(0, 0, z);
    frontline.add(g);
    addCyl(g, 0.075, 0.1, 0.06, mWood, [0, 0.03, 0], [0, 0, 0], 10);
    addCyl(g, 0.024, 0.04, 0.43, mWood, [0, 0.26, 0], [0, 0, 0], 8);
    addMesh(g, new THREE.TorusGeometry(0.07, 0.012, 6, 20), addMat(col, 0.85), [0, 0.4, 0], [Math.PI / 2, 0, 0]);
    const gem = addMesh(g, new THREE.OctahedronGeometry(0.073, 0), basic(col, { opacity: 0.95, transparent: true }), [0, 0.51, 0], [0, 0.3, 0], [0.85, 1.35, 0.85]);
    const halo = K.sprite(g, col, 0.62, 0.5, [0, 0.51, 0]);
    frontPosts.push({ gem, halo, base: 0.5, phase: z * 1.2 + 0.4 });
  }

  /* ----- Zombies ----- */
  const zombies = K.anchor("zombies", [1.52, tileTop, 0]);
  const zombieSpecs = [
    { pos: [-0.24, 0, 0.93], s: 0.95, rot: 0.28, phase: 0.2, shirt: "#705d82", accent: "#ffb066" },
    { pos: [0.16, 0, 0.02], s: 1.04, rot: 0.2, phase: 1.5, shirt: "#5d6f7b", accent: "#ffd166" },
    { pos: [-0.11, 0, -0.95], s: 0.9, rot: 0.34, phase: 2.7, shirt: "#6c6376", accent: "#ffb066" },
    { pos: [0.36, 0, 1.03], s: 0.83, rot: 0.18, phase: 3.4, shirt: "#61757d", accent: "#ffd166" },
  ];
  const zombieEntries = [];
  const mSkin = std("#a9c8a1", { emissive: "#3f6248", emissiveIntensity: 0.22, roughness: 0.66, metalness: 0.02 });
  const mSkinShade = std("#7fa58a", { emissive: "#2f4b3a", emissiveIntensity: 0.2, roughness: 0.7, metalness: 0.02 });
  const mPants = std("#2b2b3d", { emissive: "#11111d", emissiveIntensity: 0.32, roughness: 0.74, metalness: 0.06 });
  const mShoe = std("#1c1a26", { emissive: "#09090f", emissiveIntensity: 0.3, roughness: 0.7 });
  const mEye = std("#18241d", { emissive: "#0c130f", emissiveIntensity: 0.2, roughness: 0.4 });
  const mPupil = basic("#ffc857", { opacity: 0.96, transparent: false });
  const mTooth = std("#f1e4bf", { emissive: "#8e815e", emissiveIntensity: 0.18, roughness: 0.6 });
  const mHair = std("#3a344a", { emissive: "#16131f", emissiveIntensity: 0.2, roughness: 0.8 });

  function makeZombie(spec) {
    const g = new THREE.Group();
    g.position.set(spec.pos[0], 0, spec.pos[2]);
    g.scale.setScalar(spec.s);
    g.rotation.y = spec.rot;
    zombies.add(g);
    const inner = new THREE.Group();
    g.add(inner);
    addMesh(inner, new THREE.CircleGeometry(0.25, 18), glassMat("#07140e", 0.32), [0.02, 0.012, 0], [-Math.PI / 2, 0, 0]);
    // legs, slightly staggered
    addMesh(inner, new THREE.CapsuleGeometry(0.058, 0.19, 5, 10), mPants, [-0.03, 0.18, 0.085], [0, 0, 0.06]);
    addMesh(inner, new THREE.CapsuleGeometry(0.058, 0.19, 5, 10), mPants, [0.055, 0.18, -0.085], [0, 0, -0.12]);
    addBox(inner, [0.18, 0.075, 0.115], mShoe, [-0.085, 0.05, 0.085]);
    addBox(inner, [0.18, 0.075, 0.115], mShoe, [0.015, 0.05, -0.085]);
    // torso capsule + collar and tattered hem
    const mShirt = std(spec.shirt, { emissive: spec.shirt, emissiveIntensity: 0.2, roughness: 0.72, metalness: 0.04 });
    addMesh(inner, new THREE.CapsuleGeometry(0.152, 0.25, 6, 14), mShirt, [0, 0.45, 0], [0.02, 0, 0.04]);
    addMesh(inner, new THREE.TorusGeometry(0.124, 0.026, 6, 20), mPants, [0, 0.687, 0], [Math.PI / 2, 0, 0.03], [1, 1, 0.86]);
    for (const [hx, hz] of [[-0.045, 0.11], [0.02, -0.105], [0.06, 0.06]]) {
      addMesh(inner, new THREE.ConeGeometry(0.07, 0.15, 4), mShirt, [hx + 0.06, 0.26, hz], [Math.PI, 0.4, 0.15]);
    }
    // arms reaching forward
    for (const side of [-1, 1]) {
      addMesh(inner, new THREE.CapsuleGeometry(0.052, 0.28, 5, 9), mShirt, [-0.24, 0.555, side * 0.165], [0, 0, 1.22]);
      addMesh(inner, new THREE.SphereGeometry(0.06, 10, 8), mSkinShade, [-0.425, 0.585, side * 0.16], [0, 0, 0], [1, 0.9, 0.95]);
    }
    // little satchel on the back and a torn sash
    addBox(inner, [0.15, 0.18, 0.12], std(spec.accent, { emissive: "#5c3413", emissiveIntensity: 0.2, roughness: 0.68 }), [0.17, 0.47, 0.01], [0, 0, 0.08]);
    addBox(inner, [0.045, 0.3, 0.018], std(shade(spec.accent, -0.2), { roughness: 0.7 }), [0.155, 0.46, 0.075], [0, 0, 0.68]);
    addBox(inner, [0.035, 0.15, 0.03], std(spec.accent, { emissive: spec.accent, emissiveIntensity: 0.2, roughness: 0.62 }), [-0.145, 0.51, 0.045], [0, 0, 0.35]);
    // head
    const head = new THREE.Group();
    head.position.set(-0.055, 0.83, 0.01);
    head.rotation.y = 0.33;
    head.rotation.z = -0.07;
    inner.add(head);
    addCyl(head, 0.06, 0.075, 0.1, mSkinShade, [0.04, -0.14, 0], [0, 0, 0], 10);
    addMesh(head, new THREE.SphereGeometry(0.17, 18, 14), mSkin, [0, 0, 0], [0, 0, 0], [1.02, 0.97, 1.0]);
    // ears
    for (const side of [-1, 1]) {
      addMesh(head, new THREE.SphereGeometry(0.045, 9, 7), mSkinShade, [0.08, -0.005, side * 0.165], [0, 0, 0], [0.75, 1, 0.55]);
    }
    // eyes, pupils, brows
    for (const ez of [-0.064, 0.066]) {
      addMesh(head, new THREE.SphereGeometry(0.04, 10, 8), mEye, [-0.148, 0.028, ez], [0, 0, 0], [0.55, 1.05, 0.95]);
      addMesh(head, new THREE.SphereGeometry(0.017, 7, 6), mPupil, [-0.176, 0.03, ez + (ez > 0 ? 0.008 : -0.008)]);
      addBox(head, [0.022, 0.018, 0.085], mHair, [-0.153, 0.084, ez], [0, 0, 0.22 * (ez > 0 ? -1 : 1)]);
    }
    // lopsided jaw / mouth with two little teeth
    addBox(head, [0.028, 0.037, 0.095], mEye, [-0.163, -0.068, 0.005]);
    addBox(head, [0.03, 0.026, 0.022], mTooth, [-0.172, -0.048, 0.028]);
    addBox(head, [0.03, 0.022, 0.02], mTooth, [-0.172, -0.051, -0.024]);
    // messy hair tufts
    for (const [hx, hz, hrot] of [[-0.02, 0.04, 0.35], [0.045, -0.025, -0.25], [0.065, 0.075, 0.55]]) {
      addMesh(head, new THREE.ConeGeometry(0.045, 0.15, 5), mHair, [hx + 0.02, 0.165, hz], [hz * 2.2, 0, hrot]);
    }
    addMesh(head, new THREE.SphereGeometry(0.035, 8, 6), std(spec.accent, { roughness: 0.5 }), [0.075, 0.125, 0.04], [0, 0, 0], [1.4, 0.5, 0.8]);
    return { group: g, inner, head, baseX: spec.pos[0], baseZ: spec.pos[2], phase: spec.phase, rot: spec.rot };
  }
  for (const spec of zombieSpecs) zombieEntries.push(makeZombie(spec));

  /* ----- Ambient little sun sparks ----- */
  const rnd = seeded(9021);
  const sparkCoords = [];
  for (let i = 0; i < 24; i++) {
    sparkCoords.push((rnd() - 0.5) * 4.0, 0.05 + rnd() * 1.15, (rnd() - 0.5) * 2.6);
  }
  const sparks = K.points(K.group, sparkCoords, gold, 0.055, 0.55);

  /* ----- Animation ----- */
  const animate = (time) => {
    sunFloat.position.y = Math.sin(time * 0.95) * 0.055;
    sunFloat.position.x = Math.sin(time * 0.44) * 0.035;
    sunFloat.rotation.z = Math.sin(time * 0.52) * 0.07;
    petals.rotation.z = time * 0.1;
    petals2.rotation.z = -time * 0.16;
    for (const m of sunMotes) {
      const a = time * 0.38 + m.phase;
      m.bead.position.set(Math.cos(a) * m.radius, m.y + Math.sin(a * 1.7) * 0.06, Math.sin(a) * m.radius * 0.72);
      if (m.halo) m.halo.position.copy(m.bead.position);
    }
    for (const p of plantHeads) {
      p.head.position.y = p.baseY + Math.sin(time * 1.55 + p.phase) * 0.024;
      p.head.position.x = -Math.max(0, Math.sin(time * 2.1 + p.phase)) * 0.03 + 0.015;
      p.head.rotation.z = Math.sin(time * 1.15 + p.phase) * 0.045;
    }
    for (const p of projectiles) {
      const u = (time * 0.34 + p.offset) % 1;
      const x = 0.58 + u * 2.9;
      const y = 0.69 + Math.sin(u * Math.PI) * 0.075;
      const fade = Math.min(1, u / 0.08, (1 - u) / 0.1);
      p.bead.position.set(x, y, p.laneZ);
      p.bead.scale.setScalar(Math.max(0.001, fade));
      p.bead.visible = fade > 0.02;
      if (p.halo) {
        p.halo.position.set(x, y, p.laneZ);
        p.halo.scale.setScalar(Math.max(0.001, fade * 0.95));
        p.halo.material.opacity = 0.55 * fade;
        p.halo.visible = fade > 0.02;
      }
    }
    for (const n of wallnutEntries) {
      n.group.position.y = Math.sin(time * 1.75 + n.phase) * 0.012;
      n.group.rotation.z = Math.sin(time * 1.1 + n.phase) * 0.03;
    }
    for (const z of zombieEntries) {
      const lurch = 0.5 - 0.5 * Math.cos(time * 1.05 + z.phase);
      z.group.position.x = z.baseX - lurch * 0.075 + Math.sin(time * 2.1 + z.phase) * 0.012;
      z.group.position.z = z.baseZ + Math.sin(time * 0.9 + z.phase) * 0.022;
      z.group.position.y = 0.012 + Math.abs(Math.sin(time * 2.1 + z.phase)) * 0.022;
      z.group.rotation.z = Math.sin(time * 1.05 + z.phase) * 0.04;
      z.group.rotation.y = z.rot + Math.sin(time * 0.82 + z.phase) * 0.045;
      z.head.rotation.x = Math.sin(time * 1.45 + z.phase) * 0.075;
      z.head.rotation.z = -0.07 + Math.sin(time * 1.15 + z.phase) * 0.045;
      z.inner.rotation.z = Math.sin(time * 1.05 + z.phase + 0.8) * 0.025;
    }
    for (const p of frontPosts) {
      const k = 0.5 + 0.5 * Math.sin(time * 2.0 + p.phase);
      p.gem.rotation.y = time * 0.7 + p.phase;
      p.gem.position.y = 0.51 + Math.sin(time * 1.6 + p.phase) * 0.025;
      if (p.halo) {
        p.halo.position.y = p.gem.position.y;
        p.halo.material.opacity = p.base * (0.7 + 0.3 * k);
      }
    }
    for (const l of lanterns) {
      if (l.halo) l.halo.material.opacity = l.base * (0.78 + 0.22 * Math.sin(time * 1.35 + l.phase));
    }
    sparks.rotation.y = time * 0.032;
  };

  return finishScene(K, animate);
}

/* ------------------------------------------------------------------ */
/*  04 · 我的世界 / 红石信号开关                                         */
/* ------------------------------------------------------------------ */

function buildMinecraft(ctx) {
  const K = new Kit(ctx, {
    id: "minecraft",
    accent: "#ff6652",
    accent2: "#ffd166",
    offsetY: 0.45,
    radius: 2.85,
  });
  const red = colorOf("#ff4b36");
  const amber = colorOf("#ffc857");
  const top = -0.22;
  const rand = seeded(1207);
  const mGrassTop = std("#70bd56", { emissive: "#244e1e", emissiveIntensity: 0.32, roughness: 0.84, metalness: 0.02 });
  const mDirt = std("#7b5639", { emissive: "#352116", emissiveIntensity: 0.28, roughness: 0.9, metalness: 0.02 });
  const mStone = std("#7c8b93", { emissive: "#28353d", emissiveIntensity: 0.28, roughness: 0.78, metalness: 0.08 });
  const mStoneDark = std("#586871", { emissive: "#1b262d", emissiveIntensity: 0.28, roughness: 0.8, metalness: 0.08 });
  const mMoss = std("#68865a", { emissive: "#22371c", emissiveIntensity: 0.28, roughness: 0.86, metalness: 0.02 });
  const mDeep = std("#39454e", { emissive: "#121920", emissiveIntensity: 0.32, roughness: 0.86, metalness: 0.12 });
  const mDeep2 = std("#46535a", { emissive: "#162027", emissiveIntensity: 0.3, roughness: 0.86, metalness: 0.12 });
  const mWood = std("#7a4d2c", { emissive: "#38200f", emissiveIntensity: 0.26, roughness: 0.74, metalness: 0.06 });
  const mIron = std("#3c4a52", { emissive: "#131c22", emissiveIntensity: 0.28, roughness: 0.42, metalness: 0.36 });
  const mGold = std("#e7b94e", { emissive: "#b27a18", emissiveIntensity: 0.35, roughness: 0.34, metalness: 0.4 });
  const mQuartz = std("#e8e2d2", { emissive: "#6c6659", emissiveIntensity: 0.2, roughness: 0.55, metalness: 0.06 });
  const mDark = std("#30262b", { emissive: "#120d10", emissiveIntensity: 0.28, roughness: 0.7, metalness: 0.16 });
  const mGlassOff = std("#6c4a2b", { emissive: "#5c2d11", emissiveIntensity: 0.22, roughness: 0.38, metalness: 0.18 });
  const mTorchHot = std("#6a2820", { emissive: "#3e120d", emissiveIntensity: 0.25, roughness: 0.45, metalness: 0.12 });
  const mRepeaterHot = std("#6a2820", { emissive: "#3e120d", emissiveIntensity: 0.25, roughness: 0.45, metalness: 0.12 });
  const mDust = std("#6e2a28", { emissive: "#39100e", emissiveIntensity: 0.24, roughness: 0.64, metalness: 0.08 });
  const mLeverKnob = std("#b84838", { emissive: "#6b2115", emissiveIntensity: 0.25, roughness: 0.46, metalness: 0.18 });
  const mDustGlow = addMat(red, 0.85);
  const mFlame = basic("#ffb42e", { opacity: 1, transparent: false });
  const mPulse = basic("#ffe1a1", { opacity: 1, transparent: false });
  const mCore = addMat("#ffd97d", 0.62);

  /* ----- Floating block island ----- */
  const terrain = new THREE.Group();
  terrain.name = "minecraft:terrain";
  K.group.add(terrain);
  const cols = [-1.86, -1.24, -0.62, 0, 0.62, 1.24, 1.86];
  const rows = [-0.96, -0.33, 0.3, 0.93];
  for (let c = 0; c < cols.length; c++) {
    for (let r = 0; r < rows.length; r++) {
      const edge = c === 0 || c === cols.length - 1 || r === 0 || r === rows.length - 1;
      const useGrass = edge && !(r === 1 || r === 2);
      let mats;
      if (useGrass) mats = [mDirt, mDirt, mGrassTop, mDirt, mDirt, mDirt];
      else if (edge && rand() > 0.55) mats = [mMoss, mStoneDark, mGrassTop, mDirt, mStoneDark, mStoneDark];
      else if (rand() > 0.72) mats = [mStoneDark, mStoneDark, mStoneDark, mStoneDark, mStoneDark, mStoneDark];
      else mats = mStone;
      addMesh(terrain, new THREE.BoxGeometry(0.615, 0.62, 0.615), mats, [cols[c], -0.53, rows[r]]);
      // pixel grass blades along the rim
      if (useGrass && rand() > 0.45) {
        addBox(terrain, [0.07, 0.09, 0.07], mGrassTop, [cols[c] + (rand() - 0.5) * 0.36, -0.17, rows[r] + (rand() - 0.5) * 0.36]);
      }
    }
  }
  for (let c = 1; c < 6; c++) {
    for (let r = 0; r < 4; r++) {
      const mats = rand() > 0.5 ? [mDirt, mDirt, mDirt, mDirt, mDirt, mDirt] : (rand() > 0.5 ? mStoneDark : mDeep2);
      addMesh(terrain, new THREE.BoxGeometry(0.615, 0.62, 0.615), mats, [cols[c], -1.15, rows[r]]);
    }
  }
  for (let c = 2; c < 5; c++) {
    for (let r = 1; r < 3; r++) {
      addMesh(terrain, new THREE.BoxGeometry(0.615, 0.62, 0.615), rand() > 0.5 ? mDeep : mDeep2, [cols[c], -1.77, rows[r]]);
    }
  }
  // mossy / grassy protrusions on the outer skirt
  addMesh(terrain, new THREE.BoxGeometry(0.5, 0.42, 0.5), [mDirt, mDirt, mGrassTop, mDirt, mDirt, mDirt], [-2.12, -0.66, 0.68]);
  addMesh(terrain, new THREE.BoxGeometry(0.46, 0.4, 0.46), [mDirt, mDirt, mGrassTop, mDirt, mDirt, mDirt], [2.08, -0.7, -0.56]);
  addMesh(terrain, new THREE.BoxGeometry(0.48, 0.4, 0.48), mStone, [2.08, -0.56, 0.82]);

  // little cube flowers and a redstone crystal in the corners
  for (const [fx, fz, cap] of [[-1.48, 0.84, mDust], [-0.82, -0.82, amber], [1.86, -0.78, mDust], [2.0, 0.72, amber]]) {
    addBox(terrain, [0.035, 0.16, 0.035], mGrassTop, [fx, -0.14, fz]);
    addBox(terrain, [0.1, 0.07, 0.1], std(cap, { emissive: cap, emissiveIntensity: 0.35, roughness: 0.6 }), [fx, -0.05, fz]);
  }
  // tiny signpost crafted from cubes (no text)
  addBox(terrain, [0.08, 0.42, 0.08], mWood, [-2.02, -0.02, -0.72]);
  addBox(terrain, [0.34, 0.22, 0.07], mWood, [-2.02, 0.2, -0.72]);
  addBox(terrain, [0.24, 0.035, 0.02], mQuartz, [-2.02, 0.24, -0.68]);
  addBox(terrain, [0.16, 0.035, 0.02], mQuartz, [-2.02, 0.16, -0.68]);

  /* ----- Input lever ----- */
  const inputRoot = new THREE.Group();
  inputRoot.position.set(-1.58, top, 0.06);
  K.group.add(inputRoot);
  addBox(inputRoot, [0.52, 0.09, 0.48], mStoneDark, [0, 0.045, 0]);
  addBox(inputRoot, [0.46, 0.035, 0.42], mStone, [0, 0.104, 0]);
  addBox(inputRoot, [0.3, 0.025, 0.03], mGold, [0, 0.125, 0.19]);
  addBox(inputRoot, [0.36, 0.035, 0.1], mIron, [0, 0.13, -0.03]);
  const lever = new THREE.Group();
  lever.position.set(0, 0.15, -0.03);
  inputRoot.add(lever);
  addBox(lever, [0.055, 0.34, 0.055], mWood, [0, 0.17, 0]);
  addBox(lever, [0.12, 0.12, 0.12], mLeverKnob, [0, 0.36, 0]);
  addBox(lever, [0.13, 0.028, 0.13], mGold, [0, 0.42, 0]);
  const leverGlow = K.sprite(inputRoot, red, 0.58, 0.16, [0, 0.52, 0]);
  addBox(inputRoot, [0.12, 0.06, 0.04], mDark, [0, 0.075, 0.25]);
  for (let i = 0; i < 3; i++) addBox(inputRoot, [0.022, 0.022, 0.02], i === 0 ? mDustGlow : mGold, [-0.06 + i * 0.06, 0.075, 0.274]);

  /* ----- Redstone dust (dim layer + lit layer + pulses) ----- */
  const dustAnchor = K.spaceAnchor("dust", [0.3, top + 0.02, 0.06]);
  const dustDim = new THREE.Group();
  dustDim.name = "dust:dim";
  dustAnchor.add(dustDim);
  const dustLit = new THREE.Group();
  dustLit.name = "dust:lit";
  dustAnchor.add(dustLit);
  const pulseGroup = new THREE.Group();
  pulseGroup.name = "dust:pulses";
  dustAnchor.add(pulseGroup);
  const mTrough = std("#2b343c", { emissive: "#11191e", emissiveIntensity: 0.3, roughness: 0.72, metalness: 0.16 });
  const dustY = top + 0.035;
  const addDustSegment = (x0, z0, x1, z1, count) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const nx = (x1 - x0) / len;
    const nz = (z1 - z0) / len;
    const midX = (x0 + x1) * 0.5;
    const midZ = (z0 + z1) * 0.5;
    addBox(dustDim, [len + 0.07, 0.022, 0.145], mTrough, [midX, top + 0.022, midZ], [0, -Math.atan2(nz, nx), 0]);
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0.5 : i / (count - 1);
      const px = x0 + (x1 - x0) * t;
      const pz = z0 + (z1 - z0) * t;
      addBox(dustDim, [0.105, 0.032, 0.092], mDust, [px, dustY, pz], [0, -Math.atan2(nz, nx), 0]);
      addBox(dustLit, [0.088, 0.036, 0.078], mDustGlow, [px, dustY + 0.012, pz], [0, -Math.atan2(nz, nx), 0]);
    }
  };
  addDustSegment(-1.3, 0.06, -0.84, 0.06, 4);
  addDustSegment(-0.2, 0.06, 1.06, 0.06, 8);
  addDustSegment(0.3, 0.06, 0.3, -0.34, 3);
  // a couple of extra dust flecks near the junction
  for (const [fx, fz] of [[-0.72, 0.2], [0.56, -0.08], [0.92, 0.19], [-1.02, -0.06]]) {
    addBox(dustDim, [0.075, 0.028, 0.075], mDust, [fx, dustY, fz], [0, 0.4, 0]);
    addBox(dustLit, [0.06, 0.03, 0.06], mDustGlow, [fx, dustY + 0.012, fz], [0, 0.4, 0]);
  }

  /* ----- Repeater ----- */
  const repeater = K.anchor("repeater", [-0.52, top, 0.06]);
  addBox(repeater, [0.64, 0.075, 0.54], mStoneDark, [0, 0.04, 0]);
  addBox(repeater, [0.58, 0.042, 0.48], mStone, [0, 0.1, 0]);
  addBox(repeater, [0.46, 0.02, 0.14], mTrough, [0, 0.13, 0]);
  addBox(repeater, [0.46, 0.022, 0.075], mDust, [0, 0.143, 0]);
  addBox(repeater, [0.06, 0.035, 0.57], mQuartz, [-0.295, 0.065, 0]);
  const repeaterHeads = [];
  for (const sx of [-1, 1]) {
    addBox(repeater, [0.05, 0.15, 0.05], mWood, [sx * 0.15, 0.21, 0]);
    const head = addMesh(repeater, new THREE.BoxGeometry(0.085, 0.085, 0.085), mRepeaterHot, [sx * 0.15, 0.3, 0], [0, 0.2, 0]);
    repeaterHeads.push(head);
  }
  addBox(repeater, [0.16, 0.022, 0.08], mDust, [0.29, 0.09, 0.1]);
  addBox(repeater, [0.16, 0.022, 0.08], mDust, [0.29, 0.09, -0.1]);

  /* ----- Redstone torch ----- */
  const torch = K.anchor("torch", [0.34, top, -0.62]);
  addBox(torch, [0.31, 0.3, 0.31], mStoneDark, [0, 0.15, 0]);
  addBox(torch, [0.33, 0.035, 0.33], mStone, [0, 0.302, 0]);
  addBox(torch, [0.06, 0.35, 0.06], mWood, [0, 0.48, 0], [0, 0.3, 0]);
  addBox(torch, [0.12, 0.09, 0.12], mGold, [0, 0.66, 0], [0, 0.3, 0]);
  addBox(torch, [0.14, 0.13, 0.14], mTorchHot, [0, 0.755, 0], [0, 0.3, 0]);
  const flameGroup = new THREE.Group();
  flameGroup.name = "torch:flame";
  torch.add(flameGroup);
  addBox(flameGroup, [0.095, 0.13, 0.095], mFlame, [0, 0.88, 0], [0, 0.4, 0.12]);
  addBox(flameGroup, [0.055, 0.085, 0.055], mFlame, [0.04, 0.99, -0.01], [0, 0.2, -0.3]);
  addBox(flameGroup, [0.045, 0.07, 0.045], mRepeaterHot, [-0.055, 0.92, 0.036], [0.2, 0.3, 0.25]);
  const torchHalo = K.sprite(torch, red, 0.95, 0.5, [0, 0.82, 0.02]);
  const torchHalo2 = K.sprite(torch, amber, 0.55, 0.42, [0, 0.84, 0.03]);
  const torchEmbers = [];
  for (let i = 0; i < 3; i++) {
    const b = addBox(torch, [0.035, 0.035, 0.035], i === 0 ? mFlame : mDustGlow, [0, 0, 0]);
    torchEmbers.push({ mesh: b, phase: i * 0.34 });
  }

  /* ----- Redstone lamp ----- */
  const lamp = K.anchor("lamp", [1.42, top, 0.06]);
  addBox(lamp, [0.68, 0.075, 0.6], mStoneDark, [0, 0.038, 0]);
  addBox(lamp, [0.63, 0.05, 0.56], mStone, [0, 0.095, 0]);
  const lampBody = addMesh(lamp, new THREE.BoxGeometry(0.56, 0.56, 0.56), mGlassOff, [0, 0.39, 0]);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addBox(lamp, [0.064, 0.59, 0.064], mDark, [sx * 0.274, 0.39, sz * 0.274]);
    }
  }
  addBox(lamp, [0.64, 0.06, 0.64], mDark, [0, 0.69, 0]);
  addBox(lamp, [0.6, 0.028, 0.6], mGold, [0, 0.724, 0]);
  addBox(lamp, [0.62, 0.04, 0.62], mIron, [0, 0.1, 0]);
  // lattice strips on the front and side
  for (const sz of [1, -1]) {
    addBox(lamp, [0.045, 0.46, 0.02], mDark, [0, 0.39, sz * 0.286]);
    addBox(lamp, [0.46, 0.045, 0.02], mDark, [0, 0.39, sz * 0.286]);
  }
  for (const sx of [1, -1]) {
    addBox(lamp, [0.02, 0.46, 0.045], mDark, [sx * 0.286, 0.39, 0]);
    addBox(lamp, [0.02, 0.045, 0.46], mDark, [sx * 0.286, 0.39, 0]);
  }
  const lampCore = addMesh(lamp, new THREE.BoxGeometry(0.44, 0.44, 0.44), mCore, [0, 0.39, 0]);
  const lampHalo = K.sprite(lamp, amber, 2.0, 0.0, [0, 0.39, 0.08]);
  const lampHalo2 = K.sprite(lamp, "#fff5cc", 0.95, 0.0, [0, 0.39, 0.16]);
  const lampMotes = [];
  for (let i = 0; i < 5; i++) {
    const b = addBox(lamp, [0.04, 0.04, 0.04], i % 2 ? mFlame : mGold, [0, 0, 0]);
    lampMotes.push({ mesh: b, phase: i * 1.27, radius: 0.46 + (i % 2) * 0.1 });
  }
  addBox(lamp, [0.07, 0.05, 0.03], mFlame, [0.24, 0.095, 0.3]);

  /* ----- Signal pulse cubes ----- */
  const mainPulses = [];
  for (let i = 0; i < 5; i++) {
    addBox(pulseGroup, [0.095, 0.095, 0.095], mPulse, [0, 0, 0], [0, 0.6, 0]);
    const b = pulseGroup.children[pulseGroup.children.length - 1];
    mainPulses.push({ mesh: b, offset: i / 5 });
  }
  const branchPulses = [];
  for (let i = 0; i < 2; i++) {
    addBox(pulseGroup, [0.075, 0.075, 0.075], mPulse, [0, 0, 0], [0.4, 0.4, 0]);
    branchPulses.push({ mesh: pulseGroup.children[pulseGroup.children.length - 1], offset: i / 2 });
  }

  /* ----- State labels ----- */
  const labelInOff = K.label("INPUT  0", { position: [-1.58, top + 0.98, 0.22], width: 0.96, sub: "LEVER DOWN · NO POWER", accent: "#ff8a75", border: "rgba(255,138,117,0.48)" });
  const labelInOn = K.label("INPUT  1", { position: [-1.58, top + 0.98, 0.22], width: 0.96, sub: "LEVER UP · SIGNAL HIGH", accent: "#ffd166", border: "rgba(255,209,102,0.56)" });
  const labelOutOff = K.label("OUTPUT  OFF", { position: [1.42, top + 1.1, 0.22], width: 1.04, sub: "LAMP DARK", accent: "#ff8a75", border: "rgba(255,138,117,0.48)" });
  const labelOutOn = K.label("OUTPUT  ON", { position: [1.42, top + 1.1, 0.22], width: 1.04, sub: "LAMP LIT · SIGNAL HIGH", accent: "#ffd166", border: "rgba(255,209,102,0.56)" });
  for (const l of [labelInOff, labelInOn, labelOutOff, labelOutOn]) if (l) l.visible = false;
  // small indicator plates on the base, purely cubic
  addBox(K.group, [0.26, 0.035, 0.16], mDark, [-1.58, top + 0.02, 0.33]);
  addBox(K.group, [0.3, 0.035, 0.16], mDark, [1.42, top + 0.02, 0.36]);

  /* ----- Variant state ----- */
  let on = false;
  const applyState = () => {
    const live = on;
    lever.rotation.z = live ? 0.62 : -0.58;
    lever.position.y = 0.15;
    mLeverKnob.color.set(live ? "#ff8a6c" : "#b84838");
    mLeverKnob.emissive.set(live ? "#ff4f32" : "#6b2115");
    mLeverKnob.emissiveIntensity = live ? 0.9 : 0.25;
    mTorchHot.color.set(live ? "#ffd05a" : "#6a2820");
    mTorchHot.emissive.set(live ? "#ff7e1f" : "#3e120d");
    mTorchHot.emissiveIntensity = live ? 2.1 : 0.25;
    mRepeaterHot.color.set(live ? "#ffc24d" : "#6a2820");
    mRepeaterHot.emissive.set(live ? "#ff6b1a" : "#3e120d");
    mRepeaterHot.emissiveIntensity = live ? 1.9 : 0.25;
    mDust.color.set(live ? "#ff5b3c" : "#6e2a28");
    mDust.emissive.set(live ? "#ff321d" : "#39100e");
    mDust.emissiveIntensity = live ? 1.5 : 0.24;
    mDustGlow.opacity = live ? 0.9 : 0;
    mDustGlow.color.set(live ? "#ff7a45" : "#000000");
    mGlassOff.color.set(live ? "#ffe08a" : "#6c4a2b");
    mGlassOff.emissive.set(live ? "#ffb02e" : "#5c2d11");
    mGlassOff.emissiveIntensity = live ? 2.0 : 0.22;
    mGlassOff.roughness = live ? 0.25 : 0.38;
    mCore.opacity = live ? 0.5 : 0;
    if (lampHalo) {
      lampHalo.material.opacity = live ? 0.56 : 0;
      lampHalo.visible = live;
    }
    if (lampHalo2) {
      lampHalo2.material.opacity = live ? 0.48 : 0;
      lampHalo2.visible = live;
    }
    lampCore.visible = live;
    lampMotes.forEach((m) => { m.mesh.visible = live; });
    flameGroup.visible = live;
    if (torchHalo) torchHalo.visible = live;
    if (torchHalo2) torchHalo2.visible = live;
    torchEmbers.forEach((m) => { m.mesh.visible = live; });
    dustLit.visible = live;
    pulseGroup.visible = live;
    if (leverGlow) leverGlow.visible = live;
    if (leverGlow) leverGlow.material.opacity = live ? 0.55 : 0;
    if (labelInOff) labelInOff.visible = !live;
    if (labelInOn) labelInOn.visible = live;
    if (labelOutOff) labelOutOff.visible = !live;
    if (labelOutOn) labelOutOn.visible = live;
  };
  applyState();

  const animate = (time) => {
    if (on) {
      for (const p of mainPulses) {
        const u = (time * 0.78 + p.offset) % 1;
        p.mesh.position.set(-1.32 + u * 2.42, top + 0.17 + Math.sin(u * Math.PI) * 0.025, 0.06);
        p.mesh.rotation.y = time * 2 + p.offset * 6;
        const s = 0.75 + 0.35 * Math.sin(u * Math.PI);
        p.mesh.scale.set(s, s, s);
      }
      for (const p of branchPulses) {
        const u = (time * 0.7 + p.offset) % 1;
        p.mesh.position.set(0.3, top + 0.16, 0.06 - u * 0.4);
        p.mesh.rotation.y = time * 2.4;
        p.mesh.scale.setScalar(0.65 + 0.3 * Math.sin(u * Math.PI));
      }
      for (const e of torchEmbers) {
        const u = (time * 0.58 + e.phase) % 1;
        e.mesh.position.set(Math.sin(u * 5 + e.phase * 8) * 0.09, 0.86 + u * 0.46, Math.cos(u * 4 + e.phase * 5) * 0.06);
        e.mesh.scale.setScalar((1 - u) * 0.95 + 0.2);
        e.mesh.rotation.y = time * 2 + e.phase * 5;
      }
      for (const m of lampMotes) {
        const a = time * 0.65 + m.phase;
        m.mesh.position.set(Math.cos(a) * m.radius, 0.42 + Math.sin(a * 1.8) * 0.32, Math.sin(a) * m.radius * 0.75);
        m.mesh.rotation.y = time * 2.1 + m.phase;
      }
      const flick = 0.86 + 0.14 * Math.sin(time * 7.3) * Math.sin(time * 3.1);
      if (lampHalo) {
        lampHalo.material.opacity = 0.56 * flick;
        lampHalo.scale.setScalar(2.0 + Math.sin(time * 2.3) * 0.08);
      }
      if (lampHalo2) lampHalo2.material.opacity = 0.48 * flick;
      if (torchHalo) torchHalo.material.opacity = 0.48 + Math.sin(time * 6.2) * 0.08;
      if (torchHalo2) torchHalo2.material.opacity = 0.38 + Math.sin(time * 5.1 + 1) * 0.07;
    }
  };
  const handleVariant = (id) => {
    if (id === "on" || id === "1" || id === "true") on = true;
    else if (id === "off" || id === "0" || id === "false") on = false;
    else return false;
    applyState();
    return true;
  };
  return finishScene(K, animate, handleVariant);
}

/* ------------------------------------------------------------------ */
/*  05 · 王者峡谷 / 三路兵线沙盘                                         */
/* ------------------------------------------------------------------ */

function buildWzry(ctx) {
  const K = new Kit(ctx, {
    id: "wzry",
    accent: "#ff8a5e",
    accent2: "#2ed6c6",
    offsetY: 0.22,
    radius: 3.25,
  });
  const coral = K.accent;
  const teal = K.accent2;
  const amber = colorOf("#f2b35d");
  const cream = colorOf("#ffe2ad");
  const T = -0.52;

  const mPlinth = std("#1a1419", { emissive: "#0a0608", emissiveIntensity: 0.38, roughness: 0.72, metalness: 0.22 });
  const mRim = std("#aa6a3a", { emissive: "#6a3718", emissiveIntensity: 0.28, roughness: 0.48, metalness: 0.32 });
  const mTerrain = std("#6b432b", { emissive: "#33180c", emissiveIntensity: 0.42, roughness: 0.82, metalness: 0.06 });
  const mTerrainDeep = std("#493125", { emissive: "#24120c", emissiveIntensity: 0.38, roughness: 0.86, metalness: 0.05 });
  const mTerrainLight = std("#8e5b33", { emissive: "#4a2710", emissiveIntensity: 0.38, roughness: 0.8, metalness: 0.05 });
  const mSand = std("#e3ad67", { emissive: "#7e4d20", emissiveIntensity: 0.32, roughness: 0.72, metalness: 0.06 });
  const mStone = std("#9c7d5f", { emissive: "#3f2c1c", emissiveIntensity: 0.28, roughness: 0.62, metalness: 0.16 });
  const mStoneDark = std("#4c3b34", { emissive: "#1d1410", emissiveIntensity: 0.34, roughness: 0.68, metalness: 0.18 });
  const mGold = std("#ecc477", { emissive: "#a16b20", emissiveIntensity: 0.42, roughness: 0.34, metalness: 0.42 });
  const mCoral = std(coral, { emissive: coral, emissiveIntensity: 0.62, roughness: 0.34, metalness: 0.18 });
  const mTeal = std(teal, { emissive: teal, emissiveIntensity: 0.65, roughness: 0.32, metalness: 0.16 });
  const mCoralGlow = addMat(coral, 0.62);
  const mTealGlow = addMat(teal, 0.62);
  const mGoldGlow = addMat(amber, 0.56);
  const mGrass = std("#536b3c", { emissive: "#1e2c13", emissiveIntensity: 0.36, roughness: 0.86, metalness: 0.03 });
  const mGrassLight = std("#7a8d4c", { emissive: "#2c3818", emissiveIntensity: 0.32, roughness: 0.85, metalness: 0.03 });

  /* ----- Canyon board ----- */
  const board = new THREE.Group();
  board.name = "wzry:canyon-board";
  K.group.add(board);
  addRoundedSlab(board, 4.56, 4.56, 0.62, 0.16, -1.02, mPlinth, 0.04);
  addRoundedSlab(board, 4.62, 4.62, 0.62, 0.06, -0.9, mRim, 0.03);
  addRoundedSlab(board, 4.4, 4.4, 0.54, 0.2, T, mTerrain, 0.035);
  addMesh(board, new THREE.CircleGeometry(2.5, 48), addMat(coral, 0.055), [0, -1.25, 0], [-Math.PI / 2, 0, 0]);
  addFlatArc(board, 2.72, 0.02, addMat(coral, 0.25), [0, -1.24, 0], TAU * 0.8, 0.5, 6);
  addFlatArc(board, 2.88, 0.012, addMat(teal, 0.2), [0, -1.245, 0], TAU * 0.65, 2.2, 6);
  // engraved corner brackets and a compass inlay
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    addBox(board, [0.55, 0.035, 0.08], mGold, [sx * 1.96, T + 0.03, sz * 1.98], [0, sx * sz * 0.78, 0]);
    addBox(board, [0.08, 0.035, 0.55], mGold, [sx * 1.96, T + 0.03, sz * 1.98], [0, sx * sz * 0.78, 0]);
  }
  addFlatArc(board, 1.32, 0.016, addMat(amber, 0.22), [0, T + 0.022, 0], TAU, 0, 6);
  addFlatArc(board, 0.9, 0.022, addMat(amber, 0.2), [0, T + 0.024, 0], TAU, 0, 6);
  addMesh(board, new THREE.TorusGeometry(0.15, 0.02, 6, 24), mGold, [0, T + 0.03, 0], [Math.PI / 2, 0, 0]);
  addMesh(board, new THREE.OctahedronGeometry(0.08, 0), mGold, [0, T + 0.06, 0], [0, 0.5, 0]);

  /* ----- Lanes ----- */
  const laneDefs = [
    { name: "top", pts: [[-1.55, 0.95], [-1.93, 0.25], [-1.9, -0.85], [-1.35, -1.52], [-0.55, -1.78], [0.4, -1.76], [1.12, -1.48], [1.55, -0.95]] },
    { name: "mid", pts: [[-1.4, 0.8], [-0.72, 0.4], [0, 0], [0.72, -0.4], [1.4, -0.8]] },
    { name: "bottom", pts: [[-1.35, 1.42], [-0.55, 1.76], [0.42, 1.78], [1.15, 1.55], [1.72, 1.08], [1.84, 0.38], [1.74, -0.35], [1.55, -0.92]] },
  ];
  const lanesSpace = K.spaceAnchor("lanes", [-0.86, T + 0.04, 0.46]);
  for (const lane of laneDefs) {
    const ribbon = ribbonGeometry(lane.pts, 0.36, T + 0.028, { samples: 72 });
    addMesh(lanesSpace, ribbon.geometry, mSand);
    addMesh(lanesSpace, ribbonGeometry(lane.pts, 0.3, T + 0.034, { samples: 72 }).geometry, std("#edbd7c", { emissive: "#8d5926", emissiveIntensity: 0.22, roughness: 0.86 }));
    addMesh(lanesSpace, ribbonGeometry(lane.pts, 0.026, T + 0.043, { samples: 72, offset: 0.185 }).geometry, addMat(amber, 0.58));
    addMesh(lanesSpace, ribbonGeometry(lane.pts, 0.026, T + 0.043, { samples: 72, offset: -0.185 }).geometry, addMat(amber, 0.58));
    const curve = flatCurve(lane.pts);
    const count = lane.name === "mid" ? 12 : 22;
    for (let i = 1; i < count; i++) {
      if (i % 2 === 0) continue;
      const u = i / count;
      const p = curve.getPointAt(u);
      const tan = curve.getTangentAt(u);
      addBox(lanesSpace, [0.12, 0.014, 0.045], addMat(cream, 0.7), [p.x, T + 0.048, p.z], [0, -Math.atan2(tan.z, tan.x), 0]);
    }
  }

  /* ----- River ----- */
  const riverPts = [[-1.86, -1.16], [-1.28, -0.78], [-0.55, -0.28], [0.05, 0.04], [0.62, 0.4], [1.24, 0.86], [1.8, 1.2]];
  const riverSpace = K.spaceAnchor("river", [0.06, T + 0.05, 0.07]);
  const mWater = std("#0d9697", { emissive: "#0b8a8d", emissiveIntensity: 0.48, roughness: 0.22, metalness: 0.16, transparent: true, opacity: 0.92 });
  const riverRibbon = ribbonGeometry(riverPts, 0.65, T + 0.045, { samples: 86 });
  addMesh(riverSpace, riverRibbon.geometry, mWater);
  addMesh(riverSpace, ribbonGeometry(riverPts, 0.34, T + 0.052, { samples: 86 }).geometry, addMat("#6ff5e6", 0.26));
  addMesh(riverSpace, ribbonGeometry(riverPts, 0.045, T + 0.058, { samples: 86 }).geometry, addMat("#9ffff2", 0.42));
  addMesh(riverSpace, ribbonGeometry(riverPts, 0.034, T + 0.056, { samples: 86, offset: 0.325 }).geometry, addMat(teal, 0.62));
  addMesh(riverSpace, ribbonGeometry(riverPts, 0.034, T + 0.056, { samples: 86, offset: -0.325 }).geometry, addMat(teal, 0.62));
  const riverCurve = flatCurve(riverPts);
  const riverDrops = [];
  for (let i = 0; i < 8; i++) {
    const s = K.sprite(riverSpace, "#b8fff4", 0.28, 0.55, [0, 0, 0]);
    const b = addMesh(riverSpace, new THREE.OctahedronGeometry(0.036, 0), basic("#d8fff9", { opacity: 0.9, transparent: true }), [0, 0, 0]);
    riverDrops.push({ sprite: s, bead: b, offset: i / 8, speed: 0.045 + (i % 3) * 0.008 });
  }
  const ripples = [];
  for (const [u, r] of [[0.2, 0.16], [0.34, 0.22], [0.48, 0.15], [0.64, 0.2], [0.82, 0.14]]) {
    const p = riverCurve.getPointAt(u);
    const ring = addMesh(riverSpace, new THREE.TorusGeometry(r, 0.014, 5, 26), addMat("#b4fff5", 0.5), [p.x, T + 0.062, p.z], [Math.PI / 2, 0, 0]);
    ripples.push({ mesh: ring, phase: u * 9, base: r });
  }
  // stone bridge at the mid-lane crossing
  const bridge = new THREE.Group();
  bridge.position.set(0, T + 0.085, 0);
  bridge.rotation.y = 0.505;
  riverSpace.add(bridge);
  addBox(bridge, [0.92, 0.065, 0.52], mStone, [0, 0, 0]);
  addBox(bridge, [0.98, 0.035, 0.56], mStoneDark, [0, -0.025, 0]);
  for (const sz of [-1, 1]) {
    addBox(bridge, [0.94, 0.045, 0.055], mGold, [0, 0.075, sz * 0.24]);
    for (const sx of [-1, 1]) {
      addBox(bridge, [0.075, 0.17, 0.075], mStoneDark, [sx * 0.41, 0.11, sz * 0.24]);
      addMesh(bridge, new THREE.OctahedronGeometry(0.048, 0), mTeal, [sx * 0.41, 0.225, sz * 0.24]);
      K.sprite(bridge, teal, 0.38, 0.42, [sx * 0.41, 0.23, sz * 0.24]);
    }
  }

  /* ----- Terrain discs, rocks and brush ----- */
  const decor = new THREE.Group();
  decor.name = "wzry:wilds";
  K.group.add(decor);
  const discSpots = [[0.12, -1.18, 0.36, mGrass], [0.36, 1.22, 0.34, mGrass], [-1.5, -0.42, 0.26, mGrassLight], [1.36, 0.24, 0.28, mGrass], [-0.22, -1.2, 0.2, mGrassLight]];
  for (const [dx, dz, dr, dm] of discSpots) {
    addCyl(decor, dr * 0.94, dr, 0.075, mStoneDark, [dx, T + 0.01, dz], [0, 0, 0], 20);
    addCyl(decor, dr * 0.86, dr * 0.9, 0.06, dm, [dx, T + 0.065, dz], [0, 0, 0], 20);
    addFlatArc(decor, dr * 0.74, 0.018, addMat(amber, 0.35), [dx, T + 0.1, dz], TAU * 0.7, dx + dz, 6);
  }
  const treeSpots = [[0.06, -1.23, 0.9, mGrass], [0.42, 1.26, 0.82, mGrassLight], [1.38, 0.22, 0.74, mGrass], [-1.4, -0.48, 0.64, mGrassLight], [-0.38, -1.13, 0.58, mGrass]];
  for (const [tx, tz, ts, tm] of treeSpots) {
    const g = new THREE.Group();
    g.position.set(tx, T + 0.09, tz);
    g.scale.setScalar(ts);
    decor.add(g);
    addCyl(g, 0.035, 0.055, 0.28, mStoneDark, [0, 0.14, 0], [0, 0, 0], 7);
    addMesh(g, new THREE.ConeGeometry(0.2, 0.34, 7), tm, [0, 0.4, 0]);
    addMesh(g, new THREE.ConeGeometry(0.16, 0.3, 7), shadeColorMat(tm, 0.16), [0, 0.59, 0]);
    addMesh(g, new THREE.ConeGeometry(0.11, 0.24, 7), tm, [0, 0.74, 0]);
  }
  function shadeColorMat(material, amount) {
    return std(material.color.clone().lerp(WHITE, amount), { emissive: material.emissive.clone(), emissiveIntensity: 0.3, roughness: 0.84, flatShading: true });
  }
  for (const [rx, rz, rr] of [[-0.12, -1.25, 0.1], [0.25, 1.08, 0.12], [1.52, -0.1, 0.11], [-1.55, 0.02, 0.09], [1.2, 1.18, 0.08], [0.72, -1.35, 0.08]]) {
    addMesh(decor, new THREE.DodecahedronGeometry(rr, 0), mStoneDark, [rx, T + 0.08 + rr * 0.5, rz], [rx, rz, 0.3], [1.15, 0.8, 1]);
    addMesh(decor, new THREE.DodecahedronGeometry(rr * 0.6, 0), mStone, [rx + rr * 0.72, T + 0.06 + rr * 0.4, rz + 0.08], [0.2, 0.3, 1.1]);
  }
  // tiny warm flowers / brush flecks
  const rnd = seeded(5521);
  for (let i = 0; i < 16; i++) {
    const a = rnd() * TAU;
    const r = 1.45 + rnd() * 0.6;
    const px = Math.cos(a) * r;
    const pz = Math.sin(a) * r;
    addMesh(decor, new THREE.ConeGeometry(0.04, 0.11, 4), rnd() > 0.5 ? mGrassLight : mGrass, [px, T + 0.09, pz], [0, rnd() * 3, 0.2]);
    if (i % 3 === 0) addMesh(decor, new THREE.OctahedronGeometry(0.03, 0), mCoral, [px + 0.04, T + 0.15, pz]);
  }

  /* ----- Towers ----- */
  const towerDefs = [
    { x: -1.93, z: 0.25, team: 0 }, { x: -0.8, z: 0.44, team: 0 }, { x: -0.56, z: 1.77, team: 0 },
    { x: -1.34, z: -1.52, team: 1 }, { x: 0.8, z: -0.44, team: 1 }, { x: 1.76, z: 1.02, team: 1 },
  ];
  const towersSpace = K.spaceAnchor("towers", [-0.345, T + 0.04, 0.253]);
  const towerCrystals = [];
  for (const td of towerDefs) {
    const g = new THREE.Group();
    g.position.set(td.x, T + 0.065, td.z);
    towersSpace.add(g);
    const crystalMat = td.team === 0 ? mTeal : mCoral;
    const crystalCol = td.team === 0 ? teal : coral;
    const stone = td.team === 0 ? mStone : mStoneDark;
    addCyl(g, 0.2, 0.23, 0.07, mStoneDark, [0, 0.035, 0], [0, 0, 0], 8);
    addCyl(g, 0.165, 0.19, 0.08, stone, [0, 0.105, 0], [0, 0, 0], 8);
    addFlatArc(g, 0.17, 0.024, mGold, [0, 0.15, 0], TAU, 0, 8);
    addCyl(g, 0.09, 0.14, 0.46, stone, [0, 0.37, 0], [0, 0, 0], 8);
    addCyl(g, 0.125, 0.11, 0.055, mGold, [0, 0.29, 0], [0, 0, 0], 8);
    addCyl(g, 0.155, 0.12, 0.075, stone, [0, 0.62, 0], [0, 0, 0], 8);
    addFlatArc(g, 0.15, 0.02, mGold, [0, 0.665, 0], TAU, 0, 8);
    const cx = addMesh(g, new THREE.OctahedronGeometry(0.115, 0), crystalMat, [0, 0.89, 0], [0.2, 0.5, 0.1], [0.86, 1.42, 0.86]);
    addMesh(g, new THREE.TorusGeometry(0.21, 0.016, 6, 28), addMat(crystalCol, 0.7), [0, 0.86, 0], [1.15, 0.2, 0.25]);
    addMesh(g, new THREE.TorusGeometry(0.27, 0.011, 5, 28), addMat(amber, 0.5), [0, 0.83, 0], [0.4, 1.1, 0.6]);
    K.sprite(g, crystalCol, 0.8, 0.48, [0, 0.9, 0]);
    towerCrystals.push({ mesh: cx, phase: td.x * 0.8 + td.z, baseY: 0.89, col: crystalCol });
  }

  /* ----- Tyrant pit ----- */
  const tyrant = K.anchor("tyrant", [-0.78, T + 0.45, -0.95]);
  const pitY = -(T + 0.45) + (T + 0.04);
  addCyl(tyrant, 0.58, 0.66, 0.12, mStoneDark, [0, pitY + 0.06, 0], [0, 0, 0], 28);
  addCyl(tyrant, 0.49, 0.54, 0.07, mTerrainDeep, [0, pitY + 0.15, 0], [0, 0, 0], 28);
  addMesh(tyrant, new THREE.CircleGeometry(0.45, 28), addMat(coral, 0.18), [0, pitY + 0.195, 0], [-Math.PI / 2, 0, 0]);
  addFlatArc(tyrant, 0.5, 0.025, addMat(coral, 0.78), [0, pitY + 0.2, 0], TAU, 0, 8);
  addFlatArc(tyrant, 0.4, 0.014, addMat(amber, 0.55), [0, pitY + 0.205, 0], TAU * 0.7, 1.3, 6);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + 0.32;
    const h = 0.25 + (i % 3) * 0.09;
    addMesh(tyrant, new THREE.ConeGeometry(0.075, h, 5), i % 2 ? mStone : mStoneDark, [Math.cos(a) * 0.59, pitY + 0.12 + h * 0.42, Math.sin(a) * 0.59], [Math.sin(a) * 0.15, a, -Math.cos(a) * 0.15]);
    addMesh(tyrant, new THREE.OctahedronGeometry(0.035, 0), mCoral, [Math.cos(a) * 0.57, pitY + 0.12 + h * 0.86, Math.sin(a) * 0.57]);
  }
  const boss = new THREE.Group();
  boss.position.set(0, 0.03, 0);
  tyrant.add(boss);
  const mBoss = std("#3d2e4f", { emissive: "#211633", emissiveIntensity: 0.55, roughness: 0.5, metalness: 0.2, flatShading: true });
  addMesh(boss, new THREE.IcosahedronGeometry(0.245, 1), mBoss, [0, 0, 0], [0.1, 0.2, 0], [1.0, 0.96, 0.96]);
  addMesh(boss, new THREE.SphereGeometry(0.1, 14, 10), mCoral, [0, -0.01, 0.205], [0, 0, 0], [1.2, 0.86, 0.55]);
  addMesh(boss, new THREE.TorusGeometry(0.26, 0.025, 6, 30), mGold, [0, 0.02, 0], [1.1, 0.2, 0.2]);
  for (const sx of [-1, 1]) {
    addMesh(boss, new THREE.ConeGeometry(0.075, 0.28, 5), mGold, [sx * 0.2, 0.26, 0], [0.1, 0, sx * -0.55]);
    addMesh(boss, new THREE.ConeGeometry(0.045, 0.2, 5), mCoral, [sx * 0.32, 0.12, 0], [0, 0, sx * -1.0]);
    addMesh(boss, new THREE.SphereGeometry(0.035, 10, 8), basic("#ffd26a"), [sx * 0.092, 0.055, 0.224]);
    addMesh(boss, new THREE.SphereGeometry(0.018, 8, 6), basic("#fff6cf"), [sx * 0.092 - 0.008, 0.063, 0.254]);
  }
  addMesh(boss, new THREE.ConeGeometry(0.055, 0.19, 5), mCoral, [0, 0.27, -0.06], [-0.2, 0, 0]);
  addMesh(boss, new THREE.TorusGeometry(0.39, 0.018, 6, 34), addMat(coral, 0.66), [0, 0.12, 0], [1.2, 0.3, 0.4]);
  K.sprite(boss, coral, 1.4, 0.48, [0, 0.05, 0]);
  K.sprite(boss, amber, 0.65, 0.34, [0, 0.06, 0.1]);
  const bossEmbers = [];
  for (let i = 0; i < 4; i++) {
    const b = addMesh(boss, new THREE.OctahedronGeometry(0.032, 0), i % 2 ? mCoral : mGoldGlow, [0, 0, 0]);
    bossEmbers.push({ mesh: b, phase: i * 1.6 });
  }

  /* ----- Bases ----- */
  const base = K.anchor("base", [-1.5, T + 0.42, 0.97]);
  const baseY = -(T + 0.42) + (T + 0.05);
  const buildBase = (bx, bz, color, crystalMat, isFriendly) => {
    const g = new THREE.Group();
    g.position.set(bx, 0, bz);
    base.add(g);
    addCyl(g, 0.49, 0.54, 0.08, mStoneDark, [0, baseY + 0.04, 0], [0, 0, 0], 24);
    addCyl(g, 0.4, 0.48, 0.07, mStone, [0, baseY + 0.11, 0], [0, 0, 0], 24);
    addFlatArc(g, 0.44, 0.026, addMat(color, 0.8), [0, baseY + 0.155, 0], TAU, 0, 8);
    addMesh(g, new THREE.CircleGeometry(0.37, 28), addMat(color, 0.2), [0, baseY + 0.158, 0], [-Math.PI / 2, 0, 0]);
    addFlatArc(g, 0.3, 0.018, addMat(amber, 0.7), [0, baseY + 0.17, 0], TAU * 0.75, 1.2, 6);
    addCyl(g, 0.16, 0.22, 0.15, mStoneDark, [0, baseY + 0.2, 0], [0, 0, 0], 8);
    addCyl(g, 0.11, 0.16, 0.11, mGold, [0, baseY + 0.32, 0], [0, 0, 0], 8);
    const core = addMesh(g, new THREE.OctahedronGeometry(0.18, 0), crystalMat, [0, 0.05, 0], [0.15, 0.5, 0.1], [0.88, 1.65, 0.88]);
    for (const [sx, sz, h] of [[-0.25, 0.15, 0.34], [0.24, 0.16, 0.29], [0.04, -0.25, 0.26], [-0.16, -0.18, 0.24]]) {
      addMesh(g, new THREE.OctahedronGeometry(0.085, 0), crystalMat, [sx, baseY + 0.3 + h * 0.5, sz], [0.2, 0.4, 0.1], [0.8, 1.55, 0.8]);
      K.sprite(g, color, 0.44, 0.36, [sx, baseY + 0.3 + h * 0.5, sz]);
    }
    addMesh(g, new THREE.TorusGeometry(0.33, 0.019, 6, 36), addMat(color, 0.7), [0, 0.02, 0], [1.15, 0.25, 0.4]);
    addMesh(g, new THREE.TorusGeometry(0.42, 0.014, 6, 36), addMat(amber, 0.5), [0, -0.06, 0], [0.4, 1.0, 0.2]);
    K.sprite(g, color, 1.9, 0.3, [0, 0.06, 0]);
    K.sprite(g, "#fff2cf", 0.7, 0.3, [0, 0.08, 0]);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + 0.7;
      addCyl(g, 0.04, 0.06, 0.34, mStoneDark, [Math.cos(a) * 0.44, baseY + 0.32, Math.sin(a) * 0.44], [0, 0, 0], 7);
      addMesh(g, new THREE.OctahedronGeometry(0.055, 0), isFriendly ? mTeal : mCoral, [Math.cos(a) * 0.44, baseY + 0.54, Math.sin(a) * 0.44]);
      K.sprite(g, color, 0.36, 0.42, [Math.cos(a) * 0.44, baseY + 0.54, Math.sin(a) * 0.44]);
    }
    return { core, baseX: bx, baseZ: bz };
  };
  const friendlyBase = buildBase(0, 0, teal, mTeal, true);
  const enemyBase = buildBase(2.96, -1.92, coral, mCoral, false);
  // floating crystal rings around each nexus
  for (const [lx, lz, col] of [[0, 0, teal], [2.96, -1.92, coral]]) {
    const ring = addMesh(base, new THREE.TorusGeometry(0.48, 0.016, 6, 36), addMat(col, 0.55), [lx, 0.02, lz], [1.0, 0.2, 0.2]);
    enemyBase.ring = ring;
    if (lx === 0) friendlyBase.ring = ring;
  }

  /* ----- Ambient embers ----- */
  const dustCoords = [];
  for (let i = 0; i < 36; i++) {
    const a = rnd() * TAU;
    const r = 0.9 + rnd() * 1.45;
    dustCoords.push(Math.cos(a) * r, -0.4 + rnd() * 1.0, Math.sin(a) * r);
  }
  const motes = K.points(K.group, dustCoords, amber, 0.05, 0.52);

  const animate = (time) => {
    for (const d of riverDrops) {
      const u = (time * d.speed + d.offset) % 1;
      const p = riverCurve.getPointAt(u);
      const y = T + 0.085 + Math.sin(u * Math.PI * 6 + d.offset * 9) * 0.008;
      d.bead.position.set(p.x, y, p.z);
      d.bead.rotation.y = time * 1.4 + d.offset * 5;
      if (d.sprite) {
        d.sprite.position.set(p.x, y, p.z);
        const k = Math.sin(Math.PI * u);
        d.sprite.material.opacity = 0.1 + 0.45 * k;
        d.sprite.scale.setScalar(0.18 + 0.16 * k);
      }
    }
    for (const r of ripples) {
      const k = (time * 0.35 + r.phase) % 1;
      r.mesh.scale.setScalar(0.55 + k * 1.15);
      r.mesh.material.opacity = 0.42 * (1 - k);
    }
    for (const t of towerCrystals) {
      t.mesh.position.y = t.baseY + Math.sin(time * 1.4 + t.phase) * 0.035;
      t.mesh.rotation.y = time * 0.5 + t.phase;
    }
    boss.position.y = 0.05 + Math.sin(time * 1.15) * 0.045;
    boss.rotation.y = Math.sin(time * 0.45) * 0.26;
    for (const e of bossEmbers) {
      const a = time * 0.8 + e.phase;
      e.mesh.position.set(Math.cos(a) * 0.4, 0.12 + Math.sin(a * 1.7) * 0.14, Math.sin(a) * 0.32);
      e.mesh.rotation.y = time * 2 + e.phase;
    }
    friendlyBase.core.position.y = 0.05 + Math.sin(time * 1.2) * 0.035;
    enemyBase.core.position.y = 0.05 + Math.sin(time * 1.2 + 1.3) * 0.035;
    friendlyBase.core.rotation.y = time * 0.35;
    enemyBase.core.rotation.y = -time * 0.35 + 0.6;
    if (friendlyBase.ring) friendlyBase.ring.rotation.z = time * 0.18;
    if (enemyBase.ring) enemyBase.ring.rotation.z = -time * 0.18;
    motes.rotation.y = time * 0.018;
  };
  return finishScene(K, animate);
}

/* ------------------------------------------------------------------ */
/*  06 · 英雄联盟 / 峡谷战术沙盘                                         */
/* ------------------------------------------------------------------ */

function buildLol(ctx) {
  const K = new Kit(ctx, {
    id: "lol",
    accent: "#38bdf8",
    accent2: "#2dd4bf",
    offsetY: 0.16,
    radius: 3.1,
  });
  const blue = K.accent;
  const cyan = K.accent2;
  const violet = colorOf("#c084fc");
  const violetHot = colorOf("#e879f9");
  const T = -0.52;

  const mPlinth = std("#071927", { emissive: "#03101a", emissiveIntensity: 0.4, roughness: 0.58, metalness: 0.26 });
  const mPlinth2 = std("#0e2c3e", { emissive: "#061824", emissiveIntensity: 0.38, roughness: 0.5, metalness: 0.26 });
  const mBoard = std("#12374b", { emissive: "#082331", emissiveIntensity: 0.42, roughness: 0.72, metalness: 0.12 });
  const mBoardLow = std("#0c293a", { emissive: "#061923", emissiveIntensity: 0.38, roughness: 0.68, metalness: 0.16 });
  const mStone = std("#315c73", { emissive: "#0e3145", emissiveIntensity: 0.32, roughness: 0.58, metalness: 0.2 });
  const mStoneDark = std("#1b3b4e", { emissive: "#081e2b", emissiveIntensity: 0.36, roughness: 0.6, metalness: 0.2 });
  const mBlue = std(blue, { emissive: blue, emissiveIntensity: 0.62, roughness: 0.3, metalness: 0.18 });
  const mCyan = std(cyan, { emissive: cyan, emissiveIntensity: 0.64, roughness: 0.28, metalness: 0.16 });
  const mViolet = std(violet, { emissive: violetHot, emissiveIntensity: 0.58, roughness: 0.32, metalness: 0.18 });
  const mGold = std("#e7c677", { emissive: "#9d742c", emissiveIntensity: 0.36, roughness: 0.34, metalness: 0.42 });
  const mCyanGlow = addMat(cyan, 0.62);
  const mGrid = addMat("#6ed8f5", 0.15);
  const mGrass = std("#25635b", { emissive: "#0b302d", emissiveIntensity: 0.38, roughness: 0.82, metalness: 0.04 });
  const mGrassLight = std("#43877a", { emissive: "#153e38", emissiveIntensity: 0.34, roughness: 0.8, metalness: 0.04 });
  const mWater = std("#0f8fa5", { emissive: "#0a859b", emissiveIntensity: 0.48, roughness: 0.2, metalness: 0.18, transparent: true, opacity: 0.9 });

  /* ----- Tactical table ----- */
  const board = new THREE.Group();
  board.name = "lol:tactical-table";
  K.group.add(board);
  addCyl(board, 2.5, 2.62, 0.16, mPlinth, [0, -1.1, 0], [0, 0, 0], 64);
  addCyl(board, 2.42, 2.52, 0.1, mPlinth2, [0, -0.985, 0], [0, 0, 0], 64);
  addFlatArc(board, 2.48, 0.036, mCyanGlow, [0, -0.99, 0], TAU, 0, 8);
  addFlatArc(board, 2.3, 0.014, addMat(cyan, 0.42), [0, -0.93, 0], TAU * 0.74, 0.5, 6);
  addFlatArc(board, 2.66, 0.02, addMat(blue, 0.3), [0, -1.2, 0], TAU * 0.8, 1.4, 6);
  addMesh(board, new THREE.CircleGeometry(2.68, 48), addMat(blue, 0.075), [0, -1.205, 0], [-Math.PI / 2, 0, 0]);
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * TAU;
    const p = polar(2.48, (a * 180) / Math.PI, -0.965);
    addBox(board, [i % 4 === 0 ? 0.14 : 0.08, 0.03, 0.035], i % 4 === 0 ? mGold : mCyanGlow, [p.x, p.y, p.z], [0, -(a + Math.PI / 2), 0]);
  }
  const orbitArcs = [];
  for (const [r, arc, st, yy] of [[2.32, 1.1, 0.2, -0.86], [2.32, 0.64, 2.4, -0.86], [2.08, 0.8, 4.1, -0.84]]) {
    orbitArcs.push(addFlatArc(board, r, 0.022, addMat(cyan, 0.5), [0, yy, 0], arc, st, 6));
  }
  addRoundedSlab(board, 4.16, 4.16, 0.5, 0.24, -0.7, mBoardLow, 0.035);
  addRoundedSlab(board, 3.98, 3.98, 0.42, 0.13, T, mBoard, 0.03);
  for (let i = -3; i <= 3; i++) {
    const g = i * 0.5;
    addBox(board, [0.014, 0.009, 3.5], mGrid, [g, T + 0.012, 0]);
    addBox(board, [3.5, 0.009, 0.014], mGrid, [0, T + 0.012, g]);
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const g = new THREE.Group();
    g.position.set(sx * 1.84, T + 0.035, sz * 1.84);
    board.add(g);
    addBox(g, [0.32, 0.04, 0.045], addMat(blue, 0.72), [0, 0, 0]);
    addBox(g, [0.045, 0.04, 0.32], addMat(blue, 0.72), [0, 0, 0]);
    addMesh(g, new THREE.OctahedronGeometry(0.045, 0), mGold, [0, 0.035, 0]);
  }

  /* ----- Lanes ----- */
  const laneDefs = [
    { name: "top", pts: [[-1.48, 0.74], [-1.82, 0.12], [-1.8, -0.62], [-1.38, -1.26], [-0.68, -1.63], [0.22, -1.68], [0.98, -1.45], [1.34, -1.0]] },
    { name: "mid", pts: [[-1.3, 0.86], [-0.66, 0.43], [0, 0], [0.66, -0.43], [1.3, -0.86]] },
    { name: "bottom", pts: [[-1.2, 1.24], [-0.58, 1.63], [0.12, 1.72], [0.86, 1.6], [1.42, 1.22], [1.72, 0.6], [1.72, -0.16], [1.4, -0.86]] },
  ];
  const lanesSpace = K.spaceAnchor("lanes", [-0.92, T + 0.04, 0.56]);
  const mPath = std("#35657c", { emissive: "#153f54", emissiveIntensity: 0.36, roughness: 0.68, metalness: 0.16 });
  for (const lane of laneDefs) {
    addMesh(lanesSpace, ribbonGeometry(lane.pts, 0.34, T + 0.026, { samples: 72 }).geometry, mStoneDark);
    addMesh(lanesSpace, ribbonGeometry(lane.pts, 0.29, T + 0.032, { samples: 72 }).geometry, mPath);
    addMesh(lanesSpace, ribbonGeometry(lane.pts, 0.024, T + 0.041, { samples: 72, offset: 0.17 }).geometry, addMat(cyan, 0.52));
    addMesh(lanesSpace, ribbonGeometry(lane.pts, 0.024, T + 0.041, { samples: 72, offset: -0.17 }).geometry, addMat(cyan, 0.52));
    const curve = flatCurve(lane.pts);
    const count = lane.name === "mid" ? 12 : 22;
    for (let i = 1; i < count; i++) {
      if (i % 2 === 0) continue;
      const u = i / count;
      const p = curve.getPointAt(u);
      const tan = curve.getTangentAt(u);
      addBox(lanesSpace, [0.115, 0.014, 0.042], addMat("#d6f6ff", 0.68), [p.x, T + 0.047, p.z], [0, -Math.atan2(tan.z, tan.x), 0]);
    }
  }

  /* ----- River ----- */
  const riverPts = [[-1.62, -0.56], [-1.05, -0.28], [-0.34, 0.06], [0.32, 0.38], [0.96, 0.78], [1.42, 1.12], [1.68, 1.4]];
  const riverSpace = K.spaceAnchor("river", [0.34, T + 0.05, 0.42]);
  addMesh(riverSpace, ribbonGeometry(riverPts, 0.68, T + 0.043, { samples: 86 }).geometry, mWater);
  addMesh(riverSpace, ribbonGeometry(riverPts, 0.36, T + 0.05, { samples: 86 }).geometry, addMat("#66f0ff", 0.25));
  addMesh(riverSpace, ribbonGeometry(riverPts, 0.04, T + 0.056, { samples: 86 }).geometry, addMat("#c4fbff", 0.48));
  addMesh(riverSpace, ribbonGeometry(riverPts, 0.032, T + 0.054, { samples: 86, offset: 0.34 }).geometry, addMat(cyan, 0.62));
  addMesh(riverSpace, ribbonGeometry(riverPts, 0.032, T + 0.054, { samples: 86, offset: -0.34 }).geometry, addMat(cyan, 0.62));
  const riverCurve = flatCurve(riverPts);
  const riverDrops = [];
  for (let i = 0; i < 8; i++) {
    const s = K.sprite(riverSpace, "#c5fbff", 0.27, 0.5, [0, 0, 0]);
    const b = addMesh(riverSpace, new THREE.OctahedronGeometry(0.033, 0), basic("#e4ffff", { opacity: 0.88, transparent: true }), [0, 0, 0]);
    riverDrops.push({ sprite: s, bead: b, offset: i / 8, speed: 0.04 + (i % 3) * 0.007 });
  }
  const ripples = [];
  for (const [u, r] of [[0.18, 0.16], [0.31, 0.21], [0.46, 0.15], [0.62, 0.19], [0.78, 0.14]]) {
    const p = riverCurve.getPointAt(u);
    const ring = addMesh(riverSpace, new THREE.TorusGeometry(r, 0.013, 5, 26), addMat("#c0fbff", 0.46), [p.x, T + 0.06, p.z], [Math.PI / 2, 0, 0]);
    ripples.push({ mesh: ring, phase: u * 8 });
  }
  const bridge = new THREE.Group();
  bridge.position.set(0, T + 0.084, 0);
  bridge.rotation.y = 0.508;
  riverSpace.add(bridge);
  addBox(bridge, [0.84, 0.06, 0.5], mStone, [0, 0, 0]);
  addBox(bridge, [0.9, 0.032, 0.54], mStoneDark, [0, -0.028, 0]);
  for (const sz of [-1, 1]) {
    addBox(bridge, [0.86, 0.04, 0.05], mGold, [0, 0.075, sz * 0.23]);
    for (const sx of [-1, 1]) {
      addBox(bridge, [0.07, 0.16, 0.07], mStoneDark, [sx * 0.37, 0.105, sz * 0.23]);
      addMesh(bridge, new THREE.OctahedronGeometry(0.045, 0), mBlue, [sx * 0.37, 0.21, sz * 0.23]);
      K.sprite(bridge, blue, 0.34, 0.42, [sx * 0.37, 0.22, sz * 0.23]);
    }
  }

  /* ----- Blue & violet nexuses ----- */
  const baseRoot = new THREE.Group();
  K.group.add(baseRoot);
  const baseCores = [];
  const makeNexus = (x, z, col, mat, isBlue) => {
    const g = new THREE.Group();
    g.position.set(x, T + 0.05, z);
    baseRoot.add(g);
    addCyl(g, 0.4, 0.45, 0.08, mStoneDark, [0, 0.04, 0], [0, 0, 0], 24);
    addCyl(g, 0.31, 0.36, 0.07, mStone, [0, 0.115, 0], [0, 0, 0], 24);
    addFlatArc(g, 0.34, 0.024, addMat(col, 0.85), [0, 0.16, 0], TAU, 0, 8);
    addMesh(g, new THREE.CircleGeometry(0.29, 24), addMat(col, 0.2), [0, 0.163, 0], [-Math.PI / 2, 0, 0]);
    addFlatArc(g, 0.23, 0.016, addMat("#bff5ff", 0.66), [0, 0.175, 0], TAU * 0.68, 1.2, 6);
    addCyl(g, 0.11, 0.16, 0.22, mStoneDark, [0, 0.28, 0], [0, 0, 0], 8);
    addCyl(g, 0.075, 0.11, 0.08, mGold, [0, 0.42, 0], [0, 0, 0], 8);
    const core = addMesh(g, new THREE.OctahedronGeometry(0.16, 0), mat, [0, 0.66, 0], [0.12, 0.5, 0.1], [0.9, 1.65, 0.9]);
    addMesh(g, new THREE.TorusGeometry(0.28, 0.018, 6, 32), addMat(col, 0.7), [0, 0.64, 0], [1.1, 0.3, 0.25]);
    addMesh(g, new THREE.TorusGeometry(0.38, 0.013, 6, 32), addMat("#f2d68d", 0.42), [0, 0.56, 0], [0.4, 1.0, 0.2]);
    K.sprite(g, col, 1.8, 0.42, [0, 0.65, 0]);
    K.sprite(g, "#f4fcff", 0.7, 0.3, [0, 0.66, 0]);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + 0.6;
      addCyl(g, 0.035, 0.055, 0.34, mStoneDark, [Math.cos(a) * 0.34, 0.27, Math.sin(a) * 0.34], [0, 0, 0], 7);
      addMesh(g, new THREE.OctahedronGeometry(0.05, 0), isBlue ? mBlue : mViolet, [Math.cos(a) * 0.34, 0.49, Math.sin(a) * 0.34]);
      K.sprite(g, col, 0.36, 0.38, [Math.cos(a) * 0.34, 0.5, Math.sin(a) * 0.34]);
    }
    baseCores.push({ core, phase: isBlue ? 0 : 1.4 });
    return core;
  };
  makeNexus(-1.38, 0.92, blue, mBlue, true);
  makeNexus(1.38, -0.92, violetHot, mViolet, false);

  /* ----- Vision ward dome ----- */
  const vision = K.anchor("vision", [-1.1, T + 0.38, 0.05]);
  const R = 0.56;
  const baseLocalY = -0.38;
  const domeMat = glassMat("#68e9ff", 0.13, { blending: THREE.AdditiveBlending });
  const dome = addMesh(vision, new THREE.SphereGeometry(R, 32, 18, 0, TAU, 0, Math.PI / 2), domeMat, [0, baseLocalY, 0]);
  addMesh(vision, new THREE.SphereGeometry(R * 0.985, 24, 14, 0, TAU, 0, Math.PI / 2), addMat(cyan, 0.055), [0, baseLocalY, 0]);
  for (const elev of [24, 47, 68]) {
    const rad = THREE.MathUtils.degToRad(elev);
    addFlatArc(vision, R * Math.cos(rad), 0.008, addMat(cyan, 0.66), [0, baseLocalY + R * Math.sin(rad), 0], TAU, 0, 6);
  }
  for (let i = 0; i < 3; i++) {
    addMesh(vision, new THREE.TorusGeometry(R, 0.008, 6, 40, Math.PI), addMat(cyan, 0.62), [0, baseLocalY, 0], [0, (i * Math.PI) / 3, 0]);
  }
  addFlatArc(vision, R + 0.045, 0.02, addMat(cyan, 0.74), [0, baseLocalY + 0.002, 0], TAU, 0, 8);
  addFlatArc(vision, R * 0.72, 0.013, addMat("#e0fdff", 0.55), [0, baseLocalY + 0.012, 0], TAU * 0.7, 0.8, 6);
  addMesh(vision, new THREE.CircleGeometry(R, 32), addMat(cyan, 0.11), [0, baseLocalY + 0.018, 0], [-Math.PI / 2, 0, 0]);
  addCyl(vision, 0.16, 0.22, 0.07, mStoneDark, [0, baseLocalY + 0.045, 0], [0, 0, 0], 20);
  addCyl(vision, 0.1, 0.14, 0.08, mStone, [0, baseLocalY + 0.11, 0], [0, 0, 0], 16);
  addFlatArc(vision, 0.115, 0.018, mGold, [0, baseLocalY + 0.16, 0], TAU, 0, 8);
  addCyl(vision, 0.018, 0.03, 0.22, addMat(cyan, 0.45), [0, baseLocalY + 0.27, 0], [0, 0, 0], 8);
  const ward = new THREE.Group();
  ward.position.set(0, baseLocalY + 0.44, 0);
  vision.add(ward);
  const wardGem = addMesh(ward, new THREE.OctahedronGeometry(0.105, 0), mBlue, [0, 0, 0], [0.2, 0.3, 0], [0.85, 1.32, 0.85]);
  addMesh(ward, new THREE.TorusGeometry(0.16, 0.014, 6, 26), addMat("#b7f5ff", 0.78), [0, 0, 0], [1.1, 0.2, 0.3]);
  addMesh(ward, new THREE.TorusGeometry(0.2, 0.011, 5, 26), addMat(blue, 0.55), [0, 0, 0], [0.4, 1.0, 0.5]);
  K.sprite(ward, blue, 0.9, 0.5, [0, 0, 0]);
  K.sprite(ward, cyan, 1.4, 0.25, [0, 0, 0]);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.75;
    addCyl(vision, 0.028, 0.04, 0.12, mStoneDark, [Math.cos(a) * (R + 0.04), baseLocalY + 0.06, Math.sin(a) * (R + 0.04)], [0, 0, 0], 7);
    addMesh(vision, new THREE.OctahedronGeometry(0.035, 0), mCyan, [Math.cos(a) * (R + 0.04), baseLocalY + 0.15, Math.sin(a) * (R + 0.04)]);
    K.sprite(vision, cyan, 0.3, 0.36, [Math.cos(a) * (R + 0.04), baseLocalY + 0.16, Math.sin(a) * (R + 0.04)]);
  }
  const scanRing = addMesh(vision, new THREE.TorusGeometry(0.38, 0.013, 6, 32), addMat(cyan, 0.72), [0, baseLocalY + 0.3, 0], [1.15, 0.2, 0]);
  const scanRing2 = addMesh(vision, new THREE.TorusGeometry(0.27, 0.01, 5, 28), addMat("#d8fcff", 0.6), [0, baseLocalY + 0.5, 0], [0.6, 0.9, 0.3]);

  /* ----- Jungle camp ----- */
  const jungle = K.anchor("jungle", [-0.72, T + 0.15, -0.92]);
  const campBaseY = -(T + 0.15) + (T + 0.04);
  addCyl(jungle, 0.37, 0.43, 0.08, mStoneDark, [0, campBaseY + 0.04, 0], [0, 0, 0], 24);
  addCyl(jungle, 0.32, 0.38, 0.06, mGrass, [0, campBaseY + 0.105, 0], [0, 0, 0], 24);
  addFlatArc(jungle, 0.32, 0.018, addMat(cyan, 0.5), [0, campBaseY + 0.142, 0], TAU, 0, 8);
  addMesh(jungle, new THREE.CircleGeometry(0.26, 24), addMat("#7dffe6", 0.09), [0, campBaseY + 0.145, 0], [-Math.PI / 2, 0, 0]);
  const makeTree = (px, pz, s, deep) => {
    const g = new THREE.Group();
    g.position.set(px, campBaseY + 0.12, pz);
    g.scale.setScalar(s);
    jungle.add(g);
    addCyl(g, 0.032, 0.055, 0.26, mStoneDark, [0, 0.13, 0], [0.05, 0, 0.08], 7);
    addMesh(g, new THREE.IcosahedronGeometry(0.17, 1), deep ? mGrass : mGrassLight, [0, 0.36, 0], [0.2, 0, 0], [1, 1.05, 1]);
    addMesh(g, new THREE.IcosahedronGeometry(0.125, 1), deep ? mGrassLight : mGrass, [0.12, 0.44, 0.03], [0, 0.3, 0], [1, 0.9, 1]);
    addMesh(g, new THREE.IcosahedronGeometry(0.1, 0), mGrass, [-0.1, 0.44, -0.02]);
    addMesh(g, new THREE.OctahedronGeometry(0.035, 0), basic("#a5ffe9"), [0.08, 0.55, 0.06]);
  };
  makeTree(-0.27, -0.16, 1.0, true);
  makeTree(0.28, -0.16, 0.86, false);
  makeTree(-0.02, -0.31, 0.72, true);
  const golem = new THREE.Group();
  golem.position.set(-0.02, campBaseY + 0.15, 0.06);
  jungle.add(golem);
  const mGolem = std("#3e6360", { emissive: "#1a4440", emissiveIntensity: 0.44, roughness: 0.62, metalness: 0.14, flatShading: true });
  const mGolemMoss = std("#5b9c7f", { emissive: "#225c46", emissiveIntensity: 0.38, roughness: 0.74, flatShading: true });
  addMesh(golem, new THREE.DodecahedronGeometry(0.125, 0), mGolem, [-0.1, 0.07, 0.04], [0.3, 0.2, 0]);
  addMesh(golem, new THREE.DodecahedronGeometry(0.12, 0), mGolem, [0.11, 0.07, 0.02], [0.1, 0.4, 0.3]);
  addMesh(golem, new THREE.IcosahedronGeometry(0.22, 1), mGolem, [0, 0.3, 0], [0.12, 0.2, 0.05], [1.02, 0.96, 0.9]);
  addMesh(golem, new THREE.IcosahedronGeometry(0.13, 1), mGolemMoss, [0, 0.53, 0.02], [0.2, 0.4, 0], [1.1, 0.86, 0.94]);
  addMesh(golem, new THREE.IcosahedronGeometry(0.11, 0), mGolem, [-0.25, 0.3, 0.02], [0, 0, 0.4], [1.1, 0.75, 1.1]);
  addMesh(golem, new THREE.IcosahedronGeometry(0.1, 0), mGolem, [0.25, 0.3, 0.02], [0, 0, -0.4], [1.1, 0.75, 1.1]);
  addMesh(golem, new THREE.ConeGeometry(0.065, 0.17, 5), mGolemMoss, [-0.13, 0.65, 0.01], [0.1, 0, 0.4]);
  addMesh(golem, new THREE.ConeGeometry(0.055, 0.15, 5), mGolemMoss, [0.14, 0.65, 0.01], [0.1, 0, -0.4]);
  addMesh(golem, new THREE.SphereGeometry(0.035, 10, 8), basic("#a8fff2"), [-0.065, 0.55, 0.125]);
  addMesh(golem, new THREE.SphereGeometry(0.035, 10, 8), basic("#a8fff2"), [0.065, 0.55, 0.125]);
  addMesh(golem, new THREE.SphereGeometry(0.02, 8, 6), basic("#053a38"), [-0.065, 0.55, 0.155]);
  addMesh(golem, new THREE.SphereGeometry(0.02, 8, 6), basic("#053a38"), [0.065, 0.55, 0.155]);
  addMesh(golem, new THREE.OctahedronGeometry(0.032, 0), mGold, [0, 0.44, 0.2]);
  K.sprite(golem, cyan, 0.7, 0.34, [0, 0.45, 0.1]);
  const critters = [];
  for (const [cx, cz, cs, cc] of [[-0.26, 0.21, 0.82, 0], [0.25, 0.19, 0.72, 1]]) {
    const c = new THREE.Group();
    c.position.set(cx, campBaseY + 0.15, cz);
    c.scale.setScalar(cs);
    jungle.add(c);
    addMesh(c, new THREE.CapsuleGeometry(0.075, 0.12, 4, 10), cc ? mGrassLight : mGolem, [0, 0.11, 0], [0, 0, Math.PI / 2], [1, 1, 0.9]);
    addMesh(c, new THREE.SphereGeometry(0.075, 10, 8), cc ? mGrassLight : mGolem, [0.11, 0.16, 0], [0, 0, 0], [1, 1, 0.95]);
    for (const sz of [-1, 1]) addMesh(c, new THREE.ConeGeometry(0.032, 0.09, 4), mGrass, [0.09, 0.24, sz * 0.05], [sz * 0.35, 0, 0]);
    addMesh(c, new THREE.SphereGeometry(0.015, 6, 5), basic("#d9fff7"), [0.168, 0.19, 0.042]);
    addMesh(c, new THREE.SphereGeometry(0.015, 6, 5), basic("#d9fff7"), [0.168, 0.19, -0.042]);
    critters.push({ group: c, phase: cx * 5 });
  }
  const buffCrystal = addMesh(jungle, new THREE.OctahedronGeometry(0.075, 0), mCyan, [-0.02, campBaseY + 0.33, 0.23], [0.15, 0.4, 0.1], [0.8, 1.35, 0.8]);
  K.sprite(jungle, cyan, 0.55, 0.45, [-0.02, campBaseY + 0.34, 0.23]);
  addCyl(jungle, 0.06, 0.08, 0.05, mStoneDark, [-0.02, campBaseY + 0.16, 0.23], [0, 0, 0], 10);

  /* ----- Minion wave ----- */
  const midCurve = flatCurve(laneDefs[1].pts);
  const minionsSpace = K.spaceAnchor("minions", [-0.38, T + 0.06, 0.25]);
  const minionEntries = [];
  const mMinionBlue = std("#3b82c4", { emissive: "#2a6ca6", emissiveIntensity: 0.4, roughness: 0.5, metalness: 0.16 });
  const mMinionViolet = std("#9b64d8", { emissive: "#7a3fb4", emissiveIntensity: 0.4, roughness: 0.5, metalness: 0.16 });
  const mArmor = std("#b7d4e5", { emissive: "#3e5d70", emissiveIntensity: 0.28, roughness: 0.38, metalness: 0.34 });
  const mClothB = std("#225a92", { emissive: "#12324e", emissiveIntensity: 0.32, roughness: 0.72 });
  const mClothV = std("#633695", { emissive: "#32184c", emissiveIntensity: 0.32, roughness: 0.72 });
  function makeMinion(team) {
    const g = new THREE.Group();
    minionsSpace.add(g);
    const cloth = team === 0 ? mClothB : mClothV;
    const armor = team === 0 ? mArmor : std("#d7bedc", { emissive: "#4f3559", emissiveIntensity: 0.26, roughness: 0.4, metalness: 0.3 });
    const teamMat = team === 0 ? mBlue : mViolet;
    const teamCol = team === 0 ? blue : violetHot;
    addMesh(g, new THREE.CircleGeometry(0.17, 16), addMat(teamCol, 0.35), [0, 0.01, 0], [-Math.PI / 2, 0, 0]);
    addFlatArc(g, 0.16, 0.012, addMat(teamCol, 0.75), [0, 0.018, 0], TAU, 0, 6);
    addMesh(g, new THREE.CapsuleGeometry(0.044, 0.12, 4, 8), cloth, [-0.04, 0.13, 0.055]);
    addMesh(g, new THREE.CapsuleGeometry(0.044, 0.12, 4, 8), cloth, [0.045, 0.13, -0.055]);
    addBox(g, [0.11, 0.055, 0.085], mStoneDark, [-0.07, 0.04, 0.055]);
    addBox(g, [0.11, 0.055, 0.085], mStoneDark, [0.02, 0.04, -0.055]);
    addMesh(g, new THREE.ConeGeometry(0.135, 0.33, 8), cloth, [0, 0.29, 0]);
    addMesh(g, new THREE.SphereGeometry(0.115, 12, 9), armor, [0, 0.46, 0], [0, 0, 0], [1, 0.82, 1]);
    addMesh(g, new THREE.SphereGeometry(0.1, 12, 9), armor, [0.01, 0.63, 0], [0, 0, 0], [1, 0.95, 1]);
    addMesh(g, new THREE.ConeGeometry(0.085, 0.21, 6), teamMat, [0.025, 0.77, 0], [0, 0, -0.12]);
    addMesh(g, new THREE.SphereGeometry(0.022, 6, 5), basic("#e7fbff"), [0.086, 0.66, 0.064]);
    addMesh(g, new THREE.TorusGeometry(0.085, 0.014, 5, 18), mGold, [0.01, 0.595, 0], [Math.PI / 2, 0, 0]);
    addCyl(g, 0.115, 0.125, 0.035, armor, [0.09, 0.35, 0.14], [Math.PI / 2, 0, 0.45], 16);
    addMesh(g, new THREE.TorusGeometry(0.118, 0.018, 6, 20), teamMat, [0.096, 0.35, 0.16], [0, 0, 0.45]);
    addMesh(g, new THREE.OctahedronGeometry(0.035, 0), mGold, [0.097, 0.35, 0.19], [0, 0, 0.45]);
    addBeam(g, [-0.07, 0.34, -0.13], [0.3, 0.62, -0.08], 0.015, mGold, 5);
    addMesh(g, new THREE.ConeGeometry(0.032, 0.11, 5), teamMat, [0.32, 0.64, -0.078], [0, 0, -0.85]);
    addMesh(g, new THREE.ConeGeometry(0.055, 0.19, 3), teamMat, [-0.18, 0.54, 0.08], [0.3, 0, 0.9], [1, 1, 0.35]);
    addMesh(g, new THREE.TorusGeometry(0.17, 0.01, 5, 22), addMat(teamCol, 0.6), [0, 0.89, 0], [Math.PI / 2, 0, 0]);
    return g;
  }
  for (let i = 0; i < 3; i++) minionEntries.push({ group: makeMinion(0), team: 0, phase: 0.28 + i * 0.22, laneOffset: (i - 1) * 0.075 });
  for (let i = 0; i < 3; i++) minionEntries.push({ group: makeMinion(1), team: 1, phase: 0.28 + i * 0.22, laneOffset: (i - 1) * 0.075 });

  /* ----- Dragon pit ----- */
  const dragon = K.anchor("dragon", [1.1, T + 0.42, 0.7]);
  const dBaseY = -(T + 0.42) + (T + 0.04);
  addCyl(dragon, 0.4, 0.45, 0.12, mStoneDark, [0, dBaseY + 0.06, 0], [0, 0, 0], 24);
  addCyl(dragon, 0.3, 0.36, 0.08, mStone, [0, dBaseY + 0.16, 0], [0, 0, 0], 24);
  addMesh(dragon, new THREE.CircleGeometry(0.28, 24), addMat("#7cf6ff", 0.25), [0, dBaseY + 0.205, 0], [-Math.PI / 2, 0, 0]);
  addFlatArc(dragon, 0.3, 0.025, addMat(cyan, 0.74), [0, dBaseY + 0.215, 0], TAU, 0, 8);
  addFlatArc(dragon, 0.22, 0.014, addMat(violetHot, 0.55), [0, dBaseY + 0.225, 0], TAU * 0.66, 1.1, 6);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.45;
    addMesh(dragon, new THREE.ConeGeometry(0.07, 0.24 + (i % 2) * 0.06, 5), i % 2 ? mStone : mStoneDark, [Math.cos(a) * 0.42, dBaseY + 0.2 + (i % 2) * 0.03, Math.sin(a) * 0.42], [Math.sin(a) * 0.1, a, -Math.cos(a) * 0.1]);
    addMesh(dragon, new THREE.OctahedronGeometry(0.03, 0), mCyan, [Math.cos(a) * 0.41, dBaseY + 0.36, Math.sin(a) * 0.41]);
  }
  const dragonG = new THREE.Group();
  dragonG.position.set(0, 0.02, 0);
  dragonG.rotation.y = -0.35;
  dragon.add(dragonG);
  const mDragon = std("#1f5270", { emissive: "#36d7ec", emissiveIntensity: 0.5, roughness: 0.4, metalness: 0.22, flatShading: true });
  const mDragonDark = std("#243b61", { emissive: "#493d9e", emissiveIntensity: 0.36, roughness: 0.44, metalness: 0.22, flatShading: true });
  const mWing = std("#286a8e", { emissive: cyan, emissiveIntensity: 0.68, roughness: 0.36, metalness: 0.2, transparent: true, opacity: 0.82, side: THREE.DoubleSide, flatShading: true });
  const bodyPts = [[-0.38, 0.06, 0.12], [-0.29, 0.08, 0.07], [-0.18, 0.06, 0.01], [-0.05, 0.08, 0], [0.1, 0.13, 0.02], [0.23, 0.17, 0.04], [0.32, 0.18, 0.05]];
  addTube(dragonG, bodyPts, 0.065, mDragon, { segments: 34, radial: 7 });
  addTube(dragonG, [[-0.36, 0.07, 0.12], [-0.47, 0.04, 0.17], [-0.54, 0.1, 0.22], [-0.6, 0.16, 0.24]], 0.03, mDragonDark, { segments: 22, radial: 6 });
  addMesh(dragonG, new THREE.ConeGeometry(0.07, 0.21, 5), mDragon, [0.42, 0.18, 0.045], [0, 0, -Math.PI / 2 + 0.18], [1, 1, 0.9]);
  addMesh(dragonG, new THREE.OctahedronGeometry(0.125, 0), mDragonDark, [0.36, 0.22, 0.045], [0, 0.1, -0.12], [1.35, 0.9, 0.88]);
  for (const sz of [-1, 1]) {
    addMesh(dragonG, new THREE.ConeGeometry(0.04, 0.21, 5), mGold, [0.32, 0.33, 0.045 + sz * 0.07], [sz * 0.38, 0.2, 0.65]);
    addMesh(dragonG, new THREE.SphereGeometry(0.022, 8, 6), basic("#d5feff"), [0.43, 0.255, 0.045 + sz * 0.07]);
    addMesh(dragonG, new THREE.SphereGeometry(0.015, 6, 5), basic("#6b3dff"), [0.444, 0.258, 0.045 + sz * 0.075]);
  }
  for (const [sx, sy] of [[-0.1, 0.27], [-0.22, 0.24], [0.08, 0.28]]) {
    addMesh(dragonG, new THREE.ConeGeometry(0.035, 0.13, 4), mCyan, [sx, sy, 0.03], [0.1, 0, 0.35]);
  }
  const wings = [];
  for (const side of [-1, 1]) {
    const w = new THREE.Group();
    w.position.set(-0.04, 0.2, side * 0.1);
    dragonG.add(w);
    addMesh(w, new THREE.ConeGeometry(0.2, 0.58, 4), mWing, [-0.17, 0.15, side * 0.22], [side * 0.9, 0.25, 1.15], [1.0, 1.0, 0.22]);
    addMesh(w, new THREE.ConeGeometry(0.13, 0.42, 4), mDragonDark, [-0.27, 0.02, side * 0.29], [side * 1.15, 0.2, 1.55], [1.0, 0.9, 0.18]);
    addBeam(w, [0, 0, 0], [-0.46, 0.34, side * 0.38], 0.014, mGold, 5);
    wings.push(w);
  }
  addMesh(dragonG, new THREE.TorusGeometry(0.42, 0.018, 6, 36), addMat(cyan, 0.62), [0, 0.02, 0.02], [1.1, 0.15, 0.25]);
  K.sprite(dragonG, cyan, 1.5, 0.38, [0, 0.15, 0.02]);
  K.sprite(dragonG, violetHot, 0.9, 0.28, [0, 0.12, 0.04]);
  const dragonEmbers = [];
  for (let i = 0; i < 5; i++) {
    const b = addMesh(dragonG, new THREE.OctahedronGeometry(0.027, 0), i % 2 ? mGold : mCyan, [0, 0, 0]);
    dragonEmbers.push({ mesh: b, phase: i * 1.25 });
  }

  /* ----- Brush and ambience ----- */
  const brush = new THREE.Group();
  brush.name = "lol:brush";
  K.group.add(brush);
  const bushSpots = [[0.42, -1.26, 0.8], [-1.05, 0.76, 0.62], [1.4, -0.22, 0.6], [0.68, 1.24, 0.7], [-1.46, -0.86, 0.55]];
  for (const [bx, bz, bs] of bushSpots) {
    const g = new THREE.Group();
    g.position.set(bx, T + 0.06, bz);
    g.scale.setScalar(bs);
    brush.add(g);
    addMesh(g, new THREE.IcosahedronGeometry(0.15, 1), mGrass, [0, 0.16, 0], [0.2, 0.3, 0], [1.15, 0.9, 1]);
    addMesh(g, new THREE.IcosahedronGeometry(0.12, 1), mGrassLight, [0.14, 0.14, 0.04], [0, 0, 0], [1, 0.86, 1]);
    addMesh(g, new THREE.IcosahedronGeometry(0.1, 0), mGrass, [-0.12, 0.12, 0.06]);
    addMesh(g, new THREE.OctahedronGeometry(0.028, 0), basic("#a9ffef"), [0.05, 0.32, 0.07]);
  }
  const moteCoords = [];
  const rr = seeded(6621);
  for (let i = 0; i < 44; i++) {
    const a = rr() * TAU;
    const r = 0.8 + rr() * 1.5;
    moteCoords.push(Math.cos(a) * r, -0.35 + rr() * 0.95, Math.sin(a) * r);
  }
  const motes = K.points(K.group, moteCoords, cyan, 0.05, 0.48);

  /* ----- Animation ----- */
  const animate = (time) => {
    for (const d of riverDrops) {
      const u = (time * d.speed + d.offset) % 1;
      const p = riverCurve.getPointAt(u);
      const y = T + 0.083 + Math.sin(u * Math.PI * 6 + d.offset * 8) * 0.008;
      d.bead.position.set(p.x, y, p.z);
      d.bead.rotation.y = time * 1.3 + d.offset * 4;
      if (d.sprite) {
        d.sprite.position.set(p.x, y, p.z);
        const k = Math.sin(Math.PI * u);
        d.sprite.material.opacity = 0.1 + 0.42 * k;
        d.sprite.scale.setScalar(0.18 + 0.15 * k);
      }
    }
    for (const r of ripples) {
      const k = (time * 0.32 + r.phase) % 1;
      r.mesh.scale.setScalar(0.6 + k * 1.1);
      r.mesh.material.opacity = 0.4 * (1 - k);
    }
    dome.material.opacity = 0.11 + 0.035 * Math.sin(time * 1.4);
    ward.position.y = baseLocalY + 0.44 + Math.sin(time * 1.5) * 0.035;
    ward.rotation.y = time * 0.34;
    wardGem.rotation.y = time * 0.8;
    scanRing.rotation.z = time * 0.5;
    scanRing.position.y = baseLocalY + 0.3 + Math.sin(time * 1.2) * 0.06;
    scanRing2.rotation.z = -time * 0.36;
    scanRing2.position.y = baseLocalY + 0.5 + Math.sin(time * 1.2 + 1.6) * 0.05;
    orbitArcs.forEach((arc, i) => { arc.rotation.y = time * 0.12 + i * 1.25; });
    for (const c of minionEntries) {
      const prog = (time * 0.075 + c.phase) % 1;
      const u = c.team === 0 ? 0.13 + 0.35 * prog : 0.87 - 0.35 * prog;
      const p = midCurve.getPointAt(clamp(u, 0, 1));
      const tan = midCurve.getTangentAt(clamp(u, 0, 1));
      const dirX = c.team === 0 ? tan.x : -tan.x;
      const dirZ = c.team === 0 ? tan.z : -tan.z;
      const nx = -tan.z;
      const nz = tan.x;
      const fade = smoothstep(0, 0.12, prog) * (1 - smoothstep(0.86, 1, prog));
      c.group.position.set(p.x + nx * c.laneOffset, T + 0.056 + Math.abs(Math.sin(time * 4.2 + c.phase * 8)) * 0.025, p.z + nz * c.laneOffset);
      c.group.rotation.y = -Math.atan2(dirZ, dirX);
      c.group.scale.setScalar(0.001 + fade * 0.93);
      c.group.visible = fade > 0.02;
    }
    golem.position.y = campBaseY + 0.15 + Math.sin(time * 1.3) * 0.02;
    golem.rotation.y = Math.sin(time * 0.5) * 0.2;
    buffCrystal.rotation.y = time * 0.9;
    buffCrystal.position.y = campBaseY + 0.33 + Math.sin(time * 1.7) * 0.02;
    for (const c of critters) {
      c.group.position.y = campBaseY + 0.15 + Math.sin(time * 2.3 + c.phase) * 0.012;
      c.group.rotation.y = Math.sin(time * 0.9 + c.phase) * 0.25;
    }
    dragonG.position.y = 0.03 + Math.sin(time * 1.25) * 0.055;
    dragonG.rotation.y = -0.35 + Math.sin(time * 0.45) * 0.22;
    for (let i = 0; i < wings.length; i++) wings[i].rotation.x = Math.sin(time * 1.8 + i * 0.4) * 0.2;
    for (const e of dragonEmbers) {
      const a = time * 0.8 + e.phase;
      e.mesh.position.set(Math.cos(a) * 0.46, 0.12 + Math.sin(a * 1.8) * 0.14, Math.sin(a) * 0.34);
      e.mesh.rotation.y = time * 2 + e.phase;
    }
    for (const b of baseCores) {
      b.core.position.y = 0.66 + Math.sin(time * 1.3 + b.phase) * 0.035;
      b.core.rotation.y = time * (b.phase ? -0.3 : 0.3);
    }
    motes.rotation.y = time * 0.02;
  };
  return finishScene(K, animate);
}

/* ------------------------------------------------------------------ */
/*  07 · 原神 / 七元素反应轮盘                                           */
/* ------------------------------------------------------------------ */

function buildGenshin(ctx) {
  const K = new Kit(ctx, {
    id: "genshin",
    accent: "#ff6b4a",
    accent2: "#3b9dff",
    offsetY: -0.1,
    radius: 2.95,
  });
  const R = 2.04;
  const ORB_Y = 0.26;
  const BASE_TOP = -0.66;
  const gold = colorOf("#f2d49a");
  const elements = [
    { id: "pyro", angle: 90, color: "#ff6047", sigil: "flame" },
    { id: "hydro", angle: 38.57, color: "#3b9dff", sigil: "drop" },
    { id: "anemo", angle: -12.86, color: "#2fe0c4", sigil: "swirl" },
    { id: "electro", angle: -64.29, color: "#b073ff", sigil: "bolt" },
    { id: "dendro", angle: -115.71, color: "#7ddc55", sigil: "leaf" },
    { id: "cryo", angle: -167.14, color: "#9cefff", sigil: "flake" },
    { id: "geo", angle: 141.43, color: "#ffc94a", sigil: "cube" },
  ];
  const byId = {};
  for (const e of elements) {
    e.colorC = colorOf(e.color);
    e.pos = polar(R, e.angle, ORB_Y);
    byId[e.id] = e;
  }

  const mBase = std("#17132f", { emissive: "#0a071a", emissiveIntensity: 0.45, roughness: 0.56, metalness: 0.26 });
  const mBaseMid = std("#25204c", { emissive: "#100d27", emissiveIntensity: 0.42, roughness: 0.48, metalness: 0.28 });
  const mBaseTop = std("#2d2858", { emissive: "#13102e", emissiveIntensity: 0.42, roughness: 0.44, metalness: 0.28 });
  const mGold = std(gold, { emissive: gold, emissiveIntensity: 0.36, roughness: 0.32, metalness: 0.44 });
  const mGoldDim = std("#8f7b58", { emissive: gold, emissiveIntensity: 0.16, roughness: 0.48, metalness: 0.34 });
  const mPale = std("#d9d1e9", { emissive: "#6a6084", emissiveIntensity: 0.24, roughness: 0.44, metalness: 0.2 });

  /* ----- Astrolabe plinth ----- */
  const base = new THREE.Group();
  base.name = "genshin:astrolabe";
  K.group.add(base);
  addCyl(base, 2.56, 2.7, 0.16, mBase, [0, -0.95, 0], [0, 0, 0], 72);
  addCyl(base, 2.46, 2.58, 0.12, mBaseMid, [0, -0.79, 0], [0, 0, 0], 72);
  addCyl(base, 2.38, 2.48, 0.08, mBaseTop, [0, -0.69, 0], [0, 0, 0], 72);
  addFlatArc(base, 2.62, 0.036, mGold, [0, -0.875, 0], TAU, 0, 10);
  addMesh(base, new THREE.CircleGeometry(2.82, 64), addMat("#8e7bff", 0.09), [0, -1.1, 0], [-Math.PI / 2, 0, 0]);
  addFlatArc(base, 2.78, 0.02, addMat("#b8a6ff", 0.3), [0, -1.105, 0], TAU * 0.8, 0.5, 6);
  addFlatArc(base, 2.96, 0.012, addMat(gold, 0.24), [0, -1.11, 0], TAU * 0.6, 2.2, 6);
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * TAU;
    const p = polar(2.48, (a * 180) / Math.PI, -0.665);
    addBox(base, [i % 7 === 0 ? 0.16 : 0.09, 0.026, 0.04], i % 7 === 0 ? mGold : mGoldDim, [p.x, p.y, p.z], [0, -(a + Math.PI / 2), 0]);
  }
  // seven coloured arc segments around the rim
  for (const e of elements) {
    const arc = TAU / 7 - 0.07;
    const start = THREE.MathUtils.degToRad(e.angle) - arc / 2;
    addFlatArc(base, 2.43, 0.038, addMat(e.color, 0.74), [0, BASE_TOP + 0.018, 0], arc, start, 8);
    addFlatArc(base, 2.43, 0.08, addMat(e.color, 0.1), [0, BASE_TOP + 0.014, 0], arc, start, 6);
  }
  for (const [rad, op] of [[2.1, 0.34], [1.68, 0.3], [1.06, 0.3], [0.68, 0.38]]) {
    addFlatArc(base, rad, 0.014, addMat(gold, op), [0, BASE_TOP + 0.016, 0], TAU, 0, 6);
  }
  // radial spokes toward each element seat
  for (const e of elements) {
    const a = THREE.MathUtils.degToRad(e.angle);
    const p = polar(1.08, e.angle, BASE_TOP + 0.018);
    addBox(base, [1.88, 0.012, 0.026], addMat(e.color, 0.24), [Math.cos(a) * 0.93, BASE_TOP + 0.02, Math.sin(a) * 0.93], [0, -a, 0]);
    // dais + light beam for each orb
    addCyl(base, 0.34, 0.41, 0.3, mBaseMid, [e.pos.x, -0.51, e.pos.z], [0, 0, 0], 8);
    addCyl(base, 0.29, 0.34, 0.06, mBaseTop, [e.pos.x, -0.325, e.pos.z], [0, 0, 0], 8);
    addFlatArc(base, 0.31, 0.024, addMat(e.color, 0.82), [e.pos.x, -0.315, e.pos.z], TAU, 0, 8);
    addFlatArc(base, 0.24, 0.014, mGold, [e.pos.x, -0.31, e.pos.z], TAU * 0.72, -a, 6);
    addCyl(base, 0.055, 0.17, 0.4, addMat(e.color, 0.14), [e.pos.x, -0.14, e.pos.z], [0, 0, 0], 14, true);
    for (let k = 0; k < 3; k++) {
      const aa = (k / 3) * TAU + a * 0.4;
      addMesh(base, new THREE.OctahedronGeometry(0.04, 0), basic(shade(e.color, 0.25), { opacity: 0.9, transparent: true }), [e.pos.x + Math.cos(aa) * 0.3, -0.29, e.pos.z + Math.sin(aa) * 0.3]);
    }
  }

  /* ----- Central elemental core ----- */
  addCyl(base, 0.68, 0.78, 0.15, mBaseMid, [0, -0.59, 0], [0, 0, 0], 28);
  addCyl(base, 0.47, 0.63, 0.16, mBaseTop, [0, -0.43, 0], [0, 0, 0], 24);
  addFlatArc(base, 0.52, 0.024, mGold, [0, -0.34, 0], TAU, 0, 8);
  addCyl(base, 0.15, 0.36, 0.32, mPale, [0, -0.17, 0], [0, 0, 0], 16);
  addCyl(base, 0.25, 0.19, 0.09, mGold, [0, 0.02, 0], [0, 0, 0], 16);
  addFlatArc(base, 0.34, 0.016, mGold, [0, 0.075, 0], TAU, 0, 8);
  for (let i = 0; i < 7; i++) {
    const e = elements[i];
    const p = polar(0.69, e.angle, -0.52);
    addMesh(base, new THREE.OctahedronGeometry(0.055, 0), std(e.colorC, { emissive: e.colorC, emissiveIntensity: 0.9, roughness: 0.25 }), [p.x, p.y, p.z], [0, 0, 0.4], [0.8, 1.3, 0.8]);
    K.sprite(base, e.color, 0.42, 0.38, [p.x, p.y + 0.03, p.z]);
  }
  const coreGroup = new THREE.Group();
  coreGroup.position.set(0, 0.51, 0);
  base.add(coreGroup);
  const coreMat = std("#fff2ca", { emissive: "#ffd37a", emissiveIntensity: 1.0, roughness: 0.22, metalness: 0.16, flatShading: true });
  addMesh(coreGroup, new THREE.IcosahedronGeometry(0.27, 1), coreMat);
  addMesh(coreGroup, new THREE.SphereGeometry(0.35, 24, 16), addMat("#fff2c8", 0.2));
  addMesh(coreGroup, new THREE.IcosahedronGeometry(0.42, 1), basic("#ffe9b0", { wireframe: true, transparent: true, opacity: 0.22, depthWrite: false }));
  const coreHalo = K.sprite(coreGroup, "#ffe6ae", 2.05, 0.5, [0, 0, 0]);
  const coreHaloSmall = K.sprite(coreGroup, "#ffffff", 0.95, 0.38, [0, 0, 0]);
  const gyroA = addMesh(coreGroup, new THREE.TorusGeometry(0.57, 0.022, 8, 48), mGold, [0, 0, 0], [1.05, 0.2, 0.25]);
  const gyroB = addMesh(coreGroup, new THREE.TorusGeometry(0.68, 0.016, 7, 48), mGoldDim, [0, 0, 0], [0.35, 0.95, 0.65]);
  const gyroC = addMesh(coreGroup, new THREE.TorusGeometry(0.48, 0.014, 6, 44), mPale, [0, 0, 0], [1.5, 0.5, 0.1]);
  const coreOrbit = [];
  for (let i = 0; i < 7; i++) {
    const e = elements[i];
    const b = addMesh(coreGroup, new THREE.OctahedronGeometry(0.032, 0), basic(shade(e.color, 0.3), { opacity: 0.95, transparent: true }), [0, 0, 0]);
    coreOrbit.push({ mesh: b, phase: (i / 7) * TAU, color: e.color, height: (i % 3 - 1) * 0.12 });
  }

  /* ----- Element orbs ----- */
  const orbInfos = [];
  for (const e of elements) {
    const anchor = K.anchor(e.id, [e.pos.x, ORB_Y, e.pos.z]);
    const floatG = new THREE.Group();
    anchor.add(floatG);
    const coreM = std(shade(e.colorC, 0.22), { emissive: e.colorC, emissiveIntensity: 1.0, roughness: 0.24, metalness: 0.16, flatShading: true });
    addMesh(floatG, new THREE.IcosahedronGeometry(0.195, 1), coreM);
    addMesh(floatG, new THREE.SphereGeometry(0.245, 20, 14), addMat(e.color, 0.2));
    addMesh(floatG, new THREE.IcosahedronGeometry(0.285, 1), basic(e.color, { wireframe: true, transparent: true, opacity: 0.25, depthWrite: false }));
    const ringMat = addMat(e.color, 0.7);
    const ring = addMesh(floatG, new THREE.TorusGeometry(0.36, 0.019, 7, 40), ringMat, [0, 0, 0], [1.1, 0.25, 0.2]);
    addMesh(floatG, new THREE.TorusGeometry(0.43, 0.011, 6, 40), addMat(shade(e.colorC, 0.35), 0.45), [0, 0, 0], [0.35, 1.0, 0.55]);
    const halo = K.sprite(floatG, e.color, 1.35, 0.38, [0, 0, 0]);
    const halo2 = K.sprite(floatG, shade(e.colorC, 0.4), 0.58, 0.34, [0, 0, 0]);
    // original element sigils, one geometric accent floating above each orb
    const sigil = new THREE.Group();
    sigil.position.set(0, 0.37, 0);
    floatG.add(sigil);
    const sMat = std(shade(e.colorC, 0.45), { emissive: e.colorC, emissiveIntensity: 0.9, roughness: 0.28, metalness: 0.12, flatShading: true });
    const sg = new THREE.Group();
    sigil.add(sg);
    if (e.sigil === "flame") {
      addMesh(sg, new THREE.ConeGeometry(0.075, 0.22, 5), sMat, [0, 0.02, 0]);
      addMesh(sg, new THREE.ConeGeometry(0.053, 0.15, 5), sMat, [-0.085, -0.04, 0.01], [0, 0, 0.55]);
      addMesh(sg, new THREE.ConeGeometry(0.053, 0.15, 5), sMat, [0.085, -0.04, 0.01], [0, 0, -0.55]);
    } else if (e.sigil === "drop") {
      addMesh(sg, new THREE.SphereGeometry(0.07, 12, 9), sMat, [0, -0.045, 0], [0, 0, 0], [0.9, 1, 0.9]);
      addMesh(sg, new THREE.ConeGeometry(0.062, 0.15, 12), sMat, [0, 0.06, 0]);
    } else if (e.sigil === "swirl") {
      for (let i = 0; i < 3; i++) {
        addMesh(sg, new THREE.TorusGeometry(0.085, 0.019, 5, 20, Math.PI * 1.2), sMat, [0, 0, 0], [0.2, 0, i * (TAU / 3)]);
      }
    } else if (e.sigil === "bolt") {
      addBox(sg, [0.055, 0.15, 0.045], sMat, [-0.03, 0.045, 0], [0, 0, 0.55]);
      addBox(sg, [0.055, 0.15, 0.045], sMat, [0.03, -0.045, 0], [0, 0, 0.55]);
    } else if (e.sigil === "leaf") {
      addMesh(sg, new THREE.SphereGeometry(0.085, 10, 7), sMat, [-0.03, 0.02, 0], [0, 0, 0.55], [1.6, 0.42, 0.5]);
      addMesh(sg, new THREE.SphereGeometry(0.07, 10, 7), sMat, [0.07, 0.04, 0], [0, 0, -0.65], [1.4, 0.38, 0.45]);
      addBox(sg, [0.02, 0.16, 0.02], sMat, [0, -0.03, 0], [0, 0, 0.45]);
    } else if (e.sigil === "flake") {
      for (let i = 0; i < 3; i++) addBox(sg, [0.025, 0.22, 0.025], sMat, [0, 0, 0], [0, 0, (i * Math.PI) / 3]);
      addMesh(sg, new THREE.OctahedronGeometry(0.05, 0), sMat, [0, 0, 0], [0, 0, 0]);
    } else {
      addBox(sg, [0.15, 0.15, 0.15], sMat, [0, 0, 0], [0.5, 0.45, 0.25]);
      addMesh(sg, new THREE.TorusGeometry(0.125, 0.018, 5, 20), sMat, [0, 0, 0], [1.1, 0.3, 0.4]);
    }
    orbInfos.push({ e, anchor, floatG, coreM, ring, ringMat, halo, halo2, sigil: sg, phase: THREE.MathUtils.degToRad(e.angle) });
  }

  /* ----- Reaction arcs & particles ----- */
  const reactionDefs = {
    vaporize: { a: "pyro", b: "hydro", midR: 1.58, midAngle: 64.3, y: 1.06, main: "#b8f8ff", alt: "#ffb8cc", glow: "#63efff" },
    melt: { a: "pyro", b: "cryo", midR: 1.36, midAngle: 141.43, y: 1.14, main: "#ffd27a", alt: "#d6fbff", glow: "#ffbd6b" },
    overload: { a: "pyro", b: "electro", midR: 1.36, midAngle: 12.86, y: 1.17, main: "#ff9cf0", alt: "#c3a2ff", glow: "#e879f9" },
  };
  const reactions = {};
  const reactionRoot = new THREE.Group();
  reactionRoot.name = "genshin:reactions";
  K.group.add(reactionRoot);
  for (const [key, def] of Object.entries(reactionDefs)) {
    const A = byId[def.a];
    const B = byId[def.b];
    const p0 = A.pos.clone().add(new THREE.Vector3(0, 0.07, 0));
    const p1 = B.pos.clone().add(new THREE.Vector3(0, 0.07, 0));
    const mid = polar(def.midR, def.midAngle, def.y);
    const ctrl = mid.clone().multiplyScalar(2).sub(p0.clone().add(p1).multiplyScalar(0.5));
    const curve = new THREE.QuadraticBezierCurve3(p0, ctrl, p1);
    const coreMat = addMat(def.main, 0.85);
    const glowMat = addMat(def.glow, 0.14);
    const core = addTubeCurve(reactionRoot, curve, 0.032, coreMat, { segments: 72, radial: 8 });
    const glowTube = addTubeCurve(reactionRoot, curve, 0.088, glowMat, { segments: 60, radial: 7 });
    const altTube = addTubeCurve(reactionRoot, curve, 0.012, addMat(def.alt, 0.72), { segments: 72, radial: 5 });
    const particles = [];
    for (let i = 0; i < 7; i++) {
      const bead = addMesh(reactionRoot, new THREE.SphereGeometry(0.047, 10, 8), basic(shade(def.main, 0.25), { opacity: 0.98, transparent: false }), [0, 0, 0]);
      const halo = K.sprite(reactionRoot, def.glow, 0.36, 0.72, [0, 0, 0]);
      particles.push({ bead, halo, offset: i / 7, speed: 0.38 + (i % 2) * 0.08 });
    }
    const bursts = [];
    for (let i = 0; i < 2; i++) {
      const ring = addMesh(reactionRoot, new THREE.TorusGeometry(0.18, 0.02, 6, 32), addMat(i ? def.alt : def.main, 0.8), [mid.x, mid.y, mid.z], [Math.PI / 2 + (i ? 0.5 : 0), 0, i ? 0.3 : 0]);
      bursts.push({ mesh: ring, phase: i * 0.5 });
    }
    const star = addMesh(reactionRoot, new THREE.OctahedronGeometry(0.105, 0), basic(shade(def.main, 0.35), { opacity: 0.96, transparent: true }), [mid.x, mid.y, mid.z], [0.3, 0.4, 0.2], [0.85, 1.4, 0.85]);
    const starHalo = K.sprite(reactionRoot, def.glow, 1.15, 0.5, [mid.x, mid.y, mid.z]);
    reactions[key] = { def, curve, core, glowTube, altTube, coreMat, glowMat, altMat: altTube.material, particles, bursts, star, starHalo, mid };
  }

  let variant = "vaporize";
  const applyVariant = (next) => {
    variant = next;
    const def = reactionDefs[next];
    for (const info of orbInfos) {
      const active = info.e.id === def.a || info.e.id === def.b;
      info.floatG.scale.setScalar(active ? 1.12 : 1.0);
      info.coreM.emissiveIntensity = active ? 1.4 : 0.82;
      if (info.halo) info.halo.material.opacity = active ? 0.58 : 0.3;
      if (info.halo2) info.halo2.material.opacity = active ? 0.48 : 0.24;
      info.ringMat.opacity = active ? 0.92 : 0.42;
    }
    const glowCol = colorOf(def.glow);
    coreMat.emissive.copy(glowCol);
    coreMat.color.copy(mixColor(glowCol, "#ffffff", 0.55));
    if (coreHalo) coreHalo.material.color.copy(glowCol);
    if (coreHaloSmall) coreHaloSmall.material.opacity = 0.38;
    for (const [key, r] of Object.entries(reactions)) {
      const on = key === next;
      r.coreMat.opacity = on ? 0.93 : 0.16;
      r.glowMat.opacity = on ? 0.17 : 0.025;
      r.altMat.opacity = on ? 0.8 : 0.14;
      for (const p of r.particles) {
        p.bead.visible = on;
        if (p.halo) p.halo.visible = on;
      }
      for (const b of r.bursts) b.mesh.visible = on;
      r.star.visible = on;
      if (r.starHalo) r.starHalo.visible = on;
    }
  };
  applyVariant("vaporize");

  const animate = (time) => {
    for (const info of orbInfos) {
      const ph = info.phase;
      info.floatG.position.y = Math.sin(time * 1.15 + ph * 1.7) * 0.045;
      info.floatG.rotation.y = Math.sin(time * 0.55 + ph) * 0.22;
      info.ring.rotation.z = time * 0.32 + ph;
      info.sigil.rotation.y = Math.sin(time * 0.9 + ph * 2) * 0.45;
      info.sigil.position.y = 0.37 + Math.sin(time * 1.7 + ph * 1.3) * 0.025;
    }
    coreGroup.position.y = 0.51 + Math.sin(time * 1.05) * 0.03;
    gyroA.rotation.z = time * 0.3;
    gyroA.rotation.x = 1.05 + Math.sin(time * 0.5) * 0.16;
    gyroB.rotation.z = -time * 0.22;
    gyroB.rotation.y = time * 0.28;
    gyroC.rotation.x = 1.5 + Math.sin(time * 0.6 + 1) * 0.2;
    if (coreHalo) coreHalo.material.opacity = 0.42 + 0.1 * Math.sin(time * 1.7);
    for (const o of coreOrbit) {
      const a = time * 0.55 + o.phase;
      o.mesh.position.set(Math.cos(a) * 0.84, o.height + Math.sin(a * 2 + o.phase) * 0.08, Math.sin(a) * 0.84);
      o.mesh.rotation.y = time * 1.4 + o.phase;
    }
    for (const [key, r] of Object.entries(reactions)) {
      const on = key === variant;
      if (!on) continue;
      const pulse = 0.5 + 0.5 * Math.sin(time * 2.4);
      r.coreMat.opacity = 0.82 + 0.1 * pulse;
      r.glowMat.opacity = 0.13 + 0.05 * pulse;
      for (const p of r.particles) {
        const u = (time * p.speed + p.offset) % 1;
        const pt = r.curve.getPointAt(u);
        p.bead.position.copy(pt);
        p.bead.scale.setScalar(0.55 + 0.55 * Math.sin(Math.PI * u));
        if (p.halo) {
          p.halo.position.copy(pt);
          p.halo.material.opacity = 0.18 + 0.58 * Math.sin(Math.PI * u);
          p.halo.scale.setScalar(0.24 + 0.28 * Math.sin(Math.PI * u));
        }
      }
      for (const b of r.bursts) {
        const k = (time * 0.72 + b.phase) % 1;
        b.mesh.scale.setScalar(0.55 + k * 2.4);
        b.mesh.material.opacity = 0.72 * (1 - k);
        b.mesh.rotation.z = time * 0.3 + b.phase;
      }
      r.star.position.y = r.mid.y + Math.sin(time * 1.8) * 0.045;
      r.star.rotation.y = time * 0.8;
      if (r.starHalo) {
        r.starHalo.position.y = r.star.position.y;
        r.starHalo.material.opacity = 0.38 + 0.18 * pulse;
        r.starHalo.scale.setScalar(1.0 + 0.22 * pulse);
      }
    }
  };
  const handleVariant = (id) => {
    if (!reactionDefs[id]) return false;
    applyVariant(id);
    return true;
  };
  return finishScene(K, animate, handleVariant);
}

/* ------------------------------------------------------------------ */
/*  08 · 鸣潮 / 共鸣与协奏环                                             */
/* ------------------------------------------------------------------ */

function buildWuthering(ctx) {
  const K = new Kit(ctx, {
    id: "wuthering",
    accent: "#a78bfa",
    accent2: "#2dd4bf",
    offsetY: -0.1,
    radius: 3.05,
  });
  const violet = K.accent;
  const teal = K.accent2;
  const pink = colorOf("#f0a6ff");
  const pale = colorOf("#efe8ff");
  const mDark = std("#141026", { emissive: "#080612", emissiveIntensity: 0.46, roughness: 0.5, metalness: 0.28 });
  const mDark2 = std("#211b3f", { emissive: "#0f0b22", emissiveIntensity: 0.42, roughness: 0.44, metalness: 0.3 });
  const mViolet = std(violet, { emissive: violet, emissiveIntensity: 0.62, roughness: 0.3, metalness: 0.2 });
  const mTeal = std(teal, { emissive: teal, emissiveIntensity: 0.68, roughness: 0.28, metalness: 0.18 });
  const mPink = std(pink, { emissive: pink, emissiveIntensity: 0.62, roughness: 0.3, metalness: 0.18 });
  const mPale = std(pale, { emissive: "#8d7ec2", emissiveIntensity: 0.34, roughness: 0.36, metalness: 0.26 });
  const mGold = std("#d8c38f", { emissive: "#8e7333", emissiveIntensity: 0.38, roughness: 0.3, metalness: 0.44 });
  const mVioletGlow = addMat(violet, 0.68);
  const mTealGlow = addMat(teal, 0.68);
  const mPinkGlow = addMat(pink, 0.62);
  const mGoldGlow = addMat("#e4d2a0", 0.52);

  /* ----- Plinth ----- */
  const base = new THREE.Group();
  base.name = "wuthering:plinth";
  K.group.add(base);
  addCyl(base, 2.56, 2.7, 0.16, mDark, [0, -0.95, 0], [0, 0, 0], 72);
  addCyl(base, 2.44, 2.58, 0.12, mDark2, [0, -0.8, 0], [0, 0, 0], 72);
  addCyl(base, 2.34, 2.44, 0.08, mDark, [0, -0.7, 0], [0, 0, 0], 72);
  addFlatArc(base, 2.62, 0.036, mGold, [0, -0.875, 0], TAU, 0, 10);
  addMesh(base, new THREE.CircleGeometry(2.82, 64), addMat(violet, 0.085), [0, -1.1, 0], [-Math.PI / 2, 0, 0]);
  addFlatArc(base, 2.78, 0.02, addMat(teal, 0.28), [0, -1.105, 0], TAU * 0.8, 0.6, 6);
  addFlatArc(base, 2.96, 0.012, addMat(pink, 0.22), [0, -1.11, 0], TAU * 0.6, 2.0, 6);
  for (const [rad, col, op, arc, st] of [[2.34, teal, 0.46, TAU * 0.72, 0.4], [2.12, violet, 0.42, TAU * 0.66, 2.4], [1.72, teal, 0.32, TAU, 0], [1.18, violet, 0.34, TAU * 0.7, 1.1], [0.68, pink, 0.4, TAU * 0.6, 3.0]]) {
    addFlatArc(base, rad, 0.018, addMat(col, op), [0, -0.655, 0], arc, st, 7);
    if (arc === TAU) addFlatArc(base, rad, 0.05, addMat(col, 0.08), [0, -0.658, 0], arc, st, 6);
  }
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * TAU;
    const p = polar(2.48, (a * 180) / Math.PI, -0.66);
    addBox(base, [i % 6 === 0 ? 0.17 : 0.085, 0.026, 0.036], i % 6 === 0 ? mGold : (i % 2 ? mTealGlow : mVioletGlow), [p.x, p.y, p.z], [0, -(a + Math.PI / 2), 0]);
  }
  // seven standing tuning pins around the rim
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + 0.35;
    const p = polar(2.3, (a * 180) / Math.PI, -0.65);
    addCyl(base, 0.045, 0.075, 0.12, mDark2, [p.x, p.y + 0.06, p.z], [0, 0, 0], 10);
    addMesh(base, new THREE.OctahedronGeometry(0.07, 0), i % 2 ? mTeal : mViolet, [p.x, p.y + 0.2, p.z], [0.2, i, 0.1], [0.8, 1.45, 0.8]);
    K.sprite(base, i % 2 ? teal : violet, 0.5, 0.45, [p.x, p.y + 0.21, p.z]);
    addFlatArc(base, 0.11, 0.014, mGold, [p.x, p.y + 0.11, p.z], TAU, 0, 6);
  }

  /* ----- Concentric concerto rings ----- */
  const concerto = K.spaceAnchor("concerto", [0, -0.2, 2.28]);
  const ringDefs = [
    { r: 0.86, y: 0.16, tube: 0.024, col: teal, op: 0.74 },
    { r: 1.22, y: 0.055, tube: 0.027, col: violet, op: 0.68 },
    { r: 1.6, y: -0.06, tube: 0.03, col: teal, op: 0.72 },
    { r: 1.98, y: -0.17, tube: 0.026, col: violet, op: 0.62 },
    { r: 2.32, y: -0.275, tube: 0.034, col: teal, op: 0.7 },
  ];
  for (const rd of ringDefs) {
    addFlatArc(concerto, rd.r, rd.tube, addMat(rd.col, rd.op), [0, rd.y, 0], TAU, 0, 8);
    addFlatArc(concerto, rd.r, rd.tube * 2.8, addMat(rd.col, 0.085), [0, rd.y - 0.004, 0], TAU, 0, 6);
  }
  // overlaid segmented arcs that slowly turn like orbiting sheet music
  const spinArcs = [];
  for (const [r, y, col, arc, st, speed] of [[2.08, -0.1, pink, 0.72, 0.4, 0.18], [2.2, -0.2, teal, 0.55, 2.6, -0.14], [1.74, 0.01, violet, 0.48, 4.2, 0.22], [1.42, 0.02, pale, 0.42, 1.3, -0.2]]) {
    const m = addFlatArc(concerto, r, 0.019, addMat(col, 0.68), [0, y, 0], arc, st, 6);
    spinArcs.push({ mesh: m, speed, st });
  }
  const ringMotes = [];
  for (let i = 0; i < 10; i++) {
    const rr = ringDefs[i % ringDefs.length].r;
    const m = addMesh(concerto, new THREE.OctahedronGeometry(0.035, 0), i % 3 === 0 ? mGold : (i % 2 ? mTeal : mViolet), [0, -0.35 + i * 0.055, 0]);
    const s = K.sprite(concerto, i % 2 ? violet : teal, 0.38, 0.36, [0, 0, 0]);
    ringMotes.push({ mesh: m, sprite: s, radius: rr, y: ringDefs[i % ringDefs.length].y + 0.06, phase: i * 0.73, speed: 0.16 + (i % 3) * 0.05 });
  }

  /* ----- Central resonator ----- */
  const resonance = K.anchor("resonance", [0, 0.64, 0]);
  addCyl(resonance, 0.56, 0.68, 0.12, mDark2, [0, -1.24, 0], [0, 0, 0], 28);
  addCyl(resonance, 0.38, 0.52, 0.16, mPale, [0, -1.1, 0], [0, 0, 0], 24);
  addFlatArc(resonance, 0.5, 0.026, mGold, [0, -1.01, 0], TAU, 0, 8);
  addCyl(resonance, 0.24, 0.36, 0.34, mDark, [0, -0.85, 0], [0, 0, 0], 18);
  addCyl(resonance, 0.19, 0.25, 0.1, mGold, [0, -0.66, 0], [0, 0, 0], 16);
  addFlatArc(resonance, 0.25, 0.024, mTealGlow, [0, -0.61, 0], TAU, 0, 8);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI / 4;
    addBeam(resonance, [Math.cos(a) * 0.36, -0.98, Math.sin(a) * 0.36], [Math.cos(a) * 0.28, -0.68, Math.sin(a) * 0.28], 0.016, mGold, 6);
  }
  // twin tuning-fork prongs cradling the central crystal
  const prongs = [];
  for (const side of [-1, 1]) {
    const pts = [[side * 0.14, -0.64, 0], [side * 0.3, -0.54, 0], [side * 0.46, -0.3, 0], [side * 0.5, 0.08, 0], [side * 0.46, 0.42, 0], [side * 0.34, 0.66, 0]];
    addTube(resonance, pts, 0.048, mPale, { segments: 44, radial: 8 });
    addTube(resonance, pts.map(([x, y, z]) => [x, y, z + 0.045]), 0.016, mTealGlow, { segments: 44, radial: 6 });
    addTube(resonance, pts.map(([x, y, z]) => [x, y, z - 0.045]), 0.014, mVioletGlow, { segments: 44, radial: 6 });
    const tip = addMesh(resonance, new THREE.OctahedronGeometry(0.075, 0), side < 0 ? mTeal : mViolet, [side * 0.34, 0.72, 0], [0.2, 0.4, 0.1], [0.8, 1.5, 0.8]);
    K.sprite(resonance, side < 0 ? teal : violet, 0.62, 0.42, [side * 0.34, 0.73, 0]);
    addFlatArc(resonance, 0.075, 0.014, mGold, [side * 0.34, 0.63, 0], TAU, 0, 6);
    prongs.push({ tip, side });
  }
  addFlatArc(resonance, 0.27, 0.024, mGold, [0, -0.6, 0], TAU, 0, 8);
  addMesh(resonance, new THREE.TorusGeometry(0.27, 0.035, 8, 32), mDark2, [0, -0.54, 0], [Math.PI / 2, 0, 0]);
  const crystalG = new THREE.Group();
  crystalG.position.set(0, 0.07, 0);
  resonance.add(crystalG);
  const mCrystal = std(shade(teal, 0.32), { emissive: teal, emissiveIntensity: 1.15, roughness: 0.2, metalness: 0.18, flatShading: true });
  const crystal = addMesh(crystalG, new THREE.OctahedronGeometry(0.21, 0), mCrystal, [0, 0, 0], [0.12, 0.4, 0.08], [0.86, 1.58, 0.86]);
  addMesh(crystalG, new THREE.OctahedronGeometry(0.095, 0), basic("#eafffb", { opacity: 0.95, transparent: true }), [0, 0.02, 0], [0, 0.3, 0], [0.7, 1.65, 0.7]);
  addMesh(crystalG, new THREE.SphereGeometry(0.3, 20, 14), addMat(teal, 0.18));
  const ringA = addMesh(crystalG, new THREE.TorusGeometry(0.35, 0.018, 7, 40), addMat(pale, 0.76), [0, 0, 0], [1.05, 0.22, 0.2]);
  const ringB = addMesh(crystalG, new THREE.TorusGeometry(0.45, 0.015, 6, 42), addMat(violet, 0.66), [0, 0, 0], [0.42, 0.95, 0.55]);
  const ringC = addMesh(crystalG, new THREE.TorusGeometry(0.52, 0.012, 6, 44), addMat(teal, 0.46), [0, 0, 0], [1.45, 0.2, 0.4]);
  const crystalHalo = K.sprite(crystalG, teal, 1.8, 0.5, [0, 0, 0]);
  const crystalHalo2 = K.sprite(crystalG, violet, 0.95, 0.32, [0, 0, 0]);
  const resMotes = [];
  for (let i = 0; i < 6; i++) {
    const b = addMesh(resonance, new THREE.OctahedronGeometry(0.032, 0), i % 2 ? mTeal : mPink, [0, 0, 0]);
    resMotes.push({ mesh: b, phase: i * 1.05, radius: 0.56 + (i % 2) * 0.16, y: 0.2 + (i % 3) * 0.22 });
  }

  /* ----- Echo cores orbiting a local echo well ----- */
  const echo = K.anchor("echo", [1.16, 0.38, 0.92]);
  addCyl(echo, 0.12, 0.2, 0.07, mDark2, [0, -0.44, 0], [0, 0, 0], 18);
  addFlatArc(echo, 0.17, 0.018, mTealGlow, [0, -0.4, 0], TAU, 0, 8);
  addFlatArc(echo, 0.25, 0.012, mGoldGlow, [0, -0.42, 0], TAU * 0.7, 1.0, 6);
  addCyl(echo, 0.018, 0.05, 0.36, addMat(teal, 0.22), [0, -0.22, 0], [0, 0, 0], 10, true);
  const echoOrbit = new THREE.Group();
  echoOrbit.rotation.set(0.42, 0.15, 0.24);
  echo.add(echoOrbit);
  addMesh(echoOrbit, new THREE.TorusGeometry(0.48, 0.014, 6, 48), addMat(teal, 0.48), [0, 0, 0], [Math.PI / 2, 0, 0]);
  addMesh(echoOrbit, new THREE.TorusGeometry(0.58, 0.011, 5, 48, TAU * 0.55), addMat(violet, 0.42), [0, 0, 0], [Math.PI / 2, 0, 0.4]);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.4;
    addMesh(echoOrbit, new THREE.OctahedronGeometry(0.035, 0), mGold, [Math.cos(a) * 0.48, 0.02, Math.sin(a) * 0.48]);
  }
  const echoCores = [];
  for (let i = 0; i < 3; i++) {
    const col = i === 0 ? teal : i === 1 ? violet : pink;
    const mat = i === 0 ? mTeal : i === 1 ? mViolet : mPink;
    const g = new THREE.Group();
    echoOrbit.add(g);
    const core = addMesh(g, new THREE.IcosahedronGeometry(0.085, 1), mat, [0, 0, 0], [0, 0, 0], [1, 1, 1]);
    addMesh(g, new THREE.TorusGeometry(0.145, 0.015, 6, 28), addMat(col, 0.74), [0, 0, 0], [1.1, 0.25, 0.2]);
    addMesh(g, new THREE.TorusGeometry(0.18, 0.01, 5, 28), addMat(shade(col, 0.35), 0.5), [0, 0, 0], [0.4, 0.9, 0.6]);
    K.sprite(g, col, 0.85, 0.5, [0, 0, 0]);
    K.sprite(g, shade(col, 0.4), 0.42, 0.38, [0, 0, 0]);
    const trail = [];
    for (let t = 1; t <= 4; t++) {
      trail.push(addMesh(echoOrbit, new THREE.SphereGeometry(0.03 - t * 0.003, 7, 6), addMat(col, 0.52 - t * 0.09), [0, 0, 0]));
    }
    echoCores.push({ group: g, trail, phase: i * (TAU / 3), color: col });
  }
  K.sprite(echo, teal, 1.1, 0.25, [0, 0.0, 0]);
  K.sprite(echo, violet, 0.85, 0.22, [0, 0.0, 0]);
  addFlatArc(echo, 0.62, 0.012, addMat(violet, 0.35), [0, 0.01, 0], TAU, 0, 6);

  /* ----- Forte crescendo bars ----- */
  const forte = K.anchor("forte", [-1.32, 0.42, 0.82]);
  addCyl(forte, 0.58, 0.64, 0.08, mDark2, [0, -1.02, 0], [0, 0, 0], 28);
  addFlatArc(forte, 0.58, 0.018, mGoldGlow, [0, -0.975, 0], TAU * 0.86, 0.5, 8);
  addFlatArc(forte, 0.49, 0.014, mTealGlow, [0, -0.97, 0], TAU * 0.7, 0.9, 6);
  const barHeights = [0.26, 0.34, 0.44, 0.55, 0.68, 0.82, 0.98];
  const bars = [];
  for (let i = 0; i < barHeights.length; i++) {
    const h = barHeights[i];
    const x = -0.42 + i * 0.14;
    const z = 0.2 - Math.pow(x / 0.42, 2) * 0.24;
    const col = i % 2 ? violet : teal;
    const mat = i % 2 ? mViolet : mTeal;
    addCyl(forte, 0.058, 0.075, 0.05, mGold, [x, -0.955, z], [0, 0, 0], 10);
    addFlatArc(forte, 0.07, 0.012, addMat(col, 0.76), [x, -0.926, z], TAU, 0, 6);
    const g = new THREE.Group();
    g.position.set(x, -0.93, z);
    forte.add(g);
    addCyl(g, 0.03, 0.05, h, mat, [0, h / 2, 0], [0, 0, 0], 8);
    addCyl(g, 0.022, 0.035, h * 0.76, addMat(shade(col, 0.35), 0.36), [0, h / 2, 0.034], [0, 0, 0], 6);
    const cap = addMesh(g, new THREE.OctahedronGeometry(0.062, 0), basic(shade(col, 0.35), { opacity: 0.96, transparent: true }), [0, h + 0.045, 0], [0.1, 0.3, 0], [0.85, 1.35, 0.85]);
    const halo = K.sprite(g, col, 0.6, 0.48, [0, h + 0.05, 0]);
    addFlatArc(g, 0.085, 0.013, mGoldGlow, [0, h + 0.01, 0], TAU, 0, 6);
    bars.push({ group: g, cap, halo, height: h, phase: i * 0.55, baseY: -0.93 });
  }
  const forteCurve = smoothCurve([-0.46, 0.08, 0.34, 0.62, 0.92, 1.2, 1.46].map((h, i) => {
    const x = -0.42 + i * 0.14;
    return [x, -0.93 + h + 0.13, 0.2 - Math.pow(x / 0.42, 2) * 0.24 - 0.05];
  }), false, 0.5);
  addTubeCurve(forte, forteCurve, 0.018, mGoldGlow, { segments: 44, radial: 6 });
  addTubeCurve(forte, forteCurve, 0.044, addMat(pink, 0.13), { segments: 44, radial: 6 });
  const forteStar = addMesh(forte, new THREE.OctahedronGeometry(0.095, 0), mPink, [0.46, 0.64, 0.08], [0.2, 0.4, 0.3], [0.85, 1.35, 0.85]);
  const forteStarHalo = K.sprite(forte, pink, 0.95, 0.5, [0.46, 0.65, 0.08]);
  // small "crescendo" wedge lights on the front edge of the forte dais
  for (let i = 0; i < 5; i++) {
    addBox(forte, [0.07 + i * 0.012, 0.025, 0.05], addMat(i % 2 ? violet : teal, 0.72), [-0.28 + i * 0.14, -0.9, 0.53 - Math.abs(i - 2) * 0.03], [0, 0, 0.1]);
  }

  /* ----- Drifting motes ----- */
  const rnd = seeded(8814);
  const coords = [];
  for (let i = 0; i < 56; i++) {
    const a = rnd() * TAU;
    const r = 0.65 + rnd() * 1.75;
    coords.push(Math.cos(a) * r, -0.55 + rnd() * 1.8, Math.sin(a) * r);
  }
  const motes = K.points(K.group, coords, violet, 0.05, 0.5);
  const nearMotes = [];
  for (let i = 0; i < 5; i++) {
    const s = K.sprite(K.group, i % 2 ? violet : teal, 0.34, 0.42, [0, 0, 0]);
    nearMotes.push({ sprite: s, phase: i * 1.3, radius: 1.4 + (i % 2) * 0.35, y: -0.2 + i * 0.18, speed: 0.1 + i * 0.02 });
  }

  /* ----- Animation ----- */
  const animate = (time) => {
    crystalG.position.y = 0.07 + Math.sin(time * 1.15) * 0.055;
    crystal.rotation.y = time * 0.36;
    ringA.rotation.z = time * 0.28;
    ringA.rotation.x = 1.05 + Math.sin(time * 0.6) * 0.14;
    ringB.rotation.z = -time * 0.22;
    ringB.rotation.y = time * 0.25;
    ringC.rotation.z = time * 0.16;
    if (crystalHalo) crystalHalo.material.opacity = 0.43 + 0.1 * Math.sin(time * 1.6);
    if (crystalHalo2) crystalHalo2.material.opacity = 0.27 + 0.08 * Math.sin(time * 1.2 + 1.3);
    for (const p of prongs) {
      p.tip.rotation.y = time * 0.5 * p.side;
      p.tip.position.y = 0.72 + Math.sin(time * 1.35 + p.side) * 0.02;
    }
    for (const m of resMotes) {
      const a = time * 0.55 + m.phase;
      m.mesh.position.set(Math.cos(a) * m.radius, m.y + Math.sin(a * 1.8) * 0.06, Math.sin(a) * m.radius * 0.8);
      m.mesh.rotation.y = time * 1.6 + m.phase;
    }
    for (const a of spinArcs) a.mesh.rotation.y = a.st + time * a.speed;
    for (const m of ringMotes) {
      const a = time * m.speed + m.phase;
      m.mesh.position.set(Math.cos(a) * m.radius, m.y + Math.sin(a * 2.1) * 0.05, Math.sin(a) * m.radius);
      m.mesh.rotation.y = time * 1.8 + m.phase;
      if (m.sprite) {
        m.sprite.position.copy(m.mesh.position);
        m.sprite.material.opacity = 0.22 + 0.16 * Math.sin(a * 2.6 + 1);
      }
    }
    for (const c of echoCores) {
      const a = time * 0.85 + c.phase;
      c.group.position.set(Math.cos(a) * 0.48, Math.sin(a * 1.4) * 0.05, Math.sin(a) * 0.48);
      c.group.rotation.y = time * 1.1 + c.phase;
      c.group.rotation.z = Math.sin(a * 2) * 0.2;
      c.trail.forEach((t, ti) => {
        const ta = a - (ti + 1) * 0.16;
        t.position.set(Math.cos(ta) * 0.48, Math.sin(ta * 1.4) * 0.05, Math.sin(ta) * 0.48);
        t.scale.setScalar(1 - ti * 0.18);
      });
    }
    echoOrbit.rotation.x = 0.42 + Math.sin(time * 0.35) * 0.08;
    echoOrbit.rotation.z = 0.24 + Math.sin(time * 0.28 + 1) * 0.07;
    for (const b of bars) {
      const wave = 0.5 + 0.5 * Math.sin(time * 2.25 - b.phase);
      b.group.scale.y = 0.9 + 0.16 * wave;
      b.cap.rotation.y = time * 0.7 + b.phase;
      if (b.halo) {
        b.halo.position.y = b.height * (0.9 + 0.16 * wave) + 0.05;
        b.halo.material.opacity = 0.28 + 0.28 * wave;
        b.halo.scale.setScalar(0.42 + 0.24 * wave);
      }
    }
    forteStar.rotation.y = time * 0.7;
    forteStar.position.y = 0.64 + Math.sin(time * 1.5) * 0.035;
    if (forteStarHalo) {
      forteStarHalo.position.y = forteStar.position.y;
      forteStarHalo.material.opacity = 0.34 + 0.16 * Math.sin(time * 1.9);
    }
    motes.rotation.y = time * 0.024;
    for (const m of nearMotes) {
      const a = time * m.speed + m.phase;
      if (m.sprite) {
        m.sprite.position.set(Math.cos(a) * m.radius, m.y + Math.sin(a * 2.4) * 0.1, Math.sin(a) * m.radius * 0.8);
        m.sprite.material.opacity = 0.24 + 0.18 * Math.sin(a * 2 + 1.2);
      }
    }
  };
  return finishScene(K, animate);
}

/* ------------------------------------------------------------------ */
/*  09 · 三角洲 / 撤离沙盘                                               */
/* ------------------------------------------------------------------ */

function buildDelta(ctx) {
  const K = new Kit(ctx, {
    id: "delta",
    accent: "#ffc15a",
    accent2: "#86e36b",
    offsetY: 0.08,
    radius: 2.95,
  });
  const amber = K.accent;
  const green = K.accent2;
  const red = colorOf("#ff5148");
  const cream = colorOf("#f6e7c6");
  const gold = colorOf("#e3c37d");
  const T = -0.72;

  const mPlinth = std("#1b211d", { emissive: "#0a0e0c", emissiveIntensity: 0.42, roughness: 0.72, metalness: 0.2 });
  const mTrim = std("#8a6a3b", { emissive: "#4b3217", emissiveIntensity: 0.3, roughness: 0.52, metalness: 0.3 });
  const mAmber = std(amber, { emissive: amber, emissiveIntensity: 0.62, roughness: 0.34, metalness: 0.18 });
  const mGreen = std(green, { emissive: green, emissiveIntensity: 0.66, roughness: 0.3, metalness: 0.16 });
  const mRed = std(red, { emissive: red, emissiveIntensity: 0.62, roughness: 0.34, metalness: 0.18 });
  const mAmberGlow = addMat(amber, 0.68);
  const mGreenGlow = addMat(green, 0.68);
  const mRedGlow = addMat(red, 0.62);
  const mDarkMetal = std("#25343a", { emissive: "#0d171b", emissiveIntensity: 0.36, roughness: 0.42, metalness: 0.36 });
  const mSteel = std("#61757b", { emissive: "#223033", emissiveIntensity: 0.28, roughness: 0.38, metalness: 0.4 });
  const mGold = std("#e0b773", { emissive: "#936a24", emissiveIntensity: 0.38, roughness: 0.32, metalness: 0.42 });
  const mOlive = std("#4d6648", { emissive: "#1a2a17", emissiveIntensity: 0.34, roughness: 0.82, metalness: 0.05 });
  const mSand = std("#b68c55", { emissive: "#4e3519", emissiveIntensity: 0.36, roughness: 0.82, metalness: 0.05 });

  /* ----- Floating terrain tiles ----- */
  const board = new THREE.Group();
  board.name = "delta:terrain";
  K.group.add(board);
  addRoundedSlab(board, 4.46, 3.48, 0.36, 0.15, -0.96, mPlinth, 0.035);
  addRoundedSlab(board, 4.34, 3.36, 0.34, 0.06, -0.9, mTrim, 0.025);
  addMesh(board, new THREE.CircleGeometry(2.28, 48), addMat(green, 0.07), [0, -1.16, 0], [-Math.PI / 2, 0, 0]);
  addFlatArc(board, 2.34, 0.018, addMat(amber, 0.22), [0, -1.155, 0], TAU * 0.78, 0.5, 6);
  addFlatArc(board, 2.55, 0.012, addMat(green, 0.2), [0, -1.16, 0], TAU * 0.62, 2.0, 6);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    addBox(board, [0.46, 0.035, 0.075], mGold, [sx * 2.04, -0.885, sz * 1.58], [0, sx * sz * 0.62, 0]);
    addBox(board, [0.075, 0.035, 0.46], mGold, [sx * 2.04, -0.885, sz * 1.58], [0, sx * sz * 0.62, 0]);
  }
  const tileCols = [-1.56, -0.78, 0, 0.78, 1.56];
  const tileRows = [-1.08, -0.36, 0.36, 1.08];
  const tilePalette = [
    ["#987449", "#bd955c"], ["#5c7148", "#79905a"], ["#486247", "#66825a"],
    ["#8d6c44", "#b18757"], ["#5c6457", "#7b8471"],
  ];
  const tileMats = tilePalette.map(([a, b]) => [
    std(a, { emissive: "#291d0e", emissiveIntensity: 0.34, roughness: 0.86, metalness: 0.04 }),
    std(b, { emissive: "#322513", emissiveIntensity: 0.32, roughness: 0.84, metalness: 0.04 }),
  ]);
  for (let c = 0; c < 5; c++) {
    for (let r = 0; r < 4; r++) {
      const idx = [0, 1, 2, 1, 0, 2, 0, 3, 1, 2, 1, 4, 0, 2, 0, 1, 2, 3, 1, 0][c * 4 + r] ?? 0;
      const x = tileCols[c];
      const z = tileRows[r];
      addBox(board, [0.72, 0.155, 0.72], tileMats[idx][0], [x, -0.84, z]);
      addBox(board, [0.68, 0.046, 0.68], tileMats[idx][1], [x, -0.745, z]);
      addBox(board, [0.68, 0.018, 0.1], tileMats[Math.min(4, idx + 1)][1], [x, -0.714, z - 0.29]);
      // small embedded marker cubes / pebbles
      if ((c + r * 2) % 5 === 0) {
        addBox(board, [0.12, 0.03, 0.07], mAmberGlow, [x - 0.2, -0.708, z + 0.2], [0, 0.3, 0]);
      }
      if ((c * 3 + r) % 7 === 0) {
        addMesh(board, new THREE.DodecahedronGeometry(0.055, 0), idx % 2 ? mSteel : mGold, [x + 0.23, -0.69, z - 0.2], [0.3, c, 0.2]);
      }
    }
  }
  // grass tufts and low scrub on the edges
  for (const [gx, gz, s] of [[-1.92, 1.28, 0.9], [-0.98, -1.3, 0.85], [0.78, -1.36, 0.75], [1.86, -1.26, 0.8], [1.98, 1.22, 0.7]]) {
    addCyl(board, 0.025, 0.05, 0.15 * s, mOlive, [gx, T + 0.075, gz], [0.1, 0, 0.2], 6);
    addMesh(board, new THREE.IcosahedronGeometry(0.11 * s, 1), mOlive, [gx, T + 0.2 * s, gz], [0.2, gx, 0.1], [1.2, 0.72, 1]);
    addMesh(board, new THREE.IcosahedronGeometry(0.075 * s, 1), std("#6a8352", { roughness: 0.84 }), [gx + 0.14 * s, T + 0.15 * s, gz + 0.05], [0, 0, 0], [1.1, 0.7, 1]);
  }

  /* ----- Extraction pad ----- */
  const extract = K.anchor("extract", [-1.4, T + 0.05, 0.74]);
  addCyl(extract, 0.5, 0.58, 0.07, mDarkMetal, [0, -0.02, 0], [0, 0, 0], 32);
  addCyl(extract, 0.44, 0.5, 0.04, mSteel, [0, 0.03, 0], [0, 0, 0], 32);
  addMesh(extract, new THREE.CircleGeometry(0.4, 28), addMat(green, 0.17), [0, 0.054, 0], [-Math.PI / 2, 0, 0]);
  addFlatArc(extract, 0.47, 0.032, mGreenGlow, [0, 0.058, 0], TAU, 0, 8);
  addFlatArc(extract, 0.35, 0.016, addMat(amber, 0.8), [0, 0.064, 0], TAU * 0.68, 0.7, 6);
  addFlatArc(extract, 0.35, 0.016, addMat(amber, 0.8), [0, 0.064, 0], TAU * 0.68, 0.7 + Math.PI, 6);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 0.4;
    const x = Math.cos(a) * 0.22;
    const z = Math.sin(a) * 0.22;
    addMesh(extract, new THREE.ConeGeometry(0.06, 0.14, 3), basic(shade(green, 0.25), { opacity: 0.92, transparent: true }), [x, 0.075, z], [Math.PI / 2, 0, -a + Math.PI / 2], [1, 1, 0.35]);
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.7;
    const p = [Math.cos(a) * 0.52, 0.06, Math.sin(a) * 0.52];
    addCyl(extract, 0.025, 0.04, 0.16, mDarkMetal, p, [0, 0, 0], 7);
    addMesh(extract, new THREE.OctahedronGeometry(0.04, 0), mGreen, [p[0], 0.17, p[2]]);
    K.sprite(extract, green, 0.34, 0.42, [p[0], 0.18, p[2]]);
  }
  addCyl(extract, 0.05, 0.37, 0.9, addMat(green, 0.08), [0, 0.48, 0], [0, 0, 0], 20, true);
  const extractHover = addMesh(extract, new THREE.TorusGeometry(0.31, 0.016, 6, 36), addMat(green, 0.7), [0, 0.68, 0], [Math.PI / 2, 0, 0]);
  const extractHover2 = addMesh(extract, new THREE.TorusGeometry(0.26, 0.014, 6, 32), addMat(amber, 0.66), [0, 0.86, 0], [Math.PI / 2, 0, 0]);
  const extractGem = addMesh(extract, new THREE.OctahedronGeometry(0.075, 0), mGreen, [0, 1.04, 0], [0.2, 0.4, 0.1], [0.84, 1.4, 0.84]);
  K.sprite(extract, green, 0.95, 0.42, [0, 0.68, 0]);
  K.sprite(extract, amber, 0.6, 0.34, [0, 0.68, 0]);

  /* ----- Extraction beacon ----- */
  const beacon = K.anchor("beacon", [-1.35, T + 0.62, 0.03]);
  addCyl(beacon, 0.34, 0.42, 0.08, mDarkMetal, [0, -0.58, 0], [0, 0, 0], 28);
  addFlatArc(beacon, 0.35, 0.022, mAmberGlow, [0, -0.535, 0], TAU, 0, 8);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 0.5;
    addBeam(beacon, [Math.cos(a) * 0.33, -0.52, Math.sin(a) * 0.33], [Math.cos(a) * 0.11, 0.0, Math.sin(a) * 0.11], 0.026, mSteel, 7);
    addCyl(beacon, 0.075, 0.09, 0.07, mSteel, [Math.cos(a) * 0.33, -0.52, Math.sin(a) * 0.33], [0, 0, 0], 10);
    addFlatArc(beacon, 0.075, 0.014, mGreenGlow, [Math.cos(a) * 0.33, -0.47, Math.sin(a) * 0.33], TAU, 0, 6);
  }
  addCyl(beacon, 0.115, 0.19, 0.56, mDarkMetal, [0, -0.23, 0], [0, 0, 0], 16);
  addFlatArc(beacon, 0.16, 0.023, mGold, [0, -0.42, 0], TAU, 0, 8);
  addFlatArc(beacon, 0.15, 0.02, mGreenGlow, [0, 0.02, 0], TAU, 0, 8);
  addCyl(beacon, 0.075, 0.12, 0.2, mAmber, [0, 0.15, 0], [0, 0, 0], 12);
  const beaconGem = addMesh(beacon, new THREE.OctahedronGeometry(0.11, 0), mGreen, [0, 0.36, 0], [0.15, 0.5, 0.1], [0.86, 1.45, 0.86]);
  addMesh(beacon, new THREE.TorusGeometry(0.2, 0.016, 6, 30), addMat(green, 0.74), [0, 0.36, 0], [1.05, 0.2, 0.2]);
  addCyl(beacon, 0.055, 0.075, 0.95, addMat(green, 0.34), [0, 0.9, 0], [0, 0, 0], 14, true);
  addCyl(beacon, 0.18, 0.28, 1.3, addMat(amber, 0.06), [0, 0.9, 0], [0, 0, 0], 20, true);
  addCyl(beacon, 0.03, 0.05, 1.08, basic(shade(green, 0.5), { opacity: 0.55, transparent: true }), [0, 0.93, 0], [0, 0, 0], 10, true);
  K.sprite(beacon, green, 1.65, 0.34, [0, 0.64, 0]);
  K.sprite(beacon, amber, 0.9, 0.32, [0, 0.4, 0]);
  const beaconRings = [];
  for (let i = 0; i < 3; i++) {
    const r = addMesh(beacon, new THREE.TorusGeometry(0.25, 0.014, 6, 34), addMat(green, 0.7), [0, 0.3, 0], [Math.PI / 2, 0, 0]);
    beaconRings.push({ mesh: r, phase: i / 3 });
  }
  const beaconBits = [];
  for (let i = 0; i < 4; i++) {
    const b = addMesh(beacon, new THREE.OctahedronGeometry(0.03, 0), i % 2 ? mAmber : mGreen, [0, 0, 0]);
    beaconBits.push({ mesh: b, phase: i * 1.5 });
  }

  /* ----- Supply crates ----- */
  const crate = K.anchor("crate", [0.22, T + 0.3, 0.62]);
  const mCrate = std("#b77b3e", { emissive: "#5b3715", emissiveIntensity: 0.34, roughness: 0.64, metalness: 0.08 });
  const mCrateDark = std("#7d512a", { emissive: "#38220f", emissiveIntensity: 0.32, roughness: 0.68, metalness: 0.08 });
  const mStrap = std("#3c5a3c", { emissive: "#182b18", emissiveIntensity: 0.32, roughness: 0.66, metalness: 0.1 });
  const mLatch = std(gold, { emissive: gold, emissiveIntensity: 0.74, roughness: 0.3, metalness: 0.36 });
  const makeCrate = (parent, pos, size, rotY, open = false) => {
    const g = new THREE.Group();
    g.position.set(pos[0], pos[1], pos[2]);
    g.rotation.y = rotY;
    parent.add(g);
    const [w, h, d] = size;
    addBox(g, [w, h, d], mCrate, [0, 0, 0]);
    addBox(g, [w + 0.025, h * 0.14, d + 0.025], mCrateDark, [0, h * 0.5 - h * 0.05, 0]);
    addBox(g, [w + 0.025, h * 0.1, d + 0.025], mCrateDark, [0, -h * 0.5 + h * 0.07, 0]);
    for (const sx of [-1, 1]) {
      addBox(g, [w * 0.11, h + 0.02, d + 0.035], mStrap, [sx * w * 0.3, 0, 0]);
      addBox(g, [w + 0.035, h + 0.02, d * 0.11], mStrap, [0, 0, sx * d * 0.3]);
    }
    addBox(g, [w * 0.22, h * 0.2, d * 0.06], mLatch, [0, h * 0.08, d * 0.5 + 0.018]);
    addBox(g, [w * 0.11, h * 0.045, d * 0.075], mGreenGlow, [0, h * 0.08, d * 0.5 + 0.038]);
    addFlatArc(g, w * 0.28, 0.012, mGold, [0, h * 0.36, d * 0.5 + 0.022], TAU, 0, 6);
    if (open) {
      addBox(g, [w, h * 0.12, d * 0.64], mCrateDark, [0, h * 0.56, -d * 0.22], [0.48, 0, 0]);
      addCyl(g, 0.055, 0.055, h * 0.42, mGreen, [-w * 0.18, h * 0.25, 0.02], [0, 0, 0.1], 10);
      addCyl(g, 0.04, 0.04, h * 0.36, mAmber, [w * 0.16, h * 0.2, -0.02], [0, 0, -0.12], 10);
    }
    return g;
  };
  makeCrate(crate, [0, -0.1, 0], [0.46, 0.38, 0.4], 0.06);
  makeCrate(crate, [0.02, 0.22, -0.02], [0.36, 0.23, 0.32], 0.28);
  makeCrate(crate, [0.48, -0.16, 0.1], [0.28, 0.27, 0.28], -0.24, true);
  const pickup = addMesh(crate, new THREE.OctahedronGeometry(0.085, 0), mGreen, [0.02, 0.65, -0.02], [0.2, 0.4, 0.1], [0.86, 1.4, 0.86]);
  const pickupHalo = K.sprite(crate, green, 0.8, 0.46, [0.02, 0.65, -0.02]);
  addFlatArc(crate, 0.18, 0.016, mGreenGlow, [0.02, 0.62, -0.02], TAU, 0, 8);

  /* ----- Hazard zone ----- */
  const hazard = K.anchor("hazard", [0.86, T + 0.3, -0.54]);
  const hb = -0.3;
  addCyl(hazard, 0.56, 0.6, 0.045, mDarkMetal, [0, hb + 0.02, 0], [0, 0, 0], 32);
  addMesh(hazard, new THREE.CircleGeometry(0.54, 32), addMat(red, 0.22), [0, hb + 0.048, 0], [-Math.PI / 2, 0, 0]);
  addFlatArc(hazard, 0.56, 0.03, mRedGlow, [0, hb + 0.055, 0], TAU, 0, 8);
  addFlatArc(hazard, 0.42, 0.016, addMat("#ffd0a6", 0.6), [0, hb + 0.06, 0], TAU * 0.64, 0.5, 6);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    addBox(hazard, [0.17, 0.035, 0.075], i % 2 ? mRedGlow : basic("#ffe4b0", { opacity: 0.76, transparent: true }), [Math.cos(a) * 0.6, hb + 0.058, Math.sin(a) * 0.6], [0, -(a + Math.PI / 2), 0]);
  }
  const hDome = addMesh(hazard, new THREE.SphereGeometry(0.55, 32, 18, 0, TAU, 0, Math.PI / 2), glassMat(red, 0.2, { blending: THREE.NormalBlending }), [0, hb + 0.03, 0]);
  addMesh(hazard, new THREE.SphereGeometry(0.55, 24, 14, 0, TAU, 0, Math.PI / 2), addMat(red, 0.08), [0, hb + 0.03, 0]);
  for (const elev of [28, 55]) {
    const rad = THREE.MathUtils.degToRad(elev);
    addFlatArc(hazard, 0.55 * Math.cos(rad), 0.009, addMat("#ffb1a8", 0.64), [0, hb + 0.03 + 0.55 * Math.sin(rad), 0], TAU, 0, 6);
  }
  addFlatArc(hazard, 0.25, 0.014, addMat("#ffc5b5", 0.7), [0, hb + 0.33, 0], TAU, 0, 6);
  const hWarn = addMesh(hazard, new THREE.OctahedronGeometry(0.1, 0), mRed, [0, hb + 0.68, 0], [0.15, 0.4, 0.1], [0.9, 1.45, 0.9]);
  addMesh(hazard, new THREE.TorusGeometry(0.2, 0.016, 6, 30), addMat(red, 0.7), [0, hb + 0.68, 0], [1.05, 0.25, 0.2]);
  K.sprite(hazard, red, 1.25, 0.42, [0, hb + 0.6, 0]);
  K.sprite(hazard, "#ffd6b0", 0.55, 0.34, [0, hb + 0.68, 0.06]);
  const hazardMotes = [];
  for (let i = 0; i < 12; i++) {
    const b = addMesh(hazard, new THREE.OctahedronGeometry(0.028 + (i % 3) * 0.008, 0), i % 3 === 0 ? mAmberGlow : mRedGlow, [0, 0, 0]);
    hazardMotes.push({ mesh: b, phase: i * 0.71, radius: 0.15 + (i % 4) * 0.085, y: hb + 0.12 + (i % 5) * 0.055 });
  }
  const hBurst = [];
  for (let i = 0; i < 2; i++) {
    const r = addMesh(hazard, new THREE.TorusGeometry(0.3, 0.013, 5, 28), addMat("#ffc4b0", 0.58), [0, hb + 0.28, 0], [Math.PI / 2, 0, 0]);
    hBurst.push({ mesh: r, phase: i * 0.5 });
  }

  /* ----- Extraction route ----- */
  const routePts = [[1.7, 1.14], [1.24, 1.05], [0.82, 1.18], [0.4, 1.06], [-0.02, 1.14], [-0.46, 0.98], [-0.86, 0.86], [-1.16, 0.78]];
  const route = K.spaceAnchor("route", [0.38, T + 0.07, 1.1]);
  const routeCurve = flatCurve(routePts);
  addMesh(route, ribbonGeometry(routePts, 0.16, T + 0.05, { samples: 72 }).geometry, addMat(amber, 0.13));
  const routeDashes = [];
  for (let i = 1; i < 27; i++) {
    const u = i / 27;
    const p = routeCurve.getPointAt(u);
    const tan = routeCurve.getTangentAt(u);
    const mat = i % 2 ? mAmberGlow : mGreenGlow;
    const m = addBox(route, [0.17, 0.022, 0.075], mat, [p.x, T + 0.065, p.z], [0, -Math.atan2(tan.z, tan.x), 0]);
    routeDashes.push({ mesh: m, phase: i * 0.4 });
  }
  for (const u of [0.18, 0.4, 0.65, 0.86]) {
    const p = routeCurve.getPointAt(u);
    const tan = routeCurve.getTangentAt(u).normalize();
    const c = addMesh(route, new THREE.ConeGeometry(0.07, 0.18, 3), basic(shade(green, 0.4), { opacity: 0.95, transparent: true }), [p.x, T + 0.09, p.z]);
    c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan);
    c.scale.set(1, 1, 0.38);
  }
  // insertion point ring
  addFlatArc(route, 0.2, 0.022, mAmberGlow, [1.7, T + 0.06, 1.14], TAU, 0, 8);
  addFlatArc(route, 0.26, 0.012, mGreenGlow, [1.7, T + 0.058, 1.14], TAU * 0.72, 0.7, 6);
  const routePulses = [];
  for (let i = 0; i < 4; i++) {
    const bead = addMesh(route, new THREE.SphereGeometry(0.05, 10, 8), basic("#fff2c7", { opacity: 0.98, transparent: false }), [0, 0, 0]);
    const halo = K.sprite(route, green, 0.46, 0.68, [0, 0, 0]);
    routePulses.push({ bead, halo, offset: i / 4, speed: 0.055 + (i % 2) * 0.012 });
  }

  /* ----- Ambience ----- */
  const rnd = seeded(9411);
  const coords = [];
  for (let i = 0; i < 34; i++) {
    const a = rnd() * TAU;
    const r = 0.9 + rnd() * 1.5;
    coords.push(Math.cos(a) * r, -0.45 + rnd() * 1.2, Math.sin(a) * r);
  }
  const motes = K.points(K.group, coords, amber, 0.05, 0.5);

  /* ----- Animation ----- */
  const animate = (time) => {
    extractHover.rotation.z = time * 0.3;
    extractHover.position.y = 0.68 + Math.sin(time * 1.4) * 0.04;
    extractHover2.rotation.z = -time * 0.22;
    extractHover2.position.y = 0.86 + Math.sin(time * 1.4 + 1.3) * 0.04;
    extractGem.rotation.y = time * 0.6;
    extractGem.position.y = 1.04 + Math.sin(time * 1.6) * 0.035;
    beaconGem.position.y = 0.36 + Math.sin(time * 1.5) * 0.025;
    beaconGem.rotation.y = time * 0.55;
    for (const r of beaconRings) {
      const k = (time * 0.42 + r.phase) % 1;
      r.mesh.position.y = 0.25 + k * 0.78;
      r.mesh.scale.setScalar(0.65 + k * 0.85);
      r.mesh.material.opacity = 0.66 * (1 - k) * Math.min(1, k * 8);
    }
    for (const b of beaconBits) {
      const a = time * 0.7 + b.phase;
      b.mesh.position.set(Math.cos(a) * 0.24, 0.38 + Math.sin(a * 1.7) * 0.13, Math.sin(a) * 0.24);
      b.mesh.rotation.y = time * 2 + b.phase;
    }
    pickup.position.y = 0.65 + Math.sin(time * 1.6) * 0.035;
    pickup.rotation.y = time * 0.7;
    if (pickupHalo) {
      pickupHalo.position.y = pickup.position.y;
      pickupHalo.material.opacity = 0.38 + 0.14 * Math.sin(time * 2.0);
    }
    hDome.material.opacity = 0.18 + 0.035 * Math.sin(time * 1.35);
    hWarn.position.y = hb + 0.68 + Math.sin(time * 1.4) * 0.035;
    hWarn.rotation.y = time * 0.55;
    for (const m of hazardMotes) {
      const a = time * 0.48 + m.phase;
      m.mesh.position.set(Math.cos(a) * m.radius, m.y + Math.sin(a * 2.2 + m.phase) * 0.07, Math.sin(a) * m.radius);
      m.mesh.rotation.y = time * 1.6 + m.phase;
    }
    for (const b of hBurst) {
      const k = (time * 0.5 + b.phase) % 1;
      b.mesh.scale.setScalar(0.55 + k * 1.3);
      b.mesh.material.opacity = 0.46 * (1 - k);
    }
    for (const d of routeDashes) {
      d.mesh.material.opacity = 0.66 + 0.2 * Math.sin(time * 2.2 + d.phase);
    }
    for (const p of routePulses) {
      const u = (time * p.speed + p.offset) % 1;
      const pt = routeCurve.getPointAt(u);
      p.bead.position.set(pt.x, T + 0.11 + Math.sin(u * Math.PI) * 0.035, pt.z);
      p.bead.scale.setScalar(0.7 + 0.4 * Math.sin(Math.PI * u));
      if (p.halo) {
        p.halo.position.copy(p.bead.position);
        p.halo.material.opacity = 0.18 + 0.46 * Math.sin(Math.PI * u);
        p.halo.scale.setScalar(0.26 + 0.24 * Math.sin(Math.PI * u));
      }
    }
    motes.rotation.y = time * 0.02;
  };
  return finishScene(K, animate);
}

/* ------------------------------------------------------------------ */
/*  10 · Java / JVM 内存与垃圾回收                                       */
/* ------------------------------------------------------------------ */

function buildJava(ctx) {
  const K = new Kit(ctx, {
    id: "java",
    accent: "#7ef0a0",
    accent2: "#3ee6f0",
    offsetY: -0.04,
    radius: 3.05,
  });
  const green = K.accent;
  const cyan = K.accent2;
  const red = colorOf("#ff705c");
  const amber = colorOf("#ffc766");
  const T = -0.62;

  const mPlinth = std("#0c201f", { emissive: "#04100f", emissiveIntensity: 0.42, roughness: 0.6, metalness: 0.26 });
  const mBoard = std("#102e30", { emissive: "#06191a", emissiveIntensity: 0.4, roughness: 0.68, metalness: 0.16 });
  const mTray = std("#0a1d22", { emissive: "#041012", emissiveIntensity: 0.42, roughness: 0.56, metalness: 0.2 });
  const mFrame = std("#16414a", { emissive: "#0a2930", emissiveIntensity: 0.36, roughness: 0.46, metalness: 0.28 });
  const mFrameTop = std("#1e5660", { emissive: "#0d353d", emissiveIntensity: 0.36, roughness: 0.42, metalness: 0.26 });
  const mDark = std("#0a1b22", { emissive: "#041014", emissiveIntensity: 0.42, roughness: 0.46, metalness: 0.3 });
  const mSteel = std("#5e8c96", { emissive: "#1d4a52", emissiveIntensity: 0.3, roughness: 0.36, metalness: 0.4 });
  const mGreen = std(green, { emissive: green, emissiveIntensity: 0.66, roughness: 0.3, metalness: 0.16 });
  const mCyan = std(cyan, { emissive: cyan, emissiveIntensity: 0.68, roughness: 0.28, metalness: 0.14 });
  const mRed = std(red, { emissive: red, emissiveIntensity: 0.56, roughness: 0.36, metalness: 0.12 });
  const mAmber = std(amber, { emissive: amber, emissiveIntensity: 0.58, roughness: 0.34, metalness: 0.12 });
  const mGreenGlow = addMat(green, 0.68);
  const mCyanGlow = addMat(cyan, 0.68);
  const mRedGlow = addMat(red, 0.62);
  const mGoldGlow = addMat(amber, 0.58);

  /* ----- Lab bench ----- */
  const board = new THREE.Group();
  board.name = "java:lab-bench";
  K.group.add(board);
  addRoundedSlab(board, 4.68, 3.34, 0.36, 0.16, -0.8, mPlinth, 0.035);
  addRoundedSlab(board, 4.54, 3.2, 0.32, 0.12, T, mBoard, 0.03);
  addMesh(board, new THREE.CircleGeometry(2.36, 48), addMat(green, 0.07), [0, -1.0, 0], [-Math.PI / 2, 0, 0]);
  addFlatArc(board, 2.42, 0.018, addMat(green, 0.26), [0, -0.995, 0], TAU * 0.8, 0.5, 6);
  addFlatArc(board, 2.64, 0.012, addMat(cyan, 0.2), [0, -1.0, 0], TAU * 0.6, 2.2, 6);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    addBox(board, [0.42, 0.03, 0.065], mGreenGlow, [sx * 2.12, T + 0.02, sz * 1.49], [0, sx * sz * 0.55, 0]);
    addBox(board, [0.065, 0.03, 0.42], mGreenGlow, [sx * 2.12, T + 0.02, sz * 1.49], [0, sx * sz * 0.55, 0]);
  }
  // etched circuit traces
  for (let i = 0; i < 8; i++) {
    const x = -1.6 + i * 0.46;
    addBox(board, [0.012, 0.008, 2.86], addMat(cyan, 0.11), [x, T + 0.008, 0]);
  }
  for (let i = 0; i < 6; i++) {
    addBox(board, [4.3, 0.008, 0.012], addMat(cyan, 0.11), [0, T + 0.008, -1.36 + i * 0.54]);
  }
  // little bus traces between zones
  for (const [x0, x1, z] of [[-0.3, 0.46, -0.72], [-0.3, 0.46, -0.55], [0.38, 1.02, 0.55], [0.38, 1.02, 0.4]]) {
    addBox(board, [Math.abs(x1 - x0), 0.018, 0.032], addMat(green, 0.36), [(x0 + x1) / 2, T + 0.035, z]);
    addBox(board, [0.07, 0.03, 0.07], mGoldGlow, [x0, T + 0.04, z]);
    addBox(board, [0.07, 0.03, 0.07], mGoldGlow, [x1, T + 0.04, z]);
  }

  /* ----- Heap tray: young (Eden / S0 / S1) + old ----- */
  const heap = K.spaceAnchor("heap", [-1.1, T + 0.42, -0.3]);
  addBox(heap, [1.84, 0.08, 1.8], mTray, [-1.12, T + 0.04, -0.32]);
  addBox(heap, [1.86, 0.03, 0.055], mGreenGlow, [-1.12, T + 0.088, 0.585]);
  addBox(heap, [1.86, 0.03, 0.055], addMat(cyan, 0.42), [-1.12, T + 0.088, -1.225]);
  addBox(heap, [0.055, 0.03, 1.8], addMat(green, 0.42), [-2.04, T + 0.088, -0.32]);
  addBox(heap, [0.055, 0.03, 1.8], addMat(cyan, 0.42), [-0.2, T + 0.088, -0.32]);
  // young sub-panels
  const panels = [
    [-1.65, -0.72, 0.58, 0.84, "#154d3e", green, "eden"],
    [-1.07, -0.72, 0.5, 0.84, "#124654", cyan, "s0"],
    [-0.54, -0.72, 0.48, 0.84, "#154456", cyan, "s1"],
    [-1.12, 0.155, 1.64, 0.78, "#123c44", "#5fb7c7", "old"],
  ];
  for (const [px, pz, pw, pd, pc, gc] of panels) {
    addBox(heap, [pw, 0.028, pd], std(pc, { emissive: gc, emissiveIntensity: 0.26, roughness: 0.54, metalness: 0.18 }), [px, T + 0.092, pz]);
    addFlatArc(heap, Math.min(pw, pd) * 0.42, 0.012, addMat(gc, 0.44), [px, T + 0.112, pz], TAU, 0, 6);
    addBox(heap, [pw * 0.32, 0.02, 0.03], addMat(gc, 0.76), [px - pw * 0.25, T + 0.115, pz + pd * 0.5 - 0.055]);
  }
  for (const dx of [-1.335, -0.805]) addBox(heap, [0.028, 0.05, 0.82], addMat(cyan, 0.52), [dx, T + 0.1, -0.72]);
  addBox(heap, [1.66, 0.04, 0.03], addMat(green, 0.5), [-1.12, T + 0.1, -0.28]);
  for (const [sx, sz] of [[-2.02, 0.57], [-0.22, 0.57], [-2.02, -1.2], [-0.22, -1.2]]) {
    addBox(heap, [0.075, 0.22, 0.075], mFrame, [sx, T + 0.16, sz]);
    addMesh(heap, new THREE.OctahedronGeometry(0.038, 0), mGreen, [sx, T + 0.3, sz]);
  }

  /* ----- Heap objects ----- */
  const objSpecs = [
    { id: "O1", pos: [-1.67, T + 0.34, 0.16], kind: "old", garbage: false },
    { id: "O2", pos: [-1.27, T + 0.5, 0.32], kind: "old", garbage: false },
    { id: "O3", pos: [-0.86, T + 0.36, 0.14], kind: "old", garbage: false },
    { id: "O4", pos: [-0.54, T + 0.5, 0.34], kind: "old", garbage: false },
    { id: "E1", pos: [-1.66, T + 0.33, -0.77], kind: "eden", garbage: false },
    { id: "E2", pos: [-1.44, T + 0.49, -0.98], kind: "eden", garbage: false },
    { id: "S0a", pos: [-1.07, T + 0.34, -0.75], kind: "s0", garbage: false },
    { id: "S1a", pos: [-0.54, T + 0.35, -0.84], kind: "s1", garbage: false },
    { id: "G1", pos: [-1.56, T + 0.39, -0.46], kind: "garbage", garbage: true },
    { id: "G2", pos: [-0.54, T + 0.42, -0.52], kind: "garbage", garbage: true },
    { id: "G3", pos: [-1.02, T + 0.38, 0.44], kind: "garbage", garbage: true },
    { id: "G4", pos: [-0.68, T + 0.52, 0.42], kind: "garbage", garbage: true },
  ];
  const objMap = {};
  const objEntries = [];
  const mObjBody = {
    old: std("#1a6470", { emissive: cyan, emissiveIntensity: 0.4, roughness: 0.34, metalness: 0.26 }),
    eden: std("#2a7d57", { emissive: green, emissiveIntensity: 0.44, roughness: 0.34, metalness: 0.24 }),
    s0: std("#276b76", { emissive: cyan, emissiveIntensity: 0.42, roughness: 0.34, metalness: 0.24 }),
    s1: std("#266f63", { emissive: green, emissiveIntensity: 0.42, roughness: 0.34, metalness: 0.24 }),
    garbage: std("#6b3b32", { emissive: red, emissiveIntensity: 0.32, roughness: 0.46, metalness: 0.16 }),
  };
  const mObjCore = {
    old: basic(shade(cyan, 0.42), { opacity: 0.95, transparent: true }),
    eden: basic(shade(green, 0.42), { opacity: 0.95, transparent: true }),
    s0: basic(shade(cyan, 0.45), { opacity: 0.95, transparent: true }),
    s1: basic(shade(green, 0.45), { opacity: 0.95, transparent: true }),
    garbage: basic(shade(red, 0.35), { opacity: 0.9, transparent: true }),
  };
  function makeObject(spec) {
    const g = new THREE.Group();
    g.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);
    heap.add(g);
    const s = spec.garbage ? 0.9 : spec.kind === "old" ? 1.02 : 0.88;
    g.scale.setScalar(s);
    const isGarbage = spec.garbage;
    const isYoung = spec.kind === "eden" || spec.kind === "s0" || spec.kind === "s1";
    addBox(g, [0.2, 0.2, 0.2], mObjBody[spec.kind], [0, 0, 0]);
    addBox(g, [0.225, 0.028, 0.225], mDark, [0, 0.11, 0]);
    addBox(g, [0.225, 0.028, 0.225], mDark, [0, -0.11, 0]);
    addBox(g, [0.075, 0.075, 0.035], mObjCore[spec.kind], [0, 0.012, 0.112]);
    // reference fields: two little cubes tethered to the object
    addBox(g, [0.062, 0.062, 0.062], isGarbage ? mRed : (isYoung ? mGreen : mCyan), [0.155, -0.045, 0.03]);
    addBox(g, [0.052, 0.052, 0.052], isGarbage ? mAmber : (isYoung ? mCyan : mGreen), [-0.125, -0.07, -0.07]);
    addBox(g, [0.035, 0.035, 0.035], mGoldGlow, [0.14, 0.09, 0.04]);
    addBox(g, [0.15, 0.025, 0.025], isGarbage ? mRedGlow : (isYoung ? mGreenGlow : mCyanGlow), [0, 0.127, 0.06]);
    if (isGarbage) {
      addBox(g, [0.2, 0.02, 0.02], mRedGlow, [0, 0.14, 0.02], [0, 0.35, 0]);
      addBox(g, [0.02, 0.02, 0.2], mRedGlow, [0, 0.14, 0.02], [0, 0.35, 0]);
    }
    const halo = K.sprite(g, isGarbage ? red : (isYoung ? green : cyan), isGarbage ? 0.65 : 0.74, isGarbage ? 0.32 : 0.36, [0, 0, 0.05]);
    return { id: spec.id, group: g, base: spec.pos, garbage: isGarbage, phase: objEntries.length * 0.9, baseScale: s, halo };
  }
  for (const spec of objSpecs) {
    const entry = makeObject(spec);
    objEntries.push(entry);
    objMap[spec.id] = entry;
  }

  /* ----- Metaspace rack ----- */
  const meta = K.anchor("metaspace", [0.92, 0.28, -0.96]);
  addCyl(meta, 0.52, 0.6, 0.12, mFrame, [0, -0.84, 0], [0, 0, 0], 28);
  addFlatArc(meta, 0.54, 0.024, mGreenGlow, [0, -0.775, 0], TAU, 0, 8);
  addFlatArc(meta, 0.42, 0.015, mGoldGlow, [0, -0.77, 0], TAU * 0.7, 0.6, 6);
  addMesh(meta, new THREE.CircleGeometry(0.46, 28), addMat(green, 0.1), [0, -0.775, 0], [-Math.PI / 2, 0, 0]);
  const metaStacks = [[-0.3, 4], [0, 3], [0.3, 4]];
  for (const [cx, count] of metaStacks) {
    addBox(meta, [0.25, 0.055, 0.36], mDark, [cx, -0.73, 0]);
    for (let r = 0; r < count; r++) {
      const y = -0.63 + r * 0.155;
      addBox(meta, [0.255, 0.115, 0.38], mFrame, [cx, y, 0]);
      addBox(meta, [0.21, 0.03, 0.022], mGreenGlow, [cx, y, 0.201]);
      addBox(meta, [0.022, 0.065, 0.02], mCyanGlow, [cx - 0.1, y, 0.202]);
      addBox(meta, [0.12, 0.022, 0.02], mGoldGlow, [cx + 0.035, y + 0.022, 0.202]);
      addBox(meta, [0.255, 0.018, 0.38], mFrameTop, [cx, y + 0.068, 0]);
    }
    addCyl(meta, 0.02, 0.03, 0.1, mSteel, [cx, 0.05, 0], [0, 0, 0], 8);
    addFlatArc(meta, 0.06, 0.012, mGreenGlow, [cx, 0.11, 0], TAU, 0, 6);
  }
  const metaCrystal = addMesh(meta, new THREE.OctahedronGeometry(0.095, 0), mGreen, [0, 0.33, 0], [0.15, 0.4, 0.1], [0.85, 1.5, 0.85]);
  const metaHalo = K.sprite(meta, green, 1.05, 0.42, [0, 0.33, 0]);
  for (const [sx, sz] of [[-0.46, 0.26], [0.46, 0.26], [-0.46, -0.26], [0.46, -0.26]]) {
    addCyl(meta, 0.025, 0.045, 0.2, mSteel, [sx, -0.67, sz], [0, 0, 0], 7);
    addMesh(meta, new THREE.OctahedronGeometry(0.04, 0), mCyan, [sx, -0.54, sz]);
    K.sprite(meta, cyan, 0.34, 0.38, [sx, -0.53, sz]);
  }

  /* ----- JVM stack frames ----- */
  const stack = K.anchor("stack", [1.38, 0.22, 0.88]);
  addCyl(stack, 0.46, 0.54, 0.1, mFrame, [0, -0.78, 0], [0, 0, 0], 28);
  addFlatArc(stack, 0.48, 0.022, mCyanGlow, [0, -0.72, 0], TAU, 0, 8);
  addMesh(stack, new THREE.CircleGeometry(0.4, 28), addMat(cyan, 0.1), [0, -0.72, 0], [-Math.PI / 2, 0, 0]);
  for (const sx of [-1, 1]) {
    addCyl(stack, 0.022, 0.03, 1.0, mSteel, [sx * 0.42, -0.2, -0.24], [0, 0, 0], 8);
    addBox(stack, [0.055, 0.055, 0.055], mGoldGlow, [sx * 0.42, 0.32, -0.24]);
  }
  addBeam(stack, [-0.4, 0.32, -0.26], [0.4, 0.32, -0.26], 0.025, mSteel, 7);
  const stackFrames = [];
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group();
    g.position.set(-0.06 + i * 0.06, -0.42 + i * 0.24, 0.04 - i * 0.02);
    stack.add(g);
    const accentMat = i === 3 ? mGreen : (i % 2 ? mCyan : mGreen);
    const accentGlow = i === 3 ? mGreenGlow : (i % 2 ? mCyanGlow : mGreenGlow);
    addBox(g, [1.0, 0.1, 0.62], i === 3 ? mFrameTop : mFrame, [0, 0, 0]);
    addBox(g, [0.88, 0.022, 0.5], mTray, [0, 0.058, 0]);
    addBox(g, [0.92, 0.028, 0.045], accentGlow, [0, 0.02, 0.325]);
    addBox(g, [0.045, 0.045, 0.62], accentMat, [-0.49, 0, 0.02]);
    addBox(g, [0.045, 0.045, 0.62], accentMat, [0.49, 0, 0.02]);
    // local variables / operand slots on the frame
    const slotColors = i === 3 ? [mGreen, mCyan, mGreen] : (i % 2 ? [mCyan, mGreen, mAmber] : [mGreen, mCyan, mAmber]);
    for (let k = 0; k < 3; k++) {
      addBox(g, [0.075, 0.055, 0.075], slotColors[k], [-0.28 + k * 0.13, 0.095, 0.09]);
    }
    addBox(g, [0.24, 0.032, 0.08], mGoldGlow, [0.24, 0.085, 0.08]);
    addBox(g, [0.1, 0.032, 0.08], accentGlow, [0.26, 0.085, -0.08]);
    addBox(g, [0.2, 0.022, 0.035], mSteel, [0.02, 0.06, -0.17]);
    addMesh(g, new THREE.OctahedronGeometry(0.036, 0), accentMat, [0.4, 0.1, -0.08]);
    stackFrames.push({ group: g, baseY: -0.42 + i * 0.24, phase: i * 0.8, top: i === 3 });
  }

  /* ----- GC roots and reachability edges ----- */
  const roots = K.spaceAnchor("roots", [0.22, 0.38, 0.86]);
  const rootSpecs = [
    { id: "R1", pos: [0.02, T + 1.02, 0.82] },
    { id: "R2", pos: [0.24, T + 0.82, 1.02] },
    { id: "R3", pos: [0.46, T + 1.16, 0.63] },
  ];
  for (const rs of rootSpecs) {
    const [rx, ry, rz] = rs.pos;
    addCyl(roots, 0.018, 0.032, Math.max(0.15, ry - T - 0.04), mGreenGlow, [rx, (ry + T) * 0.5 - 0.09, rz], [0, 0, 0], 6, true);
    addMesh(roots, new THREE.CircleGeometry(0.15, 16), addMat(green, 0.22), [rx, T + 0.02, rz], [-Math.PI / 2, 0, 0]);
    addFlatArc(roots, 0.15, 0.016, mGreenGlow, [rx, T + 0.025, rz], TAU, 0, 6);
    addMesh(roots, new THREE.TorusGeometry(0.11, 0.026, 7, 26), mGreen, [rx, ry, rz], [1.1, 0.25, 0.3]);
    addMesh(roots, new THREE.OctahedronGeometry(0.1, 0), mGreen, [rx, ry, rz], [0.2, 0.4, 0.1], [0.88, 1.3, 0.88]);
    addMesh(roots, new THREE.TorusGeometry(0.18, 0.012, 5, 28), mGoldGlow, [rx, ry, rz], [0.4, 1.0, 0.5]);
    K.sprite(roots, green, 0.8, 0.5, [rx, ry, rz]);
    K.sprite(roots, "#e7fff0", 0.38, 0.36, [rx, ry, rz]);
  }
  const refPairs = [
    ["R1", "O1"], ["R2", "O3"], ["R3", "S1a"],
    ["O1", "O2"], ["O2", "E2"], ["E2", "E1"], ["O3", "O4"], ["O4", "S0a"],
  ];
  const rootPos = Object.fromEntries(rootSpecs.map((r) => [r.id, vector(r.pos)]));
  const edgeEntries = [];
  for (const [aId, bId] of refPairs) {
    const a = rootPos[aId] || objMap[aId].base;
    const b = objMap[bId].base;
    const pa = vector(a);
    const pb = vector(b);
    const dist = pa.distanceTo(pb);
    const mid = pa.clone().add(pb).multiplyScalar(0.5);
    const ctrl = mid.clone().add(new THREE.Vector3(0, 0.26 + dist * 0.13, 0.08));
    const curve = new THREE.QuadraticBezierCurve3(pa, ctrl, pb);
    addTubeCurve(roots, curve, 0.019, addMat(aId.startsWith("R") ? green : cyan, 0.62), { segments: Math.max(28, Math.round(dist * 24)), radial: 6 });
    addTubeCurve(roots, curve, 0.055, addMat(aId.startsWith("R") ? green : cyan, 0.075), { segments: 28, radial: 5 });
    const bead = addMesh(roots, new THREE.SphereGeometry(0.04, 9, 7), basic("#e8fff2", { opacity: 0.95, transparent: false }), [0, 0, 0]);
    const halo = K.sprite(roots, aId.startsWith("R") ? green : cyan, 0.4, 0.6, [0, 0, 0]);
    edgeEntries.push({ curve, bead, halo, offset: edgeEntries.length / refPairs.length, speed: 0.21 + (edgeEntries.length % 3) * 0.025 });
  }

  /* ----- GC scanner gantry ----- */
  const gc = K.spaceAnchor("gc", [-1.14, 0.42, 0.72]);
  for (const gx of [-2.05, -0.23]) {
    addBox(gc, [0.085, 1.05, 0.09], mFrame, [gx, -0.07, 0.72]);
    addBox(gc, [0.032, 0.84, 0.028], mCyanGlow, [gx, -0.1, 0.77]);
    addBox(gc, [0.17, 0.065, 0.17], mDark, [gx, 0.44, 0.72]);
    addBox(gc, [0.2, 0.055, 0.2], mFrame, [gx, -0.56, 0.72]);
    addMesh(gc, new THREE.OctahedronGeometry(0.045, 0), mCyan, [gx, 0.51, 0.72]);
    K.sprite(gc, cyan, 0.36, 0.4, [gx, 0.52, 0.72]);
  }
  addBox(gc, [1.92, 0.09, 0.11], mFrame, [-1.14, 0.445, 0.72]);
  addBox(gc, [1.76, 0.026, 0.035], mGreenGlow, [-1.14, 0.492, 0.72]);
  addBox(gc, [1.76, 0.018, 0.035], mGoldGlow, [-1.14, 0.4, 0.72]);
  for (const hx of [-1.98, -1.72, -1.46, -1.2, -0.94, -0.68, -0.42, -0.28]) {
    addBox(gc, [0.07, 0.022, 0.13], mGreenGlow, [hx, 0.49, 0.72]);
  }
  const scanner = new THREE.Group();
  scanner.name = "gc:scanner";
  gc.add(scanner);
  const curtainMat = addMat(green, 0.15);
  const curtain = addBox(scanner, [0.045, 1.02, 1.7], curtainMat, [0, -0.12, -0.3]);
  const curtainCoreMat = basic(shade(green, 0.55), { opacity: 0.34, transparent: true, depthWrite: false });
  addBox(scanner, [0.016, 1.02, 1.66], curtainCoreMat, [0, -0.12, -0.3]);
  addBox(scanner, [0.13, 0.085, 0.13], mDark, [0, 0.43, 0.72]);
  addBox(scanner, [0.1, 0.055, 1.08], mSteel, [0, 0.41, 0.18]);
  addBox(scanner, [0.075, 0.06, 1.76], basic(shade(green, 0.3), { opacity: 0.92, transparent: true }), [0, 0.43, -0.3]);
  addBox(scanner, [0.115, 0.028, 1.76], mGreenGlow, [0, -0.59, -0.3]);
  for (const sz of [-1.1, 0.5]) {
    addBox(scanner, [0.085, 0.085, 0.085], mCyan, [0, 0.43, sz]);
    K.sprite(scanner, green, 0.55, 0.46, [0, 0.43, sz]);
  }
  const scanLight = K.sprite(scanner, green, 1.5, 0.4, [0, 0.15, -0.3]);

  /* ----- Ambient lab motes ----- */
  const rnd = seeded(4071);
  const coords = [];
  for (let i = 0; i < 38; i++) {
    const a = rnd() * TAU;
    const r = 0.8 + rnd() * 1.55;
    coords.push(Math.cos(a) * r, -0.4 + rnd() * 1.25, Math.sin(a) * r);
  }
  const motes = K.points(K.group, coords, green, 0.045, 0.48);

  /* ----- GC sweep schedule ----- */
  const CYCLE = 12;
  const SWEEP_START = 2.5;
  const SWEEP_END = 8.0;
  const SWEEP_MIN = -2.02;
  const SWEEP_MAX = -0.28;
  for (const o of objEntries) {
    if (o.garbage) {
      const tx = clamp((o.base[0] - SWEEP_MIN) / (SWEEP_MAX - SWEEP_MIN), 0, 1);
      o.collectAt = SWEEP_START + tx * (SWEEP_END - SWEEP_START);
    }
  }
  const setScannerStatic = () => {
    scanner.position.x = -1.12;
    scanner.visible = true;
    curtainMat.opacity = 0.12;
    curtainCoreMat.opacity = 0.28;
    if (scanLight) scanLight.material.opacity = 0.34;
  };

  const animate = (time) => {
    for (const o of objEntries) {
      if (!o.garbage) {
        o.group.position.y = o.base[1] + Math.sin(time * 1.2 + o.phase) * 0.026;
        o.group.rotation.y = Math.sin(time * 0.55 + o.phase) * 0.14;
      } else {
        let s = 1;
        let u = 0;
        if (!K.reduced) {
          u = time % CYCLE;
          if (u < 1.15) s = smoothstep(0, 1.15, u);
          else if (u < o.collectAt) s = 1;
          else s = 1 - smoothstep(o.collectAt, o.collectAt + 0.62, u);
          s = clamp(s, 0, 1);
        }
        o.group.visible = s > 0.012;
        const sc = Math.max(0.001, s * o.baseScale);
        o.group.scale.set(sc * (1 + 0.12 * Math.sin(time * 2.2 + o.phase)), sc, sc);
        o.group.position.y = o.base[1] + Math.sin(time * 1.6 + o.phase) * 0.025;
        o.group.rotation.y = time * 0.5 + o.phase;
        if (o.halo) o.halo.material.opacity = (0.26 + 0.1 * Math.sin(time * 3 + o.phase)) * s;
      }
    }
    if (K.reduced) {
      scanner.position.x = -1.12;
      scanner.visible = true;
      curtainMat.opacity = 0.11;
      curtainCoreMat.opacity = 0.26;
      if (scanLight) scanLight.material.opacity = 0.28;
    } else {
      const u = time % CYCLE;
      const sweeping = u >= 2.3 && u <= 8.65;
      scanner.visible = sweeping;
      if (sweeping) {
        const k = clamp((u - SWEEP_START) / (SWEEP_END - SWEEP_START), 0, 1);
        const fade = smoothstep(2.3, 2.6, u) * (1 - smoothstep(8.3, 8.65, u));
        scanner.position.x = lerp(SWEEP_MIN, SWEEP_MAX, k);
        curtainMat.opacity = 0.15 * fade;
        curtainCoreMat.opacity = 0.34 * fade;
        if (scanLight) scanLight.material.opacity = 0.44 * fade;
      }
    }
    for (const e of edgeEntries) {
      const u = (time * e.speed + e.offset) % 1;
      const pt = e.curve.getPointAt(u);
      e.bead.position.copy(pt);
      e.bead.scale.setScalar(0.65 + 0.5 * Math.sin(Math.PI * u));
      if (e.halo) {
        e.halo.position.copy(pt);
        const k = Math.sin(Math.PI * u);
        e.halo.material.opacity = 0.14 + 0.52 * k;
        e.halo.scale.setScalar(0.24 + 0.24 * k);
      }
    }
    metaCrystal.position.y = 0.33 + Math.sin(time * 1.35) * 0.03;
    metaCrystal.rotation.y = time * 0.6;
    if (metaHalo) metaHalo.material.opacity = 0.32 + 0.12 * Math.sin(time * 1.8);
    for (const f of stackFrames) {
      f.group.position.y = f.baseY + Math.sin(time * 1.15 + f.phase) * (f.top ? 0.028 : 0.014);
    }
    motes.rotation.y = time * 0.02;
  };
  return finishScene(K, animate);
}

/* ------------------------------------------------------------------ */
/*  11 · 计算机组成 / 机箱剖视                                           */
/* ------------------------------------------------------------------ */

function buildComputer(ctx) {
  const K = new Kit(ctx, {
    id: "computer",
    accent: "#49c7ff",
    accent2: "#2ee6c5",
    offsetY: 0,
    radius: 3.1,
  });
  const blue = K.accent;
  const cyan = K.accent2;
  const rig = new THREE.Group();
  rig.name = "computer:case-rig";
  rig.rotation.y = -0.14;
  K.group.add(rig);

  const mCase = std("#102b43", { emissive: "#071a2a", emissiveIntensity: 0.44, roughness: 0.36, metalness: 0.42 });
  const mCase2 = std("#183d59", { emissive: "#0a2335", emissiveIntensity: 0.4, roughness: 0.34, metalness: 0.42 });
  const mPanel = std("#0b1c2e", { emissive: "#05121e", emissiveIntensity: 0.44, roughness: 0.4, metalness: 0.38 });
  const mDark = std("#0b1726", { emissive: "#040c14", emissiveIntensity: 0.42, roughness: 0.44, metalness: 0.38 });
  const mSteel = std("#b4ccdf", { emissive: "#3a566c", emissiveIntensity: 0.24, roughness: 0.26, metalness: 0.52 });
  const mSteelDark = std("#59758d", { emissive: "#1a3042", emissiveIntensity: 0.28, roughness: 0.32, metalness: 0.46 });
  const mPCB = std("#0d3835", { emissive: "#06201e", emissiveIntensity: 0.4, roughness: 0.6, metalness: 0.16 });
  const mCopper = std("#cf8b5b", { emissive: "#6d3b1c", emissiveIntensity: 0.36, roughness: 0.28, metalness: 0.48 });
  const mGold = std("#e9c774", { emissive: "#9a762d", emissiveIntensity: 0.38, roughness: 0.3, metalness: 0.44 });
  const mBlue = std("#3a84ed", { emissive: "#2560bd", emissiveIntensity: 0.48, roughness: 0.3, metalness: 0.32 });
  const mTeal = std("#27b9b0", { emissive: "#1b9f98", emissiveIntensity: 0.48, roughness: 0.3, metalness: 0.3 });
  const mCyan = std(cyan, { emissive: cyan, emissiveIntensity: 0.7, roughness: 0.26, metalness: 0.14 });
  const mCyanGlow = addMat(cyan, 0.72);
  const mBlueGlow = addMat(blue, 0.64);
  const mGoldGlow = addMat("#ffd27a", 0.6);
  const mRgb = addMat("#62f2ff", 0.82);
  const mRgbSoft = addMat("#4dcbff", 0.4);
  const mGlass = std("#8ec5e8", { transparent: true, opacity: 0.2, roughness: 0.12, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false });

  /* ----- Case frame / cutaway silhouette ----- */
  const caseBase = new THREE.Group();
  caseBase.name = "computer:case";
  rig.add(caseBase);
  const backShape = roundedRectShape(2.56, 2.64, 0.16);
  const backGeo = new THREE.ExtrudeGeometry(backShape, { depth: 0.1, bevelEnabled: true, bevelSize: 0.024, bevelThickness: 0.024, bevelSegments: 2, curveSegments: 6 });
  backGeo.translate(0, 0, -0.05);
  addMesh(caseBase, backGeo, mCase, [0, 0, -0.52]);
  const topGeo = roundedSlabGeometry(2.58, 1.08, 0.16, 0.075, 0.022);
  addMesh(caseBase, topGeo, mCase2, [0, 1.31 - (0.075 + 0.044), 0]);
  addMesh(caseBase, topGeo, mCase2, [0, -1.31, 0]);
  // open-side frame posts and trim
  for (const sx of [-1, 1]) {
    addBox(caseBase, [0.075, 2.58, 0.075], mCase2, [sx * 1.28, 0, 0.455]);
    addBox(caseBase, [0.024, 2.32, 0.024], mCyanGlow, [sx * 1.215, 0, 0.49]);
    addBox(caseBase, [0.13, 0.13, 0.13], mSteelDark, [sx * 1.28, 1.24, 0.455]);
    addBox(caseBase, [0.13, 0.13, 0.13], mSteelDark, [sx * 1.28, -1.24, 0.455]);
    addBeam(caseBase, [sx * 1.28, 0.9, -0.52], [sx * 1.28, 0.9, 0.46], 0.022, mSteelDark, 6);
  }
  addBox(caseBase, [2.5, 0.06, 0.075], mCase2, [0, 1.265, 0.455]);
  addBox(caseBase, [2.5, 0.06, 0.075], mCase2, [0, -1.265, 0.455]);
  addBox(caseBase, [2.26, 0.022, 0.022], mCyanGlow, [0, 1.2, 0.49]);
  addBox(caseBase, [2.26, 0.022, 0.022], mCyanGlow, [0, -1.2, 0.49]);
  // front fascia + feet
  addBox(caseBase, [0.08, 2.52, 1.0], mCase, [1.3, 0, -0.04]);
  addBox(caseBase, [0.035, 2.22, 0.065], mCyanGlow, [1.348, 0, 0.42]);
  addBox(caseBase, [0.055, 0.055, 0.9], mSteelDark, [1.34, 1.2, -0.04]);
  addBox(caseBase, [0.055, 0.055, 0.9], mSteelDark, [1.34, -1.2, -0.04]);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    addBox(caseBase, [0.2, 0.1, 0.22], mDark, [sx * 1.04, -1.38, sz * 0.34]);
    addBox(caseBase, [0.16, 0.035, 0.18], mSteelDark, [sx * 1.04, -1.435, sz * 0.34]);
  }
  // glass side ghost hinge & cut edge accent
  addBeam(caseBase, [-1.325, -1.18, 0.47], [-1.325, 1.18, 0.47], 0.012, mSteel, 6);
  const sideGhost = addMesh(caseBase, new THREE.PlaneGeometry(2.44, 2.42), glassMat("#7fd8ff", 0.028), [-1.34, 0, 0.0], [0, -Math.PI / 2, 0]);
  sideGhost.renderOrder = 2;
  // top power button and front I/O
  addCyl(caseBase, 0.075, 0.075, 0.03, mSteelDark, [0.86, 1.35, 0.2], [0, 0, 0], 18);
  addCyl(caseBase, 0.048, 0.048, 0.04, mCyan, [0.86, 1.365, 0.2], [0, 0, 0], 16);
  addFlatArc(caseBase, 0.08, 0.012, mCyanGlow, [0.86, 1.36, 0.2], TAU, 0, 6);
  for (let i = 0; i < 3; i++) addBox(caseBase, [0.085, 0.022, 0.04], mDark, [0.48 + i * 0.11, 1.35, 0.34]);
  addBox(caseBase, [0.035, 0.012, 0.2], mCyanGlow, [0.98, 1.33, 0.19]);
  // underglow
  addMesh(K.group, new THREE.CircleGeometry(2.0, 48), addMat(blue, 0.065), [0, -1.48, 0], [-Math.PI / 2, 0, 0]);
  addFlatArc(K.group, 2.06, 0.022, addMat(cyan, 0.26), [0, -1.475, 0], TAU * 0.78, 0.6, 6);
  addFlatArc(K.group, 2.32, 0.012, addMat(blue, 0.2), [0, -1.48, 0], TAU * 0.62, 2.5, 6);

  /* ----- Motherboard ----- */
  addBox(rig, [1.52, 1.64, 0.045], mPCB, [-0.22, 0.12, -0.24]);
  addBox(rig, [1.56, 0.04, 0.055], mSteelDark, [-0.22, 0.95, -0.215]);
  addBox(rig, [1.56, 0.04, 0.055], mSteelDark, [-0.22, -0.71, -0.215]);
  for (const sx of [-1, 1]) addBox(rig, [0.04, 1.62, 0.055], mSteelDark, [-0.22 + sx * 0.77, 0.12, -0.215]);
  // traces
  for (let i = 0; i < 12; i++) {
    const tx = -0.86 + i * 0.12;
    const th = 0.14 + ((i * 37) % 5) * 0.08;
    addBox(rig, [0.014, th, 0.012], addMat(cyan, 0.22), [tx, 0.3 - (i % 3) * 0.18, -0.208]);
    addBox(rig, [0.07, 0.014, 0.012], addMat(cyan, 0.22), [tx + 0.03, 0.3 - (i % 3) * 0.18 + th * 0.5, -0.208]);
  }
  // VRM heatsinks and I/O cover
  addBox(rig, [0.44, 0.26, 0.11], mSteelDark, [-0.76, 0.86, -0.18]);
  for (let i = 0; i < 6; i++) addBox(rig, [0.028, 0.22, 0.075], mSteel, [-0.94 + i * 0.07, 0.86, -0.115]);
  addBox(rig, [0.12, 0.5, 0.14], mSteelDark, [-0.99, 0.64, -0.17]);
  for (let i = 0; i < 4; i++) addBox(rig, [0.035, 0.065, 0.035], i % 2 ? mCyanGlow : mGoldGlow, [-0.99, 0.82 - i * 0.1, -0.09]);
  // chipset heatsink, M.2 shield, capacitors
  addBox(rig, [0.34, 0.28, 0.075], mSteelDark, [0.18, -0.46, -0.18]);
  addBox(rig, [0.26, 0.035, 0.025], mCyanGlow, [0.18, -0.4, -0.132]);
  addBox(rig, [0.52, 0.15, 0.055], mSteel, [-0.02, -0.06, -0.205]);
  addBox(rig, [0.38, 0.025, 0.02], mCyanGlow, [-0.02, -0.045, -0.17]);
  for (let i = 0; i < 5; i++) {
    addCyl(rig, 0.032, 0.032, 0.085, i % 2 ? mSteel : mGold, [-0.68 + i * 0.075, 0.42, -0.14], [Math.PI / 2, 0, 0], 10);
  }
  addBox(rig, [0.085, 0.36, 0.11], mDark, [0.5, 0.12, -0.16]);
  for (let i = 0; i < 8; i++) addBox(rig, [0.04, 0.02, 0.1], i % 3 === 0 ? mGoldGlow : mSteelDark, [0.5, -0.02 + i * 0.04, -0.095]);
  for (let i = 0; i < 3; i++) addBox(rig, [0.07, 0.06, 0.09], mSteelDark, [0.56, 0.62 - i * 0.09, -0.15]);

  /* ----- CPU cooler ----- */
  const CPU_POS = [-0.28, 0.77, 0.14];
  K.anchor("cpu", CPU_POS, { parent: rig, space: true });
  addBox(rig, [0.4, 0.055, 0.42], mDark, [-0.28, 0.48, -0.16]);
  addBox(rig, [0.27, 0.03, 0.27], mGold, [-0.28, 0.515, -0.15]);
  addBox(rig, [0.36, 0.075, 0.44], mSteel, [-0.28, 0.56, 0.0]);
  for (const px of [-0.37, -0.29, -0.21]) addCyl(rig, 0.022, 0.022, 0.37, mCopper, [px, 0.75, 0.12], [0.06, 0, 0], 8);
  addBox(rig, [0.07, 0.12, 0.07], mDark, [-0.28, 0.57, -0.25]);
  for (let i = 0; i < 10; i++) {
    addBox(rig, [0.66, 0.04, 0.54], i % 2 ? mSteel : mSteelDark, [-0.28, 0.68 + i * 0.044, 0.18]);
  }
  addBox(rig, [0.68, 0.035, 0.56], mCyan, [-0.28, 1.09, 0.18]);
  addBox(rig, [0.56, 0.02, 0.04], mCyanGlow, [-0.28, 1.115, 0.18]);
  addMesh(rig, new THREE.CylinderGeometry(0.06, 0.07, 0.02, 20), mDark, [-0.28, 1.125, 0.18]);
  addFlatArc(rig, 0.065, 0.012, mCyanGlow, [-0.28, 1.138, 0.18], TAU, 0, 6);
  // CPU fan at the front of the fin stack
  const cpuFan = new THREE.Group();
  cpuFan.position.set(-0.28, 0.89, 0.48);
  rig.add(cpuFan);
  addMesh(cpuFan, new THREE.TorusGeometry(0.235, 0.032, 8, 40), mDark, [0, 0, 0]);
  addMesh(cpuFan, new THREE.TorusGeometry(0.2, 0.011, 6, 36), mCyanGlow, [0, 0, -0.015]);
  const cpuBlades = new THREE.Group();
  cpuFan.add(cpuBlades);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU;
    addMesh(cpuBlades, new THREE.BoxGeometry(0.085, 0.205, 0.025), mGlass, [Math.cos(a) * 0.105, Math.sin(a) * 0.105, 0.03], [0, 0, a + 0.35]);
    addMesh(cpuBlades, new THREE.BoxGeometry(0.022, 0.1, 0.035), mTeal, [Math.cos(a) * 0.18, Math.sin(a) * 0.18, 0.035], [0, 0, a]);
  }
  addCyl(cpuFan, 0.062, 0.07, 0.055, mSteelDark, [0, 0, 0.035], [Math.PI / 2, 0, 0], 18);
  addMesh(cpuFan, new THREE.CircleGeometry(0.042, 18), mCyan, [0, 0, 0.07]);

  /* ----- RAM sticks ----- */
  const RAM_POS = [0.29, 0.68, 0.1];
  K.anchor("ram", RAM_POS, { parent: rig, space: true });
  const ramBars = [];
  for (let i = 0; i < 4; i++) {
    const x = 0.13 + i * 0.1;
    addBox(rig, [0.048, 0.66, 0.22], mDark, [x, 0.68, 0.02]);
    addBox(rig, [0.075, 0.5, 0.2], i % 2 ? mBlue : mTeal, [x, 0.69, 0.02]);
    for (let k = 0; k < 3; k++) addBox(rig, [0.077, 0.035, 0.17], mSteelDark, [x, 0.57 + k * 0.09, 0.02]);
    for (let k = 0; k < 4; k++) addBox(rig, [0.048, 0.025, 0.23], mGold, [x, 0.365 + k * 0.018, 0.02]);
    const barMat = i % 2 ? mRgb : mCyanGlow;
    addBox(rig, [0.083, 0.058, 0.228], barMat, [x, 1.02, 0.02]);
    ramBars.push({ x, mat: barMat });
    addBox(rig, [0.086, 0.025, 0.23], mRgbSoft, [x, 0.99, 0.02]);
  }
  addBox(rig, [0.46, 0.05, 0.26], mDark, [0.28, 0.34, 0.02]);

  /* ----- GPU ----- */
  const GPU_POS = [-0.28, 0.1, 0.4];
  K.anchor("gpu", GPU_POS, { parent: rig, space: true });
  addBox(rig, [0.96, 0.23, 0.13], mCase2, [-0.29, 0.1, 0.33]);
  addBox(rig, [1.0, 0.03, 0.16], mCase, [-0.29, 0.225, 0.33]);
  addBox(rig, [0.98, 0.03, 0.17], mDark, [-0.29, -0.015, 0.33]);
  addBox(rig, [0.92, 0.055, 0.035], mSteelDark, [-0.29, 0.222, 0.4]);
  addBox(rig, [0.7, 0.028, 0.035], mRgb, [-0.34, 0.255, 0.385]);
  addBox(rig, [0.05, 0.17, 0.14], mCyan, [0.17, 0.1, 0.38]);
  addBox(rig, [0.045, 0.38, 0.22], mSteel, [-0.86, 0.07, 0.13]);
  for (const sy of [-0.06, 0.06]) addCyl(rig, 0.028, 0.028, 0.025, mSteelDark, [-0.86 + 0.02, 0.06 + sy, 0.245], [Math.PI / 2, 0, 0], 10);
  addBox(rig, [0.14, 0.04, 0.07], mDark, [-0.43, 0.268, 0.33]);
  addBox(rig, [0.11, 0.018, 0.06], mGoldGlow, [-0.43, 0.292, 0.33]);
  const gpuFans = [];
  for (const fx of [-0.59, -0.01]) {
    addMesh(rig, new THREE.TorusGeometry(0.18, 0.022, 7, 34), mDark, [fx, 0.1, 0.405]);
    addMesh(rig, new THREE.TorusGeometry(0.16, 0.009, 5, 32), mCyanGlow, [fx, 0.1, 0.412]);
    const blades = new THREE.Group();
    blades.position.set(fx, 0.1, 0.41);
    rig.add(blades);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU;
      addMesh(blades, new THREE.BoxGeometry(0.065, 0.15, 0.018), mSteelDark, [Math.cos(a) * 0.075, Math.sin(a) * 0.075, 0.02], [0, 0, a + 0.3]);
    }
    addCyl(blades, 0.048, 0.055, 0.04, mSteel, [0, 0, 0.025], [Math.PI / 2, 0, 0], 14);
    addMesh(blades, new THREE.CircleGeometry(0.03, 14), mCyan, [0, 0, 0.048]);
    gpuFans.push(blades);
  }
  addBox(rig, [0.06, 0.13, 0.16], mDark, [0.13, -0.01, 0.26]);

  /* ----- SSD ----- */
  const SSD_POS = [0.66, -0.43, 0.44];
  K.anchor("ssd", SSD_POS, { parent: rig, space: true });
  const ssdG = new THREE.Group();
  ssdG.position.set(0.66, -0.43, 0.44);
  ssdG.rotation.set(-0.16, -0.24, 0.04);
  rig.add(ssdG);
  addBox(ssdG, [0.56, 0.36, 0.085], mCase2, [0, 0, 0]);
  addBox(ssdG, [0.51, 0.31, 0.025], mPanel, [0, 0, 0.05]);
  for (let i = 0; i < 3; i++) addBox(ssdG, [0.3 - i * 0.045, 0.024, 0.018], i === 1 ? mBlueGlow : mCyanGlow, [-0.07, 0.075 - i * 0.065, 0.067]);
  addBox(ssdG, [0.045, 0.045, 0.02], mGoldGlow, [0.19, 0.115, 0.067]);
  addBox(ssdG, [0.11, 0.035, 0.03], mSteel, [-0.17, -0.12, 0.062]);
  for (const [cx, cy] of [[-0.23, 0.14], [0.23, 0.14], [-0.23, -0.14], [0.23, -0.14]]) {
    addCyl(ssdG, 0.022, 0.022, 0.022, mSteelDark, [cx, cy, 0.067], [Math.PI / 2, 0, 0], 10);
    addCyl(ssdG, 0.01, 0.01, 0.026, mGold, [cx, cy, 0.07], [Math.PI / 2, 0, 0], 8);
  }
  addBox(ssdG, [0.16, 0.2, 0.06], mDark, [-0.02, -0.23, -0.04]);
  addFlatArc(ssdG, 0.16, 0.012, mCyanGlow, [0.14, -0.07, 0.072], TAU * 0.62, 0.2, 6);

  /* ----- PSU ----- */
  const PSU_POS = [-0.38, -0.86, 0.1];
  K.anchor("psu", PSU_POS, { parent: rig, space: true });
  const psuG = new THREE.Group();
  psuG.position.set(-0.38, -0.87, 0.06);
  rig.add(psuG);
  addBox(psuG, [1.34, 0.44, 0.62], mCase2, [0, 0, 0]);
  addBox(psuG, [1.28, 0.035, 0.58], mDark, [0, 0.225, 0]);
  addBox(psuG, [1.36, 0.05, 0.64], mSteelDark, [0, -0.22, 0]);
  addBox(psuG, [0.62, 0.25, 0.02], mPanel, [-0.25, 0.0, 0.325]);
  addBox(psuG, [0.44, 0.045, 0.018], mCyanGlow, [-0.25, 0.065, 0.338]);
  addBox(psuG, [0.3, 0.035, 0.018], mGoldGlow, [-0.32, -0.02, 0.338]);
  for (let i = 0; i < 4; i++) addBox(psuG, [0.065, 0.035, 0.02], mSteelDark, [0.04 + i * 0.085, -0.08, 0.34]);
  for (let i = 0; i < 9; i++) addBox(psuG, [0.035, 0.02, 0.48], mDark, [-0.55 + i * 0.055, 0.252, 0]);
  const psuFan = new THREE.Group();
  psuFan.position.set(-0.19, 0.245, 0.0);
  psuG.add(psuFan);
  addMesh(psuFan, new THREE.TorusGeometry(0.2, 0.024, 7, 36), mSteelDark, [0, 0, 0], [Math.PI / 2, 0, 0]);
  addMesh(psuFan, new THREE.TorusGeometry(0.18, 0.009, 5, 32), mCyanGlow, [0, 0.006, 0], [Math.PI / 2, 0, 0]);
  const psuBlades = new THREE.Group();
  psuFan.add(psuBlades);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU;
    addMesh(psuBlades, new THREE.BoxGeometry(0.065, 0.022, 0.16), mSteelDark, [Math.cos(a) * 0.085, 0.015, Math.sin(a) * 0.085], [0, -a, 0]);
  }
  addCyl(psuFan, 0.052, 0.058, 0.045, mSteel, [0, 0.02, 0], [0, 0, 0], 16);
  addMesh(psuFan, new THREE.CircleGeometry(0.035, 16), mCyan, [0, 0.045, 0], [-Math.PI / 2, 0, 0]);
  addBox(psuG, [0.14, 0.16, 0.15], mDark, [0.64, 0.02, 0.1]);
  // power cables
  const cables = [
    [[0.42, -0.7, 0.14], [0.55, -0.4, 0.28], [0.28, -0.04, 0.34], [-0.38, 0.25, 0.32]],
    [[0.38, -0.69, 0.0], [0.62, -0.42, -0.06], [0.6, 0.08, -0.1], [0.47, 0.25, -0.14]],
    [[0.02, -0.67, -0.12], [-0.5, -0.44, -0.16], [-0.6, 0.46, -0.16], [-0.52, 0.94, -0.12]],
  ];
  for (let i = 0; i < cables.length; i++) {
    addTube(rig, cables[i], 0.027, std("#102738", { emissive: "#071520", emissiveIntensity: 0.38, roughness: 0.6, metalness: 0.16 }), { segments: 46, radial: 6 });
    addTube(rig, cables[i].map(([x, y, z]) => [x, y + 0.022, z + 0.012]), 0.008, addMat(i === 0 ? cyan : blue, 0.46), { segments: 46, radial: 4 });
  }
  for (const [cx, cy, cz] of [[0.18, -0.25, 0.26], [0.58, 0.05, -0.08]]) {
    addBox(rig, [0.085, 0.11, 0.12], mDark, [cx, cy, cz]);
    addBox(rig, [0.07, 0.022, 0.105], mCyanGlow, [cx, cy, cz + 0.002]);
  }

  /* ----- Front intake fans and top exhaust fans ----- */
  const fanSpinners = [];
  for (const fy of [0.77, 0.14, -0.48]) {
    addMesh(rig, new THREE.TorusGeometry(0.23, 0.028, 8, 40), mDark, [1.35, fy, -0.03], [0, Math.PI / 2, 0]);
    addMesh(rig, new THREE.TorusGeometry(0.205, 0.012, 6, 36), mCyanGlow, [1.36, fy, -0.03], [0, Math.PI / 2, 0]);
    const blades = new THREE.Group();
    blades.position.set(1.36, fy, -0.03);
    rig.add(blades);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU;
      addMesh(blades, new THREE.BoxGeometry(0.02, 0.17, 0.075), mGlass, [0.015, Math.cos(a) * 0.085, Math.sin(a) * 0.085], [a, 0, 0]);
      addMesh(blades, new THREE.BoxGeometry(0.03, 0.065, 0.022), mTeal, [0.025, Math.cos(a) * 0.185, Math.sin(a) * 0.185], [a, 0, 0]);
    }
    addCyl(blades, 0.058, 0.068, 0.05, mSteelDark, [0.01, 0, 0], [0, 0, -Math.PI / 2], 18);
    addMesh(blades, new THREE.CircleGeometry(0.04, 16), mCyan, [0.043, 0, 0], [0, Math.PI / 2, 0]);
    fanSpinners.push({ blades, axis: "x", speed: 2.1 + fy * 0.25, phase: fy });
  }
  for (const fx of [-0.55, 0.15]) {
    addMesh(rig, new THREE.TorusGeometry(0.18, 0.024, 7, 34), mDark, [fx, 1.315, -0.12], [Math.PI / 2, 0, 0]);
    addMesh(rig, new THREE.TorusGeometry(0.155, 0.01, 5, 30), mCyanGlow, [fx, 1.322, -0.12], [Math.PI / 2, 0, 0]);
    const blades = new THREE.Group();
    blades.position.set(fx, 1.33, -0.12);
    rig.add(blades);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU;
      addMesh(blades, new THREE.BoxGeometry(0.065, 0.018, 0.145), mSteelDark, [Math.cos(a) * 0.075, 0.005, Math.sin(a) * 0.075], [0, -a, 0]);
    }
    addCyl(blades, 0.045, 0.052, 0.035, mSteel, [0, 0.005, 0], [0, 0, 0], 14);
    addMesh(blades, new THREE.CircleGeometry(0.028, 14), mCyan, [0, 0.026, 0], [-Math.PI / 2, 0, 0]);
    fanSpinners.push({ blades, axis: "y", speed: 1.5 + fx, phase: fx * 2 });
  }

  /* ----- Component labels with leader lines ----- */
  K.group.updateWorldMatrix(true, true);
  const callouts = [
    { id: "cpu", pos: [-1.5, 1.06, 0.96], width: 0.94, sub: "PROCESSOR + COOLER", accent: "#6ed8ff" },
    { id: "gpu", pos: [-1.5, 0.18, 0.98], width: 0.94, sub: "GRAPHICS + VRAM", accent: "#46e6d2" },
    { id: "psu", pos: [-1.5, -0.97, 0.96], width: 0.94, sub: "POWER SUPPLY", accent: "#ffd166" },
    { id: "ram", pos: [1.52, 1.04, 0.94], width: 0.94, sub: "DUAL-CHANNEL MEMORY", accent: "#78a8ff" },
    { id: "ssd", pos: [1.52, -0.46, 0.94], width: 0.94, sub: "NVMe STORAGE", accent: "#7adfff" },
  ];
  const anchorWorld = {};
  for (const [id, anchor] of Object.entries(K.anchors)) {
    const v = new THREE.Vector3();
    anchor.getWorldPosition(v);
    anchorWorld[id] = v;
  }
  for (const c of callouts) {
    const p = anchorWorld[c.id];
    if (!p) continue;
    const label = K.label(c.id.toUpperCase(), {
      position: c.pos,
      width: c.width,
      sub: c.sub,
      accent: c.accent,
      border: c.accent.startsWith("#") ? `${c.accent}88` : "rgba(110,216,255,0.5)",
      background: "rgba(4, 12, 22, 0.9)",
      depthTest: false,
      renderOrder: 70,
    });
    const side = Math.sign(c.pos[0] - p.x) || 1;
    const start = [c.pos[0] - side * c.width * 0.4, c.pos[1] - 0.01, 0.9];
    const elbow = [p.x + side * 0.16, p.y + 0.04, Math.max(0.55, p.z + 0.14)];
    const end = [p.x, p.y, p.z + 0.04];
    addTube(K.group, [start, elbow, end], 0.0075, addMat(c.accent, 0.7), { segments: 22, radial: 5 });
    addMesh(K.group, new THREE.TorusGeometry(0.092, 0.011, 6, 26), addMat(c.accent, 0.86), end);
    const dot = addMesh(K.group, new THREE.IcosahedronGeometry(0.025, 0), basic(shade(c.accent, 0.4), { opacity: 0.96, transparent: true }), [end[0], end[1], end[2] + 0.01]);
    K.sprite(K.group, c.accent, 0.36, 0.46, [end[0], end[1], end[2] + 0.02]);
    void label;
    void dot;
  }

  /* ----- Small ambient motes ----- */
  const rnd = seeded(3307);
  const coords = [];
  for (let i = 0; i < 30; i++) {
    const a = rnd() * TAU;
    const r = 1.05 + rnd() * 1.35;
    coords.push(Math.cos(a) * r, -0.9 + rnd() * 2.0, Math.sin(a) * r);
  }
  const motes = K.points(K.group, coords, cyan, 0.045, 0.44);

  /* ----- Animation ----- */
  const animate = (time) => {
    cpuBlades.rotation.z = time * 2.6;
    psuBlades.rotation.y = time * 1.9;
    for (const f of gpuFans) f.rotation.z = -time * 2.4 + f.position.x * 2;
    for (const f of fanSpinners) {
      if (f.axis === "x") f.blades.rotation.x = time * f.speed + f.phase;
      else f.blades.rotation.y = time * f.speed + f.phase;
    }
    mRgb.opacity = 0.68 + 0.16 * Math.sin(time * 1.9);
    mRgbSoft.opacity = 0.3 + 0.14 * Math.sin(time * 1.4 + 0.8);
    mCyanGlow.opacity = 0.62 + 0.1 * Math.sin(time * 1.6);
    motes.rotation.y = time * 0.025;
    rig.position.y = 0.008 * Math.sin(time * 0.7);
  };
  // expose anchor world positions for debugging / integration
  K.group.userData.anchorWorld = anchorWorld;
  return finishScene(K, animate);
}

export const ISLAND_SCENES = {
  politics: buildPolitics,
  discrete: buildDiscrete,
  pvz: buildPvz,
  minecraft: buildMinecraft,
  wzry: buildWzry,
  lol: buildLol,
  genshin: buildGenshin,
  wuthering: buildWuthering,
  delta: buildDelta,
  java: buildJava,
  computer: buildComputer,
};
