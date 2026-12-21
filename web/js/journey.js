// Shared route handling for the shell, catalogue, filters and return links.
export const sections=[
  ["hub","首页","M3 10 12 3l9 7v10H15v-6H9v6H3Z"],
  ["spaces","学习空间","M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14"],
  ["library","实验室","M12 2 3 7v10l9 5 9-5V7ZM3 7l9 5 9-5m-9 5v10M8 5l9 5"],
  ["review","错题本","M5 3h14v18H5zM3 8h4m-4 8h4m3-8h6m-6 5h4"],
  ["progress","学习记录","M3 20h18M6 16V9m6 7V4m6 12v-6"]
];
export function navKey(name){
  return ({space:"spaces",signin:"spaces",study:"spaces",quiz:"spaces",wrong:"review",principles:"library",admin:"progress",profile:"progress"})[name]||name;
}
export function href(name,params={}){
  const qs=new URLSearchParams();
  for(const [k,v] of Object.entries(params)) if(v!=null&&v!=="") qs.set(k,v);
  return "#/"+name+(qs.size?"?"+qs:"");
}
// Only allow known app views. Never turn a user-supplied return value into an external link.
export function safeBack(raw,fallback="#/hub"){
  if(typeof raw!=="string" || raw.length>1500 || !/^#\/(hub|spaces|space|study|wrong|review|progress|profile|library|signin|principles)(\?|$)/.test(raw))return fallback;
  const [path,q]=raw.slice(2).split("?");
  const values=Object.fromEntries(new URLSearchParams(q));delete values.back;
  return href(path,values);
}
export function remember(route,user){
  if(!user||!["study","space","principles"].includes(route.name))return;
  const {subject,id,lesson}=route.query;
  if(route.name==="study"&&!subject)return;
  const key="isles181:recent:"+user.nickname;
  try{
    const row={name:route.name,subject,id,lesson};
    const rows=recent(user).filter(x=>x.name!==row.name||x.id!==row.id||x.subject!==row.subject);
    localStorage.setItem(key,JSON.stringify([row,...rows].slice(0,3)));
  }catch{}
}
export function recent(user){
  try{
    const rows=JSON.parse(localStorage.getItem("isles181:recent:"+user.nickname));
    return Array.isArray(rows)?rows.filter(x=>x&&["study","space","principles"].includes(x.name)):[];
  }catch{return [];}
}
export function bindGlass(){
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  const surfaces=".path-grid article,.glass-press,.isle-card,.shelf-card,.option,.space-option,.btn,.topic-card,.mainnav-link,.tabbar-link,.guide-steps button,.prism-controls button,.prism-part,.lesson-nav a,.space-tab,.filter-pill";
  const enabled=()=>!reduced.matches && !document.body.classList.contains("fx-lite");
  let frame=0, node=null;
  document.addEventListener("pointermove",e=>{
    if(!enabled()||e.pointerType!=="mouse"||frame)return;
    frame=requestAnimationFrame(()=>{
      frame=0;
      const target=e.target.closest?.(surfaces);
      if(node!==target){node?.classList.remove("has-glint");node=target;node?.classList.add("has-glint");}
      if(!node)return;
      const rect=node.getBoundingClientRect();
      node.style.setProperty("--shine-x",(e.clientX-rect.left)+"px");
      node.style.setProperty("--shine-y",(e.clientY-rect.top)+"px");
    });
  },{passive:true});
  document.addEventListener("pointerdown",e=>{
    const target=e.target.closest?.(surfaces);
    if(!enabled()||!target||target.disabled||e.button!==0||!target.animate)return;
    target.animate([{scale:"1"},{scale:".963",offset:.23},{scale:"1.015",offset:.7},{scale:"1"}],
      {duration:340,easing:"cubic-bezier(.22,.75,.24,1)"});
  },{passive:true});
}
