import * as T from "../vendor/three.module.min.js";
import {elements} from "./elements.js";

export function surface(w,h,paint){
 if(typeof document==="undefined")return null;
 const c=document.createElement("canvas");c.width=w;c.height=h;
 const ctx=c.getContext("2d");paint(ctx,w,h);
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
}
export function halo(parent,color,size){
 const map=surface(96,96,ctx=>{
  const grad=ctx.createRadialGradient(48,48,0,48,48,48);
  grad.addColorStop(0,"#fff");grad.addColorStop(.15,"#ffffff90");grad.addColorStop(.45,"#ffffff30");grad.addColorStop(1,"#ffffff00");
  ctx.fillStyle=grad;ctx.fillRect(0,0,96,96);
 });
 const obj=new T.Sprite(new T.SpriteMaterial({color,map,blending:T.AdditiveBlending,transparent:true,depthWrite:false,opacity:.7}));
 obj.scale.setScalar(size);obj.raycast=()=>{};parent.add(obj);return obj;
}
export function trace(p,points,color,opacity=.8){
 const o=new T.Line(new T.BufferGeometry().setFromPoints(points),new T.LineBasicMaterial({color,opacity,transparent:true}));
 p.add(o);return o;
}
export function cpu(s,{reduced}={}){
 const {layer,box,mesh,anchors,group}=s;
 const pads=layer("pads"),board=layer("board"),die=layer("die"),lid=layer("lid");
 lid.userData.scrub="vertical";
 function top(parent,width,depth,y,paint,metal=.24){
   const plane=mesh(parent,new T.PlaneGeometry(width,depth),0xffffff,0,y,0,metal);
   plane.rotation.x=-Math.PI/2;
   plane.material.map=surface(768,768,paint);plane.material.emissiveIntensity=.015;
 }
 function instances(parent,geom,color,locations,metal=.5){
  const batch=new T.InstancedMesh(geom,new T.MeshStandardMaterial({color,roughness:.32,metalness:metal}),locations.length);
  locations.forEach((v,i)=>batch.setMatrixAt(i,new T.Matrix4().makeTranslation(...v)));
  parent.add(batch);
 }
 box(pads,0x18323d,2.96,.045,2.96);
 const pins=[],joints=[],caps=[];
 for(let i=0;i<26;i++)for(let j=0;j<26;j++){
   if(Math.max(Math.abs(i-12.5),Math.abs(j-12.5))<4)continue;
   const x=(i-12.5)*.109,z=(j-12.5)*.109;
   pins.push([x,-.038,z]);joints.push([x,.034,z]);
 }
 instances(pads,new T.CylinderGeometry(.042,.044,.046,10),0xf3bb59,pins);
 instances(pads,new T.CylinderGeometry(.034,.034,.024,10),0xfcdc84,joints);
 for(let j=0;j<5;j++)for(let k=0;k<4;k++)caps.push([(j-2)*.15,-.055,(k-1.5)*.172]);
 instances(pads,new T.BoxGeometry(.1,.065,.122),0xd5d9ce,caps);
 box(board,0x0c6756,3,.108,3);box(board,0xc79b4c,3.008,.012,3.008);
 top(board,2.995,2.995,.055,(c,w,h)=>{
   c.fillStyle="#034539";c.fillRect(0,0,w,h);c.translate(384,384);
   for(let side=0;side<4;side++){
    c.rotate(Math.PI/2);
    for(let i=-28;i<=28;i++){
     c.strokeStyle=i%4?"#58ab87":"#d8b573";c.lineWidth=1.4;
     c.beginPath();c.moveTo(i*4,80);c.lineTo(i*4,160+Math.abs(i));c.lineTo(i*10,160+7*Math.abs(i));c.lineTo(i*10,362);c.stroke();
     c.fillStyle="#ffd178";c.fillRect(i*10-2,358,5,5);
    }
    c.strokeStyle="#ffd37a";c.lineWidth=4;c.strokeRect(315,315,34,34);
   }
   c.fillStyle="#d6fcef";c.font="bold 16px monospace";c.fillText("AI / BGA     0182     ▸", -112,286);
 });
 for(let j=0;j<4;j++){
  const a=new T.Group();board.add(a);a.rotation.y=j*Math.PI/2;
  const locations=Array.from({length:17},(_,i)=>[(i-8)*.132,.092,1.25]);
  instances(a,new T.BoxGeometry(.08,.06,.17),0xdfe8e0,locations);
  instances(a,new T.BoxGeometry(.088,.075,.1),0x25303a,locations);
  box(a,0xeab350,.11,.019,.11,1.38,.064,1.38);
 }
 box(die,0x233440,1.93,.128,1.64);box(die,0xeab766,1.97,.017,1.68,0,-.047,0);
 top(die,1.9,1.61,.066,(c,w,h)=>{
   c.fillStyle="#101930";c.fillRect(0,0,w,h);
   for(let i=0;i<6;i++)for(let j=0;j<4;j++){
     c.save();c.translate(7+i*126,7+j*189);
     c.fillStyle=["#127490","#5a5984","#0e476a","#285683","#196c67","#a67843"][(i+j%2)%6];c.fillRect(0,0,119,181);
     c.fillStyle="#fff8";for(let n=0;n<30;n++)c.fillRect(6,4+n*4,60+(n*i)%45,1.3);
     c.fillStyle="#022939";c.fillRect(4,130,111,44);
     c.fillStyle="#eeb05c";for(let n=0;n<12;n++)c.fillRect(9+n*9,136,3,33);
     c.restore();
   }
 },.44);
 box(lid,0x8299a6,2.56,.12,2.56,0,0,0,.36);
 box(lid,0xcadce3,2.38,.065,2.38,0,.085,0,.35);
 top(lid,2.375,2.375,.119,(c,w,h)=>{
   const g=c.createLinearGradient(0,40,w,h);
   ["#929eaf","#e5edf0","#9eb2c3","#efffff","#8995ab"].forEach((v,i)=>g.addColorStop(i/4,v));
   c.fillStyle=g;c.fillRect(0,0,w,h);
   c.fillStyle="#ffffff24";for(let i=0;i<600;i++)c.fillRect(i*157%768,i*127%768,233,1);
   c.fillStyle="#314752";c.font="bold 52px monospace";c.fillText("ISLES   /   01",130,322);
   c.font="24px monospace";c.fillText("PROCESSOR   •   PACKAGE",132,378);
   c.fillText("EDUCATION      REV 1.8.3",132,420);
   for(let i=0;i<70;i++)c.fillRect(130+i*5,519,i%3+1,45);
 },.27);
 const heat=layer(),flow=Array.from({length:8},(_,i)=>mesh(heat,new T.ConeGeometry(.048,.125,10),0xffae48,(i%4-1.5)*.39,0,i<4?.3:-.3));
 const glow=halo(group,0x45dcff,1.75);
 let split=.8,target=.8,hot=false,which=2;
 function update(t,dt){
   split+=(target-split)*(1-Math.exp(-7*dt));
   pads.position.y=-.142-split*1.16;board.position.y=-.04-.39*split;
   die.position.y=.087+.33*split;lid.position.y=.222+1.06*split;
   lid.rotation.x=hot?0:-.87*Math.max(0,split-.45);
   lid.position.z=hot?0:-.75*Math.max(0,split-.45);
   heat.visible=hot;
   flow.forEach((o,i)=>o.position.y=die.position.y+.11+((t*.73+i*.16)%1)*(lid.position.y-die.position.y-.19));
   const selected=[pads,board,die,lid][which];
   glow.position.copy(selected.position);glow.position.y+=.15;glow.position.x=.8*Math.sin(t*.94);glow.position.z+=which===2?.71:1.25;
   glow.material.color.set(hot?0xff932b:0x4acfff);
 }
 function setProgress(x){target=x;if(reduced)split=x;update(0,0);}
 update(0,0);
 return {group,anchors,update,setProgress,focus(key){const i=Object.keys(anchors).indexOf(key);if(i>=0)which=i;},
   setVariant(key){hot=key==="heat";setProgress(key==="closed"?0:key==="open"?.86:1);},
   readout:x=>"分解 "+Math.round(x*100)+"%"+(hot?" · 橙色为热流方向":" · 拖动查看层间连接")};
}

