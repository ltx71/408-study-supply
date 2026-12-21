// Application questions. Keep solution and hint independent so a retry still involves reasoning.
const cases={
  chinese:["“风来竹影乱”中哪个字直接写出影子的变化？","乱","竹","找表示状态的词。","竹说明影子的来源，乱点出了风吹之后的动态。"],
  math:["用分部积分求 ∫ x eˣ dx，结果是哪一个？","(x−1)eˣ + C","(x+1)eˣ + C","令 u=x，dv=eˣdx，检查第二项的符号。","由 d(xeˣ)=eˣdx+xeˣdx，移项后积分得到 xeˣ−eˣ+C。对结果求导可还原被积函数。"],
  english:["The box is fragile. Please handle it gently. 哪个词是推断 fragile 的线索？","gently","box","看第二句要求怎样操作。","gently 表示轻柔地。轻拿轻放的要求支持“易碎”的推断。"],
  physics:["保持两个点电荷和介质不变，距离变成 3 倍，力的大小变为？","原来的 1/9","原来的 1/3","库仑力的分母中距离是几次方？","把 3r 代入反平方关系，(3r)² = 9r²。"],
  chemistry:["中性钙-40 失去两个电子后，质子和电子各有几个？","20 和 18","18 和 18","普通化学反应中原子核没有改变。","原子序数 20，质子数不变。+2 电荷意味着电子少两个。"],
  biology:["典型分泌蛋白经粗面内质网后，通常送到哪里进一步加工和分选？","高尔基体","叶绿体","追踪囊泡运输路径。","内质网送出的运输囊泡把蛋白质送往高尔基体继续加工和分选。"],
  history:["清帝退位发生在民国临时政府成立之前还是之后？","之后","之前","比较 1912 年 1 月和 2 月。","南京临时政府在 1 月成立，清帝在 2 月退位。"],
  geography:["从北半球向正北运动，地转偏向力的水平分量指向？","东","西","站在运动者的视角区分左右。","北半球向运动方向右侧偏，朝北时右侧是东。"],
  kaoyan408:["缓存块含连续 4 个字，按字编址，冷启动依次访问 0、1、2、3，无替换。命中几次？","3","4","第一次访问前缓存为空。","0 触发整块装入，后续三个地址都命中。"],
  datastruct:["容量为 8 的循环队列空出一个槽位，front=6、rear=2，最多还能入队多少个？","3","4","尾指针指向下一空位，先计算已用槽位。","已有 (2−6+8) mod 8 = 4 个。可用容量 7，所以还能放 3 个。"],
  politics:["试行新方案后怎样检验原有判断？","对照预期和实际效果","只重复原有观点","回到实践环节。","观察结果并检查条件，依据实践反馈修正判断。"],
  discrete:["一个 3 元集合增加一个新元素后，子集数增加多少？","8","1","原来的每个子集都可以加入新元素。","3 元集合有 8 个子集。各复制一份并加入新元素，新增 8 个。"],
  pvz:["还有 4 秒敌人进入空路，产能设施 8 秒才回本。资源只够选一种，哪种能立即守住？","立刻生效的防御","先建产能","比较第一次回报与防线失守的时刻。","8 秒晚于 4 秒，这次应先满足眼前的生存条件。"],
  minecraft:["第一格粉强度 15，直线传递且无额外电源，第 6 格是多少？","10","9","数相邻格之间的间隔。","从第 1 格到第 6 格只有 5 次衰减，15−5=10。"],
  wzry:["下一波兵线 12 秒后到塔，支援单程 5 秒、交战 4 秒，能在兵线到塔前往返吗？","来不及","来得及","别漏算回程。","5+4+5=14 秒，超出 2 秒。是否值得放线还要比较支援收益。"],
  lol:["假定目标有效护甲 100，无其他修正，200 点物理伤害最终为多少？","100","0","护甲按比例减伤。","200 × 100/(100+100) = 100。"],
  genshin:["目标已有水附着，火命中并触发蒸发。不含其他修正时使用哪个基础倍率？","1.5 倍","2 倍","区分触发元素与原有元素。","火触发对水的蒸发取 1.5，反向为 2。"],
  wuthering:["要判断切人时能否正常触发延奏，优先查看哪种能量？","协奏能量","共鸣能量","区分换人衔接和共鸣解放。","通常需要协奏能量充满，共鸣能量用于共鸣解放。"],
  delta:["剩余 70 秒，路程 45 秒，撤离交互 15 秒，保留缓冲 8 秒。还能花 5 秒搜集吗？","不能","能","先把三项开销相加。","70−45−15−8=2 秒，无法再完整投入 5 秒。"],
  java:["a 和 b 强引用同一个对象。令 a=null，仍在使用的 b 是否保持对象可达？","是","否","从仍然存活的根沿引用路径检查。","b 仍可到达对象，只删除 a 不会切断所有路径。"],
  computer:["备份文件已复制，用哪一步验证它确实可用？","在隔离目录试恢复并核对","只看文件名","需要验证内容和恢复过程。","在独立位置完成恢复并检查内容，避免覆盖现有资料。"],
  chip:["同一稳态模型，40 W 的热流经过总热阻 0.4 K/W，温差多少？","16 K","100 K","观察单位中的 W 如何消去。","40 W × 0.4 K/W = 16 K。"],
  os:["三任务同时到达，顺序 A、B、C，需要 4、2、1 个单位，时间片 1。B 何时完成？","5","4","先写出前三格，再让 A、B 各执行一格。","A B C A B 对应前 5 格，B 在第 5 格末完成。"],
  network:["客户端初始序号 100，SYN 不带数据，随后发 20 字节且连续到达。服务端下一确认号为？","121","120","SYN 本身占用一个序号。","100+1+20=121，最后一个数据字节序号是 120。"],
  crystal:["单原子面心立方常规晶胞的六个面心合计贡献多少个原子？","3","6","一个面由两个相邻晶胞共用。","6 × 1/2 = 3。再加顶角贡献的 1 个，整个晶胞合计 4 个。"]
};
export function mountCase(host,id,nextLink,backLink){
  const [question,right,wrong,hint,why]=cases[id];
  const answers=Math.random()<.5?[right,wrong]:[wrong,right];
  const key="isles18:case:"+id;
  let passed=false;
  try{passed=localStorage.getItem(key)==="1";}catch{}
  host.innerHTML=`<div><small>${passed?"已通过 · 再练一次":"学以致用 · 情境自测"}</small><h3>${question}</h3></div>
    <div class="answers">${answers.map((answer,i)=>`<button type="button" data-pick="${i}">${answer}</button>`).join("")}</div>
    <p role="status"></p><div class="case-end" hidden><a href="${backLink}">返回学习入口</a><a href="${nextLink}">下一专题 →</a></div>`;
  host.addEventListener("click",e=>{
    const b=e.target.closest("[data-pick]");if(!b)return;
    const ok=answers[Number(b.dataset.pick)]===right;
    host.querySelectorAll("button").forEach(el=>el.classList.toggle("miss",el===b&&!ok));
    host.querySelector("p").textContent=ok?"回答正确。"+why:"再想一步。"+hint;
    if(ok){
      try{localStorage.setItem(key,"1");}catch{}
      b.classList.add("pass");
      host.querySelectorAll("button").forEach(el=>el.disabled=true);
      host.querySelector(".case-end").hidden=false;
    }
  });
}
