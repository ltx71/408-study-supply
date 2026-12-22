import {cpu,atom} from "./microscope.js?v=232";
import * as T from "../vendor/three.module.min.js";

const aqua=0x49d9cc, gold=0xffbb61, blue=0x689dff, violet=0xb39aff;
export function scene() {
  const group=new T.Group(), anchors={};
  function layer(id,x=0,y=0,z=0){
    const o=new T.Group(); group.add(o); o.position.set(x,y,z);
    if(id) anchors[id]=o;
    return o;
  }
  function mesh(parent,geo,color,x,y,z,shine=.12){
    const o=new T.Mesh(geo,new T.MeshStandardMaterial({color,metalness:shine,roughness:.34,emissive:color,emissiveIntensity:.14}));
    parent.add(o); o.position.set(x,y,z); return o;
  }
  const box=(p,c,w,h,d,x=0,y=0,z=0,m)=>mesh(p,new T.BoxGeometry(w,h,d),c,x,y,z,m);
  const ball=(p,c,r,x=0,y=0,z=0)=>mesh(p,new T.SphereGeometry(r,24,16),c,x,y,z);
  return {group,anchors,layer,mesh,box,ball};
}
function chip(options){return cpu(scene(),options);}
function os(){
  const {group,anchors,layer,box,ball}=scene();
  const colors=[aqua,violet,gold], ready=layer("ready",-1.14,.57), cpu=layer("cpu",.96,.55), clock=layer("clock",0,-.88), end=layer("end",1.96,-.88);
  [4,2,1].forEach((h,i)=>{for(let j=0;j<h;j++)box(ready,colors[i],.38,.24,.58,(i-1)*.48,j*.3-.46);});
  box(ready,0x43557a,1.58,.09,.82,0,-.65);
  box(cpu,0x334864,1.48,.24,1.34);
  const core=box(cpu,aqua,.87,.26,.87,0,.2);
  for(let i=-3;i<=3;i++)box(cpu,gold,.065,.078,1.58,i*.18);
  const cells=Array.from({length:7},(_,i)=>box(clock,aqua,.47,.31,.78,(i-3)*.52));
  const marker=ball(clock,0xfff3cb,.09,0,.35);
  box(end,0xfff3cb,.045,.66,.87);
  let order,start=0,time=0;
  function update(t){
    time=t;
    const step=((t-start)*1.15)%7, k=Math.floor(step);
    marker.position.x=(k-3)*.52;
    core.material.color.setHex(colors[order[k]]);core.material.emissive.copy(core.material.color);
    cells.forEach((o,i)=>{o.position.y=i===k?.13:0;o.material.emissiveIntensity=i===k?.7:.08;});
  }
  return {group,anchors,update,setVariant(id){
    order={rr:"0120100",fifo:"0000112",short:"2110000"}[id];start=time;
    cells.forEach((o,i)=>{o.material.color.setHex(colors[order[i]]);o.material.emissive.copy(o.material.color);});
    update(time);
  }};
}
function network(){
  const {group,anchors,layer,box,ball,mesh}=scene();
  for(const [id,x,color] of [["client",-1.64,aqua],["server",1.64,gold]]){
    const p=layer(id,x,1.46);box(p,color,.6,.48,.66);box(p,0x20354a,.4,.23,.04,0,0,.34);
    box(p,color,.033,2.88,.045,0,-1.68);
  }
  const rows=["syn","reply","final"].map((id,i)=>{
    const r=layer(id,0,.77-i*.96),c=i===1?gold:aqua;
    r.rotation.z=i===1?Math.PI+.18:-.18;
    box(r,c,3.06,.035,.035,-.11);
    mesh(r,new T.ConeGeometry(.111,.26,12),c,1.49,0,0).rotation.z=-Math.PI/2;
    const dot=ball(r,0xffffff,.097);return {r,dot};
  });
  let current=-1;
  function update(t){
    const index=current<0?Math.floor(t*.68)%3:current;
    rows.forEach(({dot},i)=>{dot.visible=index===i;dot.position.x=-1.51+(t*.68%1)*3.02;});
  }
  return {group,anchors,update,setVariant(id){
    current=["first","second","third"].indexOf(id);
    rows.forEach(({r},i)=>r.scale.y=current<0||current===i?1:.22);update(0);
  }};
}
function crystal(){
  const {group,anchors,layer,box,ball}=scene();
  const vertices=layer("corner"), frame=layer("frame"), sites=layer("sites");
  const a=1.08;
  for(const x of [-a,a])for(const y of [-a,a]){
    for(const z of [-a,a])ball(vertices,aqua,.24,x,y,z);
    box(frame,blue,2*a,.033,.033,0,x,y);box(frame,blue,.033,2*a,.033,x,0,y);box(frame,blue,.033,.033,2*a,x,y,0);
  }
  // Anchor the callouts at a corner and an edge without shifting the lattice.
  vertices.position.set(-a,a,a); frame.position.set(a,a,0);
  for(const layer of [vertices,frame])layer.children.forEach(o=>o.position.sub(layer.position));
  const center=ball(sites,gold,.29), faces=[];
  for(const v of [-a,a])faces.push(ball(sites,gold,.26,v,0,0),ball(sites,gold,.26,0,v,0),ball(sites,gold,.26,0,0,v));
  return {group,anchors,setVariant(id){center.visible=id==="bcc";faces.forEach(o=>o.visible=id==="fcc");}};
}
export const extraScenes={chemistry:()=>atom(scene()),chip,os,network,crystal};
