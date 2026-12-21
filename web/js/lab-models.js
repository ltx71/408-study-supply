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
function chip({reduced}) {
  const {group,anchors,layer,box,mesh}=scene();
  const pads=layer("pads"),board=layer("board"),die=layer("die"),lid=layer("lid");
  box(pads,0x183d42,2.94,.06,2.94);
  // 240 contacts share one draw call.
  const pin=new T.InstancedMesh(new T.CylinderGeometry(.063,.063,.095,10),new T.MeshStandardMaterial({color:gold,metalness:.65,roughness:.26}),240);
  let n=0;
  for(let i=0;i<16;i++) for(let j=0;j<16;j++){
    if(Math.abs(i-7.5)<2 && Math.abs(j-7.5)<2) continue;
    pin.setMatrixAt(n++,new T.Matrix4().makeTranslation((i-7.5)*.18,0,(j-7.5)*.18));
  }
  pads.add(pin);
  box(board,0x147065,3,.14,3);
  box(board,0xc29250,3.01,.014,3.01);
  for(let j=0;j<4;j++){
    const rail=new T.Group(); board.add(rail); rail.rotation.y=j*Math.PI/2;
    for(let k=-4;k<=4;k++){
      box(rail,0xe4b766,.019,.01,.66,k*.18,.074,1);
      box(rail,k%2?0x314350:gold,.115,.065,.12,k*.18,.105,1.31);
    }
    box(rail,0xfce9b1,.1,.016,.1,1.35,.08,1.35);
  }
  box(die,0x1c3249,1.83,.14,1.48);
  for(let i=0;i<4;i++) for(let j=0;j<3;j++)
    box(die,[aqua,blue,violet][j],.39,.025,.395,(i-1.5)*.435,.08,(j-1)*.45,.45);
  box(lid,0x90aab8,2.58,.16,2.56,0,0,0,.58);
  box(lid,0xd8edf3,2.42,.08,2.4,0,.11,0,.65);
  for(let j=0;j<3;j++) box(lid,0x536e88,1.1-j*.22,.01,.041,0,.154,j*.11);
  const flow=Array.from({length:5},(_,i)=>mesh(group,new T.ConeGeometry(.073,.19,10),0xff874b,(i-2)*.32,.8,.39));
  let gap=1,target=1;
  function update(t,dt){
    gap+=(target-gap)*(1-Math.exp(-7*dt));
    [pads,board,die,lid].forEach((o,i)=>o.position.y=[-.29,-.16,0,.18][i]+gap*[-1,-.34,.37,1.16][i]);
    flow.forEach(o=>{o.visible=target===1.18;o.position.y=die.position.y+.16+((t*.8)%1)*(lid.position.y-die.position.y-.29);});
  }
  return {group,anchors,update,setVariant(id){
    target=id==="closed"?0:id==="heat"?1.18:1;
    if(reduced)gap=target;
    update(0,0);
  }};
}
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
export const extraScenes={chip,os,network,crystal};
