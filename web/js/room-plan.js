// Metres, +y up. The seaward windows face -z. A destination is always on the
// visitor side of the object, so the camera ends up facing it, not inside it.
export const stations=[
 {id:"spaces",object:"书架",label:"学习空间",verb:"去学习空间",hint:"到书架挑一门课，先练几道题",point:[-5.56,3.3,-5.35],size:[1.53,1.55,.45],stop:[-5.56,-3.74],range:2.15},
 {id:"library",object:"星球仪",label:"实验室",verb:"进入实验室",hint:"转动 3D 模型，看看里面的构造",point:[1.79,2.05,-3.64],size:[1.3,1.6,1.25],stop:[1.79,-1.48],range:2.54},
 {id:"review",object:"笔记本",label:"错题本",verb:"翻开错题本",hint:"把上次卡住的题再试一遍",point:[-2.5,1.08,-.4],size:[1.43,.7,.84],stop:[-2.5,1.27],range:2.03},
 {id:"progress",object:"航海图",label:"学习记录",verb:"看学习记录",hint:"找到上次学到的地方",point:[5.51,2.72,-5.95],size:[1.66,1.35,.44],stop:[5.51,-4.25],range:2.43},
 {id:"music",object:"留声机",label:"音乐",verb:"打开留声机",hint:"挑首曲子，陪你读会儿书",point:[4.13,1.75,.32],size:[.93,1.12,.9],stop:[4.13,2.11],range:2.14}
];
export const start={x:0,z:3.25,yaw:0,pitch:.255,dist:3.68};
export const bounds=[-6.36,6.36,-5.29,6.34];
// Rectangles already include the visitor's shoulder clearance. Walkable corners
// form the visibility graph for click-to-walk. Steering uses the same geometry.
export const blocks=[
 [-6.6,-3.8,-6.3,-5.04], [.28,3.30,-5.13,-2.15],[-4.28,-.72,-1.49,.69],
 [3.03,5.23,-.78,1.42],[-6.9,-5.51,2.48,5.86],[5.51,6.9,2.48,5.86],
 [-6.9,-5.41,-2.27,-1.21],[5.41,6.9,-2.27,-1.21]
];
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export const inside=([x,z],[l,r,f,b])=>x>=l&&x<=r&&z>=f&&z<=b;
export const allowed=p=>p.every(Number.isFinite)&&inside(p,bounds)&&!blocks.some(b=>inside(p,b));
export function step(p,dx,dz){
 const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.105));
 for(let i=0;i<n;i++){
   const x=clamp(p.x+dx/n,bounds[0],bounds[1]),z=clamp(p.z+dz/n,bounds[2],bounds[3]);
   if(allowed([x,p.z]))p.x=x;
   if(allowed([p.x,z]))p.z=z;
 }
}
// Entry fraction of a segment into an axis-aligned rectangle (slab intersection).
export function hit([x,z],[u,v],[l,r,f,b]){
 const dx=u-x,dz=v-z;
 if((!dx&&(x<l||x>r))||(!dz&&(z<f||z>b)))return Infinity;
 const lo=Math.max(0,dx?((dx>0?l:r)-x)/dx:0,dz?((dz>0?f:b)-z)/dz:0);
 const hi=Math.min(1,dx?((dx>0?r:l)-x)/dx:1,dz?((dz>0?b:f)-z)/dz:1);
 return lo<=hi?lo:Infinity;
}
export const clear=(a,b)=>!blocks.some(rect=>hit(a,b,rect)<=1);
const corners=blocks.flatMap(([l,r,f,b])=>[l-.065,r+.065].flatMap(x=>[[x,f-.065],[x,b+.065]])).filter(allowed);
const edge=(a,b)=>clear(a,b)?distance(a,b):Infinity;
const graph=corners.map(a=>corners.map(b=>edge(a,b)));
export function walkPath(start,goal){
 if(!allowed(start)||!allowed(goal))return [];
 if(clear(start,goal))return [goal];
 const points=[...corners,goal], n=points.length;
 const cost=points.map(p=>edge(start,p)),prev=points.map(()=>-1),seen=new Set();
 while(seen.size<n){
   let idx=-1,best=Infinity;
   cost.forEach((c,i)=>{if(!seen.has(i)&&c<best){idx=i;best=c;}});
   if(idx<0)return [];
   if(idx===n-1){
     const out=[];
     for(let i=idx;i>=0;i=prev[i])out.unshift(points[i]);
     return out;
   }
   seen.add(idx);
   points.forEach((p,i)=>{
     const c=best+(i===n-1?edge(points[idx],goal):graph[idx][i]);
     if(c<cost[i]){cost[i]=c;prev[i]=idx;}
   });
 }
 return [];
}
export function closest(p){
 let best=null,d=Infinity;
 for(const s of stations){
   const r=Math.hypot(p.x-s.point[0],p.z-s.point[2]);
   if(r<s.range&&r<d){best=s;d=r;}
 }
 return best;
}
