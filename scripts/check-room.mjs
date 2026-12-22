import assert from "node:assert/strict";
import {allowed,bounds,clear,closest,distance,start,stations,step,walkPath} from "../web/js/room-plan.js";

const origins=[[start.x,start.z],...stations.map(s=>s.stop)];
for(let x=bounds[0];x<=bounds[1];x+=.71){
 for(let z=bounds[2];z<=bounds[3];z+=.63){
   if(allowed([x,z]))origins.push([x,z]);
 }
}
assert.equal(new Set(stations.map(s=>s.id)).size,5);
assert.equal(closest(start),null);
for(const s of stations){
 assert.equal(closest({x:s.stop[0],z:s.stop[1]}),s);
 for(const a of origins){
   const path=walkPath(a,s.stop);
   assert.deepEqual(path.at(-1),s.stop,"Unreachable station "+s.id+" from "+a);
   let prev=a;
   for(const dest of path){
     assert.ok(allowed(dest)&&clear(prev,dest),"Furniture collision "+s.id);
     prev=dest;
   }
 }
}
for(let i=0;i<160;i++){
 const p={...start};
 const dx=Math.sin(i*.41)*.18,dz=Math.cos(i*.41)*.18;
 for(let j=0;j<95;j++){
   const a=[p.x,p.z];step(p,dx,dz);
   assert.ok(allowed([p.x,p.z]) && distance(a,[p.x,p.z])<=.18001);
 }
}
assert.ok(walkPath(origins[0],stations[0].stop).length>1,"Bookshelf route should go around the desk");
assert.deepEqual(walkPath(origins[0],[-2.5,-.4]),[]);
console.log(origins.length*stations.length+" room routes and 15200 collision steps OK");
