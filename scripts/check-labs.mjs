import assert from "node:assert/strict";
import { PRINCIPLES } from "../web/js/principles-data.js";
import {directory,tracks} from "../web/js/paths.js";
import {elements} from "../web/js/elements.js";
import {lessonFor} from "../web/js/experiments.js";
import {buildLesson} from "../web/js/lesson-model.js";
import {extraScenes} from "../web/js/lab-models.js";
import {mountCase} from "../web/js/cases.js";
const order=directory.flatMap(([,ids])=>ids);
assert.equal(new Set(order).size,order.length);
assert.deepEqual(order.sort(),PRINCIPLES.map(p=>p.id).sort());
for(const [,id] of Object.values(tracks))assert.ok(order.includes(id));
assert.equal(Object.keys(elements).length,20);
for (const {protons,counts} of Object.values(elements))assert.equal(protons,counts.reduce((a,b)=>a+b));
let lessons=0;
for(const p of PRINCIPLES){
  const host={addEventListener(){}};
  mountCase(host,p.id,"#","#");
  assert.ok(host.innerHTML.includes("data-pick"));
  const check=(lesson,model)=>{
    for(const part of lesson.parts){
      assert.ok(model.anchors[part.id],p.id+" / "+part.id);
      model.focus?.(part.id);
    }
    for(const variant of lesson.variants)model.setVariant(variant.id);
    model.update?.(2.1,.033);model.group.updateMatrixWorld();
    model.group.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite),p.id));
  };
  if(extraScenes[p.id])check(p,extraScenes[p.id]({reduced:false}));
  for(const [i,c] of p.concepts.entries()){
    assert.ok(c.check.q && c.check.a);
    const lesson=lessonFor(p,i);
    assert.equal(lesson.parts.length,4);
    assert.equal(c.term,lesson.title);
    check(lesson,buildLesson(lesson));
    lessons++;
  }
}
console.log(PRINCIPLES.length+" topic mappings and exercises, "+lessons+" interactive diagrams, 20 atoms OK");
