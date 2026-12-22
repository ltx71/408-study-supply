import * as T from "../vendor/three.module.min.js";
import {chart,parquet,pages,glow,randomStream,tau} from "./room-art.js";

// All fixed ornamentation (including every book) shares a handful of draws.
// No runtime shadow maps or postprocessing, even in the quality setting.
export function makeRoom(scene,low){
 const rand=randomStream(1409),wood=0x693a2d,walnut=0x422633,oak=0xad6440,brass=0xe3a64e,bright=0xffda83,teal=0x10586a,ink=0x173346,cream=0xffe1a5;
 const shapes={
   box:new T.BoxGeometry(),ball:new T.SphereGeometry(1,12,8),disc:new T.CylinderGeometry(1,1,1,24),
   rod:new T.CylinderGeometry(1,1,1,8),pot:new T.CylinderGeometry(1,.64,1,14),
   cone:new T.ConeGeometry(1,1,12),ring:new T.TorusGeometry(1,.026,6,48),
   arch:new T.TorusGeometry(1,.055,6,28,Math.PI),diamond:new T.OctahedronGeometry()
 };
 const lit=new T.MeshLambertMaterial(),unlit=new T.MeshBasicMaterial(),batches=new Map();
 const tmp=new T.Object3D(),tint=new T.Color();
 const group=(parent,x=0,y=0,z=0)=>{const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g;};
 function solid(kind,col,x,y,z,w,h,d,rx=0,ry=0,rz=0,parent=null,flat=false){
   if(parent){
     const mesh=new T.Mesh(shapes[kind],new (flat?T.MeshBasicMaterial:T.MeshLambertMaterial)({color:col}));
     mesh.position.set(x,y,z);mesh.scale.set(w,h,d);mesh.rotation.set(rx,ry,rz);parent.add(mesh);return mesh;
   }
   const key=kind+flat;
   if(!batches.has(key))batches.set(key,{kind,flat,data:[]});
   batches.get(key).data.push([col,x,y,z,w,h,d,rx,ry,rz]);
 }
 const box=(...a)=>solid("box",...a),ball=(...a)=>solid("ball",...a),cyl=(c,x,y,z,r,h,...a)=>solid("disc",c,x,y,z,r,h,r,...a);
 function panel(map,x,y,z,w,h,rx=0,ry=0){
   const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}));
   m.position.set(x,y,z);m.rotation.set(rx,ry,0);scene.add(m);return m;
 }
 function beam(a,b,r,c){
   const v=new T.Vector3(...a),q=new T.Vector3(...b),mid=v.clone().lerp(q,.5),len=v.distanceTo(q);
   const rot=new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.sub(q).normalize()));
   solid("rod",c,mid.x,mid.y,mid.z,r,len,r,rot.x,rot.y,rot.z);
 }
 const texture=glow();
 function shine(x,y,z,size,alpha=.5,col=0xffcf75){
   const s=new T.Sprite(new T.SpriteMaterial({map:texture,color:col,opacity:alpha,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));
   s.scale.setScalar(size);s.position.set(x,y,z);scene.add(s);
 }
 scene.background=new T.Color(0x92d8ed);scene.fog=new T.FogExp2(0xfadaae,.012);
 scene.add(new T.HemisphereLight(0xfff1de,0xc49383,1.85));
 const sun=new T.DirectionalLight(0xffe4ad,2.13);sun.position.set(6,9,-8);scene.add(sun);
 const fill=new T.DirectionalLight(0xe2ebff,.84);fill.position.set(-5,5,4);scene.add(fill);
 // Sea and lighthouse seen through the vaulted windows.
 const sky=new T.Mesh(new T.SphereGeometry(92,32,16),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,
  vertexShader:"varying vec3 p; void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
  fragmentShader:`varying vec3 p;
    void main(){vec3 n=normalize(p);float d=distance(n,normalize(vec3(.38,.31,-1.)));
      vec3 c=mix(vec3(1.,.83,.53),vec3(.052,.44,.94),smoothstep(-.07,.39,n.y));
      c+=vec3(1.,.9,.64)*(.92*exp(-d*6.)+1.-smoothstep(.044,.051,d));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`
 }));
 scene.add(sky);
 box(0x2599ae,0,-.76,-39,120,.1,76,0,0,0,null,true);
 for(let i=0;i<107;i++){
   const x=rand()*45-22;
   box(x>5&&x<13?0xffdf98:0xa0edf0,x,-.697,-8-rand()*35,.26+rand()*1.69,.016,.035+rand()*.17,0,rand()*.08,0,null,true);
 }
 for(let i=-6;i<=6;i++)solid("cone",i%2?0x79abb0:0x639fac,i*8,-1.5,-49-rand()*7,7+rand()*5,6+rand()*9,8,0,0,0,null,true);
 for(let i=0;i<12;i++){
   const x=rand()*78-39,y=rand()*11+5,z=-43-rand()*14;
   for(let j=0;j<4;j++)ball(0xffefd7,x+j*2,y,z,2.8,rand()*1.4+.3,2,0,0,0,null,true);
 }
 for(let j=0;j<12;j++)solid("diamond",j%2?0x456f68:0x7d965f,-2.1+rand()*7-3.5,-.68,-26+rand()*4,1.6,rand()*2.2+1,2.3);
 const lighthouse=-1.66;
 for(let i=0;i<5;i++)cyl(i%2?0xd64732:0xfff0d6,lighthouse,1.5+i*1.06,-26,1-i*.075,1.08);
 cyl(ink,lighthouse,6.46,-26,.98,.2);cyl(cream,lighthouse,7,-26,.55,1,0,0,0,null,true);solid("cone",0xaf3935,lighthouse,7.92,-26,.93,1,.93);shine(lighthouse,7,-25,3.6,.9);
 for(const x of [-.48,.48])box(ink,lighthouse+x,7,-25.68,.058,1,.058);
 // Small sailboats and gulls beyond the glass.
 for(const [x,z] of [[-5.9,-18],[4.7,-15]]){
   solid("pot",0x843e26,x,-.5,z,.71,.31,.24);
   cyl(wood,x,.36,z,.029,2);solid("cone",0xffefca,x-.22,.46,z,.36,1.58,.084,0,0,-.28,null,true);
   solid("cone",0xcb493a,x+.21,.32,z,.21,1.27,.06,0,0,.23,null,true);
 }
 for(const [x,y,z] of [[-6,4,-16],[5.3,6,-21],[4.2,5.71,-21]]){
   for(const sign of [-1,1])ball(0x345063,x+.17*sign,y,z,.21,.044,.11,0,0,.44*sign,null,true);
 }
 // Architecture.
 panel(parquet(low),0,0,.5,14.8,13.8,-Math.PI/2);
 box(0x183b46,0,7.76,.5,15,.32,14);
 box(0x174654,0,3.82,7.52,15,7.75,.25);
 box(wood,0,.34,-6.39,14.8,.68,.25);
 box(ink,0,7.11,-6.39,14.8,1.1,.23);
 for(const sign of [-1,1]){
   box(0x194657,sign*7.5,3.8,.5,.25,7.72,14);
   box(0x194657,sign*5.56,3.8,-6.39,3.8,7.8,.32);
   for(let i=0;i<9;i++)box(walnut,sign*7.24,3.75,-5.98+i*1.62,.27,7.6,.12);
   for(const y of [.25,4.96,5.17,7.32]){
     box(y===5.17?brass:wood,sign*7.08,y,.5,.55,y===5.17?.07:.24,13.96);
   }
   for(const z of [-5.98,-1.73,2,6.71]){
    const x=sign*6.93;
    cyl(wood,x,3.72,z,.28,7.46);cyl(brass,x,5,z,.42,.11);
    cyl(oak,x,.39,z,.44,.78);cyl(brass,x,.82,z,.38,.12);
    box(wood,0,7.3,z,14.3,.48,.35);box(brass,0,7.04,z,14.3,.045,.36);
    beam([x,5.58,z],[sign*5.36,7.1,z],.14,oak);
   }
 }
 for(const x of [-3.69,-1.23,1.23,3.69]){
   box(walnut,x,3.8,-6.13,.22,7.6,.31);box(brass,x,3.77,-5.96,.043,7.34,.08);
   for(const y of [.65,4.92,6.57])box(oak,x,y,-6.1,.42,.22,.44);
 }
 for(const x of [-2.46,0,2.46]){
   solid("arch",wood,x,5.22,-6.11,1.23,1.48,1.8);
   solid("arch",brass,x,5.22,-6,1.18,1.42,.64);
   box(wood,x,3.23,-6.2,.068,5.07,.12);
   for(const s of [-1,1])beam([x,5.22,-6.17],[x+s*.87,6.21,-6.17],.035,brass);
 }
 for(const y of [.69,2.69,5.21])box(y===.69?oak:wood,0,y,-6.14,7.78,y===.69?.17:.106,.29);
 for(const z of [7.19,-6.05]){
   for(const y of [.14,6.77,7.22])box(wood,0,y,z,14.73,.26,.35);
   box(brass,0,6.68,z,14.8,.05,.42);
 }
 // Cases with individually bound spines, brass bands and shaded recesses.
 const books=[0x164b56,0xb14d32,0x386476,0x952f32,0xc38742,0x754231,0x39715f,0x46263d,0x213b57,0xd3a35d];
 function shelf(cx,cz,angle,w,rows){
   const co=Math.cos(angle),si=Math.sin(angle);
   const piece=(c,x,y,z,a,b,d)=>box(c,cx+co*x+si*z,y,cz-si*x+co*z,a,b,d,0,angle);
   piece(0x231923,0,rows*.38+.2,-.26,w,rows*.76+.4,.15);
   for(const s of [-1,1]){
    piece(wood,s*(w/2-.052),rows*.38+.19,.04,.134,rows*.76+.42,.75);
    piece(brass,s*(w/2-.054),rows*.38+.2,.425,.026,rows*.76+.35,.035);
   }
   for(let j=0;j<=rows;j++){
     const y=.25+j*.76;
     piece(oak,0,y,.008,w,.105,.78);piece(wood,0,y-.044,.39,w,.083,.04);
     if(j===rows)break;
     for(let x=-w/2+.16;x<w/2-.29;){
       const a=.105+rand()*.123,b=.38+rand()*.25,z=.13+rand()*.052;
       piece(books[Math.floor(rand()*books.length)],x+a*.5,y+.055+b*.5,z,a,b,.34);
       if(rand()>.18)piece(brass,x+a*.5,y+.12+b*.48,z+.177,a*.68,.035,.016);
       if(!low&&rand()>.5)piece(cream,x+a*.5,y+.038+b*.85,z+.174,a*.76,.018,.016);
       x+=a+.012;
     }
   }
   piece(walnut,0,.1,0,w+.12,.2,.78);
   piece(wood,0,.38+rows*.76,0,w+.17,.17,.88);
   piece(brass,0,.31+rows*.76,.438,w+.16,.046,.042);
 }
 shelf(-5.56,-5.84,0,3.16,7);
 for(const s of [-1,1]){
   for(const z of [-3.93,.14])shelf(s*7.13,z,-s*Math.PI/2,3.43,6);
   shelf(s*4.49,6.92,Math.PI,3.95,7);
   for(const z of [-3.94,.13,4.18]){
     const x=s*6.58;
     box(teal,s*7.14,6.02,z,.21,1.44,2.77);
     for(let j=-3;j<4;j++)box(brass,s*6.94,6,z+j*.45,.11,1.21,.048);
     for(const y of [5.4,6.62])box(brass,s*6.95,y,z,.14,.075,3.12);
     if(z>3){
       for(const dz of [-1.31,1.31])box(oak,s*6.45,.73,z+dz,1.24,.56,.17);
       box(wood,s*6.45,.31,z,1.16,.6,2.65);box(0x317473,s*6.36,.63,z,1.08,.22,2.52);
       box(teal,s*6.81,1.13,z,.24,.97,2.57);
       for(const dz of [-.86,.87])box(dz>0?0xd78c32:0xbb5534,s*6.44,1.08,z+dz,.39,.69,.75,.1,0,s*.3);
     }
   }
 }
 // Double doors, lanterns, and a gallery clock on the landward wall.
 box(walnut,0,2.12,7.25,3.8,4.37,.35);
 for(const s of [-1,1]){
   box(wood,s*.84,2.03,7,1.6,4.06,.25);
   for(const y of [.88,2.88]){
     box(oak,s*.84,y,6.85,1.27,y<1?1.19:1.83,.12);
     box(0x59413a,s*.84,y,6.77,1.08,y<1?.99:1.63,.1);
   }
   ball(brass,s*.21,1.68,6.7,.11,.11,.1);
 }
 cyl(brass,0,5.56,7,.99,.19,Math.PI/2);cyl(cream,0,5.56,6.88,.86,.12,Math.PI/2);
 for(let i=0;i<12;i++)box(ink,.72*Math.sin(i*tau/12),5.56+.72*Math.cos(i*tau/12),6.8,.049,.13,.02,0,0,-i*tau/12);
 beam([0,5.56,6.76],[.28,5.91,6.76],.041,ink);beam([0,5.56,6.76],[-.58,5.76,6.76],.032,ink);
 function lamp(x,y,z){
   cyl(walnut,x,y+.5,z,.025,1.23);solid("cone",brass,x,y+.12,z,.35,.33,.35);
   cyl(0xffdf8a,x,y-.25,z,.225,.46,0,0,0,null,true);cyl(brass,x,y-.53,z,.273,.1);
   for(let i=0;i<4;i++)cyl(wood,x+.19*Math.cos(.7+i*tau/4),y-.25,z+.19*Math.sin(.7+i*tau/4),.023,.55);
   shine(x,y-.26,z,2.36,.58);
 }
 for(const s of [-1,1]){
   for(const z of [-3.63,1.71,5.95]){
    const x=s*5.42;cyl(brass,x,6.32,z,.023,2.58);lamp(x,4.82,z);
   }
   for(const z of [-1.74]){
     const x=s*6.13;
     solid("pot",0xb6633c,x,.49,z,.49,.96,.49);
     cyl(brass,x,.88,z,.52,.08);cyl(walnut,x,.99,z,.46,.08);
     for(let i=0;i<15;i++){
       const a=i*2.4,h=.63+rand()*.87;
       const leaf=[x+.65*Math.cos(a),.7+h,z+.69*Math.sin(a)];
       beam([x,.8,z],leaf,.025,0x3e7143);
       solid("diamond",i%2?0x56924b:0x2b7050,...leaf,.23,h*.48,.17,.44*Math.sin(a),0,-.64*Math.cos(a));
     }
   }
 }

 // Map and open notebook.
 box(walnut,5.51,2.72,-6.06,3.51,2.57,.19);
 box(brass,5.51,2.72,-5.94,3.36,2.42,.09);
 panel(chart(),5.51,2.72,-5.88,3.22,2.26);
 for(const x of [3.9,7.1])for(const y of [1.6,3.84])ball(bright,x,y,-5.81,.094,.094,.08);
 function table(x,z,w,d){
   for(const a of [-1,1])for(const b of [-1,1]){
     const X=x+a*(w/2-.17),Z=z+b*(d/2-.16);
     cyl(wood,X,.47,Z,.096,.88);cyl(brass,X,.22,Z,.114,.12);cyl(walnut,X,.08,Z,.14,.15);
   }
   box(walnut,x,.83,z,w-.16,.27,d-.12);box(oak,x,.99,z,w,.13,d);
   box(brass,x,.942,z,w+.015,.023,d+.015);
 }
 table(-2.5,-.4,2.86,1.49);
 box(0x226a62,-2.5,1.06,-.36,1.69,.017,1.22);
 const paper=pages();
 for(const s of [-1,1]){
   const x=-2.5+s*.325;
   box(0x982f24,x,1.11,-.21,.71,.05,.86,0,0,.1*s);box(cream,x,1.157,-.21,.64,.065,.82,0,0,.1*s);
   const leaf=panel(paper,x,1.197,-.21,.64,.82);leaf.rotation.set(-Math.PI/2,0,.1*s,"ZXY");
 }
 box(0xc13334,-2.5,1.179,.178,.043,.018,.45);
 for(let i=0;i<3;i++)box([teal,0xa84625,brass][i],-3.51,1.145+.152*i,-.63,.52,.142,.76,0,i*.13);
 cyl(ink,-1.49,1.2,-.39,.16,.28);cyl(brass,-1.49,1.363,-.39,.113,.063);
 beam([-1.49,1.36,-.39],[-1.25,1.99,-.31],.02,brass);
 ball(cream,-1.3,1.91,-.33,.066,.242,.032,0,0,-.4);
 // A lacquered orrery with a slowly turning globe and two eccentric paths.
 const X=1.79,Z=-3.64;
 for(const [r,y,h,c] of [[1.25,.11,.22,walnut],[1.16,.24,.1,brass],[1.02,.37,.18,wood],[.9,.49,.08,bright],[.46,.69,.43,wood],[.53,.91,.08,brass]])cyl(c,X,y,Z,r,h);
 const globe=new T.Mesh(new T.SphereGeometry(.91,32,18),new T.MeshLambertMaterial({map:chart(true)}));
 globe.position.set(X,2.03,Z);globe.rotation.z=-.34;scene.add(globe);
 for(const [r,rx,rz,c] of [[1.12,0,-.42,brass],[1.23,1.4,.22,bright],[1.33,1.88,-.18,brass],[1.05,.5,1.02,bright]])solid("ring",c,X,2.03,Z,r,r,r,rx,0,rz);
 beam([X-.43,.88,Z],[X+.46,3.25,Z],.055,brass);
 ball(bright,X+.46,3.25,Z,.13,.13,.13);
 const orbit=group(scene,X,2.03,Z);orbit.rotation.x=-.29;
 ball(0xffbb53,1.31,0,0,.13,.13,.13,0,0,0,orbit,true);
 // Record player, brass horn made from a curved lathed profile.
 table(4.13,.32,1.42,1.34);
 box(wood,4.13,1.27,.32,1.21,.39,1.03);box(brass,4.13,1.46,.32,1.26,.07,1.06);
 for(let i=0;i<6;i++)box(walnut,3.83+i*.119,1.27,.847,.053,.19,.025);
 cyl(ink,4.05,1.51,.45,.41,.043);cyl(0xd57438,4.05,1.543,.45,.13,.023);
 beam([4.52,1.53,.11],[4.29,1.56,.62],.026,cream);
 const horn=group(scene,4.52,1.63,.02);horn.rotation.set(.94,0,.61);
 const profile=[[.085,0],[.095,.24],[.14,.43],[.24,.6],[.39,.78],[.62,.93],[.71,.95],[.72,1],[.64,.996],[.36,.82],[.21,.63],[.12,.47],[.05,.31],[0,.28]];
 const bell=new T.Mesh(new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),20),new T.MeshLambertMaterial({color:0xedac46,side:T.DoubleSide,flatShading:true}));
 horn.add(bell);solid("ring",bright,0,.992,0,.71,.71,.71,Math.PI/2,0,0,horn);
 for(let j=0;j<8;j++){
  const t=j*tau/8;
  const rib=group(horn);rib.rotation.y=t;
  solid("rod",0xffdf81,.465,.82,0,.012,.59,.012,0,0,-.96,rib);
 }
 // Assemble one static instance buffer per shape.
 for(const {kind,flat,data} of batches.values()){
  const instances=new T.InstancedMesh(shapes[kind],flat?unlit:lit,data.length);
  data.forEach(([col,x,y,z,w,h,d,rx,ry,rz],i)=>{
    tmp.position.set(x,y,z);tmp.rotation.set(rx,ry,rz);tmp.scale.set(w,h,d);tmp.updateMatrix();
    instances.setMatrixAt(i,tmp.matrix);
    instances.setColorAt(i,tint.set(col).multiplyScalar(flat?1:.84+.12*Math.cos(x*.58+z*.21)+Math.min(1,y/4)*.08));
  });
  scene.add(instances);
 }
 batches.clear();
 const dustData=new Float32Array((low?45:133)*3);
 for(let i=0;i<dustData.length;i+=3){dustData[i]=rand()*13-6.5;dustData[i+1]=rand()*5.8;dustData[i+2]=rand()*11-5.5;}
 const particles=new T.BufferGeometry();particles.setAttribute("position",new T.BufferAttribute(dustData,3));
 const dust=new T.Points(particles,new T.PointsMaterial({color:0xffecaa,map:texture,transparent:true,opacity:.84,depthWrite:false,size:.059,blending:T.AdditiveBlending}));scene.add(dust);

 // The island courier. Feet swing opposite the arms, head and bag follow torso.
 const actor=group(scene),body=group(actor,0,.68,0);
 actor.scale.setScalar(.84);
 const coat=0x116678,leather=0x703627,boot=0x392534,skin=0xf6ad77,yellow=0xffad2b;
 const arms=[],legs=[];
 const part=(g,k,c,x,y,z,w,h,d,rz=0,rx=0)=>solid(k,c,x,y,z,w,h,d,rx,0,rz,g);
 const ell=(g,...a)=>part(g,"ball",...a);
 for(const s of [-1,1]){
   const leg=group(actor,s*.144,.665,0);legs.push(leg);
   ell(leg,ink,0,-.192,0,.118,.255,.123);
   part(leg,"rod",leather,0,-.45,0,.112,.291,.113);
   part(leg,"rod",brass,0,-.34,0,.124,.063,.123);
   ell(leg,boot,0,-.55,-.05,.129,.115,.183);
   const arm=group(body,s*.268,.433,0);arms.push(arm);
   ell(arm,coat,s*.07,-.18,0,.119,.255,.132,s*.23);
   part(arm,"rod",yellow,s*.113,-.329,0,.106,.075,.108,s*.19);
   ell(arm,skin,s*.125,-.428,0,.092,.111,.096);
 }
 part(body,"pot",coat,0,.204,0,.336,.533,.238,0,Math.PI);
 ell(body,coat,0,.371,0,.32,.181,.22);
 ell(body,yellow,0,.025,0,.323,.08,.227);
 ell(body,skin,0,.802,-.046,.321,.343,.31);
 ell(body,boot,0,.874,.068,.35,.361,.323);
 for(const s of [-1,1]){
   ell(body,boot,s*.259,.875,-.164,.112,.205,.116);
   ell(body,ink,s*.137,.799,-.33,.031,.053,.023);
   ell(body,0xff845c,s*.197,.716,-.288,.055,.023,.018);
   ell(body,boot,s*.221,.686,.188,.13,.111,.126);
 }
 ell(body,0xff9f25,0,.535,0,.349,.104,.282);
 part(body,"disc",0xe88c28,0,1.031,0,.468,.062,.427);
 ell(body,yellow,0,1.083,0,.345,.219,.336);
 part(body,"disc",teal,0,1.09,0,.349,.088,.338);
 part(body,"diamond",cream,.242,1.243,.212,.057,.16,.039,-.55);
 for(const s of [-1,1])part(body,"box",leather,s*.172,.34,.179,.075,.36,.099);
 part(body,"box",leather,0,.18,.261,.444,.443,.211);
 part(body,"box",0xb56032,0,.283,.376,.459,.194,.041);
 part(body,"box",brass,0,.196,.402,.103,.106,.035);
 const scarf=group(body,-.183,.54,.206);
 part(scarf,"box",0xf9742c,-.065,-.189,.081,.126,.442,.037,-.28,-.39);
 const shadow=new T.Mesh(new T.PlaneGeometry(1.46,1.16),new T.MeshBasicMaterial({map:texture,color:0x120e23,opacity:.87,transparent:true,depthWrite:false}));
 shadow.rotation.x=-Math.PI/2;shadow.position.y=.014;actor.add(shadow);
 const destination=new T.Mesh(new T.RingGeometry(.225,.258,36),new T.MeshBasicMaterial({color:0xffeb99,side:T.DoubleSide}));
 destination.rotation.x=-Math.PI/2;scene.add(destination);destination.visible=false;
 return {actor,destination,animate(time,phase,stride,quiet){
   if(!quiet){
    orbit.rotation.y=time*.38;globe.rotation.y=time*.12;
    dust.position.y=.21*Math.sin(time*.64);dust.position.x=.31*Math.sin(time*.31);
   }
   const swing=stride*Math.sin(phase);
   for(let i=0;i<2;i++){
    const side=i?1:-1;
    arms[i].rotation.x=-side*swing*.63;
    legs[i].rotation.x=side*swing*.78;
    legs[i].position.y=.666+.046*Math.max(0,Math.cos(phase)*side)*stride;
   }
   body.position.y=.68+(quiet?0:Math.sin(time*2.1)*.009)+stride*.038*Math.abs(Math.sin(phase));
   body.rotation.z=.058*swing;body.rotation.x=-.091*stride;scarf.rotation.x=-.5*stride-(quiet?0:.08*Math.sin(time*3));
 }};
}

export function disposeScene(scene){
 const resources=new Set();
 scene.traverse(o=>{
   if(o.geometry)resources.add(o.geometry);
   if(o.material){
     resources.add(o.material);
     if(o.material.map)resources.add(o.material.map);
   }
   if(o.isInstancedMesh)resources.add(o);
 });
 for(const resource of resources)resource.dispose();
 scene.clear();
}
