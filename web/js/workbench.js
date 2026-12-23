import {acoustics} from "./acoustics.js?v=233";
import {investigation} from "./investigations.js?v=233";
import {numberLab} from "./simulations.js?v=233";
import * as T from "../vendor/three.module.min.js";
import {scene} from "./lab-models.js?v=233";
import {cpu,halo,trace,surface} from "./microscope.js?v=233";
const palette=[0x47e0d3,0x81baff,0xf5ac59,0xe794dc];
const vec=(...a)=>new T.Vector3(...a);
const gameIds=["pvz","minecraft","wzry","lol","genshin","wuthering","delta"];
function caption(s,p,name,w=1,h=.5){
 const panel=s.mesh(p,new T.PlaneGeometry(w,h),0xffffff,0,0,0);
 const texture=surface(384,160,(c,x,y)=>{
   c.fillStyle="#113148";c.fillRect(0,0,x,y);
   c.strokeStyle="#70d8de";c.lineWidth=6;c.strokeRect(0,0,x,y);
   c.fillStyle="#e0faff";c.textAlign="center";
   c.font="bold 46px Microsoft YaHei";c.fillText(name,192,96,342);
 });
 panel.material=new T.MeshBasicMaterial({map:texture,side:T.DoubleSide});
 return panel;
}
export function experiment(p){
 const {id,index,shape,parts}=p;
 if(id==="chip"&&shape!=="proof"){
   const m=cpu(scene()), layers=Object.values(m.anchors);
   const map=[[1,2,2,3],[2,1,1,0],[2,2,3,3],[2,2,3,3],[2,2,2,2],[2,0,1,0],[2,3,3,3],[2,1,3,3]][index];
   m.anchors=Object.fromEntries(parts.map(({id},i)=>[id,layers[map[i]]]));
   m.focus=k=>{const i=+k.at(-1);m.setVariant([2,3,6,7].includes(index)?"heat":"open");m.setProgress(.42+i*.19);};
   return m;
 }
 const s=scene(),{layer,box,mesh,ball,group,anchors}=s;
 const numerical=acoustics(p,s)||numberLab(p,s)||investigation(p,s);
 if(numerical)return numerical;
 const nodes=[],base=layer();
 function node(i,x=0,y=0,z=0){return nodes[i]=layer("step"+i,x,y,z);}
 function hoop(parent,r,c,thickness=.015){return mesh(parent,new T.TorusGeometry(r,thickness,6,72),c,0,0,0);}
 const point=(p,c=0xffda72,r=.076)=>{const o=ball(p,c,r);halo(o,c,r*6);o.userData.scrub=true;return o;};
 let set=()=>{},tick=()=>{},readout,progress=.5,chosen=0;
 if(id==="math"&&[0,1,2,4,6].includes(index)||id==="physics"&&[0,3,7].includes(index)){
   const xy=(x,y)=>vec(-1.64+3.22*x,-1.07+2.26*y,0);
   const fn=x=>id==="physics"&&index===3?1-x*x:index===7?.5+.48*Math.sin(x*2*Math.PI):x*x;
   for(let j=0;j<=10;j++){
     trace(base,[xy(0,j/10),xy(1,j/10)],0x93cfff,j?.16:.8);
     trace(base,[xy(j/10,0),xy(j/10,1)],0x93cfff,j?.16:.8);
   }
   const curve=new T.CatmullRomCurve3(Array.from({length:65},(_,i)=>xy(i/64,fn(i/64))));
   mesh(base,new T.TubeGeometry(curve,64,.024,6),0x5bebdf,0,0,0);
   for(let i=0;i<4;i++){
     const x=[0,.33,.66,1][i];node(i,...xy(x,fn(x)).toArray());point(nodes[i],palette[i],.058);
   }
   const cursor=point(base,0xffc564,.108),line=box(base,0xffcf78,1,.027,.04);
   line.visible=false;
   if(shape==="area"){
    const bars=Array.from({length:64},()=>box(base,0x238fd1,1,1,.38));
    set=x=>{
      const n=2+Math.round(x*62);
      bars.forEach((o,j)=>{o.visible=j<n;if(j>=n)return;
        const h=2.26*((j+1)/n)**2;o.scale.set(3.12/n,h,1);o.position.set(-1.64+3.22*(j+.5)/n,-1.07+h/2,-.22);
      });
      cursor.position.copy(xy(1,1));
      const sum=(n+1)*(2*n+1)/(6*n*n)*(index===6?4:1);
      return "右端矩形 "+n+" 份 · "+(index===6?"平均值":"面积")+" ≈ "+sum.toFixed(4)+" → "+(index===6?"4/3":"1/3");
    };
   }else if(index===1){
     line.visible=true;
     set=x=>{
       const h=1-x,a=xy(.5,.25),b=xy(.5+h/2,((1+h)/2)**2);
       line.rotation.z=Math.atan((2+h)*2.26/6.44);line.scale.x=3.64;line.position.copy(a);
       nodes[0].position.copy(a);nodes[1].position.copy(b);nodes[2].position.copy(a).lerp(b,.5);nodes[3].position.copy(a);
       cursor.position.copy(b);return "h = "+h.toFixed(2)+(h<.001?" · 极限斜率 2":" · 割线斜率 "+(2+h).toFixed(2));
     };
   }else{
     set=x=>{
       cursor.position.copy(xy(x,fn(x)));
       if(id==="math")return "x = "+x.toFixed(2)+" · x² = "+(x*x).toFixed(4);
       if(index===0)return "t = "+(3*x).toFixed(2)+" s · 位移 "+(9*x*x).toFixed(2)+" m";
       if(index===7)return "t/T = "+x.toFixed(2)+" · x/A = "+Math.sin(x*2*Math.PI).toFixed(2);
       return "势能占比 "+Math.round(100*fn(x))+"% · 动能占比 "+Math.round(100*(1-fn(x)))+"%";
     };
   }
 }else if(id==="physics"&&[1,2,6].includes(index)){
   for(let i=0;i<4;i++)node(i);
   if(index===6){
    [-1,1].forEach((v,i)=>box(nodes[i],palette[i+1],.09,2.15,2.15));
    const field=layer();
    for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
     box(field,0x64eadd,2,.013,.014,0,i*.37,j*.37);
     mesh(field,new T.ConeGeometry(.044,.18,6),0xdfffff,0,i*.37,j*.37).rotation.z=Math.PI/2;
    }
    set=x=>{const d=1+2*x;nodes[0].position.x=-d/2;nodes[1].position.x=d/2;field.scale.x=d/2;nodes[2].position.y=.8;nodes[3].position.y=-.8;return "板距 "+d.toFixed(2)+" d₀ · 电容 "+(1/d).toFixed(3)+" C₀";};
   }else if(index===1){
    for(let i=0;i<2;i++){
     point(nodes[i],0xff8060,.24);const sign=i?1:-1;
     const arrow=box(nodes[i+2],0xffc666,.8,.038,.045,sign*.4,0);
     mesh(nodes[i+2],new T.ConeGeometry(.094,.19,10),0xffc666,sign*.84,0,0).rotation.z=-sign*Math.PI/2;
     arrow.material.emissiveIntensity=.7;
    }
    set=x=>{const r=1+1.65*x;for(let i=0;i<2;i++){
     const sign=i?1:-1;nodes[i].position.x=sign*r/2;nodes[i+2].position.x=sign*(r/2+.26);nodes[i+2].scale.x=1/(r*r);}
     return "间距 "+r.toFixed(2)+" r₀ · 斥力 "+(1/(r*r)).toFixed(3)+" F₀";};
   }else{
    point(nodes[0],0xff7052,.22);
    const field=layer();for(let i=0;i<9;i++)hoop(field,1,0x42b2d6,.009).rotation.y=i*Math.PI/9;
    for(let i=1;i<=3;i++)point(nodes[i],palette[i]);
    set=x=>{const r=.68+x;field.scale.setScalar(r);for(let j=1;j<=3;j++)nodes[j].position.set(r*Math.sin(2.09*j),r*Math.cos(2.09*j),0);return "等势球半径 "+r.toFixed(2)+" r₀ · 三点间电势差 0";};
   }
 }else if(id==="chemistry"&&index===5){
   const positions=[[-1.4,.82],[-.96,.82],[-1.4,-.86],[-.96,-.86],[1,.23],[1,-.23]];
   const end=[[-.92,.44],[-.1,.44],[.1,-.94],[.92,-.94],[-.51,.75],[.51,-.63]];
   const balls=positions.map((a,i)=>ball(base,i<4?0xceebff:0xfa6453,i<4?.165:.29));
   for(let i=0;i<4;i++)node(i,...[[-1,.8],[1,0],[0,0],[.5,-.6]][i]);
   set=x=>{balls.forEach((b,i)=>b.position.set(...positions[i].map((a,j)=>a+(end[i][j]-a)*x),Math.sin(x*Math.PI)*.21*(i%2?1:-1)));return "白色 H × 4 · 红色 O × 2 · 只演示计数，不表示反应路径";};
 }else if(id==="crystal"&&(shape!=="proof"||p.title==="面心立方的相切条件"||p.title==="简单立方的空间利用率")){
   const a=.94;
   const sites=[];
   for(let i=0;i<4;i++)node(i);
   const bcc=index===6,fcc=index===2||index===3||p.title==="面心立方的相切条件";
   const wire=new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(2*a,2*a,2*a)),new T.LineBasicMaterial({color:0x92dffa}));
   base.add(wire);
   const site=(x,y,z,c=0x459cd9)=>sites.push(ball(base,c,1,x,y,z));
   for(let x of [-a,a])for(let y of [-a,a])for(let z of [-a,a])site(x,y,z);
   if(bcc)site(0,0,0,0xffac55);
   if(fcc)for(const i of [-a,a]){site(i,0,0,0xffac55);site(0,i,0,0xffac55);site(0,0,i,0xffac55);}
   if(index===5){
    sites.forEach(o=>o.visible=false);wire.visible=false;site(0,0,0,0xfda84d);
    for(const i of [-1.32,1.32]){site(i,0,0);site(0,i,0);site(0,0,i);}
   }
   for(let j=0;j<4;j++)nodes[j].position.copy(sites[index===5?8+j:j===1&&sites.length>8?8:j*2].position);
   set=x=>{const r=index===5?.66:bcc?Math.sqrt(3)*a/2:fcc?a/Math.SQRT2:a;
    sites.forEach(o=>o.scale.setScalar(r*(.18+.82*x)));return (index===5?"六个最近邻":bcc?"体心立方":fcc?"面心立方":"简单立方")+" · 显示半径为相切半径的 "+Math.round(18+82*x)+"%";};
 }else if(gameIds.includes(id)){
   const game=gameIds.indexOf(id),tint=[0x36664a,0x355753,0x125963,0x2e4265,0x55448b,0x3d5275,0x595b42][game];
   box(base,0x122637,3.96,.32,3.25,0,-.64,0);
   for(let i=0;i<7;i++)for(let j=0;j<5;j++){
    const y=game===1?.16*Math.sin(i*2+j):0;
    box(base,tint,.55,.13+y/2,.63,(i-3)*.56,-.43+y/4,(j-2)*.64);
   }
   const positions=shape==="cycle"?[[-1.4,0],[0,-1.18],[1.4,0],[0,1.18]]:game===0||game===1?[[-1.54,0],[-.51,0],[.51,0],[1.54,0]]:[[-1.42,1],[-.63,-.48],[.48,.41],[1.48,-1]];
   positions.forEach(([x,z],i)=>{
     const n=node(i,x,-.34,z);
     if(game===1)box(n,palette[i],.36,.36,.36,0,.2,0);
     else if(game===0){mesh(n,new T.CylinderGeometry(.15,.2,.23,10),0xe18c56,0,.12,0);ball(n,palette[i],.22,0,.36,0);}
     else if(game===4||game===5)mesh(n,new T.OctahedronGeometry(.27),palette[i],0,.32,0);
     else {mesh(n,new T.CylinderGeometry(.12,.23,.42,8),palette[i],0,.22,0);ball(n,0xffdfae,.114,0,.53,0);}
     hoop(n,.25,palette[i]).rotation.x=Math.PI/2;
   });
   const route=nodes.map(o=>o.position.clone().add(vec(0,.62,0)));if(shape==="cycle")route.push(route[0]);
   trace(base,route,0xb3faf8);
   const rider=point(base),range=hoop(base,1,0xffd085);
   range.rotation.x=Math.PI/2;
   if([2,3,6].includes(game)){
    for(let i=0;i<10;i++){
     const sign=i%2?1:-1;
     mesh(base,new T.ConeGeometry(.16,.34+.09*(i%3),7),0x348985,sign*(.25+i*.155),-.14,sign*1.22);
    }
   }
   set=x=>{const phase=x*(route.length-1),i=Math.min(route.length-2,Math.floor(phase));
    rider.position.copy(route[i]).lerp(route[i+1],phase-i);range.position.copy(rider.position);range.position.y=-.26;
    range.scale.setScalar(shape==="field"?.58+x*.49:.3);
    return "推演 "+Math.round(x*100)+"% · "+parts[Math.round(x*3)].label+"（示意）";};
   tick=t=>nodes.forEach((n,i)=>{if(game===4||game===5)n.rotation.y=t+i;});
 }else if(shape==="proof"||["chinese","english","history","politics"].includes(id)){
   box(base,0x4a3134,3.89,.14,2.55,0,-.69,0);
   for(let j of [-1,1]){
    const leaf=box(base,0xf1d7a7,1.87,.18,2.43,j*.946,-.59,0);leaf.rotation.z=j*.09;
    for(let k=-5;k<=5;k++)box(base,0xa68a64,1.35,.012,.022,j*.96,-.47,k*.19);
   }
   for(let i=0;i<4;i++){
     const n=node(i,(i%2?1:-1)*.92,i<2?.72:-.06,i<2?-.48:.55);
     caption(s,n,parts[i].label,1.65,.64);
   }
   set=x=>{nodes.forEach((n,i)=>{const d=Math.max(0,1-Math.abs(i-3*x));n.position.z=(i<2?-.48:.55)+d*.36;n.scale.setScalar(.89+.16*d);});return parts[Math.round(x*3)].label;};
 }else return null;
 const cursor=hoop(base,.2,0xffeda8);
 function setProgress(x){progress=x;readout=set(x);cursor.position.copy(nodes[chosen].position);}
 function focus(key){chosen=+key.slice(4);setProgress(chosen/3);}
 focus("step0");
 return {group,anchors,setProgress,focus,readout:()=>readout,update(t){tick(t);cursor.quaternion.copy(group.quaternion).invert();cursor.scale.setScalar(1+.07*Math.sin(t*3));}};
}
