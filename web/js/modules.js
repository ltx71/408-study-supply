/* 本文件（答案群岛 / 答案群岛）代码、文案与视觉设计版权归 罗天祥 所有。© 2026 罗天祥 */
/**
 * 每个空间的“自己的东西”：视频训练、连招卡、反制表、工具、检查清单。
 * 视频不搬运、不嵌入第三方录像，只提供 B 站搜索入口；缩略图由 CSS 绘制。
 */
export const biliSearch = (query) => "https://search.bilibili.com/all?keyword=" + encodeURIComponent(query);

export const SPACE_MODULES = {
  "kaoyan-math": [
    {
      type: "tool", action: "calculator", title: "科学计算器",
      text: "sin / cos / tan、log / ln、√、π、括号、DEG/RAD；常驻在数学舱右下角。",
      tag: "常驻工具",
    },
    {
      type: "formula", title: "公式不是用来背的",
      items: [
        { label: "第一个重要极限", formula: "lim x→0 sin x / x = 1" },
        { label: "牛顿-莱布尼茨", formula: "∫ₐᵇ f(x)dx = F(b)-F(a)" },
        { label: "链式法则", formula: "d/dx f(g(x)) = f'(g(x))g'(x)" },
      ],
    },
    {
      type: "video", title: "看一遍，再推一遍",
      items: [
        { title: "极限的直觉：为什么 sin x / x → 1", meta: "B站搜索 · 8 min", query: "考研数学 极限 sinx x 几何直观", art: "lim" },
        { title: "积分到底在累加什么", meta: "B站搜索 · 12 min", query: "考研数学 定积分 几何意义", art: "∫" },
        { title: "线代：换基的直觉", meta: "B站搜索 · 10 min", query: "考研数学 线性代数 换基 直观", art: "A" },
      ],
    },
  ],
  "english-kaoyan": [
    {
      type: "video", title: "长难句拆解",
      items: [
        { title: "先找主句：长难句的骨架", meta: "B站搜索 · 10 min", query: "考研英语 长难句 主干 拆分", art: "S" },
        { title: "阅读态度题：作者到底站哪边", meta: "B站搜索 · 8 min", query: "考研英语 阅读 态度题 技巧", art: "T" },
      ],
    },
    {
      type: "tips", title: "三岛航线卡",
      items: [
        { title: "熟词僻义", text: "address 不只是“地址”，在阅读里常表示“处理/探讨”。" },
        { title: "同义替换", text: "正确选项往往是原文的同义改写，而不是原词复现。" },
        { title: "长句顺序", text: "先主句，再从句，最后插入语；不要从第一个词硬翻。" },
      ],
    },
  ],
  "english-cet4": [
    {
      type: "video", title: "四级听力 / 阅读",
      items: [
        { title: "听力场景词：校园与职场", meta: "B站搜索 · 12 min", query: "四级听力 场景词 技巧", art: "耳" },
        { title: "阅读匹配题：先题干后原文", meta: "B站搜索 · 9 min", query: "四级阅读 匹配题 技巧", art: "读" },
      ],
    },
    {
      type: "tips", title: "四级岛规则",
      items: [
        { title: "听力先看选项", text: "利用读题时间圈出人名、数字、转折词。" },
        { title: "翻译求稳", text: "先保证主谓宾完整，再考虑高级表达。" },
        { title: "作文结构", text: "观点—原因—例子—总结；模板只做骨架。" },
      ],
    },
  ],
  "english-cet6": [
    {
      type: "video", title: "六级进阶",
      items: [
        { title: "近义词辨析：看搭配和语气", meta: "B站搜索 · 11 min", query: "六级 近义词辨析 搭配 技巧", art: "≈" },
        { title: "六级阅读：抽象名词怎么读", meta: "B站搜索 · 9 min", query: "六级阅读 抽象名词 技巧", art: "A" },
      ],
    },
    {
      type: "tips", title: "六级岛规则",
      items: [
        { title: "完形先逻辑", text: "转折、因果、并列关系往往比词义更早决定答案。" },
        { title: "写作求准确", text: "高级词用错，不如用准确的普通词。" },
        { title: "听力跟意群", text: "不要逐词翻译，跟着意群和重音走。" },
      ],
    },
  ],
  "kaoyan-politics": [
    {
      type: "timeline", title: "年代广播站",
      items: [
        { year: "1921", text: "中国共产党成立" },
        { year: "1949", text: "中华人民共和国成立" },
        { year: "1978", text: "改革开放" },
        { year: "2012", text: "中国特色社会主义进入新时代" },
        { year: "2021", text: "全面建成小康社会" },
      ],
    },
    {
      type: "video", title: "把概念讲成人话",
      items: [
        { title: "马原：量变与质变", meta: "B站搜索 · 9 min", query: "考研政治 马原 量变质变 讲解", art: "量" },
        { title: "史纲时间线怎么记", meta: "B站搜索 · 12 min", query: "考研政治 史纲 时间线 记忆", art: "史" },
      ],
    },
    {
      type: "tips", title: "选择题排除法",
      items: [
        { title: "绝对化", text: "“唯一”“完全”“彻底”这类词要警惕。" },
        { title: "主体错位", text: "看清是党、政府、人民还是市场的作用。" },
        { title: "时态错位", text: "已经完成、正在推进、未来目标不能混。" },
      ],
    },
  ],
  "kaoyan-discrete": [
    {
      type: "tool", action: "graph", title: "关系图实验室",
      text: "把集合、关系和图摊开看；先画图，再证明。",
      tag: "可视化",
    },
    {
      type: "tips", title: "证明工具箱",
      items: [
        { title: "反例优先", text: "判断“是否”时，先找一个最小的反例。" },
        { title: "握手定理", text: "所有顶点度数之和 = 2 × 边数；奇度点个数为偶数。" },
        { title: "树", text: "n 个点的连通无环图恰好 n-1 条边。" },
      ],
    },
    {
      type: "video", title: "离散数学可视化",
      items: [
        { title: "关系性质：自反/对称/传递", meta: "B站搜索 · 10 min", query: "离散数学 关系 自反 对称 传递 讲解", art: "R" },
        { title: "图论：欧拉回路与哈密顿", meta: "B站搜索 · 12 min", query: "离散数学 图论 欧拉 哈密顿", art: "G" },
      ],
    },
  ],
  "plants-vs-zombies": [
    {
      type: "tool", action: "lawn", title: "草坪沙盘",
      text: "点格子摆植物，先算阳光，再排防线。",
      tag: "互动工具",
    },
    {
      type: "video", title: "草坪训练",
      items: [
        { title: "开局 3 分钟：阳光经济", meta: "B站搜索 · 8 min", query: "植物大战僵尸 开局 阳光 经济 教学", art: "☀" },
        { title: "无尽模式阵容思路", meta: "B站搜索 · 15 min", query: "植物大战僵尸 无尽 阵容 教学", art: "无" },
        { title: "高燃剪辑：草坪名场面", meta: "B站搜索 · 剪辑", query: "植物大战僵尸 高燃 剪辑", art: "燃" },
      ],
    },
    {
      type: "table", title: "植物分工表", columns: ["植物", "定位", "什么时候用"],
      rows: [
        ["向日葵", "经济", "开局优先，保证后续阳光"],
        ["豌豆射手", "持续输出", "稳住单行，配合坚果"],
        ["坚果墙", "阻挡", "前排拖时间，保护输出"],
        ["樱桃炸弹", "爆发", "僵尸密集或危急时"],
        ["寒冰射手", "控制", "需要减速换输出时间"],
      ],
    },
  ],
  "minecraft": [
    {
      type: "table", title: "开局合成表", columns: ["目标", "材料", "备注"],
      rows: [
        ["工作台", "4 木板", "一切合成的起点"],
        ["木镐", "3 木板 + 2 木棍", "先挖石头"],
        ["石镐", "3 圆石 + 2 木棍", "可以挖铁"],
        ["火把", "木棍 + 煤/木炭", "矿洞照明"],
      ],
    },
    {
      type: "video", title: "方块训练",
      items: [
        { title: "红石入门：信号与逻辑", meta: "B站搜索 · 12 min", query: "我的世界 红石 入门 逻辑", art: "红" },
        { title: "生存第一天最优路线", meta: "B站搜索 · 10 min", query: "我的世界 生存 第一天 路线", art: "木" },
        { title: "高燃剪辑：红石机械", meta: "B站搜索 · 剪辑", query: "我的世界 红石 机械 高燃", art: "燃" },
      ],
    },
    {
      type: "tips", title: "生存检查清单",
      items: [
        { title: "先床后矿", text: "重生点比钻石更重要。" },
        { title: "带水桶", text: "水能缓冲掉落、推怪、做电梯。" },
        { title: "红石有方向", text: "信号强弱、元件朝向和延迟都要考虑。" },
      ],
    },
  ],
  "wzry": [
    {
      type: "video", title: "峡谷训练营",
      items: [
        { title: "对线细节：第一波线怎么处理", meta: "B站搜索 · 10 min", query: "王者荣耀 对线 第一波线 细节 教学", art: "线" },
        { title: "打野节奏：1 分钟到 4 分钟", meta: "B站搜索 · 12 min", query: "王者荣耀 打野 节奏 开局 教学", art: "野" },
        { title: "团战切后排：绕后角度", meta: "B站搜索 · 9 min", query: "王者荣耀 团战 切后排 绕后 教学", art: "团" },
        { title: "高燃剪辑：KPL 名场面", meta: "B站搜索 · 剪辑", query: "王者荣耀 KPL 高燃 剪辑", art: "燃" },
      ],
    },
    {
      type: "tips", title: "连招卡 · 示例",
      items: [
        { title: "赵云", text: "3 技能起手 → 2 减速 → 1 突进 → 普攻取消后摇；具体看冷却和位移。" },
        { title: "花木兰", text: "轻剑 2 段位移接近 → 1 技能标记 → 切换重剑打沉默；注意重剑蓄力时机。" },
        { title: "貂蝉", text: "2 技能进场 → 3 技能开阵 → 1 技能叠被动；靠走位躲控制，不要站桩。" },
      ],
    },
    {
      type: "table", title: "OP 位怎么反制（思路示例）", columns: ["强势点", "为什么难打", "反制思路"],
      rows: [
        ["高机动刺客", "位移多、切后排快", "强控/张良东皇类压制，抱团别落单"],
        ["持续回复战士", "换血久、难击杀", "制裁/梦魇减疗，拉扯骗技能"],
        ["长手消耗法师", "清线快、压塔强", "绕后强开，别在正面吃消耗"],
        ["爆发射手", "后期伤害高", "前期针对发育，团战先卡位置"],
      ],
    },
  ],
  "lol": [
    {
      type: "video", title: "峡谷战术室",
      items: [
        { title: "视野课：什么时候该做深眼", meta: "B站搜索 · 12 min", query: "英雄联盟 视野 教学 深眼 时机", art: "眼" },
        { title: "兵线课：慢推、快推、回推", meta: "B站搜索 · 10 min", query: "英雄联盟 兵线 慢推 快推 教学", art: "线" },
        { title: "高燃剪辑：世界赛名场面", meta: "B站搜索 · 剪辑", query: "英雄联盟 世界赛 高燃 剪辑", art: "燃" },
      ],
    },
    {
      type: "checklist", title: "打团前 20 秒检查", items: [
        "大龙/小龙还有多久刷新？",
        "关键控制和大招是否在手？",
        "侧翼和后方有没有视野？",
        "兵线是否推出去，输了团会不会直接掉高地？",
      ],
    },
    {
      type: "table", title: "对位反制思路", columns: ["类型", "强势点", "反制"],
      rows: [
        ["高爆发刺客", "秒后排", "控制链/秒表/抱团"],
        ["长手消耗", "压线", "强开/绕后/回复"],
        ["坦克前排", "抗伤开团", "风筝/百分比伤害/切后排"],
      ],
    },
  ],
  "genshin": [
    {
      type: "table", title: "元素反应速查", columns: ["组合", "反应", "用途"],
      rows: [
        ["火 + 水", "蒸发", "提高单次伤害"],
        ["冰 + 水", "冻结", "控场、碎冰"],
        ["火 + 冰", "融化", "高倍率爆发"],
        ["雷 + 水", "感电", "持续伤害/群伤"],
        ["岩 + 元素", "结晶", "拾取护盾"],
      ],
    },
    {
      type: "video", title: "提瓦特漫游",
      items: [
        { title: "元素反应：先懂顺序再谈倍率", meta: "B站搜索 · 10 min", query: "原神 元素反应 顺序 倍率 教学", art: "元" },
        { title: "深渊队伍循环怎么排", meta: "B站搜索 · 12 min", query: "原神 深渊 队伍 循环 教学", art: "深" },
        { title: "高燃剪辑：深渊满星", meta: "B站搜索 · 剪辑", query: "原神 深渊 高燃 剪辑", art: "燃" },
      ],
    },
    {
      type: "tips", title: "配队检查",
      items: [
        { title: "先定主 C", text: "再看谁能提供反应、增伤、护盾或充能。" },
        { title: "循环优先", text: "伤害高但循环断，实战不如顺滑队伍。" },
      ],
    },
  ],
  "wuthering": [
    {
      type: "tips", title: "协奏循环卡", items: [
        { title: "先攒协奏", text: "不要把切换当位移，协奏能量是资源。" },
        { title: "延奏给谁", text: "看下一名角色的入场收益，而不是固定顺序。" },
        { title: "闪避反击", text: "极限闪避后别急着交完技能，先看敌人后摇。" },
      ],
    },
    {
      type: "video", title: "声骸收集",
      items: [
        { title: "声骸 COST 与套装怎么搭", meta: "B站搜索 · 10 min", query: "鸣潮 声骸 COST 套装 搭配 教学", art: "声" },
        { title: "协奏循环：切人时机", meta: "B站搜索 · 9 min", query: "鸣潮 协奏 循环 切人 教学", art: "鸣" },
        { title: "高燃剪辑：深塔战斗", meta: "B站搜索 · 剪辑", query: "鸣潮 深塔 高燃 剪辑", art: "燃" },
      ],
    },
    {
      type: "table", title: "声骸搭配检查", columns: ["位置", "优先", "原因"],
      rows: [
        ["主声骸", "契合角色机制", "技能与属性都要服务输出循环"],
        ["套装", "2+2 或 4 件", "看角色需求，不盲目追 4 件"],
        ["副词条", "暴击/暴伤/充能", "按角色缺什么补什么"],
      ],
    },
  ],
  "delta": [
    {
      type: "table", title: "护甲 / 弹药速查", columns: ["情况", "选择", "原因"],
      rows: [
        ["高护甲目标", "高穿透弹药", "先破甲再谈伤害"],
        ["近距离突脸", "高射速/霰弹", "容错高，但注意弹药消耗"],
        ["远距离点射", "精确步枪", "信息与先手更重要"],
        ["高价值背包", "绕行/撤离", "活着带出去才是收益"],
      ],
    },
    {
      type: "video", title: "撤离倒计时",
      items: [
        { title: "零号大坝：撤离路线怎么选", meta: "B站搜索 · 12 min", query: "三角洲行动 零号大坝 撤离 路线 教学", art: "坝" },
        { title: "护甲与弹药：穿透怎么算", meta: "B站搜索 · 10 min", query: "三角洲行动 护甲 弹药 穿透 教学", art: "甲" },
        { title: "高燃剪辑：撤离成功", meta: "B站搜索 · 剪辑", query: "三角洲行动 高燃 剪辑", art: "燃" },
      ],
    },
  ],
  "java": [
    {
      type: "tool", action: "terminal", title: "字节终端",
      text: "用 help / javac / java / jvm / gc 看看 Java 工具链的日常。",
      tag: "互动终端",
    },
    {
      type: "code", title: "代码卡片", items: [
        { title: "== 与 equals", code: "String a = new String(\"x\");\nString b = \"x\";\na == b        // false\n a.equals(b)  // true" },
        { title: "try-with-resources", code: "try (BufferedReader r =\n     Files.newBufferedReader(path)) {\n  return r.readLine();\n}" },
      ],
    },
    {
      type: "video", title: "Java 工坊",
      items: [
        { title: "JVM 内存模型：栈与堆", meta: "B站搜索 · 12 min", query: "Java JVM 内存模型 栈 堆 教学", art: "JVM" },
        { title: "集合框架怎么选", meta: "B站搜索 · 10 min", query: "Java 集合框架 ArrayList HashMap 教学", art: "List" },
      ],
    },
  ],
  "computer": [
    {
      type: "tool", action: "terminal", title: "急诊终端",
      text: "help / ping / dns / ipconfig / backup；把排错流程走一遍。",
      tag: "互动终端",
    },
    {
      type: "steps", title: "蓝屏排错顺序", items: [
        "先记错误码和最近改动（驱动/更新/硬件）。",
        "能进安全模式就先备份，再卸载最近驱动。",
        "检查内存/硬盘健康，再考虑重装。",
        "没有备份的修复，都是赌。",
      ],
    },
    {
      type: "video", title: "电脑急诊",
      items: [
        { title: "蓝屏错误码怎么读", meta: "B站搜索 · 10 min", query: "电脑 蓝屏 错误码 排查 教学", art: "0x" },
        { title: "DNS 与网络排错", meta: "B站搜索 · 8 min", query: "电脑 网络 DNS 排错 教学", art: "DNS" },
      ],
    },
  ],
};
