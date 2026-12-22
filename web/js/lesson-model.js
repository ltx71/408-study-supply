import {experiment} from "./workbench.js?v=232";
import * as T from "../vendor/three.module.min.js";
import {scene} from "./lab-models.js?v=232";

export function buildLesson(subject){
  const specialized=experiment(subject); if(specialized)return specialized;
  const {group,anchors,layer,ball,box,mesh}=scene();
  const {shape,id,index}=subject;
  const colors=[0x57e7cb,0x7cb5ff,0xffac6b,0xffdc85], base=layer(), nodes=[];
  const v=(x,y,z=0)=>new T.Vector3(x,y,z);
  const ring=(p,r,c)=>mesh(p,new T.TorusGeometry(r,.018,8,64),c,0,0,0);
  function link(a,b,c=0x6da3bb,r=.024){
    const m=a.clone().lerp(b,.5),d=b.clone().sub(a);
    if(d.length()<.001)return;
    const rod=mesh(base,new T.CylinderGeometry(r,r,d.length(),8),c,...m.toArray());
    rod.quaternion.setFromUnitVectors(v(0,1),d.normalize());
  }
  let points=[v(-1.68,.6,-.5),v(-.58,.2,-.18),v(.56,-.2,.18),v(1.68,-.6,.5)];
  const circle=(i,r=1.45,n=4)=>v(-r*Math.cos(i*2*Math.PI/n),0,r*Math.sin(i*2*Math.PI/n));
  let edges=[[0,1],[1,2],[2,3]], redraw=()=>{};
  if(shape==="road"){
    for(let i=0;i<4;i++)box(base,0x243d53,.91,.09,1,points[i].x,points[i].y-.3,points[i].z);
  }else if(shape==="cycle"||shape==="queue"){
    
    const q=shape==="queue";
    const path=Array.from({length:q?8:4},(_,i)=>circle(i,1.52,q?8:4).applyAxisAngle(v(1,0),.58));
    path.forEach((p,i)=>{
      link(p,path[(i+1)%path.length]);
      if(q)box(base,(id==="datastruct"?[6,7,0,1]:[0,2,4,6]).includes(i)?0x399892:0x36485c,.56,.32,.56,...p.toArray());
    });
    const seq=q?(id==="datastruct"?[6,7,0,2]:[0,2,4,6]):[0,1,2,3];
    points=seq.map(i=>path[i].clone().add(v(0,q?.34:0)));
    edges=[];
  }else if(shape==="stack"||shape==="memory"){
    points=points.map((_,i)=>v(0,1.23-.82*i));
    points.forEach((p,i)=>{
      const layerWidth=shape==="memory"?1.2+i*.58:2.48;
      box(base,colors[i],layerWidth,.14,1.52,...p.toArray());
      if(shape==="memory") for(let k=0;k<4;k++)box(base,0x23425a,layerWidth/5,.068,.92,layerWidth*(k-1.5)/4,p.y+.1,0);
      p.z=.8;
    });
  }else if(shape==="tree"||shape==="fan"){
    points=shape==="fan"?[v(-1.65,0),v(0,1.07,-.54),v(0,-1,.6),v(1.65,0)]:
      [v(0,1.24),v(-1.28,0,.52),v(1.28,0,.52),v(0,-1.17,-.4)];
    edges=shape==="fan"?[[0,1],[0,2],[1,3],[2,3]]:[[0,1],[0,2],[1,3],[2,3]];
    if(id==="datastruct"||id==="discrete")edges=[[0,1],[0,2]];
    if(id==="java"&&index===2){ edges=[[0,1],[1,2]];ring(base,.44,colors[3]).position.copy(points[3]); }
    if(id==="discrete"&&index===0)edges=[[0,1],[0,2],[1,3],[2,3]];
  }else if(shape==="grid"||shape==="salt"){
    points=[v(-1.02,1.02,1.02),v(1.02,1.02,1.02),v(-1.02,-1.02,1.02),v(1.02,-1.02,1.02)];
    edges=[];
    if(shape==="salt"){
      for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++)
        ball(base,(i+j+k)%2?colors[1]:colors[2],(i+j+k)%2?.33:.21,i,j,k);
    }else for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      for(const axis of [0,1,2]){
        const a=[i,j];a.splice(axis,0,-1);const b=a.slice();b[axis]=1;link(v(...a),v(...b));
      }
    }
  }else if(shape==="field"){
    const arena=id!=="physics";
    if(arena){
      box(base,0x124740,3.85,.13,3.13,0,-.6);
      for(let j=-2;j<=2;j++)box(base,0x418887,3.75,.016,.018,0,-.53,j*.57);
      points=[v(-1.34,-.28,1),v(-.66,-.28,-.29),v(.56,-.28,.39),v(1.37,-.28,-.93)];
      const radius=ring(base,1,colors[2]);radius.rotation.x=Math.PI/2;radius.position.copy(points[2]);radius.position.y=-.49;
      redraw=i=>{radius.scale.setScalar([.62,.83,1,1.23][i]);};
    }else{
      edges=[];
      points=[v(-1,0),v(1,0),v(0,1.25),v(0,-1.25)];
      if(index===1){
        ball(base,colors[2],.27,-1,0);ball(base,colors[2],.27,1,0);
        for(const x of [-1,1])for(let i=0;i<8;i++){
          const a=v(x,0),b=circle(i,.82,8).applyAxisAngle(v(1,0),.9).add(a);link(a,b,colors[2]);
        }
      }else{
        ball(base,colors[2],.28);
        for(let k=0;k<6;k++)ring(base,1.25,colors[0]).rotation.y=k*Math.PI/6;
        points=[v(0,0),v(1.25,0),v(0,1.25),v(0,-1.25)];
      }
    }
  }else if(shape==="helix"){
    for(let i=0;i<23;i++){
      const a=v(Math.sin(i*.44)*.79,1.65-.15*i,Math.cos(i*.44)*.79), b=v(-a.x,a.y,-a.z);
      ball(base,colors[0],.105,...a.toArray());ball(base,colors[1],.105,...b.toArray());link(a,b,colors[i%4],.036);
    }
    points=points.map((p,i)=>v(i%2?.84:-.84,1.4-i*.92));edges=[];
  }else if(shape==="globe"){
    ball(base,0x144969,1.47);
    points=[0,30,60,90].map(deg=>{
      const rad=deg*Math.PI/180;
      for(const sign of [-1,1]){
        const o=ring(base,Math.max(.025,1.49*Math.cos(rad)),colors[deg/30]);o.rotation.x=Math.PI/2;o.position.y=sign*1.49*Math.sin(rad);
      }
      return v(0,1.5*Math.sin(rad),1.5*Math.cos(rad));
    }); edges=[];
    if(index===0)points=[points[0],points[1],v(0,-.75,1.3),points[2]];
  }else if(shape==="atom"){
    edges=[];
    if(id==="chemistry"&&index===0){
      points=[v(-1.36,0),v(0,0),v(1.36,0),v(0,-1)];
      points.slice(0,3).forEach(({x},i)=>{
        ball(base,colors[3],.23,x,.16);if(i)ball(base,colors[1],.23,x-.19,-.2);
        if(i===2)ball(base,colors[1],.23,x+.23,-.2);ring(base,.59,0x66939f).position.x=x;
      });
      points.forEach(p=>p.y+=.54);
    }else{
      ball(base,colors[2],.38);
      for(const r of [.83,1.57])ring(base,r,colors[0]);
      points=[v(0,0),v(-.83,0),v(1.57,0),v(1.94,.84)];
      ball(base,colors[1],.13,.83,0);
      if(id==="chemistry")redraw=i=>{nodes[2].visible=i!==3;nodes[3].visible=i===3;};
    }
  }else{
    const origin=v(-1.56,-1.04), xy=(x,y)=>v(-1.56+2.95*x,-1.04+2.26*y);
    link(origin,v(1.8,-1.04));link(origin,v(-1.56,1.62));
    edges=[];
    if(shape==="axes"){
      points=[xy(.36,0),xy(0,.33),xy(.72,0),xy(0,1)];
      for(const p of points)link(origin,p,colors[1]);
    }else{
      const fn=x=>id==="english"?Math.exp(-3*x):id==="pvz"?Math.sqrt(x):id==="physics"&&index===3?1-x*x:
        id==="math"||id==="physics"||id==="datastruct"?x*x:x;
      for(let i=0;i<32;i++)link(xy(i/32,fn(i/32)),xy((i+1)/32,fn((i+1)/32)),colors[0]);
      points=(id==="math"&&index===0?[.5,.9,.99,1]:[.12,.4,.73,1]).map(x=>xy(x,fn(x)));
      if(id==="math"&&index===1)points=[xy(.5,.25),xy(1,1),xy(.77,.52),xy(.5,.25)];
      if(shape==="area"){
        const bars=Array.from({length:32},()=>box(base,colors[1],1,1,.38));
        redraw=i=>{const n=4<<i;bars.forEach((o,j)=>{
          o.visible=j<n;
          const y=2.26*((j+1)/n)**2;o.scale.set(2.85/n,y,1);o.position.set(-1.56+2.95*(j+.5)/n,-1.04+y/2,-.24);
        });};
      }
      if(id==="math"&&index===1){
        const secant=box(base,colors[2],1,.035,.055);
        redraw=i=>{
          const h=[1,.5,.15,0][i], a=xy(.5,.25), b=xy(.5+h/2,((1+h)/2)**2);
          secant.rotation.z=Math.atan((2+h)*2.26/5.9);secant.scale.x=3.25;secant.position.copy(a);nodes[1].position.copy(b);
        };
      }
    }
  }
  for(const [i,j] of edges)link(points[i],points[j]);
  points.forEach((p,i)=>{
    const node=layer("step"+i,...p.toArray());nodes.push(node);
    ball(node,colors[i],shape==="curve"||shape==="area"?.082:.151);
  });
  const cursor=ring(base,.245,0xfff2bf);
  const probe=ball(base,0xffdc82,.084);
  function setProgress(x){
    const n=x*3,i=Math.min(2,Math.floor(n));probe.position.copy(nodes[i].position).lerp(nodes[i+1].position,n-i);
    cursor.position.copy(probe.position);
  }

  function focus(part){
    const i=Number(part.slice(4)); if(!nodes[i])return;
    redraw(i);setProgress(i/3);
  }
  focus("step0");
  return {group,anchors,focus,setProgress,readout:x=>"观察路径 · "+subject.parts[Math.round(3*x)].label,update(t){cursor.scale.setScalar(1+.08*Math.sin(t*3));cursor.quaternion.copy(group.quaternion).invert();}};
}
