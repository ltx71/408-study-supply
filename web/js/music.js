import {SoundStage,ambientClip,spaces,loops,nextIndex} from "./sound-stage.js?v=233";
/**
 * 408 上岸岛 · 岛屿电台
 *
 * 版权边界：
 * - 内置的是 Web Audio 现场生成的氛围音乐，不含任何第三方录音；
 * - 本地音乐必须由用户自己选择（浏览器只拿到本地文件授权）；
 * - 歌单索引只保存歌名/歌手和 QQ 音乐搜索链接，不抓取、不下载受版权保护的音频；
 * - 其他平台请先导出 .m3u/.json 歌单，本页不接入账号、不绕过 DRM。
 */
import { h, icon, toast } from "./ui.js?v=20261214a";
import api from "./api.js";

const STORE_KEY = "dsh408.music.v1";
const AMBIENT = [
  {id:"amb-spring",title:"瑞羊 · 檐下铃",artist:"羊年限定 · 岛屿电台"},
  {id:"amb-tide",title:"潮汐 · 灯塔",artist:"岛屿电台"},
  { id: "amb-night", title: "夜航 · 星群", artist: "Answer Isles Studio", mood: "低音量合成器，适合夜间复盘" },
  { id: "amb-paper", title: "晨读 · 纸页", artist: "Answer Isles Studio", mood: "轻钢琴氛围，适合背诵" },
  { id: "amb-lofi", title: "慢速 · Lo-fi", artist: "Answer Isles Studio", mood: "柔和节拍，适合连续刷题" },
];

// 只做“索引”：不包含音频。点击去 QQ 音乐搜索，不绕过平台版权。
const INDEX = [
  { title: "光年之外", artist: "邓紫棋" },
  { title: "泡沫", artist: "邓紫棋" },
  { title: "来自天堂的魔鬼", artist: "邓紫棋" },
  { title: "句号", artist: "邓紫棋" },
  { title: "多远都要在一起", artist: "邓紫棋" },
  { title: "江南", artist: "林俊杰" },
  { title: "修炼爱情", artist: "林俊杰" },
  { title: "可惜没如果", artist: "林俊杰" },
  { title: "不为谁而作的歌", artist: "林俊杰" },
  { title: "曹操", artist: "林俊杰" },
  { title: "七里香", artist: "周杰伦" },
  { title: "晴天", artist: "周杰伦" },
  { title: "稻香", artist: "周杰伦" },
  { title: "夜曲", artist: "周杰伦" },
  { title: "告白气球", artist: "周杰伦" },
  { title: "孤勇者", artist: "陈奕迅" },
  { title: "起风了", artist: "买辣椒也用券" },
  { title: "向云端", artist: "小霞 / 海洋Bo" },
  { title: "晚风心里吹", artist: "阿梨粤" },
  { title: "乌梅子酱", artist: "李荣浩" },
  { title: "悬溺", artist: "葛东琪" },
  { title: "罗生门", artist: "梨冻紧 / Wiz_H张子豪" },
];

function loadPrefs() {
  try {
    return JSON.parse(localStorage.getItem(STORE_KEY) || "{}") || {};
  } catch (e) {
    return {};
  }
}

function savePrefs(prefs) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(prefs)); } catch (e) { /* ignore */ }
}

function parsePlaylist(text, filename) {
  const items = [];
  const trimmed = String(text || "").trim();
  if (!trimmed) return items;
  if (filename.toLowerCase().endsWith(".json") || trimmed.startsWith("[")) {
    try {
      const data = JSON.parse(trimmed);
      const list = Array.isArray(data) ? data : (data.tracks || []);
      for (const item of list) {
        const title = item.title || item.name || item.song || "";
        const artist = item.artist || item.singer || "";
        if (title) items.push({ title, artist, src: null, external: true });
      }
      return items;
    } catch (e) {
      return items;
    }
  }
  const lines = trimmed.split(/\r?\n/);
  let pending = "";
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) {
      if (line.startsWith("#EXTINF")) {
        const comma = line.indexOf(",");
        pending = comma >= 0 ? line.slice(comma + 1).trim() : "";
      }
      continue;
    }
    const parts = pending ? [pending] : [line.replace(/\.[a-z0-9]+$/i, "")];
    pending = "";
    for (const part of parts) {
      const bits = part.split(/\s*-\s*/);
      items.push({
        title: (bits[1] || bits[0] || "").trim() || part,
        artist: (bits[1] ? bits[0] : "").trim() || "本地/导入",
        src: null,
        external: true,
      });
    }
  }
  return items;
}

