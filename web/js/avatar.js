import * as T from "../vendor/three.module.min.js";
import {outfitFor} from "./outfits.js?v=233";

const tau=2*Math.PI;
// Instance per joint and shape so the many fleece tufts do not create a draw each.
export function dress(parent,id,low=false){
 const {coat,trim,hat,belt}=outfitFor(id);
 const ram=id==="ram",fox=id==="fox",star=id==="star",dive=id==="dive",panda=id==="panda";
 const ink=0x192637,hair=0x45273a,skin=0xffc291,white=0xfff7da,gold=0xffb429;
 const geometries=new Map(),cache=new Map(),draws=[];
 const material=new T.MeshStandardMaterial({roughness:.67,metalness:.045});
 const makers={
  ball:()=>new T.SphereGeometry(1,low?12:22,low?9:16),box:()=>new T.BoxGeometry(),
  disc:()=>new T.CylinderGeometry(1,1,1,low?16:32),pot:()=>new T.CylinderGeometry(1,.68,1,24),
  cone:()=>new T.ConeGeometry(1,1,22),gem:()=>new T.OctahedronGeometry(),
  ring:()=>new T.TorusGeometry(1,.1,8,36)
 };
 const group=(g,x=0,y=0,z=0)=>{const n=new T.Group();n.position.set(x,y,z);g.add(n);return n;};
 const model=group(parent),body=group(model,0,.68,0),legs=[],arms=[],tail=group(body,0,.21,.22);
 const part=(g,k,c,x,y,z,w,h=w,d=w,rz=0,rx=0,ry=0)=>{
   if(!cache.has(g))cache.set(g,new Map());
   const kinds=cache.get(g);if(!kinds.has(k))kinds.set(k,[]);
   kinds.get(k).push({c,x,y,z,w,h,d,rx,ry,rz});
 };
 const ball=(g,...v)=>part(g,"ball",...v);
 const disc=(g,...v)=>part(g,"disc",...v);
 const gem=(g,...v)=>part(g,"gem",...v);
 const ring=(g,c,x,y,z,r)=>part(g,"ring",c,x,y,z,r,r,r);
 const box=(g,...v)=>part(g,"box",...v);
 const scarf=group(body,-.18,.54,.206);
 for(const s of [-1,1]){
   const l=group(model,s*.144,.665,0),a=group(body,s*.268,.433,0);legs.push(l);arms.push(a);
   ball(l,ink,0,-.192,0,.118,.255,.123);
   disc(l,belt,0,-.45,0,.112,.291,.113);
   disc(l,trim,0,-.34,0,.124,.063,.123);
   ball(l,ink,0,-.55,-.05,.129,.115,.183);
   ball(a,panda?ink:coat,s*.07,-.18,0,.119,.255,.132,s*.23);
   disc(a,ram?white:trim,s*.113,-.329,0,.12,.084,.118,s*.19);
   ball(a,dive||panda?ink:skin,s*.125,-.428,0,.092,.111,.096);
 }
 part(body,"pot",coat,0,.204,0,.336,.533,.238,0,Math.PI);
 ball(body,coat,0,.371,0,.32,.181,.22);
 ball(body,trim,0,.025,0,.323,.063,.227);
 disc(body,belt,0,.145,0,.309,.067,.224);
 for(let i=0;i<3;i++)ball(body,trim,0,.225+i*.092,-.224,.026);
 ball(body,skin,0,.802,-.105,.325,.335,.31);
 ball(body,hair,0,.874,.068,.35,.361,.323);
 for(const s of [-1,1]){
   ball(body,hair,s*.276,.874,-.18,.087,.18,.14);
   ball(body,ink,s*.127,.811,-.388,.034,.052,.025);
   ball(body,white,s*.119,.827,-.412,.011);
   ball(body,0xff805b,s*.201,.735,-.341,.05,.023,.016);
 }
 for(let j=-3;j<=3;j++)ball(body,0x78373a,j*.014,.705+j*j*.002,-.404,.009);
 ball(body,ram?0xbd1527:trim,0,.535,0,.349,.112,.282);
 box(scarf,trim,-.065,-.189,.081,.126,.442,.037,-.28,-.39);
 if(!ram&&!star&&!dive){
   for(const s of [-1,1])box(body,belt,s*.172,.34,.179,.075,.36,.099);
   box(body,belt,0,.2,.261,.444,.395,.211);
   box(body,panda?0x4f9a68:0xb56032,0,.283,.376,.459,.176,.041);
   box(body,gold,0,.2,.402,.09,.1,.035);
 }
 if(ram||panda||fox){
   ball(body,hat,0,.983,.008,.414,.408,.385);
   for(const s of [-1,1])ball(body,hat,s*.31,.835,-.08,.108,.217,.22);
   if(ram){
     for(let i=0;i<14;i++){
       const a=tau*i/14;
       ball(body,i%2?white:hat,.325*Math.sin(a),1.085+.04*Math.cos(a*3),.31*Math.cos(a),.134);
     }
     for(let i=0;i<8;i++)ball(body,white,.195*Math.sin(tau*i/8),1.287,.18*Math.cos(tau*i/8),.134);
     ball(body,hat,0,1.338,0,.132);
     for(const s of [-1,1]){
       ball(body,white,s*.451,.804,-.033,.169,.08,.098,s*-.41);
       ball(body,0xfa9781,s*.456,.817,-.087,.103,.047,.057,s*-.41);
       // Spiral horns, tapering towards their curled tips.
       for(let j=0;j<=29;j++){
         const t=j/29,a=-2.35+t*6.76,r=.184-.134*t;
         ball(body,j%4===1?0xdf8320:0xffc246,s*(.401+Math.sin(a)*r),1.126+Math.cos(a)*r,-.14+.035*t,.081-.043*t);
       }
       ball(body,gold,s*.469,.707,-.042,.046);
       for(let i=0;i<4;i++)ball(body,white,s*(.18+.037*i),.028,-.16+.03*i,.05);
     }
     for(let j=0;j<5;j++)ball(body,0xcf1923,.055*Math.sin(tau*j/5),1.165+.055*Math.cos(tau*j/5),-.421,.044);
     ball(body,gold,0,1.165,-.465,.032);
     ball(body,gold,0,.461,-.304,.077);
     ring(body,0xa64819,0,.46,-.375,.036);
     // Lantern pack with raised ribs, diamond and tassel.
     ball(body,0xd02023,0,.253,.326,.257,.229,.152);
     for(const s of [-1,1]){
       disc(body,gold,0,.253+s*.205,.326,.134,.05,.115);
       for(let i=0;i<13;i++){const a=(i-6)*.207;ball(body,gold,s*.184*Math.cos(a),.253+.213*Math.sin(a),.326+.104*Math.cos(a),.014);}
     }
     box(body,gold,0,.254,.48,.142,.142,.026,Math.PI/4);
     box(body,0xe31b29,0,.254,.502,.082,.082,.028,Math.PI/4);
     ball(tail,gold,0,-.236,.11,.04);part(tail,"pot",0xe42328,0,-.328,.11,.05,.119,.05,0,Math.PI);
   }else if(fox){
     for(const s of [-1,1]){
       part(body,"cone",hat,s*.269,1.356,.013,.166,.474,.144,-s*.26);
       part(body,"cone",hair,s*.293,1.45,.013,.093,.249,.091,-s*.26);
       part(body,"cone",white,s*.265,1.326,-.082,.098,.301,.077,-s*.26);
       ball(body,white,s*.267,.76,-.198,.133,.108,.135);
       ball(body,ink,s*.136,1.164,-.353,.024,.035,.016);
     }
     ball(body,white,0,1.052,-.37,.124,.067,.073);
     ball(body,ink,0,1.079,-.441,.042,.028,.025);
     ball(tail,hat,.22,-.122,.194,.169,.324,.144,.73);
     ball(tail,white,.407,.088,.202,.145,.204,.129,-.29);
   }else{
     for(const s of [-1,1]){
       ball(body,ink,s*.311,1.286,.011,.159,.153,.091);
       ball(body,ink,s*.157,1.166,-.307,.091,.066,.071,-s*.47);
       ball(body,white,s*.157,1.17,-.376,.019);
       disc(body,0x518754,s*.176,.305,.438,.037,.4,.039,-.31);
       ball(body,0x86ca45,s*.176+.04,.509,.447,.039,.112,.029,.87);
     }
     ball(body,ink,0,1.084,-.382,.041,.03,.02);ball(tail,white,0,-.278,.102,.117);
   }
 }else if(star){
   disc(body,hat,0,1.023,0,.545,.071,.487,.09);
   part(body,"cone",hat,-.066,1.358,0,.374,.756,.341,.175);
   disc(body,trim,-.028,1.108,0,.345,.087,.32,.175);
   for(const side of [-1,1]){
     for(let j=0;j<7;j++)gem(body,white,Math.sin(j*2.3)*.19-.055,1.186+j*.042,side*(.257-j*.029),.023,.036,.025);
     gem(body,gold,-.154,1.75,0,side>0?.059:.14,side>0?.147:.057,.054);
   }
   part(body,"pot",belt,0,.204,.123,.409,.675,.258,0,Math.PI);
   ring(body,gold,0,.21,.407,.147);gem(body,white,0,.21,.417,.064,.122,.05);
   for(let j=-3;j<=3;j++)gem(body,gold,j*.09,-.008,.375-j*j*.007,.024,.045,.026);
 }else if(dive){
   ball(body,hat,0,.932,.03,.435,.452,.413);
   ring(body,gold,0,.866,-.269,.371);
   for(const s of [-1,1]){
     ball(body,trim,s*.424,.936,0,.077,.128,.119);
     disc(body,ink,s*.131,.227,.323,.108,.523,.109);
     disc(body,trim,s*.131,.18,.323,.111,.106,.112);
     ball(body,0x39bbd7,s*.131,.481,.323,.106);
   }
   for(let j=0;j<10;j++)ball(body,white,.374*Math.sin(j*tau/10),.866+.374*Math.cos(j*tau/10),-.293,.018);
   ball(body,trim,0,1.329,-.049,.119,.089,.117);ball(body,white,0,1.34,-.137,.059);
   for(let i=0;i<3;i++)ball(body,0x77f6fb,.057*i-.126,1.165+i*.052,.346-.046*i,.052-i*.009);
 }else{
   disc(body,0xe88c28,0,1.031,0,.468,.062,.427);
   ball(body,hat,0,1.083,0,.345,.219,.336);disc(body,coat,0,1.09,0,.349,.088,.338);
   gem(body,white,.242,1.243,.212,.057,.16,.039,-.55);
 }
 const tmp=new T.Object3D();
 for(const [joint,kinds] of cache)for(const [kind,items] of kinds){
   if(!geometries.has(kind))geometries.set(kind,makers[kind]());
   const mesh=new T.InstancedMesh(geometries.get(kind),material,items.length);
   items.forEach(({c,x,y,z,w,h,d,rx,ry,rz},i)=>{
     tmp.position.set(x,y,z);tmp.rotation.set(rx,ry,rz);tmp.scale.set(w,h,d);tmp.updateMatrix();
     mesh.setMatrixAt(i,tmp.matrix);mesh.setColorAt(i,new T.Color(c));
   });
   joint.add(mesh);draws.push(mesh);
 }
 cache.clear();
 function animate(time,phase,stride,quiet,wave=false){
   const swing=stride*Math.sin(phase);
   for(let i=0;i<2;i++){
     const side=i?1:-1;
     arms[i].rotation.x=-side*swing*.63;
     legs[i].rotation.x=side*swing*.78;
     legs[i].position.y=.666+.046*Math.max(0,Math.cos(phase)*side)*stride;
   }
   arms[1].rotation.z=wave?1.72+.28*Math.sin(time*8):0;
   body.position.y=.68+(quiet?0:Math.sin(time*2.1)*.009)+stride*.038*Math.abs(Math.sin(phase));
   body.rotation.z=.058*swing;body.rotation.x=-.091*stride;scarf.rotation.x=-.5*stride-(quiet?0:.08*Math.sin(time*3));
   tail.rotation.z=quiet?0:.16*Math.sin(time*3.5)+.27*swing;
 }
 return {model,animate,dispose(){
   model.removeFromParent();for(const draw of draws)draw.dispose();
   for(const g of geometries.values())g.dispose();material.dispose();
 }};
}
