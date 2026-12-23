import {mountWardrobe} from "../wardrobe.js?v=233";
import {stations} from "../room-plan.js";
import {h,icon,playTone} from "../ui.js?v=20261214a";
import {describe,match,indexRows,spaces,labs} from "../catalog.js?v=233";
import {recent,href} from "../journey.js";
import {opening} from "../opening.js";

const locations=[[13,41],[66,36],[41,77],[88,32],[81,67]];
const prompts=stations.map((s,i)=>[s.object,s.label,s.hint,...locations[i],s.id]);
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
  const help=h("div",{class:"room-help",text:"左右滑动看看，点标签就能进入"});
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
  // Keep the original illustration available without needing WebGL.
  const button=(cls,label,fn,extra={})=>h("button",{class:cls,type:"button",text:label,onClick:fn,...extra});
  const stage=h("div",{class:"walk-stage",hidden:true});
  const action=button("walk-action","",null,{hidden:true,"aria-live":"polite"});
  action.append(h("i",{text:"E"}),h("span",null,h("b"),h("small")),icon("arrow-right"));
  const notice=button("walk-stop","",null,{hidden:true});
  const knob=h("i");
  const stick=h("div",{class:"walk-stick","aria-label":"左手拖动摇杆行走",role:"group"},knob);
  const viewButton=button("walk-view","第一人称");
  const resetButton=button("walk-reset","回到入口",null,{title:"回到藏书阁入口 (R)"});
  const markers=stations.map(s=>button("walk-mark walk-"+s.id,s.label,null,{"aria-label":"走向"+s.object+"，"+s.label,title:"走到"+s.object+"前",hidden:true}));
  // Hints follow actual actions. Turning and walking can be learned in either order.
  const hintKey="isles:room-help:"+user.nickname;
  const lessons=[
    ["先走两步","按 WASD 移动，也可以点地面。","拖动左下角的摇杆，或点地面行走。"],
    ["看看四周","按住鼠标拖动，找找窗边的星球仪。","右手在空白处滑动，找找窗边的星球仪。"],
    ["想去哪儿？","点物品上方的名字，我带你过去。","点物品上方的名字，我带你过去。"]
  ];
  const learned=new Set();
  let dismissed=false;
  try{dismissed=localStorage.getItem(hintKey)==="done";}catch{}
  const hintTitle=h("b"),pcHint=h("span",{class:"walk-desktop"}),phoneHint=h("span",{class:"walk-mobile"});
  const instructions=h("aside",{class:"walk-coach","aria-label":"漫游提示"},
    h("div",{"aria-live":"polite"},hintTitle,pcHint,phoneHint),
    button("walk-dismiss","×",()=>teach("done"),{"aria-label":"收起提示，可在导览里重新开启",title:"收起提示"}));
  function teach(event){
    if(event==="done"||event==="again"){
      dismissed=event==="done";learned.clear();
      try{localStorage.setItem(hintKey,dismissed?"done":"show");}catch{}
    }else if(event){
      if(dismissed||learned.has(event))return;
      learned.add(event);
    }
    instructions.hidden=dismissed;
    if(dismissed)return;
    const n=!learned.has("walk")?0:!learned.has("look")?1:2;
    const [title,desktop,mobile]=lessons[n];
    if(hintTitle.textContent===title)return;
    hintTitle.textContent=title;pcHint.textContent=desktop;phoneHint.textContent=mobile;
    instructions.dataset.step=n+1;
  }
  teach();
  stage.append(...markers,stick,action,notice,instructions);
  const tour=h("dialog",{class:"room-tour","aria-label":"藏书阁导览"});
  const plan=h("div",{class:"walk-plan","aria-label":"房间俯视图，金色箭头是你的位置"});
  const arrow=h("i",{title:"你在这里"});
  const plot=(node,x,z)=>{
    node.style.left=50+x*5.9+"%";
    node.style.top=53+z*6.4+"%";
  };
  const lead=s=>{tour.close();walker?.guide(s);};
  for(const station of stations){
    const marker=button("walk-location",station.object,()=>lead(station),{"aria-label":"走向"+station.object});
    plot(marker,station.point[0],station.point[2]);plan.append(marker);
  }
  plan.append(arrow);
  const openTour=()=>{
    walker?.release();
    const pos=walker?.position();
    if(pos){plot(arrow,pos.x,pos.z);arrow.style.rotate=pos.yaw+"rad";}
    tour.showModal();
  };
  const guideButton=button("walk-guide","导览",openTour,{"aria-haspopup":"dialog"});
  const mode=button("walk-mode","进入 3D",()=>change(!walker,true),{title:"在自由行走和轻量点选之间切换"});
  const badge=h("div",{class:"walk-status",role:"status",hidden:true});
  const controls=h("div",{class:"walk-switches"},viewButton,resetButton,mode);
  const destinations=h("div",{class:"walk-places"});
  function enter(s){
    tour.close();teach("done");
    if(s.id==="music"){openMusic();return;}
    playTone("page");location.hash=href(s.id);
  }
  for(const s of stations){
    const go=button("walk-direct","",()=>enter(s));
    go.append(h("b",{text:s.label}),h("small",{text:s.object+"　"+s.hint}));
    destinations.append(h("div",null,go,button("walk-lead","带路",()=>lead(s),{"data-go":s.id,"aria-label":"带我去"+s.object})));
  }
  tour.append(h("header",null,h("h2",{text:"藏书阁导览"}),button("walk-close","关闭",()=>tour.close())),
    plan,h("p",{text:"金色箭头是你。点地图上的物品，我带你走过去。赶时间？点下面的名称直接进入。"}),destinations,
    h("p",{class:"walk-desktop",text:"WASD 或方向键行走和转向，拖动看四周，滚轮缩放。靠近后按 E 互动，V 切换视角，R 回到入口，Esc 停止带路。"}),
    h("p",{class:"walk-mobile",text:"左手拖动摇杆行走，右手滑动看四周。双指缩放跟随镜头。靠近后点亮起的按钮进入。"}),
    h("footer",null,button("walk-again","重看提示",()=>{tour.close();walker?.reset();teach("again");}),button("","重播开场",()=>{tour.close();opening(true);}),button("","回到入口",()=>{tour.close();walker?.reset();}),button("","轻量版",()=>{tour.close();change(false,true);})));
  root.prepend(stage);
  root.append(controls,badge,tour);
  tools.prepend(guideButton);
  let walker=null,canvas=null,closed=false,token=0,timeout=0;
  function message(label,delay=0){
    clearTimeout(timeout);badge.textContent=label;badge.hidden=!label;
    if(delay)timeout=setTimeout(()=>badge.hidden=true,delay);
  }
  function flat(){
    walker?.destroy();walker=null;canvas?.remove();canvas=null;
    stage.hidden=true;root.classList.remove("in-3d");mode.textContent="进入 3D";
    root.removeAttribute("data-near");root.removeAttribute("data-walking");
    mode.disabled=false;action.hidden=true;notice.hidden=true;markers.forEach(m=>m.hidden=true);
    knob.style.transform="";stick.classList.remove("pressed");place();
  }
  function rememberMode(is3d){
    try{localStorage.setItem("isles:hall",is3d?"3d":"flat");}catch{}
  }
  async function change(is3d,manual=false){
    const current=++token;
    if(!is3d){flat();message("");if(manual)rememberMode(false);return;}
    mode.disabled=true;mode.textContent="正在布置藏书阁…";
    function fail(){
      if(current!==token||closed)return;
      flat();message("已切到轻量版，点物品就能进入。",4400);
    }
    try{
      const intro=document.querySelector("dialog.arrival[open]");
      if(intro)await new Promise(ok=>intro.addEventListener("close",ok,{once:true}));
      if(closed||token!==current)return;
      if(!window.WebGL2RenderingContext)return fail();
      const {mountWalk}=await import("../room-walk.js?v=233");
      if(closed||token!==current)return;
      canvas=h("canvas",{class:"walk-world",tabindex:0,"aria-label":"海边藏书阁。WASD 移动，拖动转向，E 互动。也可以打开导览。"});
      if(!canvas.getContext("webgl2",{antialias:!matchMedia("(pointer:coarse)").matches&&!navigator.maxTouchPoints&&!document.body.classList.contains("fx-lite"),alpha:false}))return fail();
      stage.prepend(canvas);stage.hidden=false;root.classList.add("in-3d");
      walker=mountWalk({root,canvas,stick,knob,markers,action,notice,viewButton,resetButton,activate:enter,teach,fail,outfit:closet.current(),user:user?.nickname||""});
      mode.textContent="轻量版";mode.disabled=false;
      if(manual)rememberMode(true);
      message("");
    }catch(e){console.warn("3D 藏书阁未能启动",e);fail();}
  }
  const closet=mountWardrobe(root,title,user?.nickname||"",()=>walker);
  let prefer3d=true;
  try{prefer3d=localStorage.getItem("isles:hall")!=="flat";}catch{}
  if(prefer3d)change(true);
  return {title:"海边藏书阁",destroy(){
    closet.dispose();closed=true;token++;clearTimeout(timeout);walker?.destroy();
    ro.disconnect();document.removeEventListener("keydown",key);
  }};
}
