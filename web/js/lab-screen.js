// Stage owns presentation. A browser without element fullscreen uses a modal viewport.
export function labScreen(stage, resize) {
  const button=stage.querySelector('[data-act="fullscreen"]');
  const parent=stage.parentNode, next=stage.nextSibling;
  const modal=document.createElement("dialog");
  modal.className="prism-page screen-dialog";
  modal.setAttribute("aria-label","3D 观察窗口");
  modal.style.setProperty("--p-accent",getComputedStyle(stage).getPropertyValue("--p-accent"));
  let disposed=false, busy=false, frame=0, saved=0;
  function fit(){
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(()=>{ if(!disposed) resize(); });
  }
  function sync(){
    if(disposed)return;
    const active=document.fullscreenElement===stage || modal.open;
    stage.classList.toggle("is-cinema",active);
    document.documentElement.classList.toggle("in-lab-screen",active);
    button.textContent=active?"⤢ 退出":"⛶ 全屏";
    button.setAttribute("aria-label",active?"退出全屏":"进入全屏");
    button.setAttribute("aria-pressed",String(active));
    if(!active && stage.parentNode===modal){
      parent.insertBefore(stage,next);
      modal.remove();
      window.scrollTo({top:saved,behavior:"instant"});
      button.focus({preventScroll:true});
    }
    fit();
  }
  function fallback(){
    if(disposed || !stage.isConnected || modal.open)return;
    saved=window.scrollY;
    document.body.append(modal);
    modal.append(stage);
    modal.showModal();
    sync();
    button.focus({preventScroll:true});
  }
  async function exit(){
    if(modal.open){modal.close();sync();}
    if(document.fullscreenElement===stage) {
      try {await document.exitFullscreen();} catch { sync(); }
    }
  }
  async function toggle(){
    if(busy || disposed)return;
    busy=true;
    try {
      if(modal.open || document.fullscreenElement===stage) await exit();
      else if(document.fullscreenEnabled && stage.requestFullscreen){
        try{await stage.requestFullscreen();sync();}catch{fallback();}
      }else fallback();
    }finally {busy=false;}
  }
  function escape(e){if(e.key==="Escape" && (modal.open || document.fullscreenElement===stage)){e.preventDefault();exit();}}
  modal.addEventListener("close",sync);
  document.addEventListener("fullscreenchange",sync);
  document.addEventListener("keydown",escape);
  window.visualViewport?.addEventListener("resize",fit);
  return {toggle,exit,destroy(){
    disposed=true;
    document.removeEventListener("fullscreenchange",sync);
    document.removeEventListener("keydown",escape);
    window.visualViewport?.removeEventListener("resize",fit);
    modal.removeEventListener("close",sync);
    exit();modal.remove();
    document.documentElement.classList.remove("in-lab-screen");
    cancelAnimationFrame(frame);
  }};
}
