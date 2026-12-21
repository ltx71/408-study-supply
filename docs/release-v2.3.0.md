# 答案群岛 v1.8 · 把原理转着看

本次构建为 2.3.0。沿用 408 主线的学习档案、40 个考点、160 道题和 96 种签到画面。

- 408 按四科分流，支持单科训练、综合训练、分科题库与原理课之间跳转。
- 25 个主实验，新增处理器封装、调度策略、TCP 握手和晶胞结构。原子结构支持从氢到钙的 20 种元素。
- 100 个概念配有分步三维示意图和自测解析，另有 25 道情境题。概念图使用共享的可视化组件，展示结构和推理关系，尺寸、颜色、运动轨迹与游戏场景均为教学示意。
- 优化手机触控、讲义字号、模型暂停、标注绘制和窄屏分类切换。羊年限定使用原创福羊和灯笼图案。

## 使用与升级

个人使用请解压 `Answer-Isles-v1.8.zip`，保留目录结构，双击 `启动408补给站.bat`。不要用新目录覆盖个人存档。

`lab18.zip` 仅供已经完成 HTTPS 迁移且保留原有依赖、题库和服务配置的 Windows 服务器更新。先核对 SHA256，再解压并运行 `deploy/update-cloud.ps1`。脚本校验应用，备份旧 JAR，重启并检查版本，失败时恢复原程序。全新环境请使用完整包。

## 参考与验证

- 处理器和原子结构参考用户提供的拆解、元素切换演示，模型独立制作。延伸阅读见 [Intel 处理器封装](https://www.intel.com/content/www/us/en/support/articles/000005670/processors.html) 和 [PubChem 周期表](https://pubchem.ncbi.nlm.nih.gov/periodic-table/)。
- [OSTEP 调度](https://pages.cs.wisc.edu/~remzi/OSTEP/cpu-sched.pdf)、[TCP 规范 RFC 9293](https://www.rfc-editor.org/rfc/rfc9293.html)、[晶体堆积与共享计数](https://chem.libretexts.org/Bookshelves/Physical_and_Theoretical_Chemistry_Textbook_Maps/Supplemental_Modules_%28Physical_and_Theoretical_Chemistry%29/Physical_Properties_of_Matter/States_of_Matter/Properties_of_Solids/Crystal_Lattice/Closest_Pack_Structures)。
- 数据结构复习题和材料科学考试大纲用于选题。教材、个人资料、视频与第三方游戏海报均未随包分发。
- 详见 [Edge 页面测试](test-report.md)。模型数据检查可在项目根目录使用 Node.js 22.12 或更新版本运行 `node scripts/check-labs.mjs`。
