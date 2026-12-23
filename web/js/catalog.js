import {SPACES,ALL_SPACES,getSpace} from "./spaces.js";
import {islands} from "./islands.js?v=181";
import {PRINCIPLES,PRINCIPLES_BY_ID} from "./principles-data.js?v=233";
import {tracks} from "./paths.js?v=233";
import {href} from "./journey.js";

export const labels={
 kaoyan408:["计算机 408","四科综合 · 考点练习"],"kaoyan-math":["高等数学","极限、导数与积分"],
 "kaoyan-english":["英语词汇","考研、四级、六级"],"kaoyan-politics":["考研政治","年代与知识点辨析"],
 "kaoyan-discrete":["离散数学","集合、命题与图论"],
 "plants-vs-zombies":["植物大战僵尸","阳光分配与防线"],minecraft:["我的世界","红石与方块电路"],
 wzry:["王者荣耀","分路、视野与团战"],lol:["英雄联盟","兵线与资源选择"],genshin:["原神","元素反应与配队"],
 wuthering:["鸣潮","声骸与角色轮换"],delta:["三角洲行动","撤离路线与时间"],
 java:["Java 编程","对象、内存与调试"],computer:["电脑入门","硬件与故障排查"]
};
export const groups=[["all","全部"],["school","基础学科"],["kaoyan","备考"],["general","计算机"],["game","游戏"]];
const clubRows=islands.map(([name,title,mark,,pattern,intro],i)=>({
  name,title,mark,id:"lab-"+i,detail:title+" · "+intro,cat:"school",url:href("space",{id:"lab-"+i})
}));
function spaceRow(p){
  const [name,detail]=labels[p.id]||[p.name,"英语词汇"];
  return {id:p.id,name,mark:p.glyph,title:p.name,detail,cat:p.category,url:p.href||href("space",{id:p.id})};
}
export const spaces=[...clubRows,...SPACES.map(spaceRow)];
export const labs=PRINCIPLES.map(p=>({name:p.name,title:p.title,mark:p.mark,id:p.id,total:p.concepts.length,detail:p.lead,url:href("principles",{id:p.id,from:"library"})}));
export const indexRows=[
 ...spaces.map(s=>({...s,kind:"空间"})),
 ...ALL_SPACES.filter(p=>!SPACES.some(s=>s.id===p.id)).map(p=>({...spaceRow(p),kind:"词汇"})),
 ...Object.entries(tracks).map(([key,[name]])=>({name,title:"408 分科练习",kind:"题库",url:href("study",{subject:key})})),
 ...labs.map(p=>({...p,kind:"实验"})),
 ...PRINCIPLES.flatMap(p=>p.concepts.map((c,i)=>({name:c.term,title:p.name+" · "+c.level,detail:c.en,kind:"图解",url:href("principles",{id:p.id,lesson:i+1,from:"library"})})))
];
export function match(rows,text){
 const q=text.trim().toLowerCase().replace(/\s/g,"");
 return rows.filter(s=>[s.name,s.title,s.detail,s.id,s.mark].join("").replace(/\s/g,"").toLowerCase().includes(q))
  .sort((a,b)=>Number(b.name.toLowerCase().startsWith(q))-Number(a.name.toLowerCase().startsWith(q)));
}
export function describe(row){
 if(row.name==="study"&&Object.hasOwn(tracks,row.subject))return {name:tracks[row.subject][0],title:"考点练习",url:href("study",{subject:row.subject})};
 if(row.name==="space"){
   const p=getSpace(row.id);
   return spaces.find(s=>s.id===row.id)||(p&&p.id===row.id?spaceRow(p):null);
 }
 if(row.name==="principles"&&Object.hasOwn(PRINCIPLES_BY_ID,row.id)){
   const p=PRINCIPLES_BY_ID[row.id],lesson=p.concepts[Number(row.lesson)-1];
   return {name:lesson?.term||p.title,title:p.name+" · 3D",url:href("principles",{id:p.id,lesson:lesson?row.lesson:null,from:"library"})};
 }
}
export function readLocal(key,fallback={}){
 try{return JSON.parse(localStorage.getItem(key))??fallback;}catch{return fallback;}
}
export function localProgress(s){
 if(s.id.startsWith("lab-")){
   const rounds=[0,1,2].reduce((total,i)=>total+Number(readLocal("lab17:"+s.id.slice(4)+":"+i,0)),0);
   return rounds?"已练 "+rounds+" 轮":"";
 }
 const state=readLocal("dsh408.space."+s.id);
 return state.solved?"已练 "+state.solved+" 题":"";
}
export function markAnswer(id,index,correct){
 const key="isles181:miss:"+id;
 const saved=new Set(readLocal(key,[]));
 if(correct)saved.delete(index);else saved.add(index);
 try{localStorage.setItem(key,JSON.stringify([...saved]));}catch{}
}
export function missed(id){
 const list=readLocal("isles181:miss:"+id,[]);
 return Array.isArray(list)?list.filter(n=>Number.isInteger(n)&&n>=0):[];
}
