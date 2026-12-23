import {extendCourses} from "./extensions.js?v=233";
import {addChapters} from "./derivations.js?v=233";
import {addLessons,refine} from "./coursebook.js?v=233";
import {newLabs} from "./lab-topics.js";
/* 原理实验室 · 20 个学科/岛屿的 3D 原理与概念索引
 * 原创文案、结构与交互设计；© 2026 罗天祥
 */
import { CONCEPTS_SCHOOL } from "./concepts-school.js";
import { CONCEPTS_ISLAND } from "./concepts-island.js";
import { CONCEPTS_EXTRA } from "./concepts-datastruct.js";

const school = (id, name, mark, tone, title, eyebrow, lead, stats, formula, parts, labels, variants = []) => ({
  id, group: "school", name, mark, tone, title, eyebrow, lead, stats, formula, parts, labels, variants,
  concepts: CONCEPTS_SCHOOL[id] || [],
});

const island = (id, name, mark, tone, title, eyebrow, lead, stats, formula, parts, labels, variants = []) => ({
  id, group: "island", name, mark, tone, title, eyebrow, lead, stats, formula, parts, labels, variants,
  concepts: CONCEPTS_ISLAND[id] || CONCEPTS_EXTRA[id] || [],
});

export const PRINCIPLES = [
  school("chinese", "语文", "文", "#ffbe96", "一首诗的起承转合", "语文 · 诗学实验室",
    "把一首五律拆成四幕戏：起、承、转、合，看诗人如何把情绪一步步推到转折。",
    [{ label: "诗体", value: "五律" }, { label: "时代", value: "唐" }, { label: "手法", value: "借景抒情" }],
    "起 → 承 → 转 → 合",
    [
      { id: "qi", label: "起 · 破题", hint: "首联点出时间、地点与总情绪：国破、山河在。" },
      { id: "cheng", label: "承 · 承接", hint: "颔联把“破”与“在”落到具体景物：花溅泪、鸟惊心。" },
      { id: "zhuan", label: "转 · 转折", hint: "颈联从写景转到战事与家书，情绪由悲转急。" },
      { id: "he", label: "合 · 收束", hint: "尾联以“白头更短”收束，把家国之痛落回个人身体。" },
    ],
    [
      { id: "qi", title: "起", sub: "国破山河在，城春草木深", side: "left" },
      { id: "cheng", title: "承", sub: "感时花溅泪，恨别鸟惊心", side: "right" },
      { id: "zhuan", title: "转", sub: "烽火连三月，家书抵万金", side: "left" },
      { id: "he", title: "合", sub: "白头搔更短，浑欲不胜簪", side: "right" },
    ]),
  school("math", "数学", "∫", "#7ce9ff", "曲面、切平面与偏导数", "数学 · 微积分实验室",
    "把 z = sin x · cos y 放进三维空间：偏导数控制两个方向的坡度，切平面把局部拉平。",
    [{ label: "曲面", value: "z = sin x cos y" }, { label: "驻点", value: "∇f = 0" }, { label: "切平面", value: "一阶近似" }],
    "z = sin x · cos y；切平面 z − z₀ = fₓ(x−x₀) + f_y(y−y₀)",
    [
      { id: "surface", label: "曲面", hint: "函数 z=f(x,y) 的图像；每个 (x,y) 对应唯一高度。" },
      { id: "tangent", label: "切平面", hint: "在一点处与曲面相切的平面，是曲面的一阶线性近似。" },
      { id: "gradient", label: "梯度向量", hint: "∇f = (fₓ, f_y)，指向函数增长最快的方向，垂直于等高线。" },
      { id: "contour", label: "等高线", hint: "把相同高度的点连起来；等高线越密，坡度越陡。" },
    ],
    [
      { id: "surface", title: "曲面", sub: "z = sin x · cos y", side: "left" },
      { id: "tangent", title: "切平面", sub: "局部线性化", side: "right" },
      { id: "gradient", title: "梯度", sub: "增长最快的方向", side: "left" },
      { id: "contour", title: "等高线", sub: "同一高度的轨迹", side: "right" },
    ]),
  school("english", "英语", "Aa", "#ffc16b", "词根光谱：spect = 看", "英语 · 构词实验室",
    "抓住一个词根，像抓住光谱的主线：前缀改方向，后缀改词性，语境决定最终含义。",
    [{ label: "词根", value: "spect = 看" }, { label: "前缀", value: "in- / re- / pro- / per-" }, { label: "后缀", value: "-or / -ive / -acle" }],
    "前缀 + 词根 + 后缀 = 可推断的词义",
    [
      { id: "root", label: "词根 spect", hint: "来自拉丁语 specere“看”，是这一族单词的共同核心。" },
      { id: "prefix", label: "前缀", hint: "in- 向内、re- 再次、pro- 向前、per- 穿过；给“看”加方向。" },
      { id: "suffix", label: "后缀", hint: "-or 表人、-ive 表性质、-acle 表物；给单词换词性。" },
      { id: "words", label: "词族", hint: "inspect / respect / perspective / spectator / spectacle。" },
    ],
    [
      { id: "root", title: "词根", sub: "spect · 看", side: "left" },
      { id: "prefix", title: "方向前缀", sub: "in- / re- / pro- / per-", side: "right" },
      { id: "suffix", title: "词性后缀", sub: "-or / -ive / -acle", side: "left" },
      { id: "words", title: "词族", sub: "inspect · respect · perspective", side: "right" },
    ]),
  school("physics", "物理", "Ω", "#bdb1ff", "电场线与等势面", "物理 · 电磁实验室",
    "电场看不见，但可以用“力线”和“等高线”把它画出来：场线说方向，等势面说能量。",
    [{ label: "场强", value: "E = F / q" }, { label: "电势差", value: "U = E·d（匀强）" }, { label: "等势面", value: "U 相同" }],
    "E = F/q；沿电场线方向电势降低；等势面与电场线处处垂直",
    [
      { id: "chargeA", label: "正电荷", hint: "电场线从正电荷出发；正电荷受力方向与场强方向相同。" },
      { id: "chargeB", label: "负电荷", hint: "电场线终止于负电荷；负电荷受力方向与场强相反。" },
      { id: "field", label: "电场线", hint: "切线方向表示该点场强方向；越密表示场强越大。" },
      { id: "equipotential", label: "等势面", hint: "同一等势面上移动电荷不做功；等势面与电场线垂直。" },
    ],
    [
      { id: "chargeA", title: "正电荷", sub: "场线起点", side: "left" },
      { id: "chargeB", title: "负电荷", sub: "场线终点", side: "right" },
      { id: "field", title: "电场线", sub: "越密场越强", side: "left" },
      { id: "equipotential", title: "等势面", sub: "与场线垂直", side: "right" },
    ]),
  school("chemistry", "化学", "H₂", "#7ee7da", "元素周期表与原子结构", "高中化学 · CHEMISTRY LAB",
    "切换前 20 号元素，比较中性原子的基态电子排布。球和轨道只表示数目与层次。",
    [{ label: "当前元素", value: "Na / Cl" }, { label: "电子层", value: "K / L / M" }, { label: "最外层", value: "1 / 7" }],
    "中性原子中，质子数 = 电子数。质量数 = 质子数 + 中子数。",
    [
      { id: "nucleus", label: "原子核", hint: "质子数决定元素种类。氢-1 的原子核只有一个质子。" },
      { id: "shells", label: "电子层", hint: "K、L、M… 由内向外；每层最多容纳 2n² 个电子。" },
      { id: "outer", label: "最外层电子", hint: "影响主族元素的化学性质。Na 有 1 个，Cl 有 7 个。" },
      { id: "electrons", label: "核外电子", hint: "电子层不是固定轨道；这里只表示能量层次与数目。" },
    ],
    [
      { id: "nucleus", title: "原子核", sub: "质子 + 中子", side: "left" },
      { id: "shells", title: "电子层", sub: "K / L / M", side: "right" },
      { id: "outer", title: "最外层", sub: "Na: 1 · Cl: 7", side: "left" },
      { id: "electrons", title: "核外电子", sub: "2, 8, 1 / 2, 8, 7", side: "right" },
    ],
    [{ id: "na", label: "钠 Na" }, { id: "cl", label: "氯 Cl" }]),
  school("biology", "生物", "叶", "#b3ef95", "植物细胞：一座光合工厂", "生物 · 细胞实验室",
    "把细胞看成一座工厂：细胞壁是围墙，叶绿体是车间，线粒体是发电机，液泡是仓库。",
    [{ label: "细胞器", value: "各司其职" }, { label: "能量转换", value: "光能 → 化学能" }, { label: "边界", value: "选择透过性" }],
    "6CO₂ + 6H₂O →（光照、叶绿体）C₆H₁₂O₆ + 6O₂",
    [
      { id: "wall", label: "细胞壁", hint: "主要成分纤维素，支持和保护细胞；动物细胞没有细胞壁。" },
      { id: "chloroplast", label: "叶绿体", hint: "光合作用的场所，含叶绿素等色素，吸收光能。" },
      { id: "nucleus", label: "细胞核", hint: "储存遗传信息，是细胞代谢和遗传的控制中心。" },
      { id: "mitochondria", label: "线粒体", hint: "有氧呼吸的主要场所，被称为“动力车间”。" },
      { id: "vacuole", label: "液泡", hint: "成熟植物细胞常有大液泡，储存细胞液，维持渗透压。" },
    ],
    [
      { id: "wall", title: "细胞壁", sub: "支持与保护", side: "left" },
      { id: "chloroplast", title: "叶绿体", sub: "光合车间", side: "right" },
      { id: "nucleus", title: "细胞核", sub: "控制中心", side: "left" },
      { id: "mitochondria", title: "线粒体", sub: "动力车间", side: "right" },
      { id: "vacuole", title: "液泡", sub: "细胞液仓库", side: "left" },
    ]),
  school("history", "历史", "史", "#ffd095", "朝代螺旋：制度如何累积", "历史 · 时间实验室",
    "历史不是一条直线：每条制度都在前朝的基础上加一层，又在下一轮循环里被重新校准。",
    [{ label: "秦", value: "郡县制" }, { label: "汉", value: "推恩令" }, { label: "唐", value: "三省六部" }, { label: "宋", value: "崇文抑武" }],
    "中央集权 ↑ · 选官制度 ↓ 门阀 · 经济重心南移",
    [
      { id: "qin", label: "秦", hint: "公元前 221 年统一六国，推行郡县制，书同文、车同轨。" },
      { id: "han", label: "汉", hint: "推恩令削弱诸侯，丝绸之路连通西域，儒学成为正统。" },
      { id: "tang", label: "唐", hint: "三省六部制、科举制完善，长安成为国际都会。" },
      { id: "song", label: "宋", hint: "崇文抑武、商业繁荣，经济重心完成南移。" },
      { id: "ming", label: "明", hint: "废丞相、设内阁，郑和下西洋；海禁与朝贡并行。" },
    ],
    [
      { id: "qin", title: "秦", sub: "统一与郡县", side: "left" },
      { id: "han", title: "汉", sub: "推恩与丝路", side: "right" },
      { id: "tang", title: "唐", sub: "科举与长安", side: "left" },
      { id: "song", title: "宋", sub: "崇文与商业", side: "right" },
      { id: "ming", title: "明", sub: "内阁与远航", side: "left" },
    ]),
  school("geography", "地理", "◎", "#8ce6f5", "三圈环流与地球的呼吸", "地理 · 大气实验室",
    "太阳把赤道烤热、把极地冻冷；地球自转一偏，空气便分成三个环流圈，把热量带向全球。",
    [{ label: "赤道", value: "低压 · 上升" }, { label: "副热带", value: "高压 · 下沉" }, { label: "极地", value: "高压 · 下沉" }],
    "受热不均 + 地转偏向力 → 三圈环流（低纬、中纬、高纬）",
    [
      { id: "globe", label: "地球", hint: "太阳辐射随纬度递减，是大气运动的根本热源差异。" },
      { id: "equator", label: "赤道", hint: "受热最多，空气上升，近地面形成赤道低气压带。" },
      { id: "tropics", label: "副热带", hint: "高空气流堆积下沉，近地面形成副热带高气压带。" },
      { id: "polar", label: "极地", hint: "终年寒冷，空气下沉，形成极地高气压带。" },
      { id: "sun", label: "太阳", hint: "提供能量；地轴倾斜使太阳直射点随季节移动。" },
    ],
    [
      { id: "globe", title: "地球", sub: "受热不均", side: "left" },
      { id: "equator", title: "赤道", sub: "上升 · 低压", side: "right" },
      { id: "tropics", title: "副热带", sub: "下沉 · 高压", side: "left" },
      { id: "polar", title: "极地", sub: "下沉 · 高压", side: "right" },
      { id: "sun", title: "太阳", sub: "能量来源", side: "left" },
    ]),
  school("kaoyan408", "408", "408", "#ffb454", "存储金字塔与程序局部性", "408 · 计算机组成实验室",
    "CPU 很快，主存很慢；程序之所以还能跑得快，是因为它总在一小段时间里反复访问一小块数据。",
    [{ label: "L1", value: "≈ 4 周期" }, { label: "L2", value: "≈ 12 周期" }, { label: "主存", value: "≈ 200 周期" }],
    "AMAT = 命中时间 + 缺失率 × 缺失代价；局部性 = 时间局部性 + 空间局部性",
    [
      { id: "cpu", label: "CPU", hint: "执行指令、发起访存；寄存器与 L1 紧挨着。", },
      { id: "l1", label: "L1 Cache", hint: "最快、最小；通常分指令 Cache 与数据 Cache。" },
      { id: "l2", label: "L2 / L3 Cache", hint: "容量更大、速度稍慢；多核常共享 L3。" },
      { id: "ram", label: "主存 DRAM", hint: "容量大、延迟高；按 Cache 行成块读入。" },
      { id: "bus", label: "总线", hint: "地址、数据、控制信号在 CPU 与存储间往返。" },
    ],
    [
      { id: "cpu", title: "CPU", sub: "发起访存", side: "left" },
      { id: "l1", title: "L1", sub: "最快 / 最小", side: "right" },
      { id: "l2", title: "L2 · L3", sub: "更大 / 稍慢", side: "left" },
      { id: "ram", title: "主存", sub: "容量大 / 延迟高", side: "right" },
      { id: "bus", title: "总线", sub: "地址 · 数据 · 控制", side: "left" },
    ]),
  island("datastruct", "数据结构", "DS", "#9be7ff", "二叉搜索树：把比较变成路径", "数据结构 · 树与查找实验室",
    "从根开始，每一次比较都决定向左还是向右；中序遍历把 BST 还原成一条递增的序列。查找的代价，就是树高。",
    [{ label: "结点", value: "7 个关键字" }, { label: "树高", value: "3" }, { label: "遍历", value: "O(n)" }],
    "左小右大；中序遍历 = 2, 4, 6, 8, 10, 12, 14；查找 O(h)",
    [
      { id: "root", label: "根结点 8", hint: "第一个比较对象；比 8 小往左走，比 8 大往右走。" },
      { id: "left", label: "左子树 4", hint: "左子树所有关键字都小于根：4 下面还有 2 和 6。" },
      { id: "right", label: "右子树 12", hint: "右子树所有关键字都大于根：12 下面还有 10 和 14。" },
      { id: "path", label: "遍历路径", hint: "切换“中序 / 先序”，光球会按不同顺序经过结点；中序得到递增序列。" },
    ],
    [
      { id: "root", title: "根结点", sub: "8 · 第一个比较", side: "left" },
      { id: "left", title: "左子树", sub: "4 / 2 / 6 < 8", side: "left" },
      { id: "right", title: "右子树", sub: "12 / 10 / 14 > 8", side: "right" },
      { id: "path", title: "遍历路径", sub: "中序 / 先序切换", side: "right" },
    ],
    [{ id: "inorder", label: "中序遍历" }, { id: "preorder", label: "先序遍历" }]),
  island("politics", "政治", "政", "#ff9d7a", "三层塔：生产力、生产关系与上层建筑", "政治 · 历史唯物主义实验室",
    "把社会想成一座三层塔：底层是生产力，中层是生产关系，顶层是上层建筑；底层一动，整座塔都会重新找平衡。",
    [{ label: "底层", value: "生产力" }, { label: "中层", value: "生产关系" }, { label: "顶层", value: "上层建筑" }],
    "生产力决定生产关系，生产关系反作用于生产力；经济基础决定上层建筑",
    [
      { id: "productive", label: "生产力", hint: "劳动者、劳动资料、劳动对象；衡量社会进步的根本尺度。" },
      { id: "relations", label: "生产关系", hint: "生产资料所有制、人与人的关系、产品分配方式。" },
      { id: "superstructure", label: "上层建筑", hint: "政治法律制度、思想观念与意识形态；由经济基础决定。" },
      { id: "dialectic", label: "矛盾运动", hint: "生产力与生产关系、经济基础与上层建筑的矛盾推动社会发展。" },
    ],
    [
      { id: "productive", title: "生产力", sub: "底层 / 根本动力", side: "left" },
      { id: "relations", title: "生产关系", sub: "中层 / 反作用", side: "right" },
      { id: "superstructure", title: "上层建筑", sub: "顶层 / 制度与观念", side: "left" },
      { id: "dialectic", title: "矛盾运动", sub: "推动社会形态更替", side: "right" },
    ]),
  island("discrete", "离散数学", "⋈", "#b9a7ff", "图：把关系画成路", "离散数学 · 图论实验室",
    "把“谁连着谁”抽成点和线，许多问题就会突然变得可见：连通、最短路径、着色、匹配。",
    [{ label: "顶点", value: "V" }, { label: "边", value: "E" }, { label: "路径", value: "交替序列" }],
    "G = (V, E)；握手定理：∑deg(v) = 2|E|",
    [
      { id: "vertices", label: "顶点", hint: "表示对象；可以是人、城市、状态或课程。" },
      { id: "edges", label: "边", hint: "表示对象之间的关系；可有向、带权、带标签。" },
      { id: "path", label: "路径", hint: "顶点与边交替出现的序列；简单路径不重复顶点。" },
      { id: "component", label: "连通分量", hint: "极大连通子图；无向图连通当且仅当只有一个连通分量。" },
    ],
    [
      { id: "vertices", title: "顶点 V", sub: "对象", side: "left" },
      { id: "edges", title: "边 E", sub: "关系", side: "right" },
      { id: "path", title: "路径", sub: "可达性", side: "left" },
      { id: "component", title: "连通分量", sub: "极大连通子图", side: "right" },
    ]),
  island("pvz", "PvZ", "☀", "#9be564", "草坪夜班：阳光与防线", "PvZ · 草坪实验室",
    "草坪是一条生产线：阳光是预算，前排是缓冲，后排是输出；每一格都在回答“先花还是后花”。",
    [{ label: "阳光", value: "资源" }, { label: "前排", value: "缓冲" }, { label: "输出", value: "时间" }],
    "资源（阳光）→ 防线（空间）→ 输出（时间）→ 波次管理",
    [
      { id: "sun", label: "阳光", hint: "生产阳光的植物是经济基础；越早建立，复利越大。" },
      { id: "frontline", label: "前排", hint: "坚果/高耐久单位吸收伤害，为后排争取输出时间。" },
      { id: "shooters", label: "后排射手", hint: "持续输出；需要保护，避免被快速突破。" },
      { id: "wallnuts", label: "防御单元", hint: "成本低、阻挡强；放在僵尸接触的第一格。" },
      { id: "zombies", label: "僵尸波次", hint: "压力随时间递增；提前为下一波留阳光。" },
    ],
    [
      { id: "sun", title: "阳光", sub: "经济 / 复利", side: "left" },
      { id: "frontline", title: "前排", sub: "用空间换时间", side: "right" },
      { id: "shooters", title: "后排输出", sub: "持续伤害", side: "left" },
      { id: "wallnuts", title: "防御单元", sub: "低成本阻挡", side: "right" },
      { id: "zombies", title: "波次压力", sub: "时间轴", side: "left" },
    ]),
  island("minecraft", "Minecraft", "▦", "#f2b56b", "红石反相器：0 与 1 的握手", "Minecraft · 红石实验室",
    "红石火把会把输入“反过来”：输入亮，它熄灭；输入灭，它点亮。一个非门，就是数字电路的第一块积木。",
    [{ label: "输入", value: "0 / 1" }, { label: "输出", value: "1 / 0" }, { label: "延时", value: "中继器" }],
    "NOT：0 → 1，1 → 0；中继器用于延长信号与增加延时",
    [
      { id: "torch", label: "红石火把", hint: "反相核心：附着方块被充能时，火把熄灭。" },
      { id: "repeater", label: "红石中继器", hint: "单向传输、延长信号；右键可调延时档位。" },
      { id: "dust", label: "红石线", hint: "传递信号强度 0–15；每经过一格减弱 1。" },
      { id: "lamp", label: "红石灯", hint: "收到充能信号时点亮；可作为输出指示。" },
    ],
    [
      { id: "torch", title: "红石火把", sub: "非门 / 反相", side: "left" },
      { id: "repeater", title: "中继器", sub: "单向 / 延时", side: "right" },
      { id: "dust", title: "红石线", sub: "强度 0–15", side: "left" },
      { id: "lamp", title: "红石灯", sub: "输出指示", side: "right" },
    ],
    [{ id: "off", label: "输入 0 · 灯灭" }, { id: "on", label: "输入 1 · 灯亮" }]),
  island("wzry", "王者", "王", "#ff8a5c", "峡谷沙盘：兵线、视野与资源", "王者 · 峡谷实验室",
    "峡谷不是一张打架地图，而是一张资源地图：兵线给经验，视野给信息，资源给节奏。",
    [{ label: "三路", value: "对抗 / 中路 / 发育" }, { label: "河道", value: "视野与资源" }, { label: "资源", value: "暴君 / 主宰" }],
    "线权 → 视野 → 资源 → 团战 → 推进",
    [
      { id: "lanes", label: "三条分路", hint: "对抗路、中路、发育路；兵线是经验与经济的稳定来源。" },
      { id: "river", label: "河道", hint: "连接两片野区；河蟹、视野与遭遇战的高频区域。" },
      { id: "towers", label: "防御塔", hint: "提供视野与保护，也是地图推进的锚点。" },
      { id: "tyrant", label: "暴君 / 主宰", hint: "团队资源；拿资源前先确认线权与视野。" },
      { id: "base", label: "基地", hint: "最终目标；兵线推进与团战结果共同决定能否结束比赛。" },
    ],
    [
      { id: "lanes", title: "兵线", sub: "经验 / 经济", side: "left" },
      { id: "river", title: "河道", sub: "视野 / 遭遇", side: "right" },
      { id: "towers", title: "防御塔", sub: "地图锚点", side: "left" },
      { id: "tyrant", title: "暴君 / 主宰", sub: "团队资源", side: "right" },
      { id: "base", title: "基地", sub: "推进终点", side: "left" },
    ]),
  island("lol", "LOL", "L", "#7fb8ff", "召唤师战术板：视野与兵线", "LOL · 战术实验室",
    "线权决定你能先动，眼位决定你动得安不安全，资源决定这一动的收益有多大。",
    [{ label: "三路", value: "上 / 中 / 下" }, { label: "视野", value: "眼位 / 扫描" }, { label: "资源", value: "小龙 / 大龙" }],
    "线权 → 视野 → 资源 → 团战；视野 = 信息优势",
    [
      { id: "lanes", label: "三路", hint: "上中下三路；线权意味着先推完线、先支援。" },
      { id: "vision", label: "视野", hint: "守卫与扫描控制关键路口；视野优势转化为决策优势。" },
      { id: "minions", label: "兵线", hint: "补刀获取经济；兵线位置决定回城与游走窗口。" },
      { id: "jungle", label: "野区", hint: "打野路线、野怪刷新与反野，构成前中期的节奏。" },
      { id: "dragon", label: "小龙 / 大龙", hint: "团队资源；需要线权、视野与人员状态同时支持。" },
    ],
    [
      { id: "lanes", title: "三路", sub: "线权", side: "left" },
      { id: "vision", title: "视野", sub: "眼位 / 扫描", side: "right" },
      { id: "minions", title: "兵线", sub: "经济 / 窗口", side: "left" },
      { id: "jungle", title: "野区", sub: "节奏", side: "right" },
      { id: "dragon", title: "龙区", sub: "团队资源", side: "left" },
    ]),
  island("genshin", "原神", "原", "#8fe3c8", "元素反应轮盘", "原神 · 元素实验室",
    "七种元素不是七个标签，而是一套反应语法：先挂上一种元素，再用另一种触发反应，伤害与功能就变了。",
    [{ label: "元素", value: "七种" }, { label: "附着", value: "反应的前提" }, { label: "反应", value: "蒸发 / 融化 / 超载 …" }],
    "水 + 火 = 蒸发；火 + 冰 = 融化；火 + 雷 = 超载",
    [
      { id: "pyro", label: "火 Pyro", hint: "可触发蒸发、融化、超载、燃烧；与草反应生成燃烧。" },
      { id: "hydro", label: "水 Hydro", hint: "与火触发蒸发（×2），与冰冻结，与雷感电。" },
      { id: "anemo", label: "风 Anemo", hint: "扩散：把已附着元素传播到周围敌人。" },
      { id: "electro", label: "雷 Electro", hint: "与火超载、与水感电、与冰超导、与草激化。" },
      { id: "dendro", label: "草 Dendro", hint: "与水绽放、与雷激化、与火燃烧。" },
      { id: "cryo", label: "冰 Cryo", hint: "与水冻结，与火融化，与雷超导。" },
      { id: "geo", label: "岩 Geo", hint: "与多种元素结晶，生成可拾取护盾。" },
    ],
    [
      { id: "pyro", title: "火", sub: "蒸发 / 融化 / 超载", side: "left" },
      { id: "hydro", title: "水", sub: "蒸发 / 冻结 / 感电", side: "right" },
      { id: "anemo", title: "风", sub: "扩散", side: "left" },
      { id: "electro", title: "雷", sub: "超载 / 感电 / 激化", side: "right" },
      { id: "dendro", title: "草", sub: "绽放 / 激化 / 燃烧", side: "left" },
      { id: "cryo", title: "冰", sub: "冻结 / 融化 / 超导", side: "right" },
      { id: "geo", title: "岩", sub: "结晶 / 护盾", side: "left" },
    ],
    [{ id: "vaporize", label: "蒸发" }, { id: "melt", label: "融化" }, { id: "overload", label: "超载" }]),
  island("wuthering", "鸣潮", "鸣", "#c4b5fd", "声骸与协奏：战斗的呼吸", "鸣潮 · 声骸实验室",
    "把战斗看成一条能量循环：声骸提供属性与效果，协奏能量积累到阈值，角色切换触发延奏与变奏。",
    [{ label: "声骸", value: "属性 / 效果" }, { label: "协奏", value: "能量循环" }, { label: "延奏", value: "切人触发" }],
    "共鸣效率 ↑ → 协奏能量积累 ↑ → 延奏 / 变奏循环",
    [
      { id: "echo", label: "声骸", hint: "装备在角色身上的战斗单元，提供属性、套装效果与主动技能。" },
      { id: "resonance", label: "共鸣效率", hint: "影响协奏能量获取速度，让循环更顺。" },
      { id: "concerto", label: "协奏能量", hint: "积累到阈值后，切换角色可触发延奏效果。" },
      { id: "forte", label: "共鸣回路", hint: "角色自身的专属能量条；攒满后强化特定技能。" },
    ],
    [
      { id: "echo", title: "声骸", sub: "属性 / 效果", side: "left" },
      { id: "resonance", title: "共鸣效率", sub: "循环润滑剂", side: "right" },
      { id: "concerto", title: "协奏能量", sub: "切人触发", side: "left" },
      { id: "forte", title: "共鸣回路", sub: "角色专属能量", side: "right" },
    ]),
  island("delta", "三角洲", "Δ", "#ffb86b", "撤离倒计时：风险与收益", "三角洲 · 撤离实验室",
    "撤离玩法的核心不是击杀数，而是“带出去多少”：背包价值、撤离路线与时间，三者一起决定这一局。",
    [{ label: "撤离点", value: "时间窗口" }, { label: "背包", value: "价值 / 容量" }, { label: "风险", value: "路线 / 遭遇" }],
    "期望收益 = 带出价值 × 成功率 − 装备成本",
    [
      { id: "extract", label: "撤离点", hint: "有开放条件与时间窗口；提前规划路线比临时找点更稳。" },
      { id: "crate", label: "物资箱", hint: "高价值物资往往在热点区域，收益与遭遇概率同步上升。" },
      { id: "hazard", label: "危险区", hint: "交火、信息暴露与地形风险；声音和光线会暴露位置。" },
      { id: "route", label: "撤离路线", hint: "根据背包价值、护甲状态与剩余时间动态选择。" },
      { id: "beacon", label: "信号 / 烟幕", hint: "标记与掩护工具；撤离阶段用来争取时间。" },
    ],
    [
      { id: "extract", title: "撤离点", sub: "时间窗口", side: "left" },
      { id: "crate", title: "物资", sub: "收益与风险", side: "right" },
      { id: "hazard", title: "危险区", sub: "交火 / 暴露", side: "left" },
      { id: "route", title: "路线", sub: "动态选择", side: "right" },
      { id: "beacon", title: "信号 / 烟幕", sub: "争取时间", side: "left" },
    ]),
  island("java", "Java", "☕", "#ff9f7a", "JVM 内存与可达性", "Java · 虚拟机实验室",
    "对象住在堆里，变量住在栈里；垃圾回收器不猜“你还要不要”，它只从 GC Roots 出发看还能不能走到。",
    [{ label: "堆", value: "对象 / 新生代 / 老年代" }, { label: "栈", value: "局部变量 / 栈帧" }, { label: "GC", value: "可达性分析" }],
    "GC Roots → 引用链 → 可达对象；不可达对象才可回收",
    [
      { id: "heap", label: "堆", hint: "对象实例主要分配在堆；新生代 Eden / Survivor 与老年代。" },
      { id: "metaspace", label: "元空间", hint: "存放类元信息；JDK 8 起方法区由元空间实现。" },
      { id: "stack", label: "虚拟机栈", hint: "每个线程私有；保存栈帧、局部变量表、操作数栈。" },
      { id: "roots", label: "GC Roots", hint: "栈引用、静态引用、常量引用、JNI 引用等，是可达性分析的起点。" },
      { id: "gc", label: "垃圾回收", hint: "从 GC Roots 出发标记可达对象；不可达对象才被回收。" },
    ],
    [
      { id: "heap", title: "堆", sub: "对象的主场", side: "left" },
      { id: "metaspace", title: "元空间", sub: "类元信息", side: "right" },
      { id: "stack", title: "栈", sub: "线程私有", side: "left" },
      { id: "roots", title: "GC Roots", sub: "可达性起点", side: "right" },
      { id: "gc", title: "GC", sub: "标记 / 清除", side: "left" },
    ]),
  island("computer", "电脑", ">_", "#8fe0a8", "主机透视：先供电，后系统", "电脑急诊室 · 硬件实验室",
    "一台电脑是一个供电—计算—存储的链条：先确认电到了，再确认自检过了，最后才谈系统和数据。",
    [{ label: "供电", value: "PSU" }, { label: "计算", value: "CPU / GPU / RAM" }, { label: "存储", value: "SSD / HDD" }],
    "供电 → 自检 → 引导 → 系统 → 应用",
    [
      { id: "psu", label: "电源 PSU", hint: "先查市电、电源线、开关与电源输出；供电不稳会导致随机重启。" },
      { id: "cpu", label: "CPU 与散热", hint: "过热会降频或关机；排查时注意风扇、硅脂与散热器安装。" },
      { id: "ram", label: "内存", hint: "接触不良会蓝屏或不亮；可先断电、重新插拔、单条测试。" },
      { id: "ssd", label: "SSD / 硬盘", hint: "系统盘空间、健康度与引导分区；数据先备份再修复。" },
      { id: "gpu", label: "显卡", hint: "显示输出、供电接口与驱动；黑屏时先确认显示线接在正确接口。" },
    ],
    [
      { id: "psu", title: "电源", sub: "先确认供电", side: "left" },
      { id: "cpu", title: "CPU", sub: "计算与散热", side: "right" },
      { id: "ram", title: "内存", sub: "重新插拔", side: "left" },
      { id: "ssd", title: "SSD", sub: "系统与数据", side: "right" },
      { id: "gpu", title: "显卡", sub: "显示输出", side: "left" },
    ]),
];

