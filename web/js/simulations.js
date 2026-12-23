import * as T from "../vendor/three.module.min.js";
import {halo,trace,surface} from "./microscope.js?v=233";

const vector=(x,y,z=0)=>new T.Vector3(x,y,z);
const gold=0xffbc5e,ice=0x76edff,blue=0x3474b5,red=0xff705c;
const cases={
 "平抛运动":"projectile","折射定律":"optics","波速与波长":"wave","向心加速度":"orbit",
 "电功率":"power","串联电路":"series","并联电阻":"parallel","牛顿第二定律":"force",
 "功与夹角":"work","物质的量浓度":"mix","原子与离子":"ion","补码表示":"bits",
 "二进制定点小数":"fraction","滑动窗口":"window","页内偏移":"page","Cache 与局部性原理":"cache",
 "折半查找":"search","二叉树的遍历":"tree","中序与后序重建":"rebuild","堆的下沉调整":"heap",
 "技能范围交集":"range","控制衔接":"overlap","增益覆盖":"buff","红石信号强度":"signal",
 "直接插入排序":"insert","二路归并":"merge","握手定理":"degree","叶子与双分支结点":"leaf"
};
export function numberLab(p,s){
 const type=cases[p.title];
 if(!type)return;
 const {group,layer,box,ball,mesh,anchors}=s,base=layer();
 const pins=Array.from({length:4},(_,i)=>layer("step"+i));
 const colors=[ice,gold,red,0xd9a2ff];
 function set(i,x,y,z=0){pins[i].position.set(x,y,z);return pins[i];}
 function rod(parent,a,b,c=ice,r=.024){
   const d=b.clone().sub(a),mid=a.clone().lerp(b,.5);
   const o=mesh(parent,new T.CylinderGeometry(r,r,Math.max(.001,d.length()),10),c,...mid.toArray());
   if(d.lengthSq())o.quaternion.setFromUnitVectors(vector(0,1),d.normalize());
   return o;
 }
 function line(a,b,c=ice){return rod(base,a,b,c,.016);}
 function ring(parent,r,c=ice){
   return mesh(parent,new T.TorusGeometry(r,.017,6,64),c,0,0,0);
 }
 function makeHandle(parent,size=.115){
   const v=ball(parent,gold,size);halo(v,gold,size*7);
   v.userData.scrub=true;return v;
 }
 function label(parent,word,size=.53){
   const map=surface(128,128,c=>{c.fillStyle="white";c.textAlign="center";c.font="bold 80px Arial";c.fillText(String(word),64,92,124);});
   const t=new T.Sprite(new T.SpriteMaterial({map,depthWrite:false,transparent:true}));
   t.scale.setScalar(size);t.position.z=.23;parent.add(t);return t;
 }
 function glass(p,w,h,d,x,y,z,c=blue,alpha=.35){
   const o=box(p,c,w,h,d,x,y,z);
   Object.assign(o.material,{transparent:true,opacity:alpha,depthWrite:false});
   return o;
 }
 function arrow(parent,c){
   const a=new T.Group();parent.add(a);
   box(a,c,.94,.044,.04,.47,0);
   mesh(a,new T.ConeGeometry(.087,.2,10),c,1,0,0).rotation.z=-Math.PI/2;return a;
 }
 function rail(){
   box(base,0x25445c,4.12,.13,1.41,0,-1.01,0);
   for(let j=0;j<21;j++)box(base,0xbcefff,.016,.02,j%5?.14:.32,(j-10)*.19,-.94,.44);
 }
 let drive,tick=()=>{},note="",elapsed=0;
 if(type==="projectile"){
   rail();
   const pos=t=>vector(-1.58+1.55*t,1.18-.53*t*t);
   box(set(0,-1.65,.07,-.12),blue,.4,2.15,.66);
   for(let j=0;j<12;j++)box(base,ice,j%3?.09:.19,.02,.032,-1.6,-.88+j*.18,.23);
   trace(base,Array.from({length:101},(_,i)=>pos(i/50)),ice);
   makeHandle(set(1,0,0),.147);const vx=arrow(pins[2],ice),vy=arrow(pins[3],red);
   vy.rotation.z=-Math.PI/2;
   drive=x=>{
     const t=2*x,pt=pos(t);
     for(let j=1;j<=3;j++)pins[j].position.copy(pt);
     vx.scale.x=.58;vy.scale.x=.92*x;vy.visible=x>.02;
     return `t = ${t.toFixed(2)} s · 水平 ${(3*t).toFixed(2)} m · 下落 ${(5*t*t).toFixed(2)} m`;
   };
 }else if(type==="wave"){
   const beads=Array.from({length:61},(_,i)=>ball(base,i===15?gold:ice,.041,-1.92+.064*i,0));
   let freq=170;
   makeHandle(set(1,-.96,.72));
   line(vector(-2,0),vector(2,0),blue);
   set(0,-1.92,0);set(2,0,0);set(3,1.92,0);
   tick=t=>{beads.forEach((o,i)=>o.position.y=.69*Math.sin(i/60*4*2*Math.PI*freq/340-t*freq/56));
    pins[1].position.y=beads[15].position.y;};
   drive=x=>{freq=85+255*x;return `频率 ${freq.toFixed(1)} Hz · 波长 ${(340/freq).toFixed(2)} m · 慢放，横跨 4 m`;};
 }else if(type==="optics"){
   glass(base,4,1.66,1.45,0,-.83,0,0x128dc7,.29);line(vector(-2,0),vector(2,0));
   line(vector(0,-1.86),vector(0,1.86),0x8ab4e4);
   const incident=set(0,0,0),outgoing=set(2,0,0);
   const a=arrow(incident,gold),b=arrow(outgoing,ice);
   a.position.x=-1.68;a.scale.x=1.48;b.scale.x=1.54;
   makeHandle(set(1,0,0),.126);ball(set(3,0,0),ice,.075);
   drive=x=>{const deg=80*x,i=deg*Math.PI/180,r=Math.asin(Math.sin(i)/1.5);
     incident.rotation.z=i-Math.PI/2;outgoing.rotation.z=r-Math.PI/2;
     pins[1].position.set(-1.68*Math.sin(i),1.68*Math.cos(i),0);
     pins[3].position.set(1.68*Math.sin(r),-1.68*Math.cos(r),0);
     return `入射 ${deg.toFixed(1)}° · 折射 ${(r*180/Math.PI).toFixed(2)}° · 1.00 → 1.50`;
   };
 }else if(type==="orbit"){
   const r=1.28,path=ring(base,r);path.rotation.x=Math.PI/2;
   ball(set(1,0,0),gold,.15);
   makeHandle(pins[0],.163);
   const vel=arrow(pins[2],ice),acc=arrow(pins[3],red);
   let speed=0;
   tick=t=>{const a=t*speed/3;
     for(const j of [0,2,3])pins[j].position.set(r*Math.cos(a),0,r*Math.sin(a));
     vel.rotation.y=-a-Math.PI/2;acc.rotation.y=Math.PI-a;vel.scale.x=.115*speed;acc.scale.x=.025*speed*speed;
   };
   drive=x=>{speed=1+5*x;return `r = 3 m · v = ${speed.toFixed(2)} m/s · a = ${(speed**2/3).toFixed(2)} m/s²`;};
 }else if(type==="work"||type==="force"){
   rail();
   const cart=set(0,-.24,-.58);box(cart,0x328dd5,.87,.43,.67);
   for(let i of [-1,1])for(let j of [-1,1])mesh(cart,new T.CylinderGeometry(.135,.135,.085,16),0x142734,i*.28,-.225,j*.32).rotation.x=Math.PI/2;
   const pull=arrow(set(1,-.24,-.37),gold),other=arrow(set(2,-.24,-.49,.39),ice);
   makeHandle(pins[3]);
   if(type==="force")other.rotation.z=Math.PI;
   drive=x=>{const angle=type==="work"?x*Math.PI:0,c=type==="force"?.35+1.12*x:1.4;pull.scale.x=c;pull.rotation.z=angle;
     other.scale.x=type==="force"?.565:1.52;
     pins[3].position.set(-.24+c*1.09*Math.cos(angle),-.37+c*1.09*Math.sin(angle),0);
     return type==="work"?`夹角 ${Math.round(x*180)}° · 做功 ${(40*Math.cos(angle)).toFixed(2)} J`:`右拉 ${(2.5+8*x).toFixed(2)} N · 左拉 4 N · a = ${((2.5+8*x-4)/2).toFixed(2)} m/s²`;};
 }else if(["power","series","parallel"].includes(type)){
   const parallel=type==="parallel",dual=type!=="power";
   const wire=[[-1.55,-1],[-1.55,1],[1.55,1],[1.55,-1],[-1.55,-1]].map(a=>vector(...a));
   wire.slice(1).forEach((b,i)=>line(wire[i],b,ice));
   if(parallel){
     line(vector(-1.55,.03),vector(1.55,.03));
     for(const x of [-1.55,1.55])ball(base,ice,.055,x,.03);
   }
   const batt=set(0,0,-1);batt.rotation.z=Math.PI/2;box(batt,0x344861,.42,.78,.44);box(batt,gold,.43,.26,.45,0,.34);label(batt,"+",.29).position.y=.31;
   const r=(root,n)=>{
     mesh(root,new T.CylinderGeometry(.175,.175,.83,20),0xeabb77,0,0,0).rotation.z=Math.PI/2;
     for(let j=0;j<3;j++)mesh(root,new T.CylinderGeometry(.183,.183,.063,18),[0x511e3a,0x17314b,red][j],-.24+j*.166,0,0).rotation.z=Math.PI/2;
     label(root,n,.41).position.y=.32;
   };
   r(set(1,dual&&!parallel?-.7:0,1),parallel?6:dual?2:6);
   if(dual)r(set(2,parallel?0:.7,parallel?.03:1),parallel?3:4);
   else set(2,0,1);
   makeHandle(set(3,1.55,0),.21);
   const lamp=halo(pins[3],gold,1.8);
   // One common return path. Travel a fixed distance per second, with the
   // two parallel branches carrying streams of charge in a 1:2 ratio.
   const lanes=(parallel?[[1,1,ice],[.03,2,gold]]:[[1,1,ice]]).map(([height,ratio,color])=>{
     const path=new T.CurvePath();
     const corners=[[0,-1],[-1.55,-1],[-1.55,height],[1.55,height],[1.55,-1],[0,-1]];
     for(let j=1;j<corners.length;j++)path.add(new T.LineCurve3(vector(...corners[j-1]),vector(...corners[j])));
     const count=10*ratio;
     const dots=Array.from({length:count},()=>ball(base,color,.046));
     return {path,dots,count};
   });
   let volts=0,phase=0,last=0;
   tick=t=>{
     phase=(phase+(t-last)*.018*volts)%1;last=t;
     for(const {path,dots,count} of lanes)dots.forEach((o,j)=>{
       o.visible=volts>0;
       o.position.copy(path.getPoint((j/count+phase)%1));o.position.z=.06;
     });
   };
   drive=x=>{
     volts=12*x;lamp.material.opacity=x*x;
     const current=volts/(parallel?2:6);
     if(parallel)return `${volts.toFixed(1)} V · 6Ω 支路 ${(volts/6).toFixed(2)} A + 3Ω 支路 ${(volts/3).toFixed(2)} A = ${current.toFixed(2)} A`;
     return `电压 ${volts.toFixed(1)} V · 电流 ${current.toFixed(2)} A · 总功率 ${(volts*current).toFixed(2)} W`;
   };
 }else if(type==="mix"){
   const glassWall=mesh(base,new T.CylinderGeometry(1.18,1.18,2.92,48,1,true),0xb2eaff,0,0,0);
   Object.assign(glassWall.material,{transparent:true,depthWrite:false,opacity:.16,side:T.DoubleSide});
   const fluid=mesh(set(1,0,0),new T.CylinderGeometry(1.15,1.15,1,44),0x1c9cda,0,0,0);
   Object.assign(fluid.material,{transparent:true,opacity:.48,depthWrite:false});
   for(let j=0;j<11;j++)box(base,ice,j%5?.2:.4,.017,.018,0,-1.38+.268*j,1.18);
   const lip=ring(set(2,0,1.46),1.18);lip.rotation.x=Math.PI/2;
   makeHandle(pins[3]);
   const particles=Array.from({length:42},(_,i)=>ball(pins[0],gold,.053,.92*Math.cos(i*2),0,.85*Math.sin(i*7)*.64));
   drive=x=>{const v=100+400*x,h=v/500*2.68;fluid.scale.y=h;pins[1].position.y=-1.38+h/2;pins[3].position.set(.83,-1.38+h,.83);
     particles.forEach((b,j)=>b.position.y=-1.38+h*(j+.5)/42);
     return `溶液 ${Math.round(v)} mL · 0.100 mol · 浓度 ${(100/v).toFixed(3)} mol/L`;};
 }else if(type==="ion"){
   const core=set(1,0,0);
   ball(core,red,.34);label(core,"11+",.53).position.z=.37;
   [2,8,1].forEach((count,j)=>{
     const r=.67+j*.48;ring(base,r,j===2?gold:ice);
     if(j<2)for(let i=0;i<count;i++)ball(pins[0],ice,.068,r*Math.cos(i*2*Math.PI/count),r*Math.sin(i*2*Math.PI/count));
   });
   makeHandle(pins[2]);set(3,.55,1);
   drive=x=>{pins[2].position.set(1.63+.45*x,1.34*x,0);
     return x===1?"Na⁺ · 11 质子，10 电子 · 另有 1 个自由电子":x===0?"Na · 中性原子 · 电子层 2、8、1":"将最外层电子移出 · 电离过程示意";};
 }else if(["tree","rebuild","leaf","degree","heap"].includes(type)){
   const few=type==="tree"||type==="heap";
   const names=type==="tree"?["8","4","12"]:type==="heap"?["2","7","9"]:["A","B","C","D","E"];
   const coords=[[0,1.27],[-.98,.08],[1.03,.08],[-1.63,-1.18],[-.37,-1.18]].slice(0,few?3:5);
   const list=coords.map(([x,y],i)=>{
     const a=i<3?set(i,x,y):layer(null,x,y);a.userData.part="step"+Math.min(i,3);
     ball(a,blue,.285);label(a,names[i],.4).position.z=.31;
     if(i>0)rod(base,vector(...coords[i<=2?0:1]),a.position,ice,.027);
     return a;
   });
   const traversal=type==="tree"?[1,0,2]:type==="rebuild"?[0,1,3,4,2]:list.map((_,i)=>i);
   const mark=ring(pins[3],.365,gold);mark.position.z=.06;
   drive=x=>{
     const i=Math.round(x*(list.length-1));
     if(type==="heap"){
       list[0].position.copy(vector(...coords[0])).lerp(vector(...coords[2]),x);
       list[2].position.copy(vector(...coords[2])).lerp(vector(...coords[0]),x);
       list[0].position.z=.54*Math.sin(x*Math.PI);list[2].position.z=-list[0].position.z;
       pins[3].position.copy(list[0].position);
       return x===1?"下沉完成 · 层序 9、7、2":"根与较大的孩子 9 交换";
     }
     pins[3].position.copy(list[traversal[i]].position);
     if(type==="leaf"||type==="degree")return type==="leaf"?"叶子 C、D、E · 双分支 A、B · 3=2+1":"5 个顶点 · 4 条边 · 度数和 8";
     return (type==="tree"?"中序 ":"先序 ")+traversal.slice(0,i+1).map(j=>names[j]).join(" → ");
   };
 }else if(type==="range"){
   rail();
   for(let j=0;j<2;j++){
     const n=pins[j];mesh(n,new T.CylinderGeometry(.98,.98,.03,64),j?gold:ice,0,0,0).material.opacity=.15;
     const disc=n.children[0];disc.material.transparent=true;disc.material.depthWrite=false;
     ring(n,.98,j?gold:ice).rotation.x=Math.PI/2;ball(n,colors[j],.165,0,.12,0);
   }
   makeHandle(pins[2]);const other=ball(pins[3],red,.08);
   drive=x=>{const d=x<=.5?4+4*x:5+2*x;
    pins[0].position.x=-d*.98/6;pins[1].position.x=d*.98/6;pins[1].position.y=.005;
    pins[2].visible=other.visible=d<=6;
    pins[2].position.z=.98*Math.sqrt(Math.max(0,1-(d/6)**2));pins[3].position.z=-pins[2].position.z;
    return `半径 3 · 中心距 ${d.toFixed(2)} · ${d>6?"无交集":d===6?"外切":"有共同覆盖区"}`;
   };
 }else if(["overlap","buff"].includes(type)){
   const buff=type==="buff",len=buff?8:2,len2=buff?8:1,w=buff?.23:1;
   box(set(0,-1.7+w*len/2,.66),ice,w*len,.19,.44);
   box(set(1,0,.1),gold,w*len2,.19,.44);
   const intersect=box(set(2,0,-.56),0x94df83,1,.14,.42);
   makeHandle(set(3,0,.34));
   drive=x=>{const start=len*x,k=Math.min(len2,len-start);
     pins[1].position.x=-1.7+(start+len2/2)*w;pins[3].position.x=-1.7+start*w;
     pins[2].position.x=-1.7+(start+k/2)*w;intersect.scale.x=k*w;
     return `第二段起点 ${start.toFixed(2)} s · 重叠 ${k.toFixed(2)} s · ${buff?"覆盖率 "+Math.round(k/len2*100)+"%":"并集 "+(len+len2-k).toFixed(2)+" s"}`;
   };
 }else{
   const count={bits:4,fraction:3,signal:16,window:6,insert:3,merge:4,search:5}[type]||8;
   const w=3.84/count;
   const cells=Array.from({length:count},(_,j)=>{
     const n=layer(null,j*w-1.92+w*.5,0);n.userData.part="step"+Math.round(j*3/(count-1));
     const o=box(n,blue,w*.92,.52,.39);
     let digit,one;
     if(type==="bits"||type==="fraction"){digit=label(n,0,.42);one=label(n,1,.42);}
     if(type==="search"||type==="insert"||type==="merge")label(n,type==="search"?2*j+2:type==="insert"?[3,5,4][j]:[1,4,2,5][j],.37);
     return {n,o,digit,one};
   });
   pins.forEach((a,j)=>a.position.copy(cells[Math.round(j*(count-1)/3)].n.position));
   const marker=makeHandle(base);
   drive=x=>{
     const n=type==="window"?Math.round(x*6):Math.round(x*(count-1)),v=Math.round(x*(2**count-1));
     marker.position.set(type==="window"?-1.92+n*w:cells[type==="search"?(x<.5?2:3):n].n.position.x,.47,0);
     cells.forEach(({n:cell,o,digit,one},j)=>{
       let on=j<=n;
       if(one){on=!!(v&(1<<(count-j-1)));digit.visible=!on;one.visible=on;}
       if(type==="signal"){on=j<=n&&j<15;o.scale.y=1-j*.059;}
       if(type==="search")on=j===(x<.5?2:3);
       if(type==="window")on=j<Math.min(n,6);
       if(type==="insert"||type==="merge"){
         if(j===1||j===2){cell.position.x=j*w-1.92+w*.5+(j===1?1:-1)*x*w;cell.position.y=(j===1?-1:1)*.75*Math.sin(Math.PI*x);}
       }
       o.material.color.setHex(on?0x138e91:0x254468);o.material.emissive.copy(o.material.color);
     });
     if(type==="bits")return "四位补码 · "+(v>=8?v-16:v)+" · 最高位权值 −8";
     if(type==="fraction")return "小数点右侧三位 · 十进制 "+v/8;
     if(type==="signal")return "传递 "+n+" 格 · 强度 "+(15-n);
     if(type==="window")return "窗口 6 kB · 已在途 "+Math.min(n,6)+" kB · 还能发 "+Math.max(6-n,0)+" kB";
     if(type==="page"){const address=Math.round(x*8192);return `地址 ${address} · 页号 ${address>>12} · 偏移 ${address%4096}`;}
     if(type==="cache")return "访问地址 "+n+" · 块号 "+Math.floor(n/4)+" · 偏移 "+n%4;
     if(type==="search")return x<.5?"先比较中点 6，保留右侧 8、10":"比较 8 · 找到目标，下标 3";
     return type==="merge"?"左段 1、4 与右段 2、5 归并":"将 4 插到 5 前，5 向后移动";
   };
 }
 function setProgress(x){note=drive(x);tick(elapsed);}
 function focus(key){setProgress(+key.slice(4)/3);}
 setProgress(0);
 return {group,anchors,focus,setProgress,readout:()=>note,update(t){elapsed=t;tick(t);}};
}
