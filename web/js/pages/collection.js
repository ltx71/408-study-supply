import {numberErrors} from "../practice-numbers.js?v=232";
import {h,icon} from "../ui.js?v=20261214a";
import {readLocal,spaces,groups,labs,match,indexRows,missed,localProgress,labels} from "../catalog.js?v=232";
import {directory} from "../paths.js?v=232";
import {href} from "../journey.js";
import {illustration,stamp} from "../art.js";
import {ALL_SPACES} from "../spaces.js";
import {islands} from "../islands.js?v=181";
import {getPoster} from "../posters.js";

function tile(item,kind,back){
 const lab=kind==="lab";
 const url=lab?href("principles",{id:item.id,from:"library",back}):href(item.id==="kaoyan408"?"signin":"space",{id:item.id==="kaoyan408"?null:item.id,back});
 const poster=!lab&&getPoster(item.id);
 return h("a",{href:url,class:lab?"shelf-card":"isle-card","data-category":item.cat||"lab",style:{"--tint":item.tone}},
   h("div",{class:"isle-symbol",style:poster?{"background-image":'url("'+poster+'")'}:{}},poster?null:h("span",{text:item.mark})),
   h("div",{class:"tile-copy"},h("b",{text:lab?item.title:item.name}),
    h("small",{text:lab?item.name:(localProgress(item)||item.detail)})),
   icon("arrow-right"));
}
function heading(title,sub){
 return h("header",{class:"hall-top"},h("div",null,h("h1",{text:title}),h("p",{text:sub})));
}
function catalog(view,ctx,lab){
 const {query,name}=ctx.route;
 const root=h("div",{class:"hall "+(lab?"library":"catalog")});
 const categories=lab?[["all","全部"],...directory.map(([name],i)=>["g"+i,name])]:groups;
 let cat=categories.some(([k])=>k===query.cat)?query.cat:"all";
 const tabs=h("nav",{class:"shelf-tabs","aria-label":lab?"实验分类":"空间分类"});
 const count=h("p",{class:"shelf-count","aria-live":"polite"});
 const host=h("div",{class:"shelf-content"});
 const input=h("input",{type:"search",value:query.q||"",placeholder:lab?"搜实验名或概念":"搜学科、空间或游戏","aria-label":"搜索"});
 const head=heading(lab?"原理实验室":"学习空间",lab?"转动模型，顺着标注看原理。选一个概念，可以直接打开它的图解。":"选一门课做几道题，也可以换个小游戏。");
 head.append(h("label",{class:"hall-search"},icon("search"),input));
 root.append(head,tabs,count,host);
 if(lab){
   const feature=h("div",{class:"featured-labs"});
   [["chemistry","钠和钾哪里像？","对比电子排布"],["crystal","一个晶胞有几个原子？","转动晶胞数一数"],["chip","处理器里有什么？","拆开封装看热流"]].forEach(([id,q,cta])=>{
     feature.append(h("a",{class:"glass-press",href:href("principles",{id,from:"library"})},
        h("b",{text:q}),h("small",{text:cta+" →"}),h("i",{html:illustration(id)})));
   });
   root.insertBefore(h("a",{class:"book-entry",href:"#/library?book=all"},h("b",{text:"知识库"}),h("span",{text:"按专题读讲义 · 随堂练习 →"})),tabs);
   root.insertBefore(feature,tabs);
 }
 const activeUrl=()=>href(name,{cat:cat==="all"?"":cat,q:input.value.trim()});
 function paint(update){
   if(update)ctx.replaceRoute(activeUrl());
   const q=input.value.trim();let total=0;
   if(lab)root.querySelector(".featured-labs").hidden=!!q||cat!=="all";
   const list=lab?labs:spaces;
   host.replaceChildren();
   tabs.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.key===cat)));
   for(const [i,[key,label]] of categories.slice(1).entries()){
     if(cat!=="all"&&cat!==key)continue;
     const items=match(list.filter(p=>lab?directory[i][1].includes(p.id):p.cat===key),q);
     if(!items.length)continue;
     total+=items.length;
     host.append(h("section",null,h("h2",null,h("i",{html:stamp(key)}),label),
        h("div",{class:"shelf-grid"},items.map(item=>tile(item,lab?"lab":"space",activeUrl())))));
   }
   if(lab&&q){
     const concepts=match(indexRows.filter(p=>p.kind==="图解"),q).filter(p=>cat==="all"||directory[Number(cat.slice(1))][1].includes(new URLSearchParams(p.url.split("?")[1]).get("id")));
     if(concepts.length)host.prepend(h("section",null,h("h2",{text:"相关概念"}),h("div",{class:"shelf-grid"},concepts.map(p=>h("a",{class:"shelf-card",href:p.url+"&back="+encodeURIComponent(activeUrl())},h("div",{class:"tile-copy"},h("b",{text:p.name}),h("small",{text:p.title})),icon("arrow-right"))))));
     total+=concepts.length;
   }
   count.textContent=q?"找到 "+total+" 项":"";
   if(!total)host.append(h("section",{class:"hall-empty"},h("h2",{text:"这里没找到匹配的内容"}),h("button",{class:"btn",type:"button",onClick:()=>{input.value="";cat="all";paint(true);input.focus();},text:"清除筛选"})));
 }
 categories.forEach(([key,title])=>tabs.append(h("button",{type:"button",class:"glass-press",text:title,dataset:{key},onClick:()=>{cat=key;paint(true);}})));
 input.addEventListener("input",()=>paint(true));
 view.replaceChildren(root);paint(false);
 return {title:lab?"实验室":"学习空间"};
}

