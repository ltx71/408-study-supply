import {outfits,outfitFor,wardrobeState} from "./outfits.js?v=233";
import {h,toast} from "./ui.js?v=20261214a";

export function mountWardrobe(root,title,nickname,getWalk){
 const prefs=wardrobeState(nickname),src=id=>"/img/closet-"+id+".png";
 const thumb=h("img",{alt:"",draggable:"false"});
 const trigger=h("button",{type:"button",class:"wardrobe-button","aria-haspopup":"dialog","aria-label":"打开角色衣橱"},thumb,h("span",{text:"衣橱"}));
 title.prepend(trigger);
 const dialog=h("dialog",{class:"wardrobe","aria-label":"角色衣橱"});
 root.append(dialog);
 dialog.innerHTML=`<div class="closet-grid">
 <section class="closet-stage">
 <div class="closet-stamp"></div><div class="closet-orbit"></div><div class="closet-platform"></div>
 <img class="closet-static" alt=""><div class="try-on"></div>
 <div class="closet-motion" hidden>
  <button data-pose="idle" aria-pressed="true">站立</button><button data-pose="walk">小跑</button><button data-pose="wave">招手</button><button data-turn>转身 ↻</button>
 </div></section>
 <section class="closet-card"><header><div><small>海边藏书阁　/　衣橱</small><h2></h2></div><button class="closet-x" aria-label="关闭衣橱">×</button></header>
 <p class="closet-story"></p><div class="closet-rack"></div>
 <footer><label><input type="checkbox"> 跟随主题</label><button class="wear"></button></footer>
 <p class="closet-hint"></p></section></div>`;
 const find=q=>dialog.querySelector(q),rack=find(".closet-rack"),auto=find("input"),wear=find(".wear"),hint=find(".closet-hint");
 let selected=null,stage=null,serial=0,disposed=false;
 for(const o of outfits){
   const b=h("button",{type:"button","data-wear":o.id,style:{"--swatch":o.light},onClick:()=>{auto.checked=false;choose(o.id);}},
    h("img",{src:src(o.id),alt:"",loading:"lazy",draggable:"false"}),h("span",{text:o.name}));
   rack.append(b);
 }
 function choose(id){
   selected=outfitFor(id);
   dialog.style.setProperty("--sky",selected.sky);dialog.style.setProperty("--tint",selected.light);
   find("h2").textContent=selected.name;find(".closet-story").textContent=selected.line;
   find(".closet-static").src=src(id);find(".closet-stamp").textContent=selected.tag;
   for(const b of rack.children){
     b.setAttribute("aria-pressed",String(b.dataset.wear===id));
     b.classList.toggle("equipped",b.dataset.wear===prefs.current());
   }
   if(stage)stage.set(id);
   const same=(auto.checked?"auto":id)===prefs.choice;
   wear.textContent=same?"穿着这套":auto.checked?"跟随主题":"穿上这套";
   wear.disabled=same;
   hint.textContent=auto.checked?"切换到羊年主题会自动穿上瑞羊迎春。":stage?"左右拖动转身。穿搭只记在本机的当前昵称下。":"穿搭保存在本机。进入 3D 藏书阁就能看到。";
 }
 function update(explicit=false){
   const id=prefs.current();thumb.src=src(id);
   trigger.title="角色衣橱 · "+outfitFor(id).name;
   if(root.dataset.outfit!==id||explicit)getWalk()?.suit(id,explicit);
   root.dataset.outfit=id;
 }
 function close(){
   serial++;stage?.destroy();stage=null;
   find(".try-on").replaceChildren();find(".closet-static").hidden=false;find(".closet-motion").hidden=true;
 }
 trigger.onclick=async()=>{
   getWalk()?.release();auto.checked=prefs.choice==="auto";
   choose(prefs.current());dialog.showModal();
   const request=++serial;
   if(!window.WebGL2RenderingContext)return;
   try{
     const {fitting}=await import("./fitting.js?v=233");
     if(disposed||!dialog.open||request!==serial)return;
     const canvas=h("canvas",{tabindex:0,"aria-label":"试穿预览，左右拖动或用方向键旋转角色"});
     find(".try-on").append(canvas);
     canvas.addEventListener("webglcontextlost",()=>{if(serial===request)close();},{once:true});
     stage=fitting(canvas,selected.id);
     find(".closet-static").hidden=true;find(".closet-motion").hidden=false;
     pose("idle");if(!auto.checked)hint.textContent="左右拖动转身。穿搭只记在本机的当前昵称下。";
   }catch{close();}
 };
 function pose(next){
   stage?.pose(next);
   for(const b of dialog.querySelectorAll("[data-pose]"))b.setAttribute("aria-pressed",String(b.dataset.pose===next));
 }
 for(const b of dialog.querySelectorAll("[data-pose]"))b.onclick=()=>pose(b.dataset.pose);
 find("[data-turn]").onclick=()=>stage?.flip();
 auto.onchange=()=>choose(auto.checked?prefs.follow():selected.id);
 wear.onclick=()=>{
   const stored=prefs.save(auto.checked?"auto":selected.id);
   update(true);dialog.close();
   toast((stored?"已穿上":"本次穿上")+" · "+selected.name+(getWalk()?"":"，进入 3D 后可见"),"success");
 };
 find(".closet-x").onclick=()=>dialog.close();
 dialog.onclose=close;
 dialog.onclick=e=>{if(e.target===dialog)dialog.close();};
 const observer=new MutationObserver(()=>{if(prefs.choice==="auto")update();});
 observer.observe(document.documentElement,{attributes:true,attributeFilter:["data-palette"]});
 update();
 return {current:prefs.current,dispose(){disposed=true;observer.disconnect();close();dialog.remove();}};
}
