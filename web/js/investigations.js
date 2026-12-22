import * as T from "../vendor/three.module.min.js";
import {trace,halo,surface} from "./microscope.js?v=232";

const ice=0x66e2ea,amber=0xffb452,red=0xff776d,blue=0x538bbc,sea=0x205279;
const vector=(...a)=>new T.Vector3(...a);
const plots={
 "奇偶性与积分":{f:x=>x**3,min:-1,max:1,low:-1,high:1,area:true,
   read:a=>`左右积分 −${(a**4/4).toFixed(4)} 与 +${(a**4/4).toFixed(4)} · 合计 0`},
 "反常积分的收敛性":{f:x=>1/x**2,min:1,max:10,low:0,high:1,area:true,
   read:r=>`上限 R = ${r.toFixed(2)} · 积分 ${(1-1/r).toFixed(4)} · 尾部 ${(1/r).toFixed(4)}`},
 "反正切型积分":{f:x=>1/(4+x*x),min:0,max:2,low:0,high:.27,area:true,
   read:x=>`上限 ${x.toFixed(2)} · 积分 ½ arctan(x/2) ≈ ${(.5*Math.atan(x/2)).toFixed(4)}`},
 "反正弦型积分":{f:x=>1/Math.sqrt(9-x*x),min:0,max:2.5,low:0,high:.68,area:true,
   read:x=>`上限 ${x.toFixed(2)} · 积分 arcsin(x/3) ≈ ${Math.asin(x/3).toFixed(4)}`},
 "变上限积分求导":{f:Math.cos,min:0,max:2.25,low:-.72,high:1,area:true,
   read:u=>`x = ${Math.sqrt(u).toFixed(2)} · 上限 x² = ${u.toFixed(3)} · F′(x) ≈ ${(2*Math.sqrt(u)*Math.cos(u)).toFixed(3)}`},
 "泰勒近似与余项":{f:Math.exp,g:x=>1+x,min:-1,max:1,low:0,high:2.8,
   read:x=>`x = ${x.toFixed(2)} · eˣ ≈ ${Math.exp(x).toFixed(4)} · 线性近似误差 ${(Math.exp(x)-1-x).toFixed(4)}`},
 "中值定理":{f:x=>x*x,g:x=>4*x-3,min:1,max:3,low:0,high:10,
   read:x=>`ξ = ${x.toFixed(2)} · 切线斜率 ${(2*x).toFixed(2)} · 割线斜率 4${x===2?"，两线平行":""}`},
 "活化能与催化":{f:x=>10-10*x+80*Math.sin(x*Math.PI)**2,g:x=>10-10*x+40*Math.sin(x*Math.PI)**2,min:0,max:1,low:0,high:90,
   read:x=>`反应进度 ${Math.round(100*x)}% · 蓝色原路径，金色催化路径 · 能量示意`}
};
const demos=new Set(["全概率公式","贝叶斯公式","抽屉原理","二叉树第 i 层上界","最小生成树","热力学第一定律","正午太阳高度","气温垂直递减率","渗透作用","动能定理","酸碱与 pH","带宽时延积"]);
export function investigation({title},s){
 const graph=plots[title];
 if(!graph&&!demos.has(title))return;
 const {box,mesh,ball,layer,group,anchors}=s;
 const root=layer(),points=Array.from({length:4},(_,j)=>layer("step"+j));
 const pin=(i,...xyz)=>{points[i].position.set(...xyz);return points[i];};
 function handle(p,r=.097){
   const a=ball(p,amber,r);a.userData.scrub=true;halo(a,amber,5*r);return a;
 }
 function text(p,label,x,y,z,sz=.32){
   const t=surface(192,96,c=>{c.textAlign="center";c.font="bold 60px Arial";c.fillStyle="#efffff";c.fillText(label,96,69,185);});
   const a=new T.Sprite(new T.SpriteMaterial({map:t,depthWrite:false}));a.position.set(x,y,z);a.scale.set(2*sz,sz,1);p.add(a);
 }
 function stroke(p,pts,c=ice,r=.022){
   const path=new T.CatmullRomCurve3(pts,false,"centripetal");
   return mesh(p,new T.TubeGeometry(path,Math.max(2,pts.length),r,6,false),c,0,0,0);
 }
 function glass(o,opacity=.22){Object.assign(o.material,{transparent:true,opacity,depthWrite:false,side:T.DoubleSide});return o;}
 let drive,summary="";
 if(graph){
   const {f,g,min,max,high,low,area}=graph;
   const X=x=>-1.75+(x-min)*3.5/(max-min),Y=y=>-1.17+(y-low)*2.34/(high-low);
   const at=(x,y)=>vector(X(x),Y(y),0);
   for(let j=0;j<=8;j++){
     const x=min+(max-min)*j/8,y=low+(high-low)*j/8;
     trace(root,[at(x,low),at(x,high)],ice,x===0?.8:.18);
     trace(root,[at(min,y),at(max,y)],ice,y===0?.8:.18);
   }
   trace(root,[at(min,0),at(max,0)],0xffffff);
   function plot(formula,c){stroke(root,Array.from({length:65},(_,j)=>{const x=min+(max-min)*j/64;return at(x,formula(x));}),c);}
   plot(f,ice);if(g)plot(g,amber);
   pin(0,X(min),Y(f(min)),0);pin(3,X(max),Y(f(max)),0);
   handle(points[1]);ball(points[2],g?amber:ice,.062);
   const segment=box(root,red,.022,1,.035),slope=box(root,red,1,.033,.042);
   slope.visible=title==="中值定理";
   const bars=area?Array.from({length:48},(_,i)=>box(root,blue,1,1,.27)):null;
   drive=v=>{
     const odd=title==="奇偶性与积分";
     const b=odd?v:title==="变上限积分求导"?(v*1.5)**2:min+v*(max-min),a=odd?-b:min;
     const y=Y(f(b)),y2=Y(g?g(b):0);
     pin(1,X(b),y,0);pin(2,X(b),y2,0);
     segment.scale.y=Math.abs(y2-y);segment.position.set(X(b),(y2+y)/2,.02);
     if(slope.visible){
       const m=2*b*(2.34/(high-low))/(3.5/(max-min));
       slope.rotation.z=Math.atan(m);slope.scale.x=1.4;slope.position.set(X(b),y,.04);
     }
     if(bars){
       bars.forEach((o,j)=>{
         const x=a+(b-a)*(j+.5)/bars.length,h=Y(f(x))-Y(0);
         o.visible=b>a;o.scale.set(.99*(X(b)-X(a))/bars.length,Math.abs(h),1);
         o.position.set(X(x),Y(0)+h/2,-.14);o.material.color.setHex(h>=0?blue:red);
       });
     }
     return graph.read(b);
   };
 }else if(title==="全概率公式"||title==="贝叶斯公式"){
   const blocks=points.map((o,j)=>box(o,[ice,red,amber,red][j],1,1,.45));
   const knob=handle(root);knob.position.y=1.26;
   drive=v=>{
     const a=.1+.8*v,total=.9*a+.8*(1-a);
     blocks.forEach((o,j)=>{
       const w=(j<2?a:1-a)*3.6,pass=j<2?.9:.8,h=2.16*(j%2?1-pass:pass);
       pin(j,j<2?-1.8+w/2:1.8-w/2,j%2?1.08-h/2:-1.08+h/2,0);
       o.scale.set(w-.01,h-.01,1);
     });
     knob.position.x=3.6*a-1.8;
     return `甲占 ${Math.round(100*a)}% · 合格 ${(total*100).toFixed(1)}% · 合格中甲占 ${(90*a/total).toFixed(2)}%`;
   };
 }else if(title==="抽屉原理"){
   const beads=[];
   for(let j=0;j<4;j++){
     const c=pin(j,(j-1.5)*.94,-1.14,0);
     box(c,blue,.84,.064,.8);glass(box(c,blue,.82,2.37,.8,0,1.2,0),.13);
     for(let k=0;k<5;k++)beads[4*k+j]=ball(c,k===4?amber:ice,.188,0,.26+.45*k);
   }
   const knob=handle(root,.079);
   drive=v=>{
     const n=1+Math.round(19*v);beads.forEach((o,j)=>o.visible=j<n);
     knob.position.copy(points[(n-1)%4].position).add(beads[n-1].position);knob.position.y+=.29;
     return `尽量均分 ${n} 个球 · 至少有一盒装了 ${Math.ceil(n/4)} 个或更多`;
   };
 }else if(title==="二叉树第 i 层上界"){
   const pos=(i,j)=>vector(((j+.5)/2**i-.5)*4,1.27-.82*i,0);
   points.forEach((p,i)=>{
     p.position.copy(pos(i,0));
     for(let j=0;j<2**i;j++){
       const pt=pos(i,j).sub(p.position);ball(p,i===3?amber:ice,.123,...pt.toArray());
       if(i)stroke(p,[pt,pos(i-1,j>>1).sub(p.position)],blue,.025);
     }
   });
   const knob=handle(root,.077);
   drive=v=>{
     const n=Math.round(3*v);points.forEach((p,i)=>{p.visible=i<=n;});
     knob.position.copy(pos(n,2**n-1));knob.position.y+=.21;
     return `第 ${n+1} 层至多 ${2**n} 个 · 前 ${n+1} 层合计至多 ${2**(n+1)-1} 个`;
   };
 }else if(title==="最小生成树"){
   const tri=[vector(-1.56,-1),vector(0,1.25),vector(1.56,-1)];
   const links=tri.map((a,i)=>{
     const b=tri[(i+1)%3],c=a.clone().lerp(b,.5);pin(i,...a.toArray());ball(points[i],ice,.19);
     text(root,[1,2,5][i],c.x,c.y+.17,.17,.47);
     return stroke(root,[a,b],blue,.048);
   });
   handle(points[3]);
   drive=v=>{
     const n=Math.round(3*v);
     links.forEach((o,i)=>o.material.color.setHex(i<n?i===2?red:amber:blue));
     points[3].position.copy(tri[n%3]);points[3].position.z=.19;
     return ["按边权从小到大考虑","选择 1 · 仍有孤立点","再选 2 · 总权值 3","加入 5 会成环，跳过 · 总权值 3"][n];
   };

 }else if(title==="正午太阳高度"){
   box(root,sea,4,.09,2.35,0,-.94,0);
   const foot=vector(-.17,-.86,0),height=.7;
   pin(0,...foot.toArray());box(points[0],ice,.045,height,.045,0,height/2);
   pin(3,foot.x,foot.y+height,0);
   handle(points[1],.161);
   const shadow=box(points[2],0x09233e,1,.018,.09),ray=box(points[3],amber,1,.024,.027);
   const arc=a=>points[3].position.clone().add(vector(1.37*Math.cos(a),1.37*Math.sin(a),0));
   stroke(root,Array.from({length:41},(_,i)=>arc(i*Math.PI/80)),blue,.014);
   drive=v=>{
     const lat=60*v,rad=(90-lat)*Math.PI/180,dist=height/Math.tan(rad);
     points[1].position.copy(arc(rad));
     shadow.scale.x=dist;pin(2,foot.x-dist/2,foot.y,0);
     ray.rotation.z=rad;const len=height/Math.sin(rad),center=(1.37-len)/2;
     ray.scale.x=1.37+len;ray.position.set(center*Math.cos(rad),center*Math.sin(rad),0);
     return `春分近似 · 北纬 ${lat.toFixed(1)}° · 正午高度 ${(90-lat).toFixed(1)}° · 影长/杆高 ${(dist/height).toFixed(2)}`;
   };
 }else if(title==="气温垂直递减率"){
   const slope=mesh(root,new T.ConeGeometry(1.48,2.6,7),0x327a68,0,0,0);slope.rotation.y=Math.PI/2;
   mesh(root,new T.ConeGeometry(.34,.61,7),0xdefbff,0,1,0).rotation.y=Math.PI/2;
   pin(0,-1.5,-1.3,0);pin(3,0,1.3,0);
   for(let i=0;i<7;i++)trace(root,[vector(1.55,i*2.6/6-1.3),vector(1.69,i*2.6/6-1.3)],ice);
   const mark=box(points[2],ice,1,.02,.026);handle(points[1]);
   drive=v=>{
     const x=(1-v)*1.5,y=2.6*v-1.3;
     pin(1,x,y,0);pin(2,(x+1.69)/2,y,0);mark.scale.x=1.69-x;
     return `升高 ${(3*v).toFixed(2)} km · 假定每千米降 6 ℃ · 气温 ${(20-18*v).toFixed(2)} ℃`;
   };
 }else if(title==="酸碱与 pH"){
   const scale=[0xd64447,0xef7341,0xef9b3e,0xe8cf41,0xc8d345,0x8cce4b,0x68c565,0x35c290,0x2dafb1,0x358fcb,0x416ac8,0x6652c3,0x8744b3,0x913fb1,0x912a86];
   scale.forEach((c,i)=>box(root,c,.227,.21,.64,(i-7)*.24,-.9));
   const vessel=pin(0,0,.35,0);glass(mesh(vessel,new T.CylinderGeometry(.75,.75,1.72,42,1,true),ice,0,0,0));
   const fluid=mesh(pin(1,0,.19,0),new T.CylinderGeometry(.733,.733,1.37,42),ice,0,0,0);
   glass(fluid,.82);pin(3,0,-.9,0);handle(points[2]);
   drive=v=>{
     const p=Math.round(14*v);pin(2,(p-7)*.24,-.64,0);
     fluid.material.color.setHex(scale[p]);fluid.material.emissive.copy(fluid.material.color);
     return `氢离子活度 10^(−${p}) · pH = ${p} · 颜色仅作标尺`;
   };
 }else if(title==="渗透作用"){
   const membrane=pin(0,0,0,0);
   glass(box(root,blue,3.72,2.22,1.34),.14);
   for(let i=-5;i<=5;i++)box(membrane,ice,.046,.1,1.36,0,i*.207);
   for(let j=0;j<2;j++){
     const part=pin(1+j,j?.93:-.93,0,0);
     for(let i=0;i<(j?12:3);i++)ball(part,amber,.113,(i%3-1)*.47,(Math.floor(i/3)-1.5)*.48,.3*Math.sin(i));
   }
   const water=Array.from({length:21},(_,j)=>ball(root,ice,.056,0,(j%10-4.5)*.207,.48*Math.cos(j)));
   const knob=handle(pin(3,0,1.24,0),.078);
   drive=v=>{
     knob.position.x=v*3.2-1.6;
     water.forEach((o,j)=>{
       // Two water molecules travel right for every one travelling left.
       const left=j%3===2;o.position.x=(left?-1:1)*(3.2*v-1.6)*(.45+.055*(j%10));
       o.position.z=.5*Math.cos(j)+.055*Math.sin(5*Math.PI*v+j);
     });
     return "相同温度与压力 · 金色溶质不能透膜 · 水双向穿膜，净流向右";
   };
 }else if(title==="热力学第一定律"){
   glass(mesh(pin(0,-.68,0,0),new T.CylinderGeometry(.82,.82,2.56,40,1,true),ice,0,0,0));
   const gas=mesh(points[1],new T.CylinderGeometry(.79,.79,1,40),red,0,0,0);glass(gas,.37);
   mesh(points[2],new T.CylinderGeometry(.8,.8,.105,40),blue,0,0,0);
   box(points[2],ice,.135,.65,.135,0,.34);handle(points[2]).position.y=.68;
   const energy=box(pin(3,1.2,0,0),amber,.46,1,.46);
   drive=v=>{
     const h=.93+1.1*v,heat=300,work=240*v,u=heat-work;
     gas.scale.y=h;pin(1,-.68,-1.25+h/2,0);pin(2,-.68,-1.25+h,0);
     energy.scale.y=u/150;points[3].position.y=-1.25+u/300;
     return `吸热 300 J · 对外做功 ${work.toFixed(1)} J · ΔU = ${u.toFixed(1)} J`;
   };
 }else if(title==="动能定理"){
   box(root,sea,4,.14,1,0,-.78,0);
   pin(0,-1.5,-.44,0);pin(3,1.5,-.44,0);handle(points[1],.27);
   const vel=box(points[1],ice,1,.036,.036,0,.47);
   const energy=box(pin(2,0,.88,0),amber,1,.25,.44);
   drive=v=>{
     const e=8-8*v,r=Math.sqrt(1-v);
     pin(1,3*v-1.5,-.44,0);vel.scale.x=r;vel.position.x=r/2;
     energy.scale.x=3*(1-v);energy.position.x=-1.5*v;
     return `总功 ${(-8*v).toFixed(2)} J · 末动能 ${e.toFixed(2)} J · 速率为初值的 ${(100*r).toFixed(1)}%`;
   };
 }else if(title==="带宽时延积"){
   for(let j=0;j<2;j++)box(pin(j,j?1.81:-1.81,0,0),blue,.22,1.32,1.18);
   glass(box(pin(2,0,0,0),ice,3.4,.74,.72),.18);
   const packets=Array.from({length:40},()=>box(root,ice,.066,.27,.32));
   handle(points[3]);
   drive=v=>{
     const ms=1+Math.round(39*v);pin(3,-1.7+.085*ms,.56,0);
     packets.forEach((o,i)=>{o.visible=i<ms;o.position.x=-1.7+(i+.5)*3.4/ms;});
     return `10 Mbit/s × ${ms} ms · 在途 ${10000*ms} bit · 每格 10 kbit`;
   };
 }
 function setProgress(v){summary=drive(v);}
 setProgress(0);
 return {group,anchors,setProgress,focus:key=>setProgress(Number(key.slice(4))/3),readout:()=>summary};
}
