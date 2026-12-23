import assert from "node:assert/strict";
import {statSync} from "node:fs";
import * as T from "../web/vendor/three.module.min.js";
import {outfits,wardrobeState} from "../web/js/outfits.js";
import {dress} from "../web/js/avatar.js";
import {ambientClip,loops,nextIndex} from "../web/js/sound-stage.js";
const ids=new Set(outfits.map(o=>o.id));
assert.equal(ids.size,6);
const root=new T.Group();
for(const {id} of outfits){
 assert.ok(statSync("web/img/closet-"+id+".png").size>1000,id);
 for(const low of [true,false]){
   const rig=dress(root,id,low);
   for(let j=0;j<4;j++){
     rig.animate(j,j*2.4,j%2,false,j===2);
     root.updateMatrixWorld();
     let batches=0;
     root.traverse(n=>{
       assert.ok(n.matrixWorld.elements.every(Number.isFinite));
       if(n.isInstancedMesh){
         batches++;assert.ok(n.instanceMatrix.array.every(Number.isFinite));
       }
     });
     assert.ok(batches>0&&batches<=27,id+" "+batches);
   }
   rig.dispose();assert.equal(root.children.length,0);
 }
}
const data=new Map();
globalThis.localStorage={getItem:key=>data.get(key),setItem:(key,v)=>data.set(key,v)};
globalThis.document={documentElement:{dataset:{palette:"6"}}};
const prefs=wardrobeState("a");
assert.equal(prefs.current(),"ram");
prefs.save("fox");assert.equal(wardrobeState("a").current(),"fox");
assert.equal(wardrobeState("b").current(),"ram");
document.documentElement.dataset.palette="0";
assert.equal(prefs.current(),"fox");prefs.save("auto");assert.equal(prefs.current(),"courier");
for(const mode of Object.keys(loops)){
 assert.equal(nextIndex(0,0,mode),-1);
 assert.equal(nextIndex(0,1,mode),0);
}
assert.equal(nextIndex(2,3,"list",1,true),0);
assert.equal(nextIndex(2,3,"one",1,true),2);
assert.equal(nextIndex(2,3,"once",1,true),-1);
assert.equal(nextIndex(0,3,"list",-1),2);
for(let i=0;i<50;i++)assert.notEqual(nextIndex(1,4,"shuffle"),1);
for(const id of ["night","paper","lofi","spring","tide"]){
 const buf=await ambientClip("amb-"+id).arrayBuffer(),d=new DataView(buf);
 assert.equal(d.getUint32(40,true)+44,buf.byteLength);
 assert.equal(d.getUint32(24,true),22050);
 const samples=new Int16Array(buf,44);
 let max=0;for(const x of samples)max=Math.max(max,Math.abs(x));
 assert.ok(max>2000&&max<32000);
 assert.ok(Math.abs(samples[0]-samples.at(-1))<2800);
}
console.log("6 animated outfits, per-nickname settings, 5 audio clips and 4 playback modes OK");