const organization=PRINCIPLES.find(p=>p.id==="kaoyan408");
organization.name="计算机组成原理";
organization.lead="沿 CPU 到主存的路径观察缓存。程序常在短时间内访问相同或相邻的数据。周期数为示例。";
organization.concepts[1]={level:"基础",term:"Cache 行与块内偏移",en:"Cache line",diagram:"memory",
 definition:"缓存以固定大小的块交换数据。块内偏移用来找到块中具体的字节。",
 intuition:"把每一行当成有编号的抽屉。先选抽屉，再数到要取的字节。",formula:"按字节编址，64 B 一块，偏移占 log₂ 64 = 6 位",
 hook:"先确定编址单位，再看一块有多少个单位。",check:{q:"从地址 0 开始划块，地址 70 在哪一块？",a:"块号 1，块内偏移 6。"}};
organization.concepts[2]={level:"进阶",term:"平均访存时间",en:"AMAT",diagram:"balance",
 definition:"单级 Cache 中，每次访问先花命中时间，未命中时还需额外的缺失代价。",
 intuition:"先检查手边的资料，找不到才去书库。每次都要花检查时间，只有部分访问要去书库。",
 formula:"AMAT = 命中时间 + 缺失率 × 额外缺失代价",hook:"确认题中的缺失时间是否已经包含查询时间。",
 check:{q:"命中耗时 2 ns，命中率 95%，缺失额外花 60 ns，平均耗时是多少？",a:"2 + 0.05 × 60 = 5 ns。"}};
