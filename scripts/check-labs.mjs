import {calculations} from "../web/js/practice-numbers.js";
import {stepFigure} from "../web/js/step-figure.js";
import {symbols} from "../web/js/microscope.js";
import {ALL_SPACES} from "../web/js/spaces.js";
import {islands} from "../web/js/islands.js";
import {readFileSync} from "node:fs";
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
assert.equal(symbols.length,118);
assert.equal(new Set(symbols).size,118);
assert.equal(ALL_SPACES.flatMap(p=>p.questions||[]).length+islands.flatMap(p=>p[6]).length,264);
const bank=JSON.parse(readFileSync("data/bank/ds.json","utf8")).topics[0].questions[1];
assert.equal(bank.options[bank.answer],"Θ(log₂n)");
let lessons=0;
const computations={
 "双耳定位":[.75,"右耳先到 529 μs"],"回声测距":[.6,"68.00 m"],"拍频":[.375,"拍频 3 Hz"],
 "声强与距离":[1,"6.25%"],"距离与方向线索":[.25,"左耳先到 529 μs"],
 "并联电阻":[.5,"1.00 A + 3Ω 支路 2.00 A = 3.00 A"],"串联电路":[.5,"1.00 A"],
 "正午太阳高度":[.5,"正午高度 60.0°"],"气温垂直递减率":[.5,"11.00 ℃"],"酸碱与 pH":[.5,"pH = 7"],
 "反常积分的收敛性":[1,"0.9000"],"反正弦型积分":[.6,"0.5236"],"反正切型积分":[1,"0.3927"],
 "中值定理":[.5,"平行"],"泰勒近似与余项":[.5,"误差 0.0000"],"奇偶性与积分":[1,"−0.2500"],
 "变上限积分求导":[0,"0.000"],"活化能与催化":[1,"100%"],"全概率公式":[.625,"86.0%"],"贝叶斯公式":[.5,"52.94%"],
 "抽屉原理":[.63,"4 个"],"二叉树第 i 层上界":[1,"15 个"],"最小生成树":[1,"总权值 3"],
 "动能定理":[.75,"50.0%"],"热力学第一定律":[.5,"180.0 J"],"带宽时延积":[.49,"200000 bit"],
 "渗透作用":[.52,"净流向右"],
 "折射定律":[.375,"19.47°"],"平抛运动":[1,"20.00 m"],"定积分与面积":[0,"0.6250"],
 "导数与切线":[1,"极限斜率 2"],"功与夹角":[.5,"0.00 J"],"电功率":[1,"24.00 W"],
 "物质的量浓度":[.25,"0.500 mol/L"],"二叉树的遍历":[1,"4 → 8 → 12"],
 "原子与离子":[1,"10 电子"],"技能范围交集":[1,"无交集"],"握手定理":[1,"度数和 8"]
};
let computed=0;
for(const p of PRINCIPLES){
  assert.equal(p.concepts.filter(c=>c.from!=null).length,4,p.id);
  p.concepts.forEach((c,i)=>{
    if(c.from!=null){
      assert.ok(c.from>=0&&c.from<p.concepts.length-4&&p.concepts[c.from].more.includes(i),c.term);
      assert.ok(c.reason&&c.steps.every(step=>step.length>0),c.term);
    }
  });
  const host={addEventListener(){}};
  mountCase(host,p.id,"#","#");
  assert.ok(host.innerHTML.includes("data-pick"));
  const check=(lesson,model)=>{
    for(const part of lesson.parts){
      assert.ok(model.anchors[part.id],p.id+" / "+part.id);
      model.focus?.(part.id);
    }
    for(const variant of lesson.variants)model.setVariant(variant.id);
    for(const x of [0,.23,.5,.99,1]){
      model.setProgress?.(x);
      model.update?.(2.1,.033);model.group.updateMatrixWorld();
      if(model.readout)assert.doesNotMatch(model.readout(x),/undefined|NaN|Infinity/);
    }
    const test=computations[lesson.title];
    if(test){
      model.setProgress(test[0]);assert.ok(model.readout(test[0]).includes(test[1]),lesson.title);computed++;
    }
    model.group.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite),p.id));
  };
  if(extraScenes[p.id])check(p,extraScenes[p.id]({reduced:false}));
  for(const [i,c] of p.concepts.entries()){
    assert.ok(c.definition && c.intuition && c.check.q && c.check.a);
    if(c.steps){assert.equal(c.steps.length,4);assert.ok(c.check.other&&c.check.other!==c.check.a,c.term);}
    assert.equal(p.concepts.filter(t=>t.term===c.term).length,1);
    const lesson=lessonFor(p,i);
    assert.equal(lesson.parts.length,4);
    assert.equal(c.term,lesson.title);
    assert.equal((stepFigure(lesson).match(/<li>/g)||[]).length,4);
    check(lesson,buildLesson(lesson));
    lessons++;
  }
}
assert.equal(computed,Object.keys(computations).length);
assert.equal(lessons,422);
assert.equal(Object.keys(calculations).length,60);
for(const [name,generate] of Object.entries(calculations)){
  assert.ok(PRINCIPLES.some(p=>p.concepts.some(c=>c.term===name)),name);
  const variants=new Set();
  for(let n=2;n<=10;n++){
    const [q,answer,why]=generate(n);
    assert.ok(q&&why&&Number.isFinite(answer),name);
    variants.add(q);
  }
  assert.equal(variants.size,9);
}
console.log(PRINCIPLES.length+" topic mappings and exercises, "+lessons+" interactive diagrams, 20 atoms, "+computed+" known cases OK");
