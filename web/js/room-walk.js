import * as T from "../vendor/three.module.min.js";
import {makeRoom,disposeScene} from "./room-scene.js?v=233";
import {allowed,blocks,clamp,closest,distance,hit,start,stations,step,walkPath} from "./room-plan.js";

const turn=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;
const keyMap=["KeyW","KeyA","KeyS","KeyD","KeyE","KeyV","KeyR","ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Escape"];
const floor=new T.Plane(new T.Vector3(0,1,0),0);
const boxFor=s=>{
 const v=new T.Vector3(...s.point),size=new T.Vector3(...s.size);
 return new T.Box3(v.clone().sub(size),v.clone().add(size));
};
const targets=stations.map(boxFor);
const cameraBlocks=blocks.map(([a,b,c,d])=>[a+.11,b-.11,c+.11,d-.11]);
const interactive="input,textarea,select,[contenteditable=true]";
export function mountWalk({root,canvas,stick,knob,action,markers,notice,viewButton,resetButton,activate,teach,fail,user,outfit}){
 const coarse=matchMedia("(pointer:coarse)").matches||navigator.maxTouchPoints>0;
 const constrained=document.body.classList.contains("fx-lite");
 const reduced=matchMedia("(prefers-reduced-motion:reduce)");
 const eco=()=>document.documentElement.hasAttribute("data-eco");
 const renderer=new T.WebGLRenderer({canvas,antialias:!coarse&&!constrained,powerPreference:"default",alpha:false});
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(56,1,.048,125),ray=new T.Raycaster();
 const cleanup=new AbortController();
 const on=(el,evt,handler,config={})=>el.addEventListener(evt,handler,{...config,signal:cleanup.signal});
 let alive=true,frameId=0,observer,room;
 const p={...start,first:false};
 const saveKey="isles:walk:1:"+user;
 try{
  const v=JSON.parse(sessionStorage.getItem(saveKey));
  if(v&&allowed([v.x,v.z])&&[v.yaw,v.pitch,v.dist].every(Number.isFinite))
    Object.assign(p,{x:v.x,z:v.z,yaw:v.yaw,pitch:clamp(v.pitch,-.38,.91),dist:clamp(v.dist,1.65,4.88),first:v.first===true});
 }catch{}
 function destroy(){
   if(!alive)return;
   alive=false;cancelAnimationFrame(frameId);observer?.disconnect();cleanup.abort();
   try{sessionStorage.setItem(saveKey,JSON.stringify(p));}catch{}
   disposeScene(scene);renderer.dispose();renderer.forceContextLoss();
 }
 try{
 room=makeRoom(scene,coarse||constrained||eco(),outfit);
 const {actor,destination}=room;
 const screen=new T.Vector3(),mouse=new T.Vector2(),point=new T.Vector3();
 let w=1,h=1,quality=1,lowFrames=0,goodFrames=0,prev=0,lastDraw=0,time=0,phase=0,walk=0;
 let camDist=p.dist,face=-p.yaw,near=null,guide=null,route=[],steering=false,dirty=true,paused=false;
 let stickId=null,sx=0,sy=0,pointers=new Map(),pinch=0,startDist=0;
 const held=new Set();
 const isBusy=()=>document.hidden||!!document.querySelector("dialog[open],.music-panel:not([hidden])");
 function resize(){
   w=Math.max(1,canvas.clientWidth);h=Math.max(1,canvas.clientHeight);
   const limit=eco()||constrained?590000:coarse?920000:1650000;
   const scale=Math.min(devicePixelRatio||1,coarse?1.55:1.6,Math.sqrt(limit/(w*h)))*quality;
   renderer.setSize(Math.max(1,Math.round(w*scale)),Math.max(1,Math.round(h*scale)),false);
   camera.aspect=w/h;camera.fov=w<h?71:clamp(92-21*w/h,49,66);camera.updateProjectionMatrix();dirty=true;
 }
 function cancelPath(){
   route=[];guide=null;destination.visible=false;
   notice.hidden=true;delete root.dataset.walking;
 }
 function releaseStick(){
   stickId=null;sx=sy=0;knob.style.transform="";stick.classList.remove("pressed");
 }
 function release(){
   held.clear();pointers.clear();pinch=0;releaseStick();canvas.classList.remove("dragging");cancelPath();
 }
 function setView(){
   viewButton.textContent=p.first?"跟随":"第一人称";
   viewButton.title=p.first?"切换跟随视角":"切换第一人称";
   root.dataset.view=p.first?"first":"follow";dirty=true;
 }
 function switchView(){
   p.first=!p.first;p.pitch=p.first ? .05 : .255;camDist=p.dist;setView();
 }
 function reset(){
   release();Object.assign(p,start,{first:false});camDist=p.dist;face=0;walk=0;setView();
 }
 function use(station){
   if(!station||isBusy())return;
   release();activate(station);
 }
 function walkTo(goal,station){
   const path=walkPath([p.x,p.z],goal);
   if(!path.length)return;
   release();route=path;guide=station;steering=true;
   destination.position.set(goal[0],.021,goal[1]);destination.visible=true;
   root.dataset.walking=station?.id||"floor";
   notice.textContent=station?"去"+station.object+"　·　停下":"停在这里";notice.hidden=false;
   dirty=true;
 }
 function approach(s){
   if(s===closest(p)){use(s);return;}
   walkTo(s.stop,s);
 }
 markers.forEach((el,i)=>on(el,"click",()=>approach(stations[i])));
 on(viewButton,"click",switchView);on(resetButton,"click",reset);
 on(notice,"click",cancelPath);on(action,"click",()=>use(near));
 on(window,"blur",release);
 on(document,"visibilitychange",()=>{release();prev=0;dirty=true;});
 on(document,"keydown",e=>{
   if(e.ctrlKey||e.metaKey||e.altKey||e.target.closest?.(interactive)||isBusy()||!keyMap.includes(e.code))return;
   e.preventDefault();if(e.repeat)return;
   if(e.code==="KeyE")return use(near);
   if(e.code==="KeyV")return switchView();
   if(e.code==="KeyR")return reset();
   if(e.code==="Escape")return release();
   held.add(e.code);cancelPath();
 });
 on(document,"keyup",e=>held.delete(e.code));
 function joystick(e){
   if(e.pointerId!==stickId)return;
   const b=stick.getBoundingClientRect(),r=b.width*.34;
   const x=e.clientX-b.left-b.width/2,y=e.clientY-b.top-b.height/2;
   const len=Math.max(r,Math.hypot(x,y));
   sx=x/len;sy=y/len;
   if(Math.hypot(sx,sy)<.09)sx=sy=0;
   knob.style.transform="translate("+(sx*r)+"px,"+(sy*r)+"px)";
 }
 on(stick,"pointerdown",e=>{
   if(stickId!==null||e.button!==0)return;
   e.preventDefault();cancelPath();stickId=e.pointerId;stick.setPointerCapture(stickId);
   stick.classList.add("pressed");joystick(e);
 });
 on(stick,"pointermove",joystick);
 for(const name of ["lostpointercapture","pointerup","pointercancel"])on(stick,name,e=>{if(stickId===e.pointerId)releaseStick();});
 function tap(x,y){
   const b=canvas.getBoundingClientRect();
   mouse.set((x-b.left)/w*2-1,1-(y-b.top)/h*2);ray.setFromCamera(mouse,camera);
   let best=Infinity,chosen=null;
   targets.forEach((box,i)=>{
     if(ray.ray.intersectBox(box,point)){
       const d=point.distanceTo(camera.position);if(d<best){best=d;chosen=stations[i];}
     }
   });
   if(chosen)return approach(chosen);
   if(ray.ray.intersectPlane(floor,point)){
    const goal=[clamp(point.x,-6.28,6.28),clamp(point.z,-5.22,6.28)];
    if(allowed(goal))walkTo(goal,null);
   }
 }
 const spread=()=>{const [a,b]=pointers.values();return Math.hypot(a.x-b.x,a.y-b.y);};
 on(canvas,"pointerdown",e=>{
   if(e.button!==0||pointers.size>=2)return;
   canvas.setPointerCapture(e.pointerId);canvas.focus({preventScroll:true});
   pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,moved:0,time:performance.now()});
   if(pointers.size===2){pinch=spread();startDist=p.dist;for(const t of pointers.values())t.moved=100;}
   canvas.classList.add("dragging");
 });
 on(canvas,"pointermove",e=>{
   const t=pointers.get(e.pointerId);if(!t)return;
   const dx=e.clientX-t.x,dy=e.clientY-t.y;t.x+=dx;t.y+=dy;t.moved+=Math.hypot(dx,dy);
   if(pointers.size===2){p.dist=clamp(startDist+(pinch-spread())*.013,1.65,4.88);dirty=true;return;}
   if(t.moved<4)return;
   const speed=clamp(3.72/w,.0034,.008);
   p.yaw-=dx*speed;p.pitch=clamp(p.pitch-dy*speed*.68,-.38,.91);steering=false;dirty=true;if(t.moved>22)teach("look");
 });
 function endPointer(e){
   const t=pointers.get(e.pointerId);pointers.delete(e.pointerId);
   if(!pointers.size)canvas.classList.remove("dragging");
   if(t&&e.type==="pointerup"&&t.moved<7&&performance.now()-t.time<560)tap(t.x,t.y);
 }
 for(const name of ["pointerup","lostpointercapture","pointercancel"])on(canvas,name,endPointer);
 on(canvas,"contextmenu",e=>e.preventDefault());
 on(canvas,"wheel",e=>{
  if(e.ctrlKey)return;
  e.preventDefault();p.dist=clamp(p.dist+e.deltaY*.003,1.65,4.88);dirty=true;
 },{passive:false});
 on(canvas,"webglcontextlost",e=>{e.preventDefault();if(alive)fail();});
 function move(dt){
   const axis=(a,b)=>Number(held.has(a))-Number(held.has(b));
   const forward=axis("KeyW","KeyS")+axis("ArrowUp","ArrowDown")-sy;
   const side=axis("KeyD","KeyA")+sx,turning=axis("ArrowRight","ArrowLeft");
   if(turning){p.yaw+=dt*turning*2.1;dirty=true;teach("look");}
   const speed=3.21*dt,origX=p.x,origZ=p.z;
   if(side||forward){
     const d=speed/Math.max(1,Math.hypot(side,forward));
     step(p,(side*Math.cos(p.yaw)+forward*Math.sin(p.yaw))*d,(side*Math.sin(p.yaw)-forward*Math.cos(p.yaw))*d);
   }else if(route.length){
     const next=route[0],dist=distance([p.x,p.z],next),part=Math.min(1,speed/Math.max(.00001,dist));
     // The complete segment was checked against expanded furniture bounds.
     p.x+=(next[0]-p.x)*part;p.z+=(next[1]-p.z)*part;
     if(steering&&guide){
       const [x,,z]=guide.point;
       p.yaw=turn(p.yaw,Math.atan2(x-p.x,p.z-z),1-Math.exp(-5.7*dt));
       p.pitch+=((p.first ? -.016 : .27)-p.pitch)*(1-Math.exp(-6*dt));
     }
     if(part===1){
       route.shift();
       if(!route.length){
         if(guide&&steering)face=-p.yaw;
         cancelPath();dirty=true;
       }
     }
   }
   const dx=p.x-origX,dz=p.z-origZ,dist=Math.hypot(dx,dz);
   if(dist>.00001){
     if(!guide)teach("walk");
     face=turn(face,Math.atan2(-dx,-dz),1-Math.exp(-15*dt));phase+=dist*4.11;dirty=true;
   }
   walk+=(Math.min(1,dist/Math.max(.00001,speed))-walk)*(1-Math.exp(-16*dt));
   actor.position.set(p.x,0,p.z);actor.rotation.y=face;
 }
 function placeCamera(dt){
   const sin=Math.sin(p.yaw),cos=Math.cos(p.yaw),horizontal=Math.cos(p.pitch);
   // Keep the orbit inside the room. Dollying in near walls avoids seeing
   // through shelves. Fade to eye level if there is no room behind the player.
   const dx=-sin*horizontal,dz=cos*horizontal;
   const limitX=((dx>0?6.59:-6.59)-p.x)/(dx||.00001),limitZ=((dz>0?6.63:-5.6)-p.z)/(dz||.00001);
   let reach=Math.min(p.dist,dx?limitX:Infinity,dz?limitZ:Infinity);
   const dest=[p.x+dx*p.dist,p.z+dz*p.dist];
   for(const b of cameraBlocks)reach=Math.min(reach,hit([p.x,p.z],dest,b)*p.dist);
   reach=Math.max(.05,reach-.045);
   camDist=reach<camDist?reach:camDist+(reach-camDist)*(1-Math.exp(-dt*9));
   if(Math.abs(camDist-reach)<.007)camDist=reach;
   const follow=!p.first&&camDist>1.13;
   actor.visible=follow;
   const back=follow?camDist:0;
   camera.position.set(p.x+dx*back,follow?Math.max(.55,1.34+Math.sin(p.pitch)*back):1.59,p.z+dz*back);
   camera.rotation.set(-p.pitch+(follow ? .046 : 0),-p.yaw,0,"YXZ");camera.updateMatrixWorld();
   return !p.first&&camDist!==reach;
 }
 function hud(){
   const s=route.length?null:closest(p);
   if(s!==near||dirty){
     if(s!==near){
       action.hidden=!s;
       if(s){
         action.querySelector("b").textContent=s.verb;
         action.querySelector("small").textContent=s.hint;
         action.setAttribute("aria-label",s.verb+"，"+s.hint);
       }
       root.dataset.near=s?.id||"";near=s;
     }
     const taken=[];
     for(let i=0;i<markers.length;i++){
       const m=markers[i],obj=stations[i];
       screen.set(...obj.point);screen.y+=.68;screen.project(camera);
       let x=(screen.x+1)*.5*w,y=(1-screen.y)*.5*h;
       const visible=screen.z>0&&screen.z<1&&x>21&&x<w-21&&y>61&&y<h-92;
       if(!visible||obj===near||guide&&obj!==guide){m.hidden=true;continue;}
       x=clamp(x,48,w-48);
       for(const pos of taken)if(Math.abs(pos.x-x)<98&&Math.abs(pos.y-y)<50)y=pos.y+54;
       m.hidden=y>h-98;
       if(!m.hidden){
         taken.push({x,y});
         m.style.transform="translate3d("+Math.round(x)+"px,"+Math.round(y)+"px,0) translate(-50%,-50%)";
       }
     }
   }
 }
 function draw(now){
   if(!alive)return;
   const busy=isBusy();
   if(busy&&!paused){release();paused=true;}
   if(busy)return;
   if(paused){prev=0;dirty=true;paused=false;}
   const active=dirty||walk>.02||held.size||stickId!==null||pointers.size||route.length;
   const quiet=reduced.matches||eco();
   if(!active&&quiet)return;
   const budget=active?(eco()||constrained?32:15.3):coarse?79:60;
   if(prev&&now-lastDraw<budget)return;
   const gap=prev?now-prev:16,dt=Math.min(.064,Math.max(.001,gap*.001));
   prev=lastDraw=now;
   move(dt);const easing=placeCamera(dt);hud();time+=dt;room.animate(time,phase,walk,quiet);
   renderer.render(scene,camera);dirty=easing;
   if(active&&gap<190){
     lowFrames=gap>38?lowFrames+1:Math.max(0,lowFrames-1);
     goodFrames=gap<21?goodFrames+1:0;
     if(lowFrames>10&&quality>.61){quality=Math.max(.6,quality-.14);lowFrames=0;resize();}
     if(goodFrames>125&&quality<1){quality=Math.min(1,quality+.08);goodFrames=0;resize();}
   }
 }
 function tick(now){
   if(!alive)return;
   try{draw(now);}catch(e){console.warn("藏书阁已切换至轻量版",e);fail();return;}
   frameId=requestAnimationFrame(tick);
 }
 const settings=new MutationObserver(resize);
 settings.observe(document.documentElement,{attributes:true,attributeFilter:["data-eco"]});
 cleanup.signal.addEventListener("abort",()=>settings.disconnect(),{once:true});
 observer=new ResizeObserver(resize);observer.observe(canvas);resize();setView();
 actor.rotation.y=face;draw(performance.now());frameId=requestAnimationFrame(tick);
 return {destroy,reset,suit(id,show){room.suit(id);if(show&&p.first)switchView();dirty=true;},guide:s=>{if(closest(p)!==s)walkTo(s.stop,s);},release,position:()=>({...p})};
 }catch(error){destroy();throw error;}
}