export async function render(view,ctx){
 const route=ctx.route.name;
 if(route==="library"&&ctx.route.query.book)return (await import("./knowledge.js?v=232")).book(view,ctx);
 if(route==="spaces"||route==="library")return catalog(view,ctx,route==="library");
 const review=route==="review", title=review?"错题本":"学习记录";
 const profile=await ctx.refreshProfile()||ctx.state.profile;
 const root=h("div",{class:"hall journals"},heading(title,review?"点一道题再试一次。答对后，它会从本机待练列表里移除。":"每个空间的练习和实验都可以从这里接着看。"));
 const cards=h("div",{class:"shelf-grid"});
 const local=[];
 const answers=readLocal("isles:book:1:"+ctx.state.user.nickname,{})||{};
 const calc=numberErrors(ctx.state.user.nickname).read();
 if(review&&calc.length)local.push(row("计算错题",calc.length+" 道，按上次的条件重算",href("library",{book:"all",level:"计算",focus:calc[0].key,retry:calc[0].n}),"↻"));
 const nBook=Object.values(answers).filter(s=>s===(review?"复习":"掌握")).length;
 if(nBook)local.push(row("知识库",nBook+(review?" 道待复习":" 道已答对"),href("library",{book:"all",level:review?"复习":"掌握"}),"↻"));
 function row(name,detail,url,mark){
   return h("a",{href:url,class:"shelf-card"},h("span",{class:"journal-count",text:mark}),h("div",{class:"tile-copy"},h("b",{text:name}),h("small",{text:detail})),icon("arrow-right"));
 }
 const server=review?profile?.wrong?.unmastered:profile?.stats?.answered;
 const serverRow=row("计算机 408",review?"查看错因、笔记和已掌握的题":"查看四科进度和学习报告",review?"#/wrong":"#/profile",server??"—");
 const rows=[...ALL_SPACES.filter(s=>s.questions?.length),...islands.map(([name,title,,,,,bank],i)=>({id:"lab-"+i,name,questions:bank}))];
 for(const s of rows){
   const name=labels[s.id]?.[0]||s.name, club=s.id.startsWith("lab-");
   if(review){
     for(const i of missed(s.id)){
       const question=s.questions[i];if(!question)continue;
       local.push(row(name,club?question[0]:question.q,href("space",{id:s.id,retry:i,back:"#/review"}),"↻"));
     }
   }else{
     const detail=localProgress(s);
     if(detail)local.push(row(name,detail,href("space",{id:s.id,back:"#/progress"}),"›"));
   }
 }
 if(!review)for(const p of labs){
   const n=readLocal("isles17:prism:"+p.id,[]).length,ok=readLocal("isles18:case:"+p.id,0);
   if(n||ok)local.push(row(p.name,"读过 "+n+" / "+p.total+" 个概念"+(ok?" · 情境题已通过":""),href("principles",{id:p.id,back:"#/progress"}),"3D"));
 }
 root.append(h("h2",{text:"这台设备"}),cards);
 cards.append(...local);
 if(!local.length)cards.append(h("a",{class:"shelf-card",href:"#/spaces"},h("span",{text:review?"还没有待重练的题，去选个空间吧。":"还没有练习记录，去学习空间看看。"}),icon("arrow-right")));
 root.append(h("h2",{text:"当前昵称 · 服务器记录"}),h("div",{class:"shelf-grid"},serverRow));
 if(!review)root.append(h("div",{class:"record-actions"},h("a",{class:"btn",href:"#/profile",text:"个人档案"}),h("button",{class:"btn",type:"button",text:"切换昵称",onClick:ctx.logout})));
 view.replaceChildren(root);
 return {title};
}