export const symbols=("H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og").split(" ");
function layout(z){
 const period=[2,10,18,36,54,86,118].findIndex(n=>z<=n);
 const n=z-[0,2,10,18,36,54,86][period];
 if(period>=5 && n>2 && n<=17)return [n-1,period+2.35];
 return [n-1+(n>2&&period<3?10:period===0&&n>1?16:period>=5&&n>17?-14:0),period];
}
function periodic(panel){
 const cells=[],geo=new T.BoxGeometry(.247,.244,.088),m=new T.MeshStandardMaterial({color:0x155369,metalness:.26,roughness:.45});
 const tiles=new T.InstancedMesh(geo,m,118);
 const w=1800,h=1000;
 const data=surface(w,h,c=>{
  c.textAlign="center";c.fillStyle="#e4fcff";
  symbols.forEach((name,i)=>{
    const [col,row]=layout(i+1),x=(col+.5)*100,y=row*100;
    c.font="23px sans-serif";c.fillText(i+1,x,y+28);
    c.font="bold 43px sans-serif";c.fillText(name,x,y+75);
  });
 });
 for(let i=0;i<118;i++){
   const [col,row]=layout(i+1),p=new T.Vector3((col-8.5)*.27,(4.5-row)*.27,0);
   tiles.setMatrixAt(i,new T.Matrix4().makeTranslation(...p.toArray()));cells.push(p);
   tiles.setColorAt(i,new T.Color(i<20?0x16867d:row>=7?0x645486:col===17?0xba6b37:0x22536c));
 }
 panel.add(tiles);tiles.userData.element=true;
 const labels=new T.Mesh(new T.PlaneGeometry(4.86,2.7),new T.MeshBasicMaterial({map:data,transparent:true,depthWrite:false}));
 labels.position.z=.046;labels.raycast=()=>{};panel.add(labels);
 const frame=new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(.26,.26,.11)),new T.LineBasicMaterial({color:0xffdb87}));
 panel.add(frame);frame.position.copy(cells[10]);
 return i=>frame.position.copy(cells[i]);
}
// Educational hydrogenic point clouds. Radius follows r²|R|²; 2pₓ uses cos²θ about the x axis.
function cloud(parent,p){
 const coords=[],colors=[];let seed=4711;
 const rand=()=>((seed=seed*16807%2147483647)/2147483647);
 for(let i=0;i<9500;i++){
  let r=0;
  for(let j=0;j<(p?5:3);j++)r-=Math.log(rand());
  r*=p?.225:.32;
  if(r>2.25)continue;
  const x=p?Math.cbrt(2*rand()-1):2*rand()-1,a=rand()*Math.PI*2,b=Math.sqrt(1-x*x);
  coords.push(r*x,r*b*Math.cos(a),r*b*Math.sin(a));
  colors.push(...(p&&x<0?[1,.36,.06]:[.12,.66,1]));
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute("position",new T.Float32BufferAttribute(coords,3));geo.setAttribute("color",new T.Float32BufferAttribute(colors,3));
 const points=new T.Points(geo,new T.PointsMaterial({vertexColors:true,size:.032,opacity:.55,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));
 points.raycast=()=>{};parent.add(points);
}
export function atom(s){
 const {layer,group,anchors,ball,mesh}=s;
 const nucleus=layer("nucleus"),shells=layer("shells"),outer=layer("outer"),electrons=layer("electrons");
 const table=layer(),mark=periodic(table),orbS=layer(),orbP=layer();
 cloud(orbS,false);cloud(orbP,true);
 const core=Array.from({length:40},(_,i)=>ball(nucleus,0xf86b55,.137));
 halo(nucleus,0xff6454,1.7);
 const rings=[],dots=[],tilts=[.5,-.45,.14,-.28];
 for(let k=0;k<4;k++){
   const r=.78+.36*k;
   const path=mesh(shells,new T.TorusGeometry(r,.009,6,100),0xabe4ff,0,0,0);
   path.rotation.x=tilts[k];rings.push(path);
   dots.push(Array.from({length:[2,8,8,2][k]},()=>{
     const dot=ball(electrons,0x8bdfff,.064);
     dot.material.emissiveIntensity=1.55;
     halo(dot,0x52ceff,.48);return dot;
   }));
 }
 let current=elements.na,mode="layers",amount=.5;
 function update(t){
   if(mode!=="layers")return;
   const max=current.counts.filter(Boolean).length-1;
   dots.forEach((row,k)=>{
     const n=current.counts[k],r=(.78+.36*k)*(.8+.4*amount);
     rings[k].visible=n>0;rings[k].scale.setScalar(.8+.4*amount);
     row.forEach((dot,j)=>{
       dot.visible=j<n;if(!dot.visible)return;
       const a=2*Math.PI*j/n+t*(.69-.1*k)+k;
       dot.position.set(r*Math.cos(a),r*Math.sin(a)*Math.cos(tilts[k]),r*Math.sin(a)*Math.sin(tilts[k]));
       if(k===max&&!j)outer.position.copy(dot.position);
     });
   });
 }
 function setVariant(key){
   if(!elements[key])return;
   current=elements[key];mark(current.protons-1);
   const n=current.protons+current.neutrons;
   core.forEach((o,i)=>{
     o.visible=i<n;if(!o.visible)return;
     const r=.135*Math.cbrt(i),u=1-2*((i*.61803)%1),a=i*2.39996,b=Math.sqrt(1-u*u);
     o.position.set(r*b*Math.cos(a),r*b*Math.sin(a),r*u);
     const color=i%2===0&&i<current.protons*2?0xff594e:0x3d80ea;
     o.material.color.set(color);o.material.emissive.set(color);
   });
   const max=current.counts.filter(Boolean).length-1;
   dots.forEach((row,k)=>row.forEach(dot=>{
     const color=k===max?0xffd26a:0x5ac9ff;
     dot.material.color.set(color);dot.material.emissive.set(color);dot.children[0].material.color.set(color);
     dot.userData.part=k===max?"outer":"electrons";
   }));update(0);
 }
 function setMode(key){
   mode=key;table.visible=key==="table";orbP.visible=key==="2p";orbS.visible=key==="1s";
   nucleus.visible=electrons.visible=outer.visible=shells.visible=key==="layers";update(0);
 }
 setMode("layers");setVariant("na");
 return {group,anchors,update,setVariant,setMode,mark,setProgress(x){amount=x;update(0);},
   anchor(id){return id==="shells"?rings[0].localToWorld(new T.Vector3(0,.78,0)):id==="electrons"?dots[0][0].getWorldPosition(new T.Vector3()):null;},
   readout:x=>"层间示意缩放 "+Math.round(80+40*x)+"% · 金色为最外层"};
}
