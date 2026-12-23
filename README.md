<h1 align="center"><a href="https://47.96.38.196/"><img src="docs/screenshots/answer-isles.png" width="100%" alt="答案群岛 · Answer Isles，一座可以走进去的自习室"></a></h1>

<div align="center">

**拆开一颗芯片，追一束声波，或者只花五分钟，弄懂昨天做错的那道题。**

[**走进藏书阁 ↗**](https://47.96.38.196/)　 · 　[**下载 Windows 版**](https://github.com/ltx71/408-study-supply/releases/download/v2.3.3/Answer-Isles-v1.8.3.zip)　 · 　[**瑞羊迎春 · v1.8.3**](docs/release-v2.3.3.md)

[23 个学习空间](https://47.96.38.196/#/spaces)　 / 　[25 个实验专题](https://47.96.38.196/#/library)　 / 　[422 条概念与推导](https://47.96.38.196/#/library?book=all)　 / 　[540 道计算变式](https://47.96.38.196/#/library?book=all&level=计算)

</div>

[![藏书阁实景。书架通向学习空间，星球仪通向实验室，桌上的笔记本里收着错题。](docs/screenshots/v183-ram.png)](https://47.96.38.196/)

这是一个能在浏览器里漫游的 **3D 自学网站**。走近星球仪，挑一个问题，先猜结果，再拖动模型验证。想直接复习？点上面的数字就能跳到对应页面。

> 在线体验需要站点管理员提供的邀请码。没有邀请码也可以先试试下面的小实验，或[在自己的电脑上启动](#在自己的电脑上启动)。

## 耳机里有一颗绕着你转的铃铛

在藏书阁的留声机里选「瑞羊 · 檐下铃」，戴上耳机，打开 **3D 环绕**。闭上眼，等铃声转到右边。你能听出它从哪边来，可是两只耳朵收到声音的时间，究竟差了多少？

**先猜一猜**　两耳相距 18 厘米，声源在正右方、双耳连线的延长线上。按直线传播、声速 340 米每秒估算，时间差更接近 **半秒、半毫秒，还是半微秒**？

<details>
<summary><b>揭晓答案，看看声音多走了哪一段路</b></summary>

**约半毫秒。** 声音先到右耳，传到左耳要多走 0.18 米。

```text
左耳 ●────── 18 cm ──────● 右耳 ◀──────────── 铃铛
     ◀───────────────────────────────────────┘
```

0.18 ÷ 340 ≈ 0.000529 秒，也就是 **529 微秒**。把声源拖到正前方，两条路径一样长，时间差就归零了。真实听觉还会受到头部遮挡、耳廓形状和环境反射的影响。

[打开双耳定位实验，试试 −90°、0° 和 90° →](https://47.96.38.196/#/principles?id=physics&lesson=19)

</details>

<table>
<tr>
<td width="33%"><a href="https://47.96.38.196/"><img src="docs/screenshots/v183-hallphone.png" alt="在手机上用摇杆走到留声机旁"></a></td>
<td width="33%"><img src="docs/screenshots/v183-musicphone.png" alt="在留声机里调整环绕方向和速度"></td>
<td width="33%"><a href="https://47.96.38.196/#/principles?id=physics&amp;lesson=19"><img src="docs/screenshots/v183-hearfixed.png" alt="拖动双耳定位实验的金色声源"></a></td>
</tr>
<tr align="center"><td>走近留声机</td><td>调转环绕方向</td><td>看声音先到哪一边</td></tr>
</table>

接着试两次。去[回声测距](https://47.96.38.196/#/principles?id=physics&lesson=20)把往返时间调到 0.4 秒，看看墙有多远。再去[拍频实验](https://47.96.38.196/#/principles?id=physics&lesson=21)叠加 440 Hz 和 443 Hz，数数一秒内声音起伏几次。

## 今天想弄懂什么？

[![处理器拆解实景。点击进入实验，分开顶盖、硅片、基板和焊球。](docs/screenshots/v182-chip.jpg)](https://47.96.38.196/#/principles?id=chip&from=library)

| 选一个问题 | 动手验证 |
| --- | --- |
| 处理器的金属盖下藏着什么？ | [拆开芯片](https://47.96.38.196/#/principles?id=chip&from=library)，沿着硅片、基板和焊球找出连接路径。 |
| 平抛的小球飞了两倍的时间，会下落多远？ | [沿轨迹拖动小球](https://47.96.38.196/#/principles?id=physics&lesson=12)，对比第 1 秒和第 2 秒末的下落距离。 |
| 割线的斜率是 4，哪里有一条与它平行的切线？ | [移动切点](https://47.96.38.196/#/principles?id=math&lesson=23)，看两个斜率何时相等。 |
| 正午的影子能告诉你纬度吗？ | [改变春分日的纬度](https://47.96.38.196/#/principles?id=geography&lesson=10)，再比较南北半球同纬度的杆影。 |
| 晶胞角上的一颗原子，为什么只算八分之一？ | [转动晶胞](https://47.96.38.196/#/principles?id=crystal&from=library)，数一数有几个晶胞共用这个顶角。 |
| 先来的任务一定先完成吗？ | [切换调度策略](https://47.96.38.196/#/principles?id=os&from=library)，比较同一批任务的完成顺序。 |
| 团战前，队友来得及支援吗？ | [在峡谷沙盘看路线](https://47.96.38.196/#/principles?id=wzry&from=library)，再回到[战术放映厅](https://47.96.38.196/#/space?id=wzry)标记关键时刻。 |

### 看懂以后，换个数再试

在[知识库](https://47.96.38.196/#/library?book=all)搜一个概念，先看它在什么条件下成立，再跟着图解推一遍。以定积分为例，先观察小矩形怎样逼近曲线下的面积，再[换一组数字自己算](https://47.96.38.196/#/library?book=math&level=计算)。算错了，[笔记本](https://47.96.38.196/#/review)会保留当时的题目条件，下次打开就能接着练。

- **[这次新增的 100 条](https://47.96.38.196/#/library?book=all&level=上新)** 分布在 25 个专题里，每个专题补了 4 条。全库共有 200 个基础与进阶概念、222 个推导例题。有些概念能直接调参数，部分抽象概念用分步图解呈现。
- **[练习区](https://47.96.38.196/#/library?book=all&level=计算)** 有 60 组计算练习，每组 9 个数值变式。另有 [264 道空间配套题](https://47.96.38.196/#/library?book=all&level=配套题)。
- **[计算机 408](https://47.96.38.196/#/spaces?cat=kaoyan)** 分为[数据结构](https://47.96.38.196/#/study?subject=DS)、[组成原理](https://47.96.38.196/#/study?subject=CO)、[操作系统](https://47.96.38.196/#/study?subject=OS)和[计算机网络](https://47.96.38.196/#/study?subject=CN)。每科 10 个考点，每个考点 4 道题。

## 下次来，让小羊替你带着书

[![衣橱实景。瑞羊迎春戴着盘金角和梅花绒帽，另有五套造型可试穿。](docs/screenshots/v183-wardrobe.png)](https://47.96.38.196/)

点左上角头像，左右拖动角色，看看小羊背后的灯笼。六套造型都能直接试穿。勾选「跟随主题」，切到羊年限定主题就会换上**瑞羊迎春**。

在电脑上用 **WASD** 走动，拖动鼠标转向，按 **E** 互动、**V** 切换视角。在手机上左手推摇杆，右手滑动转向。也可以点目的地让角色自己走过去，或用轻量版直接读讲义。

<details>
<summary><b>进度保存在哪里？换设备还能接着学吗？</b></summary>

四科答题和错题按昵称保存在服务器。衣橱、知识库和其他空间的本机记录保存在当前浏览器。换设备或清除网站数据前，请留意这一区别。[打开航海图查看进度](https://47.96.38.196/#/progress)。

</details>

## 在自己的电脑上启动

1. 安装带有 `keytool` 的 Java 8 或更新版本，下载并解压 [Windows 完整包](https://github.com/ltx71/408-study-supply/releases/download/v2.3.3/Answer-Isles-v1.8.3.zip)。保留 `lib/` 和 `data/bank/`。
2. 双击 `启动408补给站.bat`，等浏览器打开 [https://localhost:4443](https://localhost:4443/)。本机版使用自签名证书。
3. 输入昵称和启动窗口里的访问码。首次生成的本机码保存在 `data/access-code.txt`，仅适用于你启动的站点。

[使用手册](docs/guide.md)　·　[HTTPS 部署](docs/https-domain.md)　·　[自动化测试](docs/test-report.md)　·　[知识来源](docs/reference-notes.md)　·　[历次更新](docs/history.md)

---

[![CI](https://github.com/ltx71/408-study-supply/actions/workflows/ci.yml/badge.svg)](https://github.com/ltx71/408-study-supply/actions/workflows/ci.yml)　[MIT](LICENSE)　·　[第三方组件](THIRD-PARTY-NOTICES.md)　·　© 2026 罗天祥 · Answer Isles