export function mountMusicWidget() {
  const host = document.getElementById("musicWidget");
  if (!host || host.dataset.mounted === "1") return;
  host.dataset.mounted = "1";
  const prefs = loadPrefs();

  const state = {
    open: false,
    mode: ["library","ambient","index"].includes(prefs.mode)?prefs.mode:"library",
    space:Object.hasOwn(spaces,prefs.space)?prefs.space:"plain",
    order:Object.hasOwn(loops,prefs.order)?prefs.order:"list",
    rate:Number.isInteger(prefs.rate)&&prefs.rate>=6&&prefs.rate<=36?prefs.rate:14,
    direction:prefs.direction===-1?-1:1,
    sleep:0,
    library: [],
    libraryLoaded: false,
    volume: Number.isFinite(prefs.volume)?Math.max(0,Math.min(1,prefs.volume)):.55,
    local: [],
    imported: [],
    index: INDEX.map((item) => ({
      ...item,
      external: true,
      search: "https://y.qq.com/n/ryqq/search?w=" + encodeURIComponent(item.title + " " + item.artist),
    })),
    ambient: AMBIENT,
    playing: false,
    current: 0,
  };

  const POS_KEY = "dsh408.music.pos.v2";
  let drag = null;
  let justDragged = false;
  const fab = h("button", {
    class: "music-fab", type: "button", "aria-label": "岛屿电台（可拖动）",
    title: "点开音乐；按住可以拖动，松手会贴到左右两边",
    onClick: (event) => {
      if (justDragged) {
        event.preventDefault();
        event.stopPropagation();
        justDragged = false;
        return;
      }
      toggleOpen();
    },
  }, icon("music"), h("span", { class: "music-fab__dot" }));
  const panel = h("section", { class: "music-panel", hidden: true });
  host.appendChild(fab);
  host.appendChild(panel);

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

  function readPos() {
    try { return JSON.parse(localStorage.getItem(POS_KEY) || "null"); } catch (e) { return null; }
  }

  function savePos(side, y) {
    try {
      localStorage.setItem(POS_KEY, JSON.stringify({
        side, yRatio: clamp(y / Math.max(1, window.innerHeight), 0, 1),
      }));
    } catch (e) { /* ignore */ }
  }

  function applySide(side) {
    fab.dataset.side = side;
    panel.classList.toggle("is-left", side === "left");
    panel.classList.toggle("is-right", side !== "left");
  }

  function placeFab(side, y, persist) {
    const rect = fab.getBoundingClientRect();
    const width = rect.width || 46;
    const height = rect.height || 46;
    const x = side === "left" ? 12 : Math.max(12, window.innerWidth - width - 12);
    const top = clamp(y, 70, Math.max(78, window.innerHeight - height - 96));
    fab.style.left = x + "px";
    fab.style.top = top + "px";
    fab.style.right = "auto";
    fab.style.bottom = "auto";
    applySide(side);
    if (persist) savePos(side, top);
    return { x, top, width, height };
  }

  function restoreFabPos() {
    const saved = readPos();
    if (!saved || !saved.side) {
      applySide("right");
      return;
    }
    const y = clamp((saved.yRatio || 0.72) * window.innerHeight, 70, window.innerHeight - 140);
    placeFab(saved.side, y, false);
  }

  fab.addEventListener("pointerdown", (event) => {
    if (event.button !== undefined && event.button !== 0) return;
    const rect = fab.getBoundingClientRect();
    drag = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      offsetX: event.clientX - rect.left,
      offsetY: event.clientY - rect.top,
      moved: false,
      width: rect.width,
      height: rect.height,
    };
    justDragged = false;
    try { fab.setPointerCapture(event.pointerId); } catch (e) { /* ignore */ }
    fab.classList.add("is-dragging");
    if (state.open) toggleOpen();
  });

  fab.addEventListener("pointermove", (event) => {
    if (!drag || event.pointerId !== drag.pointerId) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) > 6) drag.moved = true;
    if (!drag.moved) return;
    event.preventDefault();
    const x = clamp(event.clientX - drag.offsetX, 8, window.innerWidth - drag.width - 8);
    const y = clamp(event.clientY - drag.offsetY, 70, window.innerHeight - drag.height - 92);
    fab.style.left = x + "px";
    fab.style.top = y + "px";
    fab.style.right = "auto";
    fab.style.bottom = "auto";
  });

  function finishDrag(event) {
    if (!drag || (event && event.pointerId !== drag.pointerId)) return;
    const moved = drag.moved;
    drag = null;
    fab.classList.remove("is-dragging");
    if (!moved) return;
    justDragged = true;
    const rect = fab.getBoundingClientRect();
    const center = rect.left + rect.width / 2;
    const side = center < window.innerWidth / 2 ? "left" : "right";
    const y = rect.top;
    // 松手后吸附到最近的左右边缘；竖直位置自由，但不出屏。
    placeFab(side, y, true);
    // 拖动结束后浏览器可能补发 click；稍后清掉标记，避免下一次点击被吞。
    window.setTimeout(() => { justDragged = false; }, 350);
  }

  fab.addEventListener("pointerup", finishDrag);
  fab.addEventListener("pointercancel", finishDrag);
  window.addEventListener("resize", () => {
    const side = fab.dataset.side || "right";
    const rect = fab.getBoundingClientRect();
    if (fab.style.left) placeFab(side, rect.top, false);
  });
  restoreFabPos();

  function currentList() {
    if (state.mode === "library") return state.library;
    if (state.mode === "ambient") return state.ambient;
    if (state.mode === "local") return state.local;
    if (state.mode === "index") return state.index;
    return state.imported;
  }

  function currentTrack() {
    const list = currentList();
    return list[state.current] || null;
  }

  function toggleOpen() {
    state.open = !state.open;
    panel.hidden = !state.open;
    clearInterval(clock);
    if (state.open) {paint();clock=setInterval(()=>{if(deadline||state.playing&&state.space==="orbit")syncPanel();},100);}
  }

  const audio=new Audio(),sound=new SoundStage(audio),clips=new Map();
  audio.preload="metadata";
  let source=null,clock=0,nap=0,deadline=0;
  sound.rate=state.rate;sound.direction=state.direction;sound.mode=state.space;
  function save(){
    const {mode,volume,space,order,rate,direction}=state;
    savePrefs({mode,volume,space,order,rate,direction});
  }
  function stopAudio(unload=false){
    audio.pause();sound.spin(false);state.playing=false;
    if(unload){audio.removeAttribute("src");audio.load();source=null;}
  }
  function paused(){
    state.playing=false;sound.spin(false);syncPanel();
  }
  function playTrack(){
    const track=currentTrack();
    if(!track){toast("先选一首歌","info");return;}
    if(track.external){
      if(track.search)window.open(track.search,"_blank","noopener");
      else toast("这是歌单索引。请从本地文件导入音频。","info");
      return;
    }
    try{
      if(!sound.open()&&state.space!=="plain"){
        state.space="plain";sound.setMode("plain");
        toast("当前浏览器不支持空间音效，已切到原声。","info");
      }
      sound.volume(state.volume);
      if(track!==source){
        stopAudio();source=track;
        if(!track.src&&!clips.has(track.id))clips.set(track.id,URL.createObjectURL(ambientClip(track.id)));
        audio.src=track.src||clips.get(track.id);
      }
      audio.loop=state.order==="one";
      audio.play().then(()=>{
        if(source!==track||audio.paused)return;
        state.playing=true;sound.spin(true);syncPanel();
      }).catch(e=>{
        if(source!==track||e.name==="AbortError")return;
        stopAudio(true);paint();toast("播放失败，请重新选曲或检查文件格式。","error");
      });
      paint();
    }catch{
      stopAudio(true);paint();toast("声音没有启动，请重新点播放。","error");
    }
  }
  function togglePlay(){
    if(!audio.paused){stopAudio();syncPanel();}else playTrack();
  }
  function changeTrack(index,play){
    if(index<0){stopAudio();syncPanel();return;}
    const track=currentList()[index];
    if(!track)return;
    const changed=source!==track;
    if(changed)stopAudio(true);
    state.current=index;
    if(play||track.search)playTrack();
    else paint();
  }
  function next(delta=1,ended=false){
    const i=nextIndex(state.current,currentList().length,state.order,delta,ended);
    if(i===state.current&&ended)audio.currentTime=0;
    changeTrack(i,ended||!audio.paused);
  }
  audio.onended=()=>next(1,true);
  audio.onpause=()=>{if(audio.paused)paused();};
  audio.ontimeupdate=audio.onloadedmetadata=()=>syncPanel();
  const time=t=>Math.floor(t/60)+":"+String(Math.floor(t%60)).padStart(2,"0");
  function syncPanel(){
    const progress=panel.querySelector(".radio-seek input");
    if(!progress||panel.hidden)return;
    const ready=Number.isFinite(audio.duration)&&audio.duration>0&&source===currentTrack();
    progress.disabled=!ready;
    const t=ready?audio.currentTime:0;
    progress.value=ready?String(t*1000/audio.duration):0;
    progress.setAttribute("aria-valuetext",time(t));
    panel.querySelector("[data-clock]").textContent=time(t);
    panel.querySelector("[data-length]").textContent=ready?time(audio.duration):"–:––";
    const play=panel.querySelector(".music-btn--play"),label=state.playing?"暂停":"播放";
    if(play.getAttribute("aria-label")!==label){
      play.setAttribute("aria-label",label);play.replaceChildren(icon(state.playing?"pause":"play"));
    }
    panel.classList.toggle("on-air",state.playing);panel.dataset.space=state.space;
    panel.querySelector(".music-cover").style.setProperty("--azimuth",sound.angle+"rad");
    panel.querySelector(".radio-timer").textContent=deadline?"剩余 "+time(Math.max(0,Math.ceil((deadline-Date.now())/1000))):"定时关闭";
  }
  function timer(min){
    clearTimeout(nap);deadline=min?Date.now()+min*60000:0;state.sleep=min;
    if(min)nap=setTimeout(()=>{stopAudio();timer(0);paint();toast("定时结束，音乐已暂停。","info");},min*60000);
    syncPanel();
  }
  function effects(){
    const wrap=h("section",{class:"radio-fx","aria-label":"播放与音场"});
    const choices=h("div",{class:"radio-spaces","aria-label":"音场"});
    const rate=h("input",{type:"range",min:"6",max:"36",step:"1",value:state.rate,"aria-label":"每圈秒数"});
    const seconds=h("output",{text:state.rate+" 秒 / 圈"});
    rate.oninput=()=>{sound.rate=state.rate=Number(rate.value);seconds.textContent=state.rate+" 秒 / 圈";save();};
    const direction=h("button",{type:"button",class:"radio-turn",text:state.direction>0?"顺时针":"逆时针"});
    direction.onclick=()=>{sound.direction=state.direction=-state.direction;direction.textContent=state.direction>0?"顺时针":"逆时针";save();};
    const orbit=h("div",{class:"radio-orbit"},direction,rate,seconds);
    const tip=h("p",{class:"radio-tip"});
    function display(){
      for(const b of choices.children)b.setAttribute("aria-pressed",String(b.dataset.fx===state.space));
      orbit.hidden=state.space!=="orbit";
      tip.textContent={plain:"保留曲目原来的左右声道。",orbit:"戴上耳机，听声音从身前绕到身后。",hall:"原声叠加渐弱的短回声。",warm:"收起一部分高频，适合安静阅读。"}[state.space];
      syncPanel();
    }
    for(const [key,name] of Object.entries(spaces))choices.append(h("button",{type:"button","data-fx":key,text:name,
      onClick:()=>{
        if(!sound.open()&&key!=="plain"){toast("这台设备暂不支持空间音效。","info");return;}
        state.space=key;sound.setMode(key);sound.volume(state.volume);save();display();
      }}));
    const select=(pairs,current,title,change)=>{
      const field=h("select",{"aria-label":title},pairs.map(([v,text])=>h("option",{value:String(v),text})));
      field.value=String(current);field.onchange=()=>change(field.value);return field;
    };
    const order=select(Object.entries(loops),state.order,"循环模式",mode=>{state.order=mode;audio.loop=mode==="one";save();});
    const sleep=select([[0,"不定时"],[10,"10 分钟"],[25,"25 分钟"],[45,"45 分钟"],[60,"60 分钟"]],state.sleep,"定时关闭",value=>timer(Number(value)));
    wrap.append(choices,orbit,tip,h("div",{class:"radio-settings"},
      h("label",null,"播放方式",order),h("label",null,h("span",{class:"radio-timer",text:"定时关闭"}),sleep)));
    wrap.append(h("a",{class:"radio-lesson",href:"#/library?book=physics&q=双耳定位",text:"为什么能听出声音的方向？  ↗",onClick:toggleOpen}));
    display();
    return wrap;
  }

  function addLocalFiles(files) {
    const list = Array.from(files || []).filter((file) => /^audio\//.test(file.type) || /\.(mp3|m4a|aac|ogg|wav|flac)$/i.test(file.name));
    if (!list.length) {
      toast("没有识别到音频文件", "info");
      return;
    }
    for (const file of list) {
      const name = file.name.replace(/\.[^.]+$/, "");
      const bits = name.split(/\s*-\s*/);
      state.local.push({
        title: bits.length > 1 ? bits[1] : name,
        artist: bits.length > 1 ? bits[0] : "本地音乐",
        src: URL.createObjectURL(file),
      });
    }
    stopAudio(true);
    state.mode = "local";
    state.current = Math.max(0, state.local.length - list.length);
    save();
    paint();
    toast("已加入 " + list.length + " 首本地音乐", "success");
  }

  function importPlaylist(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const items = parsePlaylist(reader.result, file.name);
      if (!items.length) {
        toast("没有解析到歌单条目", "info");
        return;
      }
      state.imported = items;
      stopAudio(true);
      state.mode = "imported";
      state.current = 0;
      save();
      paint();
      toast("已导入 " + items.length + " 条歌单索引；可再导入同名本地音频", "success", 5000);
    };
    reader.readAsText(file, "utf-8");
  }

  function loadLibrary() {
    if (!document.body.classList.contains("is-authed")) return;
    if (state.libraryLoaded || state.libraryLoading) return;
    state.libraryLoading = true;
    api.musicList().then((data) => {
      state.library = (data.tracks || []).map((item) => ({
        ...item, src: item.url, library: true,
      }));
      state.libraryLoaded = true;
      state.libraryLoading = false;
      if (!state.library.length && state.mode === "library") state.mode = "ambient";
      if (state.open) paint();
    }).catch(() => {
      state.libraryLoading = false;
      if(state.mode==="library"){state.mode="ambient";state.current=0;if(state.open)paint();}
    });
  }

  document.addEventListener("dsh408:authed", loadLibrary);

  function paint() {
    if (panel.hidden) return;
    const list = currentList();
    const track = currentTrack();
    const previous=panel.querySelector(".music-body");
    const keepScroll=previous?.dataset.mode===state.mode;
    const scrollTop=keepScroll?previous.scrollTop:0;
    const listTop=keepScroll?previous.querySelector(".music-list")?.scrollTop||0:0;
    if (!panel.querySelector(".music-head")) panel.appendChild(h("div", { class: "music-head" },
      h("div", null,
        h("div", { class: "eyebrow", text: "ISLAND RADIO · 答案群岛" }),
        h("h3", { text: "岛屿电台" })
      ),
      h("button", { class: "music-close", type: "button", "aria-label": "收起", onClick: toggleOpen }, icon("close"))
    ));
    const body=h("div",{class:"music-body"});
    body.dataset.mode=state.mode;
    body.appendChild(h("div", { class: "music-now" },
      h("div", { class: "music-cover" }, h("span", { text: track ? (track.title || "♪").slice(0, 1) : "♪" })),
      h("div", { class: "music-now__meta" },
        h("b", { text: track ? track.title : "选择一首" }),
        h("small", { text: track ? track.artist : "本机曲库 / 氛围 / 导入" })
      )
    ));
    body.appendChild(h("div",{class:"radio-seek"},h("span",{"data-clock":"",text:"0:00"}),
      h("input",{type:"range",min:"0",max:"1000",value:"0","aria-label":"播放进度",
        onInput:e=>{if(source&&Number.isFinite(audio.duration)){audio.currentTime=audio.duration*Number(e.target.value)/1000;syncPanel();}}}),
      h("span",{"data-length":"",text:"–:––"})));
    body.appendChild(h("div", { class: "music-controls" },
      h("button", { class: "music-btn", type: "button", "aria-label": "上一首", onClick: () => next(-1) }, icon("prev")),
      h("button", { class: "music-btn music-btn--play", type: "button", "aria-label": state.playing ? "暂停" : "播放", onClick: togglePlay }, icon(state.playing ? "pause" : "play")),
      h("button", { class: "music-btn", type: "button", "aria-label": "下一首", onClick: () => next(1) }, icon("next"))
    ));
    body.appendChild(h("div", { class: "music-volume" },
      icon("volume"),
      h("input", {
        type: "range", min: "0", max: "1", step: "0.01", value: String(state.volume), "aria-label":"音量",
        onInput: (event) => {
          state.volume = Number(event.target.value);
          sound.volume(state.volume);
          save();
        },
      })
    ));
    body.appendChild(effects());
    body.appendChild(h("div", { class: "music-tabs" },
      ["library", "ambient", "local", "index", "imported"].map((mode) => h("button", {
        class: "music-tab" + (state.mode === mode ? " is-on" : ""),
        type: "button",
        "data-list":mode,
        onClick: () => {if(mode===state.mode)return;stopAudio(true);state.mode=mode;state.current=0;save();paint();},
        text: mode === "library" ? "本地曲库" : mode === "ambient" ? "氛围" : mode === "local" ? "本地文件" : mode === "index" ? "热歌" : "导入",
      }))
    ));
    if (state.mode === "library") {
      body.appendChild(h("p", { class: "music-note", text: state.library.length ? "本机曲库 · " + state.library.length + " 首；音频只从服务器本机读取，登录后才可播放。" : "本机曲库为空：把音乐放入 data/music 并运行 scripts/build-music-index.ps1。" }));
    } else if (state.mode === "ambient") {
      body.appendChild(h("p", { class: "music-note", text: "内置为 Web Audio 现场生成氛围，不含第三方录音。" }));
    } else if (state.mode === "local") {
      body.appendChild(h("p", { class: "music-note", text: "本地音频只在你浏览器内播放，不上传服务器。" }));
    } else if (state.mode === "index") {
      body.appendChild(h("p", { class: "music-note", text: "索引只提供歌名/歌手；点击条目跳转 QQ 音乐搜索，不抓取音频。" }));
    } else {
      body.appendChild(h("p", { class: "music-note", text: "支持导入 .m3u/.m3u8/.json 歌单；有版权音频请用本地导入。" }));
    }
    const listEl = h("div", { class: "music-list" });
    if (!list.length) {
      listEl.appendChild(h("p", { class: "music-empty", text: state.mode === "library" ? "本机曲库还是空的" : state.mode === "local" ? "还没有本地文件" : "还没有导入歌单" }));
    } else {
      list.forEach((item, index) => {
        listEl.appendChild(h("button", {
          class: "music-track" + (index === state.current ? " is-on" : ""),
          type: "button",
          onClick: () => changeTrack(index,true),
        },
          h("span", { class: "music-track__no", text: String(index + 1).padStart(2, "0") }),
          h("span", { class: "music-track__title" },
            h("b", { text: item.title }),
            h("small", { text: item.artist })
          ),
          item.external && item.search ? h("span", { class: "music-track__link", text: "QQ ↗" }) : null
        ));
      });
    }
    body.appendChild(listEl);
    body.appendChild(h("div", { class: "music-import" },
      h("label", { class: "music-import__btn" }, icon("music"), h("span", { text: "导入本地音乐" }),
        h("input", {
          type: "file", accept: "audio/*", multiple: true, hidden: true,
          onChange: (event) => { addLocalFiles(event.target.files); event.target.value = ""; },
        })
      ),
      h("label", { class: "music-import__btn" }, icon("list"), h("span", { text: "导入歌单" }),
        h("input", {
          type: "file", accept: ".m3u,.m3u8,.json,.txt", hidden: true,
          onChange: (event) => { importPlaylist(event.target.files[0]); event.target.value = ""; },
        })
      )
    ));
    if(previous)previous.replaceWith(body);else panel.appendChild(body);
    body.scrollTop=scrollTop;
    listEl.scrollTop=listTop;
    syncPanel();
  }

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible" && state.playing) {
      stopAudio();
      paint();
    }
  });

  document.addEventListener("dsh408:logout",()=>{
    stopAudio(true);timer(0);
    if(state.open)toggleOpen();
    for(const url of clips.values())URL.revokeObjectURL(url);
    clips.clear();
    for(const item of state.local)URL.revokeObjectURL(item.src);
    state.local=[];state.imported=[];state.current=0;state.library=[];state.libraryLoaded=false;
    if(state.mode!=="ambient")state.mode="library";
    panel.replaceChildren();
  });
  if (document.body.classList.contains("is-authed")) loadLibrary();
  paint();
}
