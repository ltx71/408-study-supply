/* 原理实验室 · 数据结构专题：二叉搜索树与遍历路径
 * 原创 3D 几何与动画；© 2026 罗天祥
 * 参考 2026 秋《数据结构》复习题中的树、遍历、查找、排序与复杂度知识框架重新组织。
 */
import * as THREE from "../vendor/three.module.min.js";

const TAU = Math.PI * 2;

export function DATASTRUCT_SCENE(ctx = {}) {
  const accent = new THREE.Color(ctx.accent || "#9be7ff");
  const accent2 = new THREE.Color(ctx.accent2 || "#ffb28c");
  const group = new THREE.Group();
  const anchors = {};
  const disposeList = [];

  const mat = (color, emissive, intensity = 0.8, opacity = 1) => {
    const m = new THREE.MeshPhysicalMaterial({
      color, emissive, emissiveIntensity: intensity, roughness: 0.3, metalness: 0.32,
      clearcoat: 0.55, clearcoatRoughness: 0.28, transparent: opacity < 1, opacity,
    });
    disposeList.push(m);
    return m;
  };

  /* 7 个关键字构成一棵满二叉搜索树：8 / 4,12 / 2,6,10,14 */
  const defs = [
    { v: 8, p: [0, 1.28, 0], parent: null },
    { v: 4, p: [-1.5, 0.08, 0.08], parent: 8 },
    { v: 12, p: [1.5, 0.08, -0.08], parent: 8 },
    { v: 2, p: [-2.2, -1.14, 0.28], parent: 4 },
    { v: 6, p: [-0.8, -1.14, -0.24], parent: 4 },
    { v: 10, p: [0.8, -1.14, 0.24], parent: 12 },
    { v: 14, p: [2.2, -1.14, -0.28], parent: 12 },
  ];
  const nodes = new Map();

  /* 连接边：细圆柱 + 流动光子 */
  function connect(a, b, color, radius = 0.022, opacity = 0.75) {
    const start = new THREE.Vector3(...a.p);
    const end = new THREE.Vector3(...b.p);
    const dir = end.clone().sub(start);
    const len = dir.length();
    const geo = new THREE.CylinderGeometry(radius, radius, len, 8, 1, true);
    const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity });
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.copy(start).add(end).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    group.add(mesh);
    disposeList.push(m);
    return { mesh, start, end };
  }

  const edges = [];
  for (const d of defs) {
    if (d.parent == null) continue;
    const par = defs.find((x) => x.v === d.parent);
    edges.push(connect(par, d, accent.clone().lerp(accent2, d.v % 5 === 0 ? 0.5 : 0.15), 0.024, 0.62));
  }

  /* 每个结点的核心、轨道环、外晕 */
  const halos = [];
  for (const d of defs) {
    const root = d.v === 8;
    const radius = root ? 0.42 : 0.3;
    const g = new THREE.Group();
    g.position.set(...d.p);
    const color = accent.clone().lerp(accent2, d.p[1] < -0.5 ? 0.4 : root ? 0.12 : 0.02);
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(radius, 2), mat(color.clone().multiplyScalar(0.55), color, root ? 1.9 : 1.35, 1));
    g.add(core);
    const shell = new THREE.Mesh(new THREE.IcosahedronGeometry(radius * 1.35, 1), new THREE.MeshBasicMaterial({ color, wireframe: true, transparent: true, opacity: root ? 0.38 : 0.24 }));
    disposeList.push(shell.material);
    g.add(shell);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius * 1.75, 0.012, 8, 56), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: root ? 0.62 : 0.4 }));
    disposeList.push(ring.material);
    ring.rotation.x = Math.PI / 2.4;
    ring.rotation.y = 0.3;
    g.add(ring);
    group.add(g);
    nodes.set(d.v, { ...d, group: g, core, shell, ring, baseScale: 1, delay: d.p[1] * 0.3 + d.p[0] * 0.12 });
    anchors[{ 8: "root", 4: "left", 12: "right" }[d.v] || "node" + d.v] = g;
    halos.push(g);
  }

  /* 三枚“比较路径”底座环，呼应 CS 的层级结构 */
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.4 + i * 0.7, 0.007, 6, 88), new THREE.MeshBasicMaterial({ color: i === 1 ? accent2 : accent, transparent: true, opacity: 0.2 - i * 0.04 }));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -1.85 - i * 0.02;
    disposeList.push(ring.material);
    group.add(ring);
  }

  /* 遍历光球：作为 path 标注锚点，沿着遍历顺序移动 */
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 16), new THREE.MeshBasicMaterial({ color: "#fff6dc" }));
  const orbHalo = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.18 }));
  orb.add(orbHalo);
  group.add(orb);
  disposeList.push(orb.material, orbHalo.material);
  anchors.path = orb;

  const orders = {
    inorder: [2, 4, 6, 8, 10, 12, 14],
    preorder: [8, 4, 2, 6, 12, 10, 14],
  };
  let order = orders.inorder;
  let currentKey = order[0];
  let elapsed = 0;
  const pathNodes = (order || []).map((key) => nodes.get(key));
  const target = new THREE.Vector3();

  function setVariant(id) {
    if (orders[id]) {
      order = orders[id];
      elapsed = 0;
      currentKey = order[0];
    }
  }

  function update(t, dt) {
    elapsed += Math.max(0, dt || 0);
    const step = 1.25;
    const i = Math.floor(elapsed / step) % order.length;
    const nextI = (i + 1) % order.length;
    const f = Math.min(1, (elapsed % step) / step);
    const from = nodes.get(order[i]);
    const to = nodes.get(order[nextI]);
    currentKey = order[i];
    if (from && to) {
      target.lerpVectors(new THREE.Vector3(...from.p), new THREE.Vector3(...to.p), f * f * (3 - 2 * f));
      orb.position.copy(target);
    }
    orb.scale.setScalar(1 + Math.sin(elapsed * 5) * 0.12);
    for (const n of nodes.values()) {
      const active = n.v === currentKey;
      const pulse = 0.86 + 0.14 * Math.sin(elapsed * 2.2 + n.delay);
      n.group.scale.setScalar((active ? 1.16 : 1) * pulse);
      n.core.material.emissiveIntensity = (active ? 2.7 : n.v === 8 ? 1.7 : 1.15) + Math.sin(elapsed * 2 + n.delay) * 0.16;
      n.ring.rotation.z = elapsed * (active ? 0.9 : 0.18) + n.delay;
    }
    for (let e = 0; e < edges.length; e++) {
      edges[e].mesh.material.opacity = 0.48 + 0.16 * Math.sin(elapsed * 1.4 + e);
    }
  }

  update(0, 0);

  return {
    group,
    anchors,
    update,
    setVariant,
    dispose() {
      disposeList.forEach((m) => { try { m.dispose(); } catch (e) { /* ignore */ } });
      group.traverse((o) => { if (o.geometry) { try { o.geometry.dispose(); } catch (e) { /* ignore */ } } });
    },
  };
}
