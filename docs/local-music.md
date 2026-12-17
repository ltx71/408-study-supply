# 本地音乐曲库

## 它是什么

边刷边听挂件新增 **本地曲库**：
- 音频放在 `data/music/files/`；
- 索引是 `data/music/index.json`；
- 只有通过访问码登录后才能读取和播放；
- 音频不会打进 jar，也不会提交 GitHub。

## 收录

把合法拥有的音频放进：

```text
D:\视频存放架\音频存放区
```

然后运行：

```powershell
cd G:\新答题系统\新多功能答题v1.5
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\build-music-index.ps1
```

脚本会跳过小于 300KB 的损坏/占位文件，复制有效音频到 `data/music/files/`，并生成索引。

## 上传到云站（手机也能听）

云站更新到 2.0.0 后，在**本机**运行：

```powershell
cd G:\新答题系统\v1.6
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\upload-music-to-cloud.ps1 -Server https://study.example.org
```

请使用当前站点 HTTPS 地址。上传工具将提示输入访问码，已有曲目自动跳过。
上传的是你合法拥有的音频；云站有访问码，但仍请不要公开传播版权音乐。

## 播放

登录网站后点右下角音乐按钮 → **本地曲库**。  
首曲默认从本机服务器读取；若把项目复制到云服务器，需要另外上传这些音频，且请确认版权与公开传播权限。

## 版权

这些音乐是你本机已有的音频，版权归各自权利人所有。  
本项目只提供播放器与索引，不下载、不抓取、不再分发音乐；不要把 `data/music/` 提交到 GitHub 或公开下载站。
