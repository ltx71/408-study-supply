import * as T from "../vendor/three.module.min.js";
import {dress} from "./avatar.js?v=233";

export function fitting(canvas,id,portrait=false){
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1.5,1.5,1.5,-1.5,.01,22);
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:portrait});
 const skylight=new T.HemisphereLight(0xfff9ed,0xc8a9bd,1.78);
 const sun=new T.DirectionalLight(0xfff1d9,2.24),rim=new T.DirectionalLight(0xcffaff,2.6);
 sun.position.set(-4,5,-4);rim.position.set(3,3,2);
 scene.add(skylight,sun,rim);
 const holder=new T.Group();scene.add(holder);
 let item=dress(holder,id),yaw=.29,start=null,mode="idle",frame=0,last=-1,active=true;
 camera.position.set(0,1.46,-5.6);camera.lookAt(0,1.08,0);
 const reduce=matchMedia("(prefers-reduced-motion: reduce)").matches||document.documentElement.hasAttribute("data-eco");
 const events=new AbortController(),on=(type,fn)=>canvas.addEventListener(type,fn,{signal:events.signal});
 function draw(t){
   holder.rotation.y=yaw;
   item.animate(t,7*t,mode==="walk"?1:0,reduce,mode==="wave");
   renderer.render(scene,camera);
 }
 function size(){
   const w=portrait?288:canvas.clientWidth,h=portrait?288:canvas.clientHeight;
   if(!w||!h)return;
   const unit=portrait?1.25:Math.max(1.41,1.06*h/w);
   camera.top=unit;camera.bottom=-unit;camera.right=unit*w/h;camera.left=-camera.right;
   camera.updateProjectionMatrix();
   renderer.setPixelRatio(portrait?1:Math.min(1.65,devicePixelRatio));renderer.setSize(w,h,false);draw(0);
 }
 function tick(now){
   if(!active)return;
   frame=requestAnimationFrame(tick);
   if(document.hidden||now-last<(start?15:mode==="idle"?64:32))return;
   if(!reduce||mode!=="idle"||start)draw(now*.001);
   last=now;
 }
 const observer=new ResizeObserver(size);
 if(!portrait){
   observer.observe(canvas);
   on("pointerdown",e=>{if(start||e.button!==0)return;canvas.setPointerCapture(e.pointerId);start={x:e.clientX,angle:yaw,id:e.pointerId};});
   on("pointermove",e=>{if(e.pointerId===start?.id){yaw=start.angle-(e.clientX-start.x)*6/canvas.clientWidth;draw(performance.now()*.001);}});
   on("lostpointercapture",e=>{if(e.pointerId===start?.id)start=null;});
   on("keydown",e=>{if(["ArrowLeft","ArrowRight","Home"].includes(e.key)){e.preventDefault();yaw=e.key==="Home"?0:yaw+(e.key==="ArrowLeft"?1:-1)*Math.PI/8;draw(0);}});
   frame=requestAnimationFrame(tick);
 }
 size();
 return {
   set(id){item.dispose();item=dress(holder,id);yaw=.29;draw(0);},
   pose(next){mode=next;draw(0);},
   flip(){yaw+=Math.PI;draw(0);},
   destroy(){active=false;cancelAnimationFrame(frame);events.abort();observer.disconnect();item.dispose();renderer.dispose();renderer.forceContextLoss();}
 };
}
