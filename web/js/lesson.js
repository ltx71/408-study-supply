export function lesson(shell,id){
  const box=document.createElement('details');
  box.className='lesson17';
  box.innerHTML=`<summary>▶　战术放映厅　·　教学与复盘</summary>
  <p role="status">正在检查本岛课程…</p>
  <video hidden controls playsinline preload="metadata"></video>
  <div><button>0.75×</button><button>1×</button><button>1.5×</button><button>＋ 标记此刻</button></div>
  <label>本机预览　<input type="file" accept="video/mp4,video/webm"></label>
  <details><summary>管理员发布</summary>
  <p>请先选择有权分享的 MP4（最多 500 MB），发布将替换本岛课程。网络直链可用服务器目录的「导入教学视频」工具。</p>
  <input type="password" placeholder="管理员令牌" autocomplete="off"><button class="publish">发布到本岛</button></details>`;
  shell.append(box);
  const video=box.querySelector('video'), info=box.querySelector('p'), input=box.querySelector('input');
  const url='/api/lesson?id='+encodeURIComponent(id);
  let blob='',loaded=false;
  function show(src,msg){
    box.querySelectorAll('.stamp').forEach(el=>el.remove());
    video.src=src;video.hidden=false;info.textContent=msg;
  }
  box.ontoggle=async()=>{
    if(!box.open){video.pause();return}
    if(loaded||blob)return;
    loaded=true;
    try{
      const res=await fetch(url+'&status=1');
      const data=await res.json();
      if(!data.ok)throw Error();
      if(!blob){
        if(data.data)show(url+'&v='+Date.now(),'本岛教学 · 点击播放');
        else info.textContent='本岛尚未发布课程，可以先选择本机视频。';
      }
    }catch{loaded=false;info.textContent='课程加载失败，请重新展开。'}
  };
  input.onchange=()=>{
    if(!input.files.length)return;
    URL.revokeObjectURL(blob);blob=URL.createObjectURL(input.files[0]);
    show(blob,'仅本机预览 · 未上传');
  };
  video.onerror=()=>info.textContent='无法播放，请检查视频编码，推荐 H.264 MP4。';
  box.querySelectorAll('div button').forEach((btn,i)=>btn.onclick=()=>{
    if(i<3){video.playbackRate=[.75,1,1.5][i];return}
    if(video.hidden)return;
    const at=video.currentTime,b=document.createElement('button');
    b.className='stamp';b.textContent=Math.floor(at/60)+':'+String(Math.floor(at%60)).padStart(2,'0');
    b.onclick=()=>video.currentTime=at;btn.parentNode.append(b);
  });
  const send=box.querySelector('.publish');
  send.onclick=async()=>{
    const file=input.files[0],token=box.querySelector('[type=password]');
    if(!window.isSecureContext||!file||!token.value||file.size>524288000){
      info.textContent='请使用 HTTPS，选择 500 MB 内的 MP4 并填写管理员令牌。';return;
    }
    if(!confirm('确认发布并替换本岛现有课程？'))return;
    send.disabled=input.disabled=true;info.textContent='上传中…';
    try{
      const res=await fetch(url,{method:'POST',body:file,headers:{'X-Admin-Token':token.value}});
      const data=await res.json();
      if(!data.ok)throw Error(data.error);
      show(url+'&v='+Date.now(),'已发布 · 登录用户可见');
    }catch(e){info.textContent='上传失败 · '+e.message}
    finally{send.disabled=input.disabled=false;token.value=''}
  };
  return ()=>{video.pause();URL.revokeObjectURL(blob)};
}
