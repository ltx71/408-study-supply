import {h,icon,playTone} from "../ui.js?v=20261214a";
import {describe,match,indexRows,spaces,labs} from "../catalog.js";
import {recent,href} from "../journey.js";
import {opening} from "../opening.js";

const prompts=[
 ["书架","学习空间","选一门想练的课",13,41,"spaces"],
 ["星球仪","实验室","转一转模型，看看里面",66,36,"library"],
 ["笔记本","错题本","再试试上次没做对的题",41,77,"review"],
 ["航海图","学习记录","找回最近学过的内容",88,32,"progress"],
 ["留声机","音乐","打开播放器，挑一首歌",81,67,"music"]
];
function searchPanel(root,user){
  const modal=h("dialog",{class:"finder","aria-label":"查找课程和知识点"});
  const results=h("div",{class:"finder-results"});
  const field=h("input",{type:"search",placeholder:"搜学科、游戏或知识点",autocomplete:"off","aria-label":"搜索"});
  const caption=h("small",{"aria-live":"polite"});
  modal.append(h("div",{class:"finder-top"},icon("search"),field,h("button",{type:"button",onClick:()=>modal.close(),text:"关闭"})),caption,results);
  root.append(modal);
  function fill(){
    const q=field.value.trim();
    const list=q?match(indexRows,q):recent(user).map(describe).filter(Boolean);
    caption.textContent=q?(list.length?list.length+" 个结果":"没找到。试试「电场」「排序」或「红石」。"):list.length?"最近打开":"从这里开始";
    const rows=list.length||q?list:[labs[4],spaces[0],labs.find(p=>p.id==="chip")];
    results.replaceChildren(...rows.map(p=>h("a",{href:p.url,onClick:()=>modal.close()},h("b",{text:p.name}),h("small",{text:[p.kind,p.title].filter(Boolean).join(" · ")}),icon("arrow-right"))));
  }
  field.addEventListener("input",fill);
  modal.addEventListener("click",e=>{if(e.target===modal&&e.clientX<modal.getBoundingClientRect().left)modal.close();});
  modal.addEventListener("keydown",e=>{
    const links=[...results.querySelectorAll("a")],i=links.indexOf(document.activeElement);
    if(e.key==="Enter"&&e.target===field)links[0]?.click();
    if(e.key==="ArrowDown"||e.key==="ArrowUp"){
      e.preventDefault(); const next=i+(e.key==="ArrowDown"?1:-1);
      (links[next]||field).focus();
    }
  });
  return ()=>{fill();modal.showModal();field.focus();};
}

export function render(view,ctx){
  const user=ctx.state.user;
  const root=h("div",{class:"hub-page reading-room"});
  const scene=h("div",{class:"room-scene"},h("img",{src:"/img/observatory.jpg",alt:"窗外是灯塔和大海，屋里有高高的书架、星球仪、航海图、笔记本和留声机。",draggable:"false",fetchpriority:"high"}));
  const pan=h("div",{class:"room-pan",tabindex:"0","aria-label":"海边藏书阁，左右滑动探索"},scene);
  const dust=h("div",{class:"sun-specks","aria-hidden":"true"});
  for(let i=0;i<24;i++)dust.append(h("i",{style:{"--x":(13+(i*17)%68)+"%","--y":(20+(i*29)%68)+"%","--delay":(-i*.74)+"s"}}));
  scene.append(dust);
  const bar=h("nav",{class:"room-menu","aria-label":"快捷入口"});
  const finder=searchPanel(root,user);
  const openMusic=()=>document.querySelector(".music-fab")?.click();
  for(const [object,label,hint,x,y,to] of prompts){
    const action=to==="music"?{type:"button",onClick:openMusic}:{href:href(to),onClick:()=>playTone("page")};
    const tag=to==="music"?"button":"a";
    const pin=h(tag,{...action,class:"room-pin pin-"+to,title:object+" · "+hint,"aria-label":label+"，"+hint,
      style:{"--x":x+"%","--y":y+"%"}},h("i",{"aria-hidden":"true"}),h("span",null,h("b",{text:label}),h("small",{text:hint})));
    scene.append(pin);
    if(to!=="music")bar.append(h(tag,{...action,text:label}));
  }
  const last=recent(user).map(describe).find(Boolean);
  const title=h("div",{class:"room-title"},h("small",{text:"答案群岛"}),h("h1",{text:"海边藏书阁"}));
  const tools=h("div",{class:"room-tools"},
    h("button",{type:"button",class:"room-find glass-press",onClick:finder},icon("search"),h("span",{text:"搜索"})),
    last?h("a",{class:"room-continue glass-press",href:last.url,title:last.name},h("small",{text:"继续学习"}),h("b",{text:last.name}),icon("arrow-right")):null,
    h("button",{type:"button",class:"room-replay glass-press",onClick:()=>opening(true),title:"重播开场"},icon("play"),h("span",{text:"重播开场"})),
    h("button",{type:"button",class:"room-toggle glass-press",onClick:()=>{const hidden=root.classList.toggle("quiet-room");toggle.textContent=hidden?"显示入口":"隐藏标签";}},"隐藏标签"));
  const toggle=tools.lastElementChild;
  const help=h("div",{class:"room-help",text:"左右滑动，点物件上的标记"});
  const arrows=[-1,1].map((dir,i)=>h("button",{type:"button",class:"room-arrow "+(i?"right":"left"),"aria-label":i?"向右看":"向左看",onClick:()=>pan.scrollBy({left:dir*pan.clientWidth*.7,behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"})},icon(i?"arrow-right":"arrow-left")));
  root.append(pan,title,tools,bar,help,...arrows);
  view.replaceChildren(root);
  const bounds=()=>{
    const movable=pan.scrollWidth-pan.clientWidth>4;
    root.classList.toggle("room-movable",movable);
    arrows[0].hidden=!movable||pan.scrollLeft<4;
    arrows[1].hidden=!movable||pan.scrollWidth-pan.clientWidth-pan.scrollLeft<4;
  };
  const place=()=>{pan.scrollLeft=pan.scrollWidth*.535-pan.clientWidth/2;bounds();};
  place();pan.addEventListener("scroll",bounds,{passive:true});
  const ro=new ResizeObserver(place);ro.observe(pan);
  const key=e=>{if(e.key==="/"&&!document.querySelector("dialog[open]")&&!e.target.closest("input,textarea")){e.preventDefault();finder();}};
  document.addEventListener("keydown",key);
  return {title:"海边藏书阁",destroy(){ro.disconnect();document.removeEventListener("keydown",key);}};
}
