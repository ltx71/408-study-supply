import {calculations,mountNumbers} from "../practice-numbers.js?v=233";
import {ALL_SPACES} from "../spaces.js";
import {islands} from "../islands.js?v=181";
import {LAB_PRINCIPLE,SPACE_PRINCIPLE} from "../principles-data.js?v=233";
import {tracks} from "../paths.js?v=233";
import {PRINCIPLES,PRINCIPLES_BY_ID} from "../principles-data.js?v=233";
import {directory} from "../paths.js?v=233";
import {lessonFor} from "../experiments.js?v=233";
import {reading} from "../coursebook.js?v=233";
import {stepFigure} from "../step-figure.js?v=233";
import {href} from "../journey.js";

const esc=s=>String(s??"").replace(/[&<>"]/g,k=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"})[k]);
const all=directory.flatMap(([,ids])=>ids.flatMap(id=>{
 const p=PRINCIPLES_BY_ID[id];
 return p.concepts.map((c,i)=>({p,c,i,key:id+"."+(i+1)}));
}));
const exercises=[];
function addExercise(id,key,term,q,options,answer,explain){
 const p=PRINCIPLES_BY_ID[id];
 exercises.push({key,p,c:{term,definition:explain,intuition:q,level:"配套题",check:{q,options,a:options[answer]}}});
}
for(const space of ALL_SPACES)space.questions?.forEach(({topic,q,options,answer,explain},i)=>{
 addExercise(SPACE_PRINCIPLE[space.id],"space."+space.id+"."+i,(topic||space.name)+" · "+(i+1),q,options,answer,explain);
});
islands.forEach(([name,,,,,,bank],j)=>bank.forEach(([q,a,explain],i)=>{
 const others=Array.from(new Set(bank.map(r=>r[1]))).filter(x=>x!==a);
 addExercise(LAB_PRINCIPLE[j],"island."+j+"."+i,name+"快问 · "+(i+1),q,[a,...others.slice(0,3)],0,explain);
}));
const shuffled=list=>{const a=[...list];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};