PRINCIPLES.push(...newLabs);
addLessons(PRINCIPLES);
export const PRINCIPLES_BY_ID = Object.fromEntries(PRINCIPLES.map((item) => [item.id, item]));
export const PRINCIPLES_SCHOOL = PRINCIPLES.filter((item) => item.group === "school");
export const PRINCIPLES_ISLAND = PRINCIPLES.filter((item) => item.group === "island");

/* 九间社团 / 答案群岛空间 → 3D 原理实验室主题 */
export const LAB_PRINCIPLE = ["chinese", "math", "english", "physics", "chemistry", "biology", "history", "geography", "kaoyan408"];
export const SPACE_PRINCIPLE = {
  kaoyan408: "kaoyan408", "kaoyan-math": "math", "kaoyan-english": "english",
  "english-kaoyan": "english", "english-cet4": "english", "english-cet6": "english",
  "kaoyan-politics": "politics", "kaoyan-discrete": "discrete",
  "plants-vs-zombies": "pvz", minecraft: "minecraft", wzry: "wzry", lol: "lol",
  genshin: "genshin", wuthering: "wuthering", delta: "delta", java: "java", computer: "computer",
};

export function principleForSpace(id) {
  return SPACE_PRINCIPLE[id] || "kaoyan408";
}

export function principleForLab(index) {
  return LAB_PRINCIPLE[index] || "kaoyan408";
}

refine(PRINCIPLES_BY_ID);

addChapters(PRINCIPLES_BY_ID);
extendCourses(PRINCIPLES_BY_ID);
