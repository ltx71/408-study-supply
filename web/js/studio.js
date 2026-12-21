(() => {
  const themes = [
    ['晴海晨光','原版','#102a38','#7fe3d4','☾'],
    ['樱花邮局','春日','#431e40','#ffb7cf','✿'],
    ['薄荷森林','自然','#07372e','#adeda1','♧'],
    ['蜜橘星球','趣味','#492332','#ffca78','☀'],
    ['极光雪境','冬季纪念','#152b59','#9feaff','❄'],
    ['星鲸之夜','今日限定','#271556','#d3bdff','✦'],
    ['羊年限定','2027 未羊','#3b1e17','#ffd9a0','羊']
  ];
  const root = document.documentElement;
  const read = k => {try {return localStorage.getItem('isles17:'+k)} catch {}};
  const save = (k,v) => {try {localStorage.setItem('isles17:'+k,v)} catch {}};
  const day = () => new Date().toDateString();
  let today = day(), score = Number(read('score:'+today)) || 0;
  let selected = Number(read('skin')) || 0;
  let end = Number(read('end')) || 0, timer;
  const dock = document.createElement('button');
  dock.id = 'tideDock';
  dock.setAttribute('aria-haspopup','dialog');
  const panel = document.createElement('dialog');
  panel.id = 'tide';
  panel.setAttribute('aria-label','主题与每日挑战');
  panel.innerHTML = `
    <header><div><small>答案群岛　/　1.8.1</small><h2>外观与专注</h2></div><button id="leave" aria-label="关闭">×</button></header>
    <section><strong>今日挑战</strong><b id="count"></b>
    <progress max="10"></progress><div id="badges"></div>
    <small>在任意空间答对选择题或判断题，累计 10 次解锁今天的星鲸之夜。</small></section>
    <div id="skins"></div>
    <footer><button id="focus"></button><button id="lite">省电模式</button></footer>`;
  document.body.prepend(dock);document.body.append(panel);
  const get = s => panel.querySelector(s);
  let drops=Number(read('drops'))||0, water=Number(read('water'))||0;
  const garden=document.createElement('div');
  garden.id='garden17';
  panel.querySelector('section').after(garden);
  function grow(){
    const stage=water%10;
    const icon=stage===0?'🫘':stage<3?'🌱':stage<6?'🌿':stage<9?'🌷':'🌻';
    garden.innerHTML=`<span>${icon}</span><div>云朵花圃 · 第 ${1+Math.floor(water/10)} 株<small>成长 ${stage}/10　水滴 ${drops}<br>答对或完成配对可集水</small></div><button ${drops?'':'disabled'}>${stage===9?'收花':'浇水'}</button>`;
    garden.querySelector('button').onclick=()=>{
      if(!drops)return;
      drops--; water++;save('drops',drops);save('water',water);grow();
      if(water%10===0)announce('花册已收藏 '+water/10+' 朵向日葵');
    };
  }
  grow();
  window.addEventListener('isles-water',()=>{drops++;save('drops',drops);grow()});
  window.addEventListener('isles-correct',()=>window.dispatchEvent(new Event('isles-water')));
  const tiles = themes.map(([name,label,dark,light,icon],i) => {
    const tile = document.createElement('button');
    tile.style.setProperty('--sea',dark);
    tile.style.setProperty('--foam',light);
    tile.innerHTML = i === 6
      ? `<i>${icon}</i><small>${label}</small><span class="sheep-name">${name}</span><span class="sheep-note">丁未羊年 · 羊毛暖金限定</span>`
      : `<i>${icon}</i><small>${label}</small>${name}`;
    tile.onclick = () => {
      selected = i; save('skin', i);
      if (document.startViewTransition && !root.hasAttribute("data-eco") && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
        try {
          const vt = document.startViewTransition(render);
          if (vt) {
            if (vt.finished && vt.finished.catch) vt.finished.catch(() => {});
            if (vt.ready && vt.ready.catch) vt.ready.catch(() => {});
            if (vt.updateCallbackDone && vt.updateCallbackDone.catch) vt.updateCallbackDone.catch(() => {});
          }
        } catch (e) { render(); }
      } else render();
    };
    get('#skins').append(tile);
    return tile;
  });
  function render(){
    if(!themes[selected] || (selected===5 && score<10)) selected=0;
    const [, ,dark,light] = themes[selected];
    root.style.setProperty('--sea',dark);
    root.style.setProperty('--foam',light);
    root.toggleAttribute('data-island',selected!==0);
    root.dataset.palette=String(selected);
    root.dataset.skin = selected===6 ? 'sheep' : '';
    tiles.forEach((t,i) => {
      t.disabled = i===5 && score<10;
      t.setAttribute('aria-pressed',i===selected);
    });
    get('#count').textContent = score+' / 10';
    get('progress').value = score;
    get('#badges').textContent = ['3 贝壳','6 珊瑚','10 星鲸'].map((s,i)=>
      (score >= [3,6,10][i]?'◆ ':'◇ ')+s).join('　');
    tick();
  }
  function rollover(){
    if(day()===today) return;
    today=day(); score=Number(read('score:'+today))||0; render();
  }
  window.addEventListener('isles-correct',()=>{
    rollover();
    score=Math.max(score,Number(read('score:'+today))||0)+1;
    save('score:'+today,score); render();
    if([3,6,10].includes(score)) announce(score===10?'✦ 星鲸之夜已解锁':score===3?'◆ 获得贝壳徽章':'◆ 获得珊瑚徽章');
  });
  function announce(message){
    const note=document.createElement('div');
    note.className='tideNotice'; note.role='status'; note.textContent=message;
    (panel.open?panel:document.body).append(note);
    setTimeout(()=>note.remove(),3500);
  }
  function tick(){
    clearTimeout(timer);
    const left=Math.ceil((end-Date.now())/1000);
    if(end && left<=0){end=0; save('end',0); announce('专注完成，休息一下吧 ☕')}
    const time=end?Math.floor(left/60)+':'+String(left%60).padStart(2,'0'):'';
    dock.textContent=time||'主题';
    dock.title='主题、花圃与每日挑战';
    dock.dataset.icon=themes[selected][4];
    dock.setAttribute('aria-label','主题、花圃与每日挑战 '+time);
    get('#focus').textContent=end?'结束 '+time:'专注 25 分钟';
    if(end && !document.hidden) timer=setTimeout(tick,1000);
  }
  get('#focus').onclick=()=>{end=end?0:Date.now()+1500000;save('end',end);tick()};
  function lite(on){
    root.toggleAttribute('data-eco',on);
    get('#lite').setAttribute('aria-pressed',on);
  }
  get('#lite').onclick=()=>{const on=!root.hasAttribute('data-eco');lite(on);save('eco',+on)};
  lite(read('eco')==='1');
  dock.onclick=()=>{rollover();panel.showModal()};
  get('#leave').onclick=()=>panel.close();
  document.addEventListener('visibilitychange',()=>{rollover();tick()});
  render();
})();
