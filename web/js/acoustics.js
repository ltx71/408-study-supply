import * as T from "../vendor/three.module.min.js";
import {halo,trace} from "./microscope.js?v=233";
const tau=Math.PI*2,gold=0xffba48,mint=0x62f4dd,blue=0x449de4,red=0xf5666b;
const V=(...v)=>new T.Vector3(...v);
export function acoustics({title},s){
 if(!["双耳定位","回声测距","拍频","声强与距离","距离与方向线索"].includes(title))return;
 const {layer,group,anchors,mesh,box,ball}=s;
 const p=[0,1,2,3].map(i=>layer("step"+i)),root=layer();
 function knob(parent,r=.116){
   const o=ball(parent,gold,r);o.userData.scrub=true;halo(o,gold,6*r);return o;
 }
 function rod(a,b,c,r=.015){
   const d=b.clone().sub(a),mid=a.clone().lerp(b,.5);
   const o=mesh(root,new T.CylinderGeometry(r,r,d.length(),12),c,...mid.toArray());
   o.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());return o;
 }
 const ring=(obj,r,c,width=.01)=>mesh(obj,new T.TorusGeometry(r,width,6,80),c,0,0,0);
 let set,tick=()=>{},summary="";
 if(title==="回声测距"){
   p[0].position.set(-1.62,.01,0);p[3].position.set(-1.6,-.7,0);
   box(p[0],blue,.31,.96,.9);ring(p[0],.25,gold,.044).position.z=.46;
   box(p[1],blue,.2,2.34,1.28);
   for(let j=-3;j<=3;j++)box(p[1],mint,.04,.096,1.3,-.11,.31*j,0);
   knob(p[1]).position.y=1.26;ball(p[2],gold,.089);halo(p[2],gold,.55);
   const out=box(root,mint,1,.027,.03),back=box(root,red,1,.027,.03);
   let gap;
   tick=t=>{
     const phase=t*1.02/gap%2;
     p[2].position.set(-1.465+gap*(1-Math.abs(phase-1)),phase<1?.31:-.31,0);
   };
   set=x=>{
     const t=.1+.5*x;gap=5.2*t;
     p[1].position.x=-1.345+gap;
     [out,back].forEach((o,j)=>{o.scale.x=gap;o.position.set(-1.465+gap/2,j?-.31:.31,0);});
     return `往返 ${t.toFixed(3)} s · 340 m/s · 单程 ${(170*t).toFixed(2)} m`;
   };
 }else if(title==="声强与距离"){
   ball(p[0],gold,.122);halo(p[0],gold,1.12);
   for(let j=0;j<8;j++){const hoop=ring(p[1],1,blue,.006);hoop.rotation.y=j*Math.PI/8;}
   ring(p[1],1,mint,.007).rotation.x=Math.PI/2;
   knob(p[2]);const probe=box(p[3],mint,.058,.39,.33);
   const rays=Array.from({length:22},(_,j)=>{
     const y=2*(j+.5)/22-1,z=Math.sqrt(1-y*y);
     const d=V(z*Math.sin(j*2.4),y,z*Math.cos(j*2.4));
     rod(V(0,0,0),d.clone().multiplyScalar(1.53),blue,.005);
     return [ball(root,mint,.035),d];
   });
   tick=t=>rays.forEach(([o,d])=>o.position.copy(d).multiplyScalar(1.53*(t*.49%1)));
   set=x=>{
     const r=1+3*x;p[1].scale.setScalar(r*.38);p[2].position.x=.38*r;p[3].position.set(.38*r+.048,.22,0);
     probe.material.emissiveIntensity=1/r**2;
     return `半径 ${r.toFixed(2)} m · 相对 1 m 处声强 ${(100/r**2).toFixed(2)}% · 自由场`;
   };
 }else if(title==="拍频"){
   // Subtract the same frequency from both tones so the carrier can be seen.
   const N=800,curve=new T.BufferGeometry(),array=new T.BufferAttribute(new Float32Array(3*N),3);
   curve.setAttribute("position",array);
   const path=new T.Line(curve,new T.LineBasicMaterial({color:mint}));root.add(path);
   const envelope=[1,-1].map(()=>trace(root,Array.from({length:N},()=>V()),gold));
   trace(root,[V(-2,0),V(2,0)],blue);
   knob(p[2],.085);p[0].position.set(-2,1,0);p[1].position.set(2,-1,0);
   box(p[3],red,.018,2.42,.09);
   tick=t=>{p[3].position.x=-2+4*(t*.21%1);};
   set=x=>{
     const f=Math.round(x*8);
     p[2].position.set(-2+f*.5,1.28,0);
     for(let j=0;j<N;j++){
       const u=j/(N-1),a=tau*u;
       array.setXYZ(j,u*4-2,.5*(Math.sin(25*a)+Math.sin((25+f)*a)),0);
       envelope.forEach((line,i)=>line.geometry.attributes.position.setXYZ(j,u*4-2,(i?-1:1)*Math.abs(Math.cos(f*a/2)),0));
     }
     for(const line of [path,...envelope]){line.geometry.attributes.position.needsUpdate=true;line.geometry.computeBoundingSphere();}
     return `440 与 ${440+f} Hz · 拍频 ${f} Hz · 横轴 1 秒，载波降频示意`;
   };
 }else{
   // Top view. Distances in metres; the head is enlarged in the drawing.
   ring(root,1.57,blue,.008);
   for(let j=0;j<36;j++){
     const a=tau*j/36;ball(root,j%3?blue:mint,j%3?.012:.026,1.66*Math.sin(a),1.66*Math.cos(a));
   }
   const head=ball(p[3],0x285270,.445);head.scale.set(1,1.12,.8);
   mesh(p[3],new T.ConeGeometry(.108,.28,8),0xf1d4a1,0,.51,.01);
   const speaker=knob(p[0],.14);ring(p[0],.182,gold,.017);
   const ears=[-1,1].map((sign,j)=>{
     const g=p[j+1],color=j?mint:red;
     g.position.set(.46*sign,0,.14);
     ball(g,color,.107).scale.set(.92,1.41,.9);halo(g,color,.52);
     const line=trace(root,[V(),V()],color);
     return {line,sign,g,blip:ball(root,color,.058),distance:0};
   });
   tick=t=>ears.forEach(e=>{
     const a=(t*.62%1)*1.41/e.distance;
     e.blip.visible=a<1;e.blip.position.copy(p[0].position).lerp(e.g.position,Math.min(a,1));
     speaker.scale.setScalar(1+.08*Math.cos(t*6));
   });
   set=x=>{
     const angle=tau*(x-.5);
     p[0].position.set(1.57*Math.sin(angle),1.57*Math.cos(angle),.21);
     for(const e of ears){
       const path=e.line.geometry;
       path.attributes.position.setXYZ(0,...p[0].position.toArray());path.attributes.position.setXYZ(1,...e.g.position.toArray());
       path.attributes.position.needsUpdate=true;path.computeBoundingSphere();
       e.distance=Math.hypot(1.25*Math.sin(angle)-e.sign*.09,1.25*Math.cos(angle));
     }
     const us=Math.round((ears[0].distance-ears[1].distance)/340*1e6);
     return `方位 ${Math.round(360*x-180)}° · ${us?(us>0?"右耳":"左耳")+"先到 "+Math.abs(us)+" μs":"同时到达"} · 直达声示意`;
   };
 }
 function setProgress(x){summary=set(x);tick(0);}
 setProgress(0);
 return {group,anchors,focus:key=>setProgress(Number(key.slice(4))/3),setProgress,readout:()=>summary,update:t=>tick(t)};
}
