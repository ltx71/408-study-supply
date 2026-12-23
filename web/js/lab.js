import {markAnswer} from "./catalog.js";
import {islands} from './islands.js?v=181';
import {principleForLab} from './principles-data.js?v=233';
function mix(items){
  const a=[...items];
  for(let i=a.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [a[i],a[j]]=[a[j],a[i]];
  }
  return a;
}
export function atlas(){
  const el=document.createElement('section');
  el.className='atlas17';
  el.innerHTML='<h2>放学后 · 九间奇趣社团</h2><p>选一扇门，试试判断快答、翻卡自测和记忆配对。</p><div>'+islands.map(([subject,title,mark,hue,pattern],i)=>
    `<a class="${pattern}" style="--lab:${hue}" href="#/space?id=lab-${i}"><i>${mark}</i><small>0${i+1}　${subject}</small>${title}</a>`).join('')+'</div>';
  return el;
}
export function lab(view,index,origin="#/spaces",retry){
  const [subject,title,mark,hue,pattern,intro,bank]=islands[index];
  const el=document.createElement('article');
  el.className='lab17 '+pattern;
  el.style.setProperty('--lab',hue);
  el.innerHTML=`<a href="#/hub">‹ 返回目录</a><header><i>${mark}</i><small>${subject}</small><h1>${title}</h1><p>${intro}</p><a class="lab17__principle" href="#/principles?id=${principleForLab(index)}&from=lab:${index}">看 3D 图解 →</a> <a class="lab17__principle" href="#/library?book=${principleForLab(index)}">知识库</a></header>
  <nav><button>判断快答</button><button>翻卡自测</button><button>记忆配对</button></nav>
  <section aria-live="polite"></section><p class="record"></p>`;
  el.querySelector("a").href=origin;
  view.replaceChildren(el);
  const stage=el.querySelector('section'), modes=[...el.querySelectorAll('nav button')];
  let mode,deck,miss,n,round=0;
  function record(done){
    const key='lab17:'+index+':'+mode;
    let value=0;
    try{value=Number(localStorage.getItem(key))||0;if(done)localStorage.setItem(key,++value)}catch{}
    el.querySelector('.record').textContent='本机 · '+modes[mode].textContent+'已完成 '+value+' 轮';
  }
  function button(label,fn){
    const b=document.createElement('button');b.textContent=label;b.onclick=fn;stage.append(b);return b;
  }
  function start(m,items=bank){
    round++;mode=m;deck=mix(items);n=0;miss=[];
    modes.forEach((b,i)=>b.setAttribute('aria-pressed',i===m));
    record(false);
    if(m===2)pairs();else draw();
  }
  function finish(msg){
    record(true);
    stage.innerHTML='<small>这轮练完了</small><h2>'+msg+'</h2>';
    if(origin==="#/review")button("返回错题本",()=>location.hash=origin);
    if(miss.length)button('只练错题',()=>start(mode,miss));
    button('再来一轮',()=>start(mode));
  }
  function draw(){
    if(n===deck.length)return finish('本轮掌握 '+(n-miss.length)+' / '+n);
    const item=deck[n], [q,a,why]=item;
    const guess=Math.random()<.5?a:mix(bank.filter(x=>x!==item))[0][1];
    stage.innerHTML=`<small>第 ${n+1} / ${deck.length} 题</small><h2>${q}</h2>`;
    function check(ok){
      markAnswer("lab-"+index,bank.indexOf(item),ok);
      if(!ok)miss.push(item); else if(mode===0)window.dispatchEvent(new Event("isles-correct"));
      stage.innerHTML=`<small>${ok?'◆ 已掌握':'◇ 放入重练'}　·　${q}</small><h2>${a}</h2><p>${why}</p>`;
      button(++n===deck.length?'查看结果':'下一题',draw);
    }
    if(mode===0){
      stage.insertAdjacentHTML('beforeend','<p>对应的是「'+guess+'」吗？</p>');
      button('✓ 正确',()=>check(guess===a));button('× 错误',()=>check(guess!==a));
    }else button('翻开答案',()=>{
      stage.innerHTML=`<small>${q}</small><h2>${a}</h2><p>${why}</p>`;
      button('再练一次',()=>check(false));button('记住了',()=>check(true));
    });
  }
  function pairs(){
    const token=round;
    let prev=null,locked=false,steps=0,hits=0;
    stage.innerHTML='<p>翻开两张牌，找到对应的题面和答案。</p>';
    mix(deck.flatMap(([q,a],id)=>[{id,label:q},{id,label:a}])).forEach(({id,label},i)=>{
      const b=button('✦ '+(i+1),()=>{
        if(locked||prev?.b===b)return;
        b.textContent=label;
        if(!prev){prev={id,b,i};return}
        steps++;locked=true;
        const match=prev.id===id;
        if(match){hits++;b.disabled=prev.b.disabled=true}
        stage.firstChild.textContent='已配对 '+hits+' / '+deck.length+'　·　尝试 '+steps+' 次';
        setTimeout(()=>{
          if(round!==token)return;
          if(!match){prev.b.textContent='✦ '+(prev.i+1);b.textContent='✦ '+(i+1)}
          prev=null;locked=false;
          if(hits===deck.length)window.dispatchEvent(new Event("isles-water"));
          if(hits===deck.length)finish(steps+' 次找到所有搭档');
        },match?350:1250);
      });
      b.className='pair';
    });
  }
  modes.forEach((b,i)=>b.onclick=()=>start(i));start(0,Number.isInteger(retry)&&bank[retry]?[bank[retry]]:bank);
  return {title,destroy(){round++}};
}
