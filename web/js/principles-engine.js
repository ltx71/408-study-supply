export {symbols} from "./microscope.js?v=233";
import {buildLesson} from "./lesson-model.js?v=233";
import {extraScenes} from "./lab-models.js?v=233";
/* 原理实验室 · 3D 引擎
 * Three.js 仅在本页按需加载；自写轻量轨道控制（拖动旋转、滚轮/双指缩放、自动旋转、复位）。
 * © 2026 罗天祥
 */
import * as THREE from "../vendor/three.module.min.js";
import { SCHOOL_SCENES } from "./scenes-school.js?v=18a";
import { ISLAND_SCENES } from "./scenes-island.js";
import { DATASTRUCT_SCENE } from "./scenes-datastruct.js";

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));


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
  const floor=new THREE.GridHelper(19,38,0x5cb3d1,0x467d99);
  floor.material.transparent=true;floor.material.opacity=.29;floor.position.y=-2.35;
  scene.add(floor);scene.fog=new THREE.FogExp2(0x062339,.049);
  if(subject.id==="chip")base.visible=false;
  const glint=new THREE.DirectionalLight(0xc1f5ff,1.9);
  glint.position.set(-1.2,4,-4);scene.add(glint);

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
  const startYaw=subject.id==="chemistry"?.06:subject.shape?.17:.43;
  const startPitch=subject.id==="chip"?.39:["wzry","pvz","delta","lol","minecraft","wuthering","genshin"].includes(subject.id)&&subject.shape?.48:subject.shape?.02:.09;
  let panX=0,panY=0,mode="layers";
  let fly=null;
  const controller=new AbortController();
  const {signal}=controller;
  state.yaw=startYaw;state.pitch=startPitch;
  camera.position.set(0, 1.55, state.dist);
  camera.lookAt(0, -0.05, 0);

  function applyCamera() {
    if(fly){
      const f=reduced?1:Math.min(1,(performance.now()-fly.time)/520);
      const t=1-(1-f)**3;
      panX=fly.x+(fly.dx-fly.x)*t;panY=fly.y+(fly.dy-fly.y)*t;
      state.pitch=fly.pitch+(fly.p-fly.pitch)*t;
      state.yaw=fly.yaw+(fly.r-fly.yaw)*t;
      if(f===1)fly=null;
    }
    model.group.position.set(panX,panY,0);
    state.dist += (state.targetDist - state.dist) * (reduced?1:0.17);
    camera.position.set(0,mode==="table"?0:1.15,state.dist);
    camera.lookAt(0, -0.05, 0);
    model.group.rotation.y = state.yaw;
    model.group.rotation.x = state.pitch;
    camera.updateMatrixWorld();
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
    highlight.forEach(({ mesh, color, emissive }) => {
      if (mesh.material) {
        if (color !== undefined) mesh.material.color.copy(color);
        if (emissive !== undefined && mesh.material.emissive) mesh.material.emissive.copy(emissive);
      }

    });
    highlight.clear();
  }
  function focusPart(id,move=false) {
    resetHighlight();
    state.activePart = id || "";
    model.focus?.(id);
    if(move && model.anchors[id]){
      manual();
      const pos=model.anchors[id].position,chip=subject.id==="chip";
      const yaw=chip?.48:startYaw;
      const pitch=chip?(id==="pads"?-.71:.33):startPitch;
      const projected=pos.clone().applyEuler(new THREE.Euler(pitch,yaw,0));
      fly={time:performance.now(),x:panX,y:panY,dx:-projected.x*.48,dy:-projected.y*.5,pitch:state.pitch,p:pitch,yaw:state.yaw,r:state.yaw+Math.atan2(Math.sin(yaw-state.yaw),Math.cos(yaw-state.yaw))};
      state.targetDist=chip?6.45:6.9;
    }
    labelEls.forEach((el, key) => el.classList.toggle("is-active", key === id));
    if (id && model.anchors && model.anchors[id]) {
      const anchor = model.anchors[id];
      anchor.traverse((obj) => {
        if (obj.isMesh && obj.material && obj.material.color && !Array.isArray(obj.material)) {
          highlight.set(obj.uuid, { mesh: obj, color: obj.material.color.clone(), emissive: obj.material.emissive ? obj.material.emissive.clone() : undefined });
          if(obj.material.emissive&&!obj.material.map)obj.material.emissive.lerp(accent,.55);

        }
      });
    }
    updateLabels();
  }

  const pointers=new Map(),ray=new THREE.Raycaster();
  ray.params.Line.threshold=.045;ray.params.Points.threshold=.045;
  let drag=null,pinch=null;
  function manual(){
    fly=null;
    if(state.auto){state.auto=false;options.onManual?.();}
  }
  function zoom(delta){state.targetDist=clamp(state.targetDist+delta,2,15);}
  function pan(dx,dy){
    const world=2*state.dist*Math.tan(camera.fov*Math.PI/360)/viewH;
    panX=clamp(panX+dx*world,-2.55,2.55);panY=clamp(panY-dy*world,-2.25,2.25);
  }
  function pick(e){
    const r=canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2((e.clientX-r.left)*2/r.width-1,1-(e.clientY-r.top)*2/r.height),camera);
    for(const hit of ray.intersectObject(model.group,true)){
      let o=hit.object,key;
      if(o.isSprite)continue;
      while(o&&o!==model.group){
        if(!o.visible)break;
        key=key||o.userData.part||Object.keys(model.anchors).find(k=>model.anchors[k]===o);
        o=o.parent;
      }
      if(o!==model.group)continue;
      if(hit.object.userData.element){model.mark(hit.instanceId);options.onElement?.(hit.instanceId);return;}
      if(!key&&subject.shape){
        let best=Infinity;
        for(const [id,a] of Object.entries(model.anchors)){
          const d=a.getWorldPosition(new THREE.Vector3()).distanceToSquared(hit.point);
          if(d<best){best=d;key=id;}
        }
      }
      if(key){host.dispatchEvent(new CustomEvent("lab-focus",{bubbles:true,detail:key}));return;}
    }
  }
  const handles=[];
  model.group.traverse(o=>{if(o.userData.scrub)handles.push(o);});
  function handleAt(e){
    if(!handles.length||mode!=="layers")return null;
    const r=canvas.getBoundingClientRect();
    const v=new THREE.Vector3();
    for(const o of handles){
      let hidden=false;
      for(let p=o;p;p=p.parent)if(!p.visible)hidden=true;
      if(hidden)continue;
      if(o.userData.scrub==="vertical"){
        ray.setFromCamera(new THREE.Vector2((e.clientX-r.left)*2/r.width-1,1-(e.clientY-r.top)*2/r.height),camera);
        if(ray.intersectObject(o,true).length)return "vertical";
      }else{
        o.getWorldPosition(v).project(camera);
        if(Math.hypot((v.x+1)*r.width/2-e.clientX+r.left,(1-v.y)*r.height/2-e.clientY+r.top)<(e.pointerType==="touch"?25:17))return "horizontal";
      }
    }
  }
  function onPointerDown(e){
    if(e.button!==0&&e.button!==2)return;
    if(pointers.size>=2)return;
    canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);
    manual();
    const q={x:e.clientX,y:e.clientY};
    pointers.set(e.pointerId,q);
    canvas.classList.add("is-dragging");
    if(pointers.size===1){
      const pan=e.shiftKey||e.button===2;
      drag={...q,moved:false,pan,handle:pan?null:handleAt(e),initial:options.getValue?.()||0};
    }
    else {drag=null;pinch=pair();}
  }
  function pair(){
    const [a,b]=pointers.values();
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(4,Math.hypot(a.x-b.x,a.y-b.y))};
  }
  function onPointerMove(e){
    const prev=pointers.get(e.pointerId);if(!prev)return;
    const x=e.clientX,y=e.clientY;
    pointers.set(e.pointerId,{x,y});
    if(pointers.size===2){
      const now=pair();zoom(state.targetDist*(pinch.d/now.d-1));pan(now.x-pinch.x,now.y-pinch.y);pinch=now;
    }else if(drag){
      if(!drag.moved&&Math.hypot(x-drag.x,y-drag.y)<5)return;
      drag.moved=true;
      if(drag.handle)options.onDrag?.(clamp(drag.initial+(drag.handle==="vertical"?(drag.y-y)/viewH:(x-drag.x)/Math.min(viewW,viewH))*1.75,0,1));
      else if(drag.pan)pan(x-prev.x,y-prev.y);
      else {state.yaw+=(x-prev.x)*.009;state.pitch=clamp(state.pitch+(y-prev.y)*.008,-1.65,1.65);}
    }
  }
  function onPointerUp(e){
    if(!pointers.delete(e.pointerId))return;
    if(drag&&!drag.moved&&!drag.pan&&e.type==="pointerup"&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6)pick(e);
    pinch=null;
    drag=pointers.size?{...pointers.values().next().value,moved:true}:null;
    if(!drag)canvas.classList.remove("is-dragging");
  }
  canvas.tabIndex=0;
  canvas.addEventListener("pointerdown",onPointerDown,{signal});
  canvas.addEventListener("pointermove",onPointerMove,{signal});
  for(const name of ["pointerup","pointercancel","lostpointercapture"])canvas.addEventListener(name,onPointerUp,{signal});
  canvas.addEventListener("contextmenu",e=>e.preventDefault(),{signal});
  canvas.addEventListener("wheel",e=>{
    if(e.ctrlKey||!e.deltaY)return;
    e.preventDefault();manual();zoom(clamp(e.deltaY*(e.deltaMode?.28:.006),-1,1));
  },{passive:false,signal});
  canvas.addEventListener("dblclick",resetView,{signal});
  canvas.addEventListener("keydown",e=>{
    if(!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","+","=","-","0"].includes(e.key))return;
    manual();e.preventDefault();
    if(e.key==="0")resetView();
    else if(e.key==="ArrowLeft"||e.key==="ArrowRight")state.yaw+=e.key==="ArrowLeft"?-.15:.15;
    else if(e.key.startsWith("Arrow"))state.pitch=clamp(state.pitch+(e.key==="ArrowUp"?-.12:.12),-1.65,1.65);
    else zoom(e.key==="-"?.5:-.5);
  },{signal});
  function resetView(){
    panX=panY=0;fly=null;
    state.yaw=mode==="table"?0:startYaw;
    state.pitch=mode==="table"?0:startPitch;
    state.targetDist=mode==="table"?8.1:7.6;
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
    const compact = w < 560 || (window.matchMedia && window.matchMedia("(max-width: 760px)").matches) || document.body.classList.contains("is-touch");
    const lanes = {left:0,right:0};
    labelEls.forEach((el, id) => {
      const anchor = model.anchors && model.anchors[id];
      if (!anchor) { el.hidden = true; return; }
      const projected=model.anchor?.(id); if(projected)v.copy(projected);else anchor.getWorldPosition(v);
      v.project(camera);
      const visible = state.labels && mode==="layers" && v.z > -1 && v.z < 1 && v.x > -1.1 && v.x < 1.1 && v.y > -1.1 && v.y < 1.1;
      const active = state.activePart === id;
      if ((compact && !active)||mode!=="layers") { el.hidden = true; const line = leaderLines.get(id); if (line) line.style.opacity = "0"; return; }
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
    const cap=Math.min(w<760?1.6:1.8,Math.sqrt(2800000/(w*h)));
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
    if (typeof model.update === "function") model.update(t, reduced || state.paused ? 1 : dt);
    renderer.render(scene, camera);
    updateLabels();
  }
  raf = requestAnimationFrame(frame);

  const api = {
    focusPart,
    setMode(key){mode=key;manual();model.setMode?.(key);resetView();},
    progress(x){model.setProgress?.(x);return model.readout?.(x)||"";},
    get adjustable(){return !!model.setProgress;},
    get hasHandles(){return !!handles.length;},
    setAuto(on) { state.auto = !!on; },
    setPaused(on) { state.paused = !!on; },
    setLabels(on) { state.labels = !!on; labelsHost.classList.toggle("is-hidden", !on); leaders.style.display = on ? "" : "none"; },
    setVariant(id) { if (typeof model.setVariant === "function") {resetHighlight(); model.setVariant(id); if (state.paused) model.update?.(elapsed,1); focusPart(state.activePart);} },
    zoom(delta) {manual();zoom(delta);},
    reset() { resetView(); },
    resize,
    snapshot() {
      renderer.render(scene, camera);
      return canvas.toDataURL("image/png");
    },
    destroy() {
      disposed = true;controller.abort();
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