export function book(view,ctx){
 const q=ctx.route.query,storage="isles:book:1:"+ctx.state.user.nickname;
 let subject=Object.hasOwn(PRINCIPLES_BY_ID,q.book)?q.book:"all", keyword=q.q||"",filter=["上新","基础","进阶","推导","计算","配套题","复习","掌握"].includes(q.level)?q.level:"全部";
 let selected=q.focus, score={}, session=null, visible=[];
 try{const state=JSON.parse(localStorage.getItem(storage));if(state&&typeof state==="object"&&!Array.isArray(state))score=state;}catch{}
 const root=document.createElement("section");
 root.className="hall knowledge";
 root.innerHTML=`<header class="hall-top"><div><a href="#/library">← 实验室</a><h1>知识库</h1><p>${PRINCIPLES.length} 个专题 · ${all.length} 个知识点 · ${exercises.length} 道空间配套题</p></div>
 <button class="book-start" type="button">随堂练习</button></header>
 <div class="book-tools"><select aria-label="选择专题"><option value="all">全部专题</option>${directory.map(([title,ids])=>`<optgroup label="${title}">${ids.map(id=>`<option value="${id}">${esc(PRINCIPLES_BY_ID[id].name)}</option>`).join("")}</optgroup>`).join("")}</select>
 <input type="search" placeholder="搜索概念、公式、例题" aria-label="搜索知识库" maxlength="80"></div>
 <nav class="shelf-tabs">${["全部","上新","基础","进阶","推导","计算","配套题","复习","掌握"].map((x,i)=>`<button data-level="${x}">${["全部","上新","基础","进阶","推导","计算","配套题","待复习","已答对"][i]}</button>`).join("")}</nav>
 <details class="exam-fold" hidden><summary></summary><div></div></details>
 <div class="book-layout"><aside><p aria-live="polite"></p><div class="book-list"></div></aside><article class="book-paper"></article></div>`;
 view.replaceChildren(root);
 const get=s=>root.querySelector(s),paper=get(".book-paper"),list=get(".book-list"),input=get("input"),select=get("select"),start=get(".book-start");
 select.value=subject;input.value=keyword;
 const route=()=>href("library",{book:subject,level:filter==="全部"?"":filter,q:keyword,focus:selected});
 const sync=()=>ctx.replaceRoute(route());
 const exam=get(".exam-fold");
 let topics=ctx.state.meta?.subjects?.flatMap(s=>s.topics)||[];
 function exams(){
   const ids=Object.entries(tracks).filter(([,t])=>subject==="all"||subject===t[1]).map(([code])=>code);
   const found=topics.filter(t=>ids.includes(t.subject)&&[t.title,...t.mustKnow].join("").toLowerCase().includes(keyword.toLowerCase()));
   exam.hidden=!found.length;
   exam.querySelector("summary").textContent="考点精讲 · "+found.length+" 章，进入分章练习";
   exam.querySelector("div").innerHTML=found.map(t=>`<details><summary>${esc(t.title)}</summary><ul>${t.mustKnow.map(x=>`<li>${esc(x)}</li>`).join("")}</ul>
    <a href="${esc(href("quiz",{subject:t.subject,topic:t.id,count:4,mode:"random",back:route()}))}">练本章 4 题 →</a></details>`).join("");
 }
 if(!topics.length)ctx.api.meta().then(meta=>{if(root.isConnected){topics=meta.subjects.flatMap(s=>s.topics);exams();}}).catch(()=>{});
 function index(){
   const query=keyword.trim().toLowerCase();
   visible=(filter==="配套题"?exercises:["复习","掌握"].includes(filter)||query?[...all,...exercises]:all).filter(({p,c,key})=>(subject==="all"||subject===p.id)&&(filter==="全部"||filter===c.level||filter==="上新"&&c.from!=null||filter==="计算"&&Object.hasOwn(calculations,c.term)||score[key]===filter)&&[p.name,c.term,c.en,c.definition,c.intuition,c.formula,c.check.q,c.reason].join(" ").toLowerCase().includes(query));
   if(!visible.some(t=>t.key===selected))selected=visible[0]?.key;
   get("aside p").textContent=visible.length+" 条 · 已答对 "+visible.filter(t=>score[t.key]==="掌握").length;
   list.innerHTML=visible.map(({key,c,p})=>`<button data-entry="${key}" aria-pressed="${key===selected}"><small>${esc(p.name)} · ${c.level} ${score[key]==="掌握"?"✓":score[key]==="复习"?"· 待复习":""}</small><b>${esc(c.term)}</b></button>`).join("");
   root.querySelectorAll("[data-level]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.level===filter));
   const on=list.querySelector('[aria-pressed="true"]');
   if(on){list.scrollTop=on.offsetTop-30;list.scrollLeft=on.offsetLeft-10;}
   exams();
   start.disabled=!visible.length;
   start.textContent=visible.length?"练 "+Math.min(5,visible.length)+" 道题":"暂无练习";
 }
 function show(){
   const item=visible.find(t=>t.key===selected);
   if(!item){paper.innerHTML=`<h2>这里暂时没有条目</h2><p>可以换个关键词，或者看看其他专题。</p><button data-clear>查看全部</button>`;return;}
   if(item.c.level==="配套题"){
     const k=visible.indexOf(item);
     paper.innerHTML=`<div class="book-meta">${esc(item.p.name)} · ${esc(item.c.term)}</div><h2>${esc(item.c.check.q)}</h2>
      <p>先独立作答，再对照解析。选错的题会加入待复习。</p><footer>
      <button data-page="-1" ${k===0?"disabled":""}>← 上一题</button><button data-single>单题练习</button>
      <button data-page="1" ${k===visible.length-1?"disabled":""}>下一题 →</button></footer>`;
     return;
   }
   const {c,p,i}=item, model=lessonFor(p,i),ref=c.term==="双耳定位"?["双耳信息 · NCBI","https://www.ncbi.nlm.nih.gov/books/NBK10820/"]:reading[p.id],k=visible.indexOf(item);
   const next=c.more||[],related=c.from!=null?[c.from]:next;
   const links=related.map(j=>`<a class="book-related" href="${esc(href("library",{book:p.id,focus:p.id+"."+(j+1)}))}">${c.from!=null?"回顾基础":"接着学"} · ${esc(p.concepts[j].term)} →</a>`).join("");
   const extra=c.steps?"":`<p>${esc(model.lead)}</p>`;
   paper.innerHTML=`<div class="book-meta">${esc(p.name)}　/　${c.level}　·　${i+1} / ${p.concepts.length}</div>
    <h2>${esc(c.term)}</h2><p>${esc(c.definition)}</p>
    ${stepFigure(model)}<h3>跟着例子想一遍</h3><p>${esc(c.intuition)}</p>${extra}
    ${c.steps?"":`<div class="book-rule">${esc(c.formula||c.hook)}</div>`}
    <div class="book-actions"><a href="${esc(href("principles",{id:p.id,lesson:i+1,back:route()}))}">打开 3D 推演 ↗</a>
    ${ref?`<a href="${ref[1]}" target="_blank" rel="noopener">${ref[0]} ↗</a>`:""}</div>
    ${next.length?`<div class="book-caution"><b>延伸例题 · ${esc(p.concepts[next[0]].term)}</b><p>${esc(p.concepts[next[0]].intuition)}</p><p>${esc(p.concepts[next[0]].reason)}</p></div>`:""}
    <section class="solve"></section>
    <details><summary>试一试　${esc(c.check.q)}</summary><p>${esc(c.check.a)}</p>${c.reason?`<p>${esc(c.reason)}</p>`:""}</details><div class="book-relations">${links}</div>
    <footer><button data-page="-1" ${k===0?"disabled":""}>← 上一条</button><button data-single>单题练习</button><button data-page="1" ${k===visible.length-1?"disabled":""}>下一条 →</button></footer>`;
   mountNumbers(paper.querySelector(".solve"),c.term,{key:item.key,nickname:ctx.state.user.nickname,retry:q.focus===item.key?q.retry:null});
 }
 function refresh(){session=null;index();show();sync();}
 function quiz(){
   const {tasks,k,right}=session;
   if(k===tasks.length){
     paper.innerHTML=`<h2>答对 ${right} / ${k}</h2><p>${right===k?"这组全对了。试试下一个知识点。":"再想一想刚才犹豫的地方。答错的题已收入待复习。"}</p><button data-leave>回到知识库</button> ${right<k?'<button data-retry>只练错题</button>':""}`;return;
   }
   const {p,c,i}=tasks[k], test=c.check, model=test.options?null:lessonFor(p,i);
   const ask=test.other||test.options?test.q:"这组观察步骤对应哪个概念？",options=test.options?[test.a,...test.options.filter(x=>x!==test.a)]:test.other?[test.a,test.other]:[c.term,...shuffled(p.concepts.filter(a=>a!==c)).slice(0,2).map(a=>a.term)];
   session.options=shuffled(options);session.answer=options[0];session.answered=false;
   paper.innerHTML=`<div class="book-meta">第 ${k+1} / ${tasks.length} 题 · ${esc(p.name)}</div><h2>${esc(ask)}</h2>${test.options?"":test.other?`<p>${esc(c.steps?.join(" → ")||c.intuition)}</p>`:stepFigure(model)}
    <div class="book-choices">${session.options.map((v,j)=>`<button data-answer="${j}">${"ABCD"[j]}　${esc(v)}</button>`).join("")}</div><div role="status"></div><button data-leave>结束练习</button>`;
 }
 function go(){paper.scrollIntoView({block:"start",behavior:"instant"});}
 root.addEventListener("click",e=>{
  const b=e.target.closest("button");if(!b)return;
  const d=b.dataset;
  if(d.level){filter=d.level;refresh();}
  else if("clear" in d){select.value=subject="all";input.value=keyword="";filter="全部";refresh();}
  else if(d.entry||d.page){selected=d.entry||visible[visible.findIndex(t=>t.key===selected)+Number(d.page)]?.key;refresh();go();}
  else if(b===start||"single" in d||"retry" in d){
   const tasks="retry" in d?session.tasks.filter(t=>score[t.key]==="复习"):"single" in d?visible.filter(t=>t.key===selected):shuffled(visible).slice(0,5);
   if(!tasks.length)return;
   session={tasks,k:0,right:0};quiz();go();
  }else if(d.answer!=null&&session&&!session.answered){
   const {key,c}=session.tasks[session.k],ok=session.options[Number(d.answer)]===session.answer;
   session.answered=true;session.right+=+ok;score[key]=ok?"掌握":"复习";
   try{localStorage.setItem(storage,JSON.stringify(score));}catch{}
   for(const choice of paper.querySelectorAll("[data-answer]")){
     choice.disabled=true;
     if(session.options[+choice.dataset.answer]===session.answer)choice.className="correct";
     else if(choice===b)choice.className="incorrect";
   }
   paper.querySelector("[role=status]").innerHTML=`<h3>${ok?"答对了":"再看一下"} · ${esc(session.answer)}</h3><p>${esc(c.definition)}</p>${c.reason?`<p>${esc(c.reason)}</p>`:""}<p>${esc(c.check.q)}　${esc(c.check.a)}</p><button data-continue>${session.k+1<session.tasks.length?"下一题":"看结果"}</button>`;
  }else if("continue" in d&&session){session.k++;quiz();go();}
  else if("leave" in d)refresh();
 });
 select.onchange=()=>{subject=select.value;refresh();};
 input.oninput=()=>{keyword=input.value;refresh();};
 index();show();
 if(q.retry&&q.focus===selected&&get(".numbers"))get(".numbers").scrollIntoView({block:"center"});
 if(q.quiz==="1"&&visible.some(t=>t.key===q.focus)){sync();get("[data-single]")?.click();}
 return {title:"知识库"};
}
