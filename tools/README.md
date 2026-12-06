# tools · 工具目录

本目录放「运行/构建工具」，不放业务代码。

| 路径 | 用途 | 是否需要提交 |
| --- | --- | --- |
| `cloudflared/cloudflared.exe` | Cloudflare Tunnel 客户端，公网访问用 | **不提交**（约 55MB，已在 `.gitignore` 排除） |
| `cloudflared/README.txt` | 下载来源、版本、SHA-256、用法 | 提交 |
| `cloudflared/LICENSE.txt` | cloudflared 的 Apache-2.0 许可证 | 提交 |
| `ecj.jar` | Eclipse Compiler for Java，无 JDK 时备用编译器 | 提交 |
| `JarPacker.java` | 零依赖 jar 打包器源码 | 提交 |

## Cloudflare Tunnel

```bat
tools\cloudflared\cloudflared.exe --version
tools\cloudflared\cloudflared.exe tunnel --url http://127.0.0.1:4080
```

或直接双击 `公网访问\公网稳定访问.bat`。

## 重新下载 cloudflared

<https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe>
