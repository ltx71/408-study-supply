// All generated exercises use small integer inputs and exact integer or half-integer answers.
// The calculation is shown only after a student tries the problem.
export const calculations={
 "导数与切线":n=>[`f(x)=x²，在 x=${n} 处的切线斜率是多少？`,2*n,`差商 = 2×${n}+h，令 h→0。`],
 "幂函数的原函数":n=>[`∫x^${n} dx 中最高次项的指数是多少？`,n+1,`求导会使幂指数减一，所以先将指数 ${n} 加一。`],
 "第一类换元":n=>[`∫₀¹ ${2*n}x(x²+1) dx 等于多少？`,n*1.5,`u=x²+1，du=2x dx，上下限 1 和 2。代入后是 ${n}×(4−1)/2。`],
 "分部积分":n=>[`x>0，求 ∫${n} ln x dx，写成 ${n}x ln x + ax + C，a 为多少？`,-n,`取 u=ln x，dv=${n} dx。减去的积分为 ∫${n} dx。`],
 "定积分与面积":n=>[`∫₀³ ${n}x² dx 等于多少？`,9*n,`原函数为 ${n}x³/3。代入上下限，得到 ${n}×27/3。`],
 "矩阵秩与解的个数":n=>[`含 ${n+2} 个未知数的相容实线性方程组，系数矩阵秩为 2，有几个自由变量？`,n,`每个主元约束一个变量。用 ${n+2} 减去 2。`],
 "方差与标准差":n=>[`等概率取 0 或 ${n*2}，方差是多少？`,n*n,`均值为 ${n}，两种离差均有相同的平方。`],
 "向量内积":n=>[`计算向量 (${n},2) 与 (3,−1) 的内积。`,3*n-2,`对应分量相乘，再求和。${n}×3+2×(−1)。`],
 "平抛运动":n=>[`忽略空气阻力，以 ${n} m/s 水平抛出，飞行 2 秒，水平位移多少米？`,n*2,"水平方向没有加速度。水平初速度乘以飞行时间。"],
 "匀变速直线运动":n=>[`由静止以 2 m/s² 做直线运动，${n} 秒后位移多少米？`,n*n,`x=at²/2，代入 2×${n}²/2。`],
 "电功率":n=>[`${n*2} V 的恒定电压加在 2 Ω 电阻上，功率是多少瓦？`,2*n*n,`电流为 ${n} A，乘以两端电压。`],
 "波速与波长":n=>[`一列波的波长 ${n} m、频率 4 Hz，波速为多少 m/s？`,4*n,"一个周期前进一个波长。波长乘频率得到波速。"],
 "向心加速度":n=>[`速率 ${n*2} m/s、半径 2 m 的匀速圆周运动，向心加速度大小为多少 m/s²？`,2*n*n,"先对速率平方，再除以半径。"],
 "牛顿第二定律":n=>[`质量 3 kg 的物体受合力 ${3*n} N，加速度大小为多少 m/s²？`,n,"合外力大小除以质量。"],
 "动能定理":n=>[`初动能 50 J，合力做功 −${n*3} J，末动能多少焦耳？`,50-3*n,"末动能等于初动能加上合力总功，注意符号。"],
 "热力学第一定律":n=>[`封闭系统吸热 ${n*10} J，对外做功 5 J，忽略宏观动能和势能变化。内能增加多少焦耳？`,n*10-5,"系统对外做功取正，ΔU=Q−W。"],
 "物质的量浓度":n=>[`溶液含溶质 ${n} mol，总体积 500 mL，浓度多少 mol/L？`,n*2,"总体积 0.5 L，物质的量除以总体积。"],
 "摩尔质量":n=>[`摩尔质量按 18 g/mol 计，${18*n} g 水约有多少 mol？`,n,"物质的量等于质量除以摩尔质量。"],
 "原子与离子":n=>[`一个带一个单位负电荷的粒子含 ${n+4} 个质子，有几个电子？`,n+5,"负电荷数为一，电子比质子多一个。"],
 "同位素":n=>[`某核素质量数 ${2*n+1}，质子数 ${n}，中子数是多少？`,n+1,"质量数减去质子数得到中子数。"],
 "循环求和反解":n=>[`从零开始依次加 1、2、3…，达到 ${n*(n+1)/2} 时停。执行几次加法？`,n,`前 k 项和为 k(k+1)/2。比较相邻两次求和，找到第一个达到目标的 k。`],
 "二叉树第 i 层上界":n=>[`若根在第 1 层，第 ${n} 层最多有几个结点？`,2**(n-1),`从一个根开始，每层至多翻倍，共翻倍 ${n-1} 次。`],
 "完全二叉树下标":n=>[`一棵完全二叉树按层从 1 编号，共 ${2*n+1} 个结点。最后一个非叶结点的编号？`,n,"存在左孩子的最大编号 i 满足 2i≤结点总数。"],
 "叶子与双分支结点":n=>[`非空二叉树有 ${n} 个双分支结点和 4 个单分支结点，叶子有几个？`,n+1,"按父子关系和按边数分别计数。叶子总比双分支结点多一个。"],
 "二路归并":n=>[`长度 ${n}、${n+1} 的两个有序段做标准二路归并，最坏比较多少次？`,2*n,"最坏情形到最后只剩一个元素时才有一段耗尽。"],
 "顺序表与下标":n=>[`起址 200，每个元素 8 字节，从 0 编号。下标 ${n} 的首地址是多少？`,200+8*n,`跳过 ${n} 个元素，地址为 200+8×${n}。`],
 "树的边数":n=>[`一棵无向树有 ${n*3} 个顶点，几条边？`,n*3-1,"不断删去叶顶点，每次同时删去一条边，最后留一个孤立顶点。"],
 "握手定理":n=>[`有限无向图的度数之和是 ${2*n}，共有几条边？`,n,"每条边贡献两个端点。"],
 "集合与幂集":n=>[`有限集合有 ${n} 个不同元素，有几个子集？`,2**n,"每个元素独立选择取或不取，共 2ⁿ 种选择。"],
 "页内偏移":n=>[`页长 4096 B，按字节编址。地址 ${n*4096+17*n} 的页内偏移是多少？`,17*n,"虚拟地址对 4096 取余。"],
 "直接映射":n=>[`8 行直接映射缓存，主存块 ${17+n} 映射到第几行？从 0 开始编号。`,(17+n)%8,"主存块号对缓存行数取余。"],
 "流水线吞吐率":n=>[`理想 5 级单发射流水线无停顿，执行 ${n} 条指令需要几个时钟周期？`,n+4,"第一条需 5 拍，后面每一条只多一拍。"],
 "平均访存时间":n=>[`查询 2 ns，缺失率 ${n}%，缺失额外代价 100 ns。平均访存时间为多少 ns？`,2+n,"每次都要查询，只把额外代价按缺失率加权。"],
 "发送时延":n=>[`按 8 Mbit/s 发送 ${n*1000} B，忽略额外开销，需多少毫秒？`,n,"字节先乘 8 化为位。每毫秒能发送 8000 bit。"],
 "传播时延":n=>[`链路长 ${200*n} km，传播速度 2×10⁸ m/s，单程传播时延是多少毫秒？`,n,"每毫秒传播 200 km。距离除以速度。"],
 "IPv4 前缀与规模":n=>[`IPv4 前缀 /${32-n} 的地址块共有几个地址？含全部保留地址。`,2**n,`有 ${n} 位可变化，每一位有两种取值。`],
 "等待时间":n=>[`单次 CPU 突发，无 I/O。到达时刻 2、完成时刻 ${n+8}、运行时间 5。等待时间是多少？`,n+1,"等待时间 = 完成时刻 − 到达时刻 − 运行时间。"],
 "稳态结温估算":n=>[`环境温度 25 ℃，稳态热阻 3 K/W，功耗 ${n} W。简化模型下结温约多少 ℃？`,25+3*n,"温升为热阻乘功耗，再加环境温度。"],
 "经度与地方时":n=>[`经度差 ${15*n}°，地方平太阳时相差多少小时？忽略跨日的日期差。`,n,"360° 对应 24 小时，经度每差 15° 对应 1 小时。"],
 "种群增长率":n=>[`封闭种群期初 100 个个体，出生 ${3*n} 个，死亡 ${n} 个。相对增长百分数是多少？只填数字。`,2*n,"净增加量除以期初数量，再乘以 100。"],
 "像素与色深":n=>[`宽 100、高 ${n*10} 像素，24 位 RGB。不计元数据与行填充，共多少字节？`,3000*n,"每像素 3 字节。"],
 "控制衔接":n=>[`两段控制各 ${n} 秒，重叠 1 秒。忽略其他机制，覆盖总时长为几秒？`,2*n-1,"相加后扣除重复计算的一秒。"],
 "背包单位价值":n=>[`一件物品占 3 格，价值 ${n*30}，每格价值为多少？`,n*10,"总价除以占用格数。"],
 "红石信号强度":n=>[`一条直线粉路的第一格强度 15，后面每格降低 1。第 ${n} 格强度是多少？`,16-n,`由第 1 格到第 ${n} 格有 ${n-1} 次衰减。`]
};
export function numberErrors(nickname){
 const key="isles:calc-review:1:"+nickname;
 function read(){
   try{
     const items=JSON.parse(localStorage.getItem(key));
     if(Array.isArray(items))return items.filter(p=>typeof p?.key==="string"&&/^[a-z0-9]+[.]\d+$/.test(p.key)&&Number.isInteger(p.n)&&p.n>=2&&p.n<=10);
   }catch{}
   return [];
 }
 function record(id,n,ok){
   const errors=read().filter(t=>t.key!==id||t.n!==n);
   if(!ok)errors.push({key:id,n});
   try{localStorage.setItem(key,JSON.stringify(errors));}catch{}
   return errors;
 }
 return {read,record};
}
export function mountNumbers(root,term,{key,nickname,retry}={}){
 const generate=calculations[term];
 if(!generate)return;
 const errors=numberErrors(nickname);
 const saved=errors.read().find(t=>t.key===key&&(retry==null||Number(retry)===t.n));
 let n=saved?.n??Math.floor(Math.random()*9)+2;
 function next(){
   const [question,answer,why]=generate(n);
   const f=document.createElement("form");
   f.className="numbers";
   f.innerHTML=`<h3>${errors.read().some(t=>t.key===key&&t.n===n)?"上次算错了，再试一次":"换一组数，自己算"}</h3><label>${question}<input required type="text" autocomplete="off" placeholder="填写计算结果" maxlength="25"></label><div><button>核对</button><button type="button" data-help>看提示</button><button type="button" data-reroll>换一题</button></div><p role="status"></p>`;
   root.replaceChildren(f);
   const out=f.querySelector("p");
   f.onsubmit=e=>{
     e.preventDefault();
     const text=f.querySelector("input").value.normalize("NFKC").trim().replace("−","-");
     if(!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(text)){out.textContent="填一个整数或小数，省略单位。";return;}
     const ok=Number(text)===answer;
     const pending=errors.record(key,n,ok);
     out.textContent=(ok?"答对了。": "再核对一次。")+why+" 结果为 "+answer+"。";
     if(!ok&&errors.read().some(t=>t.key===key&&t.n===n))out.append(" 已记入错题本。");
     if(ok&&pending.length){
       const a=document.createElement("a"),p=pending[0];
       a.href="#/library?book=all&level=计算&focus="+p.key+"&retry="+p.n;
       a.textContent=" 继续练计算错题（"+pending.length+"） →";out.append(a);
     }
   };
   f.querySelector("[data-help]").onclick=()=>out.textContent=why;
   f.querySelector("[data-reroll]").onclick=()=>{n=n===10?2:n+1;next();};
 }
 next();
}
