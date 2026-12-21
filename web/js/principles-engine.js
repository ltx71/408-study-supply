import {buildLesson} from "./lesson-model.js";
import {extraScenes} from "./lab-models.js";
/* 原理实验室 · 3D 引擎
 * Three.js 仅在本页按需加载；自写轻量轨道控制（拖动旋转、滚轮/双指缩放、自动旋转、复位）。
 * © 2026 罗天祥
 */
import * as THREE from "../vendor/three.module.min.js";
import { SCHOOL_SCENES } from "./scenes-school.js?v=18a";
import { ISLAND_SCENES } from "./scenes-island.js";
import { DATASTRUCT_SCENE } from "./scenes-datastruct.js";

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (t) => 1 - Math.pow(1 - t, 3);

export function mountPrincipleLab(host, subject, options = {}) {
  const canvas = host.querySelector(".lab-canvas");
  const labelsHost = host.querySelector(".lab-labels");
  const leaders = host.querySelector(".lab-leaders");
  const reduced = !!options.reduced;
  if (!canvas) throw new Error("缺少 3D 画布");

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  } catch (err) {
    host.classList.add("lab-no-webgl");
    throw new Error("当前浏览器无法启用 WebGL");
  }
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(37, 1, 0.1, 100);
  const accent = new THREE.Color(subject.tone || "#7fe3d4");
  const accent2 = new THREE.Color(subject.accent2 || "#ff8a6f");

  scene.add(new THREE.HemisphereLight(accent.getHex(), 0x06131c, 1.15));
  const key = new THREE.DirectionalLight(0xffffff, 2.6);
  key.position.set(4.5, 7, 6);
  scene.add(key);
  const rim = new THREE.DirectionalLight(accent2.getHex(), 1.5);
  rim.position.set(-5, 2, -4);
  scene.add(rim);
  const fill = new THREE.PointLight(accent.getHex(), 18, 14, 2);
  fill.position.set(-3, 2.5, 4);
  scene.add(fill);
  const warm = new THREE.PointLight(0xffd9ad, 9, 12, 2);
  warm.position.set(3.5, -2, 3);
  scene.add(warm);

  // 展台：极坐标网格 + 发光底盘
  const base = new THREE.Group();
  base.position.y = -2.35;
  const grid = new THREE.PolarGridHelper(4.2, 12, 5, 72, accent.getHex(), accent.getHex());
  grid.material.transparent = true;
  grid.material.opacity = 0.2;
  base.add(grid);
  const plate = new THREE.Mesh(
    new THREE.CylinderGeometry(3.25, 3.45, 0.12, 64, 1, true),
    new THREE.MeshBasicMaterial({ color: accent.getHex(), transparent: true, opacity: 0.1, side: THREE.DoubleSide })
  );
  base.add(plate);
  const plateRing = new THREE.Mesh(
    new THREE.TorusGeometry(3.38, 0.014, 8, 96),
    new THREE.MeshBasicMaterial({ color: accent.getHex(), transparent: true, opacity: 0.55 })
  );
  plateRing.rotation.x = Math.PI / 2;
  base.add(plateRing);
  scene.add(base);

  let model = null;
  let builder = subject.shape ? ()=>buildLesson(subject) : extraScenes[subject.id] || SCHOOL_SCENES[subject.id] || ISLAND_SCENES[subject.id] || (subject.id === "datastruct" ? DATASTRUCT_SCENE : null);
  if (!builder) throw new Error("这个主题还没有 3D 场景");
  model = builder({ accent: subject.tone || "#7fe3d4", accent2: subject.accent2 || "#ff8a6f", reduced });
  if (!model || !model.group) throw new Error("3D 场景创建失败");
  scene.add(model.group);
  model.group.rotation.y = 0.4;

  // 相机 / 轨道
  const state = {
    yaw: 0.4,
    pitch: 0.16,
    dist: 7.6,
    targetDist: 7.6,
    auto: !reduced,
    paused: false,
    labels: options.labels !== false,
    activePart: "",
  };
  camera.position.set(0, 1.55, state.dist);
  camera.lookAt(0, -0.05, 0);

  function applyCamera() {
    state.dist += (state.targetDist - state.dist) * 0.12;
    camera.position.set(0, 1.55 + state.pitch * 1.3, state.dist);
    camera.lookAt(0, -0.05, 0);
    model.group.rotation.y = state.yaw;
    model.group.rotation.x = state.pitch;
  }

  // 标注
  const labelEls = new Map();
  const leaderLines = new Map();
  const labelSizes = new Map();
  let viewW = 1;
  let viewH = 1;
  labelsHost.innerHTML = "";
  leaders.innerHTML = "";
  (subject.labels || []).forEach((item) => {
    const anchor = model.anchors && model.anchors[item.id];
    if (!anchor) return;
    const el = document.createElement("button");
    el.type = "button";
    el.className = "lab-label lab-label--" + (item.side || "left");
    el.dataset.part = item.id;
    el.innerHTML = `<b>${item.title}</b><small>${item.sub || ""}</small>`;
    el.addEventListener("click", () => {
      host.dispatchEvent(new CustomEvent("lab-focus", { bubbles: true, detail: item.id }));
    });
    labelsHost.appendChild(el);
    labelEls.set(item.id, el);
    const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
    leaders.appendChild(line);
    leaderLines.set(item.id, line);
  });
  // 点击标签也触发选中；与页面的左侧结构列表同步由页面处理

  // 高亮
  const highlight = new Map();
  function resetHighlight() {
    highlight.forEach(({ mesh, color, emissive, scale }) => {
      if (mesh.material) {
        if (color !== undefined) mesh.material.color.copy(color);
        if (emissive !== undefined && mesh.material.emissive) mesh.material.emissive.copy(emissive);
      }
      mesh.scale.copy(scale);
    });
    highlight.clear();
  }
  function focusPart(id) {
    resetHighlight();
    state.activePart = id || "";
    model.focus?.(id);
    labelEls.forEach((el, key) => el.classList.toggle("is-active", key === id));
    if (id && model.anchors && model.anchors[id]) {
      const anchor = model.anchors[id];
      anchor.traverse((obj) => {
        if (obj.isMesh && obj.material && obj.material.color && !Array.isArray(obj.material)) {
          highlight.set(obj.uuid, { mesh: obj, color: obj.material.color.clone(), emissive: obj.material.emissive ? obj.material.emissive.clone() : undefined, scale: obj.scale.clone() });
          if (obj.material.emissive) obj.material.emissive.copy(accent);
          if (!subject.shape && subject.id !== "chip") obj.scale.multiplyScalar(1.08);
        }
      });
    }
    updateLabels();
  }

  // 拖拽 / 缩放
  let drag = null;
  const pointers = new Map();
  let pinchStart = 0;
  function onPointerDown(event) {
    if (event.button !== undefined && event.button !== 0) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinchStart = Math.hypot(a.x - b.x, a.y - b.y);
      drag = null;
      return;
    }
    drag = { x: event.clientX, y: event.clientY, yaw: state.yaw, pitch: state.pitch };
    canvas.classList.add("is-dragging");
    try { canvas.setPointerCapture(event.pointerId); } catch (e) { /* ignore */ }
  }
  function onPointerMove(event) {
    if (pointers.has(event.pointerId)) pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size === 2 && pinchStart) {
      const [a, b] = [...pointers.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      state.targetDist = clamp(state.targetDist * (pinchStart / Math.max(1, dist)), 5.2, 10.4);
      pinchStart = dist;
      return;
    }
    if (!drag) return;
    event.preventDefault();
    state.yaw = drag.yaw + (event.clientX - drag.x) * 0.0085;
    state.pitch = clamp(drag.pitch + (event.clientY - drag.y) * 0.006, -1.32, 1.32);
  }
  function onPointerUp(event) {
    pointers.delete(event.pointerId);
    if (pointers.size < 2) pinchStart = 0;
    if (pointers.size === 0) {
      drag = null;
      canvas.classList.remove("is-dragging");
    }
  }
  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerUp);
  canvas.addEventListener("wheel", (event) => {
    event.preventDefault();
    state.targetDist = clamp(state.targetDist + Math.sign(event.deltaY) * 0.55, 5.2, 10.4);
  }, { passive: false });
  canvas.addEventListener("dblclick", () => resetView());

  function resetView() {
    state.yaw = 0.4;
    state.pitch = 0.16;
    state.targetDist = 7.6;
  }

  // 标注投影
  const v = new THREE.Vector3();
  function measureLabels() {
    labelEls.forEach((el, id) => labelSizes.set(id, { w: el.offsetWidth || 130, h: el.offsetHeight || 44 }));
  }
  function updateLabels() {
    if (!labelsHost || !leaders) return;
    const w = viewW || 1;
    const h = viewH || 1;
    const compact = w < 500 || (window.matchMedia && window.matchMedia("(max-width: 760px)").matches) || document.body.classList.contains("is-touch");
    const lanes = {left:0,right:0};
    labelEls.forEach((el, id) => {
      const anchor = model.anchors && model.anchors[id];
      if (!anchor) { el.hidden = true; return; }
      anchor.getWorldPosition(v);
      v.project(camera);
      const visible = state.labels && v.z < 1 && v.x > -1.1 && v.x < 1.1 && v.y > -1.1 && v.y < 1.1;
      const active = state.activePart === id;
      if (compact && !active) { el.hidden = true; const line = leaderLines.get(id); if (line) line.style.opacity = "0"; return; }
      el.hidden = !visible;
      const line = leaderLines.get(id);
      if (line) line.style.opacity = visible ? "1" : "0";
      if (!visible) return;
      const ax = (v.x * 0.5 + 0.5) * w;
      const ay = (-v.y * 0.5 + 0.5) * h;
      const item = (subject.labels || []).find((x) => x.id === id) || {};
      const side = item.side || "left";
      const offX = compact ? 20 : 28;
      const offY = compact ? 20 : 22;
      let lx = ax + (side === "left" ? -offX : offX);
      let ly = ay - offY;
      const size = labelSizes.get(id) || { w: 130, h: 44 };
      const boxW = size.w;
      const boxH = size.h;
      if (side === "left") lx = Math.max(boxW / 2 + 8, lx); else lx = Math.min(w - boxW / 2 - 8, lx);
      ly = clamp(ly, boxH / 2 + 8, h - boxH / 2 - 8);
      if (!compact) {
        const rank = lanes[side]++;
        lx = side==="left" ? boxW/2+9 : w-boxW/2-9;
        const total = subject.labels.filter(item=>item.side===side).length;
        ly = h*((subject.id==="chip"&&!subject.shape?total-rank:rank+1))/(total+1);
      } else {
        lx = clamp(lx, boxW/2+8, w-boxW/2-8);
        ly = ay < h/2 ? boxH/2+12 : h-boxH/2-12;
      }
      el.style.left = lx + "px";
      el.style.top = ly + "px";
      el.style.transform = "translate(-50%, -50%)";
      el.classList.toggle("is-active", state.activePart === id);
      // 引线：锚点 → 标注框边缘
      const tx = lx + (side === "left" ? boxW / 2 : -boxW / 2);
      const ty = ly;
      line.setAttribute("x1",ax.toFixed(1));
      line.setAttribute("y1",ay.toFixed(1));
      line.setAttribute("x2",tx.toFixed(1));
      line.setAttribute("y2",ty.toFixed(1));
      line.classList.toggle("on",active);
    });


  }

  // 尺寸
  let raf = 0;
  let elapsed=0, last = performance.now();
  let disposed = false;
  let running = true;
  let visible = true;
  function resize() {
    if (disposed) return;
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    viewW = w;
    viewH = h;
    leaders.setAttribute("viewBox", `0 0 ${w} ${h}`);
    const cap = w < 760 ? 1.5 : 1.75;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = 2*Math.atan(Math.tan(37*Math.PI/360)/Math.min(1,camera.aspect))*180/Math.PI;
    camera.updateProjectionMatrix();
    measureLabels();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();
  applyCamera();
  updateLabels();

  // 页面不可见时暂停
  const onVisibility = () => { running = document.visibilityState !== "hidden"; last = performance.now(); };
  document.addEventListener("visibilitychange", onVisibility);
  let io = null;
  if ("IntersectionObserver" in window) {
    io = new IntersectionObserver((entries) => { visible = entries[0] ? entries[0].isIntersecting : true; if (visible) last = performance.now(); }, { threshold: 0.01 });
    io.observe(host);
  }

  let lastStaticFrame = -1;
  function frame(now) {
    if (disposed) return;
    raf = requestAnimationFrame(frame);
    if (!running || !visible || ((viewW<560 || reduced || state.paused) && now-last<31)) return;
    if ((state.paused || (reduced && !state.auto)) && !pointers.size &&
        Math.abs(state.targetDist-state.dist)<.001 && now-lastStaticFrame<100) return;
    lastStaticFrame=now;
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    if (!state.paused && !reduced) elapsed+=dt;
    const t = elapsed;
    if (state.auto && !state.paused && !pointers.size) state.yaw += dt * 0.16;
    applyCamera();
    // 底盘缓慢呼吸
    plateRing.material.opacity = 0.42 + Math.sin(t * 1.2) * 0.14;
    if (state.auto && !state.paused) base.rotation.y = t * 0.04;
    if (!state.paused && typeof model.update === "function") model.update(t, reduced ? 0 : dt);
    renderer.render(scene, camera);
    updateLabels();
  }
  raf = requestAnimationFrame(frame);

  const api = {
    focusPart,
    setAuto(on) { state.auto = !!on; },
    setPaused(on) { state.paused = !!on; },
    setLabels(on) { state.labels = !!on; labelsHost.classList.toggle("is-hidden", !on); leaders.style.display = on ? "" : "none"; },
    setVariant(id) { if (typeof model.setVariant === "function") {resetHighlight(); model.setVariant(id); if (state.paused) model.update?.(elapsed,1); focusPart(state.activePart);} },
    zoom(delta) { state.targetDist = clamp(state.targetDist + delta, 5.2, 10.4); },
    reset() { resetView(); },
    resize,
    snapshot() {
      renderer.render(scene, camera);
      return canvas.toDataURL("image/png");
    },
    destroy() {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      if (io) io.disconnect();
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerUp);
      if (typeof model.dispose === "function") model.dispose();
      scene.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => { if (m.map) m.map.dispose(); m.dispose(); });
        }
      });
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
  return api;
}
