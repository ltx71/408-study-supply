// Short real-time title sequence. Skip is usable even while Three.js loads.
let playing=false;
export function opening(replay=false){
  if(playing)return;
  if(!replay){
    if(location.hash && location.hash!=="#/hub")return;
    if(matchMedia("(prefers-reduced-motion: reduce)").matches||navigator.connection?.saveData)return;
    try{if(sessionStorage.getItem("coast:intro")||localStorage.getItem("coast:skip")==="1")return;}catch{return;}
  }
  playing=true;
  try{sessionStorage.setItem("coast:intro","1");}catch{}
  const el=document.createElement("dialog");
  el.className="arrival";el.setAttribute("aria-label","开场动画");
  el.innerHTML='<canvas aria-hidden="true"></canvas><div class="arrival-title"><small>ANSWER　ISLES</small><strong>答案群岛</strong><span>海边藏书阁</span></div><div class="arrival-controls"><label><input type="checkbox">以后直接进入</label><button type="button">跳过 ›</button></div><i></i>';
  document.body.append(el);
  const box=el.querySelector("input");
  try{box.checked=localStorage.getItem("coast:skip")==="1";}catch{}
  box.onchange=()=>{try{localStorage.setItem("coast:skip",box.checked?"1":"0");}catch{}};
  let disposed=false,dispose,timer;
  function end(){
    if(disposed)return;
    disposed=true;playing=false;clearTimeout(timer);
    el.close();el.remove();dispose?.();
    window.removeEventListener("hashchange",end);
  }
  el.querySelector("button").onclick=end;el.oncancel=end;
  window.addEventListener("hashchange",end);
  el.showModal();el.querySelector("button").focus();
  timer=setTimeout(end,7700);
  import("./voyage.js").then(({voyage})=>{
    if(disposed)return;
    dispose=voyage(el.querySelector("canvas"),end);
    el.classList.add("rolling");
  }).catch(()=>{if(!disposed){el.classList.add("still");clearTimeout(timer);timer=setTimeout(end,2700);}});
}
