// Original illustrations for three surfaces in the library. Rasterised once
// when entering 3D. All other surfaces and the objects on them are geometry.
import * as T from "../vendor/three.module.min.js";
export const tau=2*Math.PI;
export function randomStream(seed){
 return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}
export function painted(w,h,draw){
 const el=document.createElement("canvas");el.width=w;el.height=h;
 draw(el.getContext("2d"),w,h);
 const t=new T.CanvasTexture(el);t.colorSpace=T.SRGBColorSpace;t.anisotropy=2;return t;
}
function circle(c,x,y,r,stroke,line=1,fill=null){
 c.beginPath();c.arc(x,y,r,0,tau);
 if(fill){c.fillStyle=fill;c.fill();}
 if(stroke){c.strokeStyle=stroke;c.lineWidth=line;c.stroke();}
}
function star(c,x,y,r,col,n=8){
 c.save();c.translate(x,y);c.fillStyle=col;c.beginPath();
 for(let i=0;i<n*2;i++){
   const a=i*Math.PI/n,s=i%2?r*.24:i%4?r*.58:r;
   c.lineTo(Math.cos(a)*s,Math.sin(a)*s);
 }
 c.closePath();c.fill();c.restore();
}
function compass(c,x,y,r,ink){
 circle(c,x,y,r,ink,1.8);
 circle(c,x,y,.92*r,ink);
 for(let i=0;i<64;i++){
  const a=i*tau/64;c.beginPath();c.moveTo(x+r*Math.cos(a),y+r*Math.sin(a));
  const d=i%4?.95:.89;c.lineTo(x+r*d*Math.cos(a),y+r*d*Math.sin(a));c.stroke();
 }
 star(c,x,y,r*.84,ink);circle(c,x,y,r*.07,ink,1,"#123e50");
}
function islands(c,w,h,rand,globe){
 for(const [u,v,s] of [[.23,.38,.29],[.52,.25,.15],[.39,.70,.2],[.7,.58,.25],[.86,.3,.09],[.18,.77,.08],[.6,.41,.06]]){
   const x=w*u,y=h*v;
   c.beginPath();
   for(let i=0;i<42;i++){
     const a=i*tau/42,k=(.68+Math.sin(5*a+v*22)*.14+rand()*.25)*s;
     c.lineTo(x+w*.55*Math.cos(a)*k,y+h*Math.sin(a)*k);
   }
   c.closePath();c.fillStyle=globe?"#7bca99":"#dbaa69";c.fill();
   c.lineWidth=globe?3:2;c.strokeStyle=globe?"#fbe0a0":"#845131";c.stroke();
   if(!globe)for(let i=0;i<8;i++)star(c,x+s*w*(rand()-.5)*.7,y+s*h*(rand()-.5),6,"#ab6d37",4);
 }
}
export function chart(globe=false){
 return painted(768,globe?384:528,(c,w,h)=>{
  const rand=randomStream(36),grad=c.createLinearGradient(0,0,0,h);
  grad.addColorStop(0,globe?"#0c4063":"#f4d893");grad.addColorStop(.5,globe?"#008e9d":"#f9edc0");
  grad.addColorStop(1,globe?"#174360":"#dfb072");c.fillStyle=grad;c.fillRect(0,0,w,h);
  islands(c,w,h,rand,globe);
  c.fillStyle=globe?"#f1dc9d88":"#88612a35";
  for(let x=0;x<w;x+=48)c.fillRect(x,0,1,h);
  for(let y=0;y<h;y+=48)c.fillRect(0,y,w,1);
  if(globe)return;
  c.strokeStyle="#895734";c.lineWidth=4;c.strokeRect(16,16,w-32,h-32);c.lineWidth=1;c.strokeRect(24,24,w-48,h-48);
  c.setLineDash([9,7]);c.lineWidth=4;c.strokeStyle="#b24934";c.beginPath();c.moveTo(113,145);c.bezierCurveTo(433,66,259,455,537,341);c.stroke();c.setLineDash([]);
  for(const [x,y] of [[113,145],[300,223],[537,341]])circle(c,x,y,10,"#a54731",3,"#fff4d4");
  compass(c,628,122,68,"#6e4934");
  c.fillStyle="#73422a";c.font='bold 29px serif';c.fillText("群 岛 航 海 图",54,68);
  for(const [x,y] of [[421,412],[156,320],[672,274]]){c.fillStyle="#965235";c.beginPath();c.moveTo(x,y-28);c.lineTo(x-15,y);c.lineTo(x+18,y);c.fill();c.fillRect(x-20,y+3,42,6);}
 });
}
export function pages(){
 return painted(384,512,(c,w,h)=>{
  c.fillStyle="#ffefc9";c.fillRect(0,0,w,h);c.fillStyle="#913f29";c.fillRect(38,49,160,12);
  for(let j=0;j<17;j++){c.fillStyle=j%4?"#997955":"#534535";c.fillRect(39,j*23+86,(j%5===1?167:293)-j%3*13,4);}
  compass(c,297,419,56,"#ac633a");
 });
}
export function parquet(low){
 return painted(low?768:1536,low?768:1536,(c,w)=>{
  const rand=randomStream(173);c.scale(w/1536,w/1536);
  c.fillStyle="#452624";c.fillRect(0,0,1536,1536);
  for(let i=0;i<32;i++){
   const x=i*48;
   for(let j=-1;j<6;j++){
    const y=j*288+(i%3)*96;
    c.fillStyle=["#ad6334","#a45833","#9b522e","#ba7541","#b3693d"][Math.floor(rand()*5)];c.fillRect(x+1,y+1,46,286);
    c.fillStyle="#ffcb7645";c.fillRect(x+1,y+1,2,286);
    for(let k=0;k<17;k++){
     const p=x+4+rand()*39;c.strokeStyle=k%2?"#ffe69323":"#280c1019";c.lineWidth=rand()+.5;
     c.beginPath();c.moveTo(p,y+2);c.bezierCurveTo(p+6,y+97,p-7,y+184,p,y+285);c.stroke();
    }
   }
  }
  c.save();c.translate(768,887);
  circle(c,0,0,316,"#51292a",7,"#153e53");
  for(const r of [306,297,267,258,196,116])circle(c,0,0,r,"#c49b60",r===297?5:2);
  for(let i=0;i<32;i++){c.rotate(tau/32);star(c,0,282,i%4?8:14,"#edcd88",4);}
  for(let i=0;i<8;i++){c.rotate(tau/8);star(c,0,224,23,"#eabb75",4);circle(c,32,167,5,null,1,"#f3c57d");}
  compass(c,0,0,184,"#ddb675");c.restore();
  // Projected window light and soft contact shadows. +z points down the texture.
  c.save();c.transform(1,0,-.54,.84,55,176);
  const light=c.createLinearGradient(0,0,0,1200);light.addColorStop(0,"#ffe59b99");light.addColorStop(1,"#ffc07900");c.fillStyle=light;
  for(let col=0;col<6;col++)for(let j=0;j<4;j++)c.fillRect(343+col*146+Math.floor(col/2)*22,j*289,131,271);
  c.restore();
  const g=c.createRadialGradient(768,710,382,768,710,825);
  g.addColorStop(0,"#10071900");g.addColorStop(1,"#1d0b1cc4");c.fillStyle=g;c.fillRect(0,0,1536,1536);
  for(const [x,z,rx,rz] of [[1.79,-3.64,2,1.7],[-2.5,-.4,2.4,1.44],[4.13,.32,1.56,1.45],[-6,4,1.55,2.55],[6,4,1.55,2.55],[-6,-1.71,1,1],[6,-1.71,1,1]]){
   c.save();c.translate((x+7.4)*1536/14.8,(z+6.4)*1536/13.8);c.scale(rx*104,rz*111);
   const b=c.createRadialGradient(0,0,.18,0,0,1);b.addColorStop(0,"#180921da");b.addColorStop(1,"#1e0c2100");c.fillStyle=b;c.fillRect(-1,-1,2,2);c.restore();
  }
 });
}
export function glow(){
 return painted(96,96,c=>{
  const g=c.createRadialGradient(48,48,0,48,48,48);g.addColorStop(0,"#fff");g.addColorStop(.26,"#ffffff7e");g.addColorStop(1,"#ffffff00");
  c.fillStyle=g;c.fillRect(0,0,96,96);
 });
}
