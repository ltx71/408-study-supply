import * as T from "../vendor/three.module.min.js";

// A moving camera crosses a wave field, circling the light as it comes into view.
export function voyage(canvas,end){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:"low-power"});
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(44,1,.1,220);
 scene.fog=new T.FogExp2(0xffecd1,.012);
 const sky=new T.Mesh(new T.SphereGeometry(170,40,20),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,
  vertexShader:"varying vec3 d; void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
  fragmentShader:`varying vec3 d;
   void main(){vec3 n=normalize(d);
   float s=distance(n,normalize(vec3(-.33,.23,-1.)));
   vec3 c=mix(vec3(1.,.78,.52),vec3(.06,.41,.81),smoothstep(0.,.65,n.y));
   c+=vec3(1.,.75,.44)*(.45*exp(-s*6.)+1.-smoothstep(.053,.056,s));
   gl_FragColor=vec4(c,1.);
   #include <colorspace_fragment>
   }`
 }));
 scene.add(sky);
 const light=new T.DirectionalLight(0xffead1,3);light.position.set(-8,9,3);
 scene.add(light,new T.HemisphereLight(0xe2f7ff,0x999695,1.45));
 const clock={value:0};
 const ocean=new T.Mesh(new T.PlaneGeometry(175,158,225,180),new T.ShaderMaterial({
  uniforms:{t:clock},side:T.DoubleSide,
  vertexShader:`uniform float t;varying vec3 p;
   void main(){p=position;float a=p.x*.72+p.y*.91;
   p.z=.17*sin(a-t*1.9)+.09*sin(.5*p.x-p.y*1.16+t*1.55)+.048*sin(2.6*p.y+t*2.);
   gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
  fragmentShader:`uniform float t;varying vec3 p;
   void main(){vec3 n=normalize(cross(dFdx(p),dFdy(p)));
   vec3 eye=normalize(cameraPosition-vec3(p.x,p.z,-p.y));vec3 normal=vec3(n.x,n.z,-n.y);
   float gleam=pow(max(0.,dot(reflect(-eye,normal),normalize(vec3(-.33,.24,-1.)))),65.);
   vec3 c=mix(vec3(.009,.18,.27),vec3(.028,.51,.59),clamp(.55+p.z*1.4+n.y*.8,0.,1.));
   c=mix(c,vec3(.99,.77,.55),pow(1.-abs(eye.y),6.));
   gl_FragColor=vec4(c+vec3(1.,.9,.6)*gleam*1.8,1.);
   #include <colorspace_fragment>
   }`
 }));
 ocean.rotation.x=-Math.PI/2;scene.add(ocean);
 function part(root,geometry,color,x,y,z){
   const obj=new T.Mesh(geometry,new T.MeshStandardMaterial({color,flatShading:true,roughness:.85}));
   obj.position.set(x,y,z);root.add(obj);return obj;
 }
 const island=new T.Group();scene.add(island);island.position.set(0,0,-4);
 const rock=new T.DodecahedronGeometry(1,0);
 for(let i=0;i<34;i++){
   const a=i*2.4,r=Math.sqrt(i)*.98;
   const x=Math.cos(a)*r,z=Math.sin(a)*r;
   const h=3.3-r*.42+.33*Math.sin(7*i);
   const stone=part(island,rock,[0x596572,0x6d7580,0x988676][i%3],x,0,z);
   stone.scale.set(2.5,h,2.3);stone.rotation.y=a;
   if(r<5)part(island,rock,i%2?0x80a858:0x9cbb60,x,h*.8,z).scale.set(2,.56,1.8);
 }
 for(let i=0;i<9;i++){
   const m=part(scene,rock,0x579398,-50+13*i,-4,-49-11*Math.sin(i));m.scale.set(13,7+i%4,14);
 }
 for(let i=0;i<21;i++){
   const a=i*2.4,r=2.5+.7*Math.cos(i);
   if(Math.sin(a)>.45)continue;
   part(island,new T.ConeGeometry(.5,1.8+(i%3)*.4,7),i%2?0x25675d:0x457955,r*Math.cos(a),3,r*Math.sin(a));
 }
 const cylinder=(a,b,h,y,c)=>part(island,new T.CylinderGeometry(a,b,h,32),c,0,y,0);
 cylinder(1.02,1.38,4,4.3,0xfff9dd);cylinder(.86,1.02,1.65,7.12,0xdc4937);
 cylinder(.76,.86,1.2,8.54,0xfff9dd);cylinder(1.25,1.19,.24,9.23,0x243750);
 cylinder(.8,.8,1.22,9.94,0xffc955).material.emissive.setHex(0xffbb55);
 cylinder(.1,1.16,.92,10.98,0xc93c24);cylinder(.042,.055,.85,11.62,0x483535);
 for(let i=0;i<12;i++){
   const a=i*Math.PI/6;
   part(island,new T.BoxGeometry(.06,.77,.06),0x374457,1.15*Math.cos(a),9.64,1.15*Math.sin(a));
   if(i%2===0)part(island,new T.BoxGeometry(.09,1.34,.09),0x3b4051,.8*Math.cos(a),9.92,.8*Math.sin(a));
 }
 part(island,new T.TorusGeometry(1.14,.049,6,32),0x34383e,0,10.01,0).rotation.x=Math.PI/2;
 for(let i=0;i<3;i++)part(island,new T.BoxGeometry(.34,.66,.18),0x1c4557,0,4+i*2,1.25-i*.19);
 const house=part(island,new T.BoxGeometry(2.5,1.4,1.8),0xffe9bb,2.2,3.16,.2);
 part(island,new T.ConeGeometry(1.92,1,4),0xb44533,house.position.x,4.3,.2).rotation.y=Math.PI/4;
 const beam=part(island,new T.ConeGeometry(2.5,20,24,1,true),0xffdf83,0,9.95,0);
 beam.geometry.translate(0,-10,0);beam.geometry.rotateZ(Math.PI/2);
 beam.material=new T.MeshBasicMaterial({color:0xffecab,transparent:true,opacity:.13,depthWrite:false,blending:T.AdditiveBlending});
 const gulls=[];
 for(let i=0;i<6;i++){
   const g=new T.Group();scene.add(g);
   for(const side of [-1,1]){
     const shape=new T.BufferGeometry();
     shape.setAttribute("position",new T.Float32BufferAttribute([0,0,.13, .8*side,.15,-.14, .25*side,.105,-.05,0,0,.13,.25*side,.105,-.05,0,0,-.17],3));
     const wing=part(g,shape,0xfff8e6,0,0,0);wing.material.side=T.DoubleSide;
   }
   gulls.push(g);
 }
 const resize=()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(Math.min(innerWidth,1600),Math.min(innerHeight,980),false);};
 resize();window.addEventListener("resize",resize);
 const start=performance.now();let raf,last=-50;
 function frame(now){
   const t=(now-start)*.001;if(t>=6.4){end();return;}
   raf=requestAnimationFrame(frame);if(now-last<30)return;last=now;
   clock.value=t;const u=t/6.4;
   const a=-.62+1.04*u, r=35-19*(1-(1-u)**1.6)+(camera.aspect<.9?5:0);
   camera.position.set(Math.sin(a)*r,1.15+u*8.2,Math.cos(a)*r-4);
   camera.lookAt((camera.aspect>1?-3:0)*Math.sin(Math.PI*u),4+2.65*u,-4);
   sky.position.copy(camera.position);beam.rotation.y=t*1.25;
   gulls.forEach((g,i)=>{
     g.position.set(-14-i*1.9+t*5.8,5.2+i*.72+Math.sin(t*2+i)*.28,4-i*1.25);
     g.rotation.y=-1.28;g.children.forEach((wing,k)=>wing.rotation.z=(k?1:-1)*(.18+.38*Math.sin(t*4+i)));
   });
   renderer.render(scene,camera);
 }
 raf=requestAnimationFrame(frame);
 return ()=>{cancelAnimationFrame(raf);window.removeEventListener("resize",resize);scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});renderer.dispose();renderer.forceContextLoss();};
}
