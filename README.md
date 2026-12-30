# PSP Lens QR

> 一个完全运行在浏览器里的 PICO Space Pro 处方镜片二维码生成器。

输入左右眼的球镜、柱镜和轴位，即可实时生成可用于镜片校准的二维码，并保存为 PNG。所有计算都在浏览器本地完成，不需要安装软件、不需要后端服务，也不会把处方数据发送到任何地方。

![网页版界面](docs/screenshot.png)

## 在线使用

直接访问 GitHub Pages：

- 在线版：<https://theresaaaad.github.io/psp-lens-qr/>
- 仓库：<https://github.com/Theresaaaad/psp-lens-qr>

仓库按 GitHub Pages 静态站点组织，无需构建；也可以 Fork 后部署到你自己的账号，步骤见[发布到 GitHub](docs/PUBLISHING.md)。

## 功能

- 左右眼分别输入球镜、柱镜、轴位，实时生成二维码
- 支持保存高分辨率 PNG 和复制二维码内容
- 0.25D 步进校验、轴位联动、清晰的错误提示
- 纯静态 HTML / CSS / JavaScript，无构建步骤、无第三方网络请求
- 二维码生成库已本地打包，页面可运行在 GitHub Pages、任何静态托管或本地 HTTP 服务上
- 附带 Node 回归测试和 GitHub Actions 测试工作流

## 输入规则

| 参数 | 界面允许的范围 | 说明 |
|---|---|---|
| 球镜（SPH） | −20.00D 至 +20.00D | 0.25D 步进，例如 `-1.50` |
| 柱镜（CYL） | 0 至 −10.00D | 只支持负柱镜格式；正柱镜需先转换 |
| 轴位（AXIS） | 柱镜非零时为 1–180 的整数 | 柱镜为 0 时自动锁定为 0 |
| 序列号 | `AZC1LC` + 6 位数字 | 默认 `AZC1LC000000` 是通用占位值；使用官方镜片时请填写镜片上的实际序列号 |

这些范围是工具侧的保守限制；设备端的实际接受范围可能更宽或随固件变化。

### 从正柱镜换算成负柱镜

如果验光单使用正柱镜写法，可先换算：

```text
新球镜 = 原球镜 + 原柱镜
新柱镜 = −原柱镜
新轴位 = 原轴位 ± 90°
```

轴位结果换算到 `1–180` 即可。例如 `-1.00D / +0.50D × 90°` 换算为 `-0.50D / -0.50D × 180°`。

## 它是怎么工作的

二维码内容是一个 Base64 字符串。Base64 解码后的数据是使用 AES-128-ECB 加密的处方记录：

```text
明文 = "1,左球镜,左柱镜,左轴位,右球镜,右柱镜,右轴位,序列号" + NUL
数据 = PKCS#7(明文, 16 字节块)
二维码内容 = Base64(AES-128-ECB(数据, 兼容性密钥))
```

球镜和柱镜以 0.25D 为单位存储为有符号整数，例如 −1.50D 写作 `-6`。浏览器 Web Crypto 不直接提供 AES-ECB，本页面用零 IV 的分块 AES-CBC 得到完全等价的单块加密结果，具体细节见[格式说明](docs/FORMAT.md)。

## 本地运行

页面使用 ES Modules 和 Web Crypto，需要通过 HTTP(S) 访问，不能直接双击 `index.html`（`file://` 会被浏览器的模块加载策略阻止）。在仓库目录运行任意静态服务器即可：

```powershell
python -m http.server 8000
```
# PSP Lens QR

> 一个完全运行在浏览器里的 PICO Space Pro 处方镜片二维码生成器。

输入左右眼的球镜、柱镜和轴位，即可实时生成可用于镜片校准的二维码，并保存为 PNG。所有计算都在浏览器本地完成，不需要安装软件、不需要后端服务，也不会把处方数据发送到任何地方。

![网页版界面](docs/screenshot.png)

## 在线使用

直接访问 GitHub Pages：

- 在线版：<https://theresaaaad.github.io/psp-lens-qr/>
- 仓库：<https://github.com/Theresaaaad/psp-lens-qr>

仓库按 GitHub Pages 静态站点组织，无需构建；也可以 Fork 后部署到你自己的账号，步骤见[发布到 GitHub](docs/PUBLISHING.md)。

## 功能

- 左右眼分别输入球镜、柱镜、轴位，实时生成二维码
- 默认及“恢复默认处方”均为双眼 SPH `0.00D`、CYL `0.00D`、AXIS `0`
- 支持保存高分辨率 PNG 和复制二维码内容
- 0.25D 步进校验、轴位联动、清晰的错误提示
- 纯静态 HTML / CSS / JavaScript，无构建步骤、无第三方网络请求
- 二维码生成库已本地打包，页面可运行在 GitHub Pages、任何静态托管或本地 HTTP 服务上
- 附带 Node 回归测试和 GitHub Actions 测试工作流

## 输入规则

| 参数 | 界面允许的范围 | 说明 |
|---|---|---|
| 球镜（SPH） | −20.00D 至 +20.00D | 0.25D 步进，例如 `-1.50` |
| 柱镜（CYL） | 0 至 −10.00D | 只支持负柱镜格式；正柱镜需先转换 |
| 轴位（AXIS） | 柱镜非零时为 1–180 的整数 | 柱镜为 0 时自动锁定为 0 |
| 序列号 | `AZC1LC` + 6 位数字 | 默认 `AZC1LC000000` 是通用占位值；使用官方镜片时请填写镜片上的实际序列号 |

这些范围是工具侧的保守限制；设备端的实际接受范围可能更宽或随固件变化。

### 从正柱镜换算成负柱镜

如果验光单使用正柱镜写法，可先换算：

```text
新球镜 = 原球镜 + 原柱镜
新柱镜 = −原柱镜
新轴位 = 原轴位 ± 90°
```

轴位结果换算到 `1–180` 即可。例如 `-1.00D / +0.50D × 90°` 换算为 `-0.50D / -0.50D × 180°`。

## 它是怎么工作的

二维码内容是一个 Base64 字符串。Base64 解码后的数据是使用 AES-128-ECB 加密的处方记录：

```text
明文 = "1,左球镜,左柱镜,左轴位,右球镜,右柱镜,右轴位,序列号" + NUL
数据 = PKCS#7(明文, 16 字节块)
二维码内容 = Base64(AES-128-ECB(数据, 兼容性密钥))
```

球镜和柱镜以 0.25D 为单位存储为有符号整数，例如 −1.50D 写作 `-6`。浏览器 Web Crypto 不直接提供 AES-ECB，本页面用零 IV 的分块 AES-CBC 得到完全等价的单块加密结果，具体细节见[格式说明](docs/FORMAT.md)。

## 本地运行

页面使用 ES Modules 和 Web Crypto，需要通过 HTTP(S) 访问，不能直接双击 `index.html`（`file://` 会被浏览器的模块加载策略阻止）。在仓库目录运行任意静态服务器即可：

```powershell
python -m http.server 8000
```

然后打开 `http://localhost:8000/`。也可以使用 `npx serve .` 或任何喜欢的静态服务器。

## 测试

需要 Node.js 20 或更高版本，不需要安装任何 npm 依赖：

```powershell
node --test tests/codec.test.mjs
```

测试会验证：

- 默认全零处方（双眼 SPH、CYL、AXIS 均为 0）生成的二维码
- 负柱镜、非零轴位和占满整块的 PKCS#7 填充
- 不同球镜符号和序列号
- 非法输入（正柱镜、非 0.25D 步进、非法轴位、非法序列号）被拒绝
- 全角数字、全角负号等常见输入写法

开发过程中还将生成结果与三组官方镜片二维码逐字节比对，并用真机算法路径验证过左 −1.50D / 右 −1.00D 的目标处方；公开测试向量使用通用序列号，不包含真实镜片序列号。

## 项目结构

```text
.
├─ index.html                  # 页面
├─ favicon.svg
├─ assets/
│  ├─ style.css                # 响应式样式
│  ├─ psp-codec.js             # 处方校验、比特串构造、AES、Base64
│  ├─ app.js                   # 页面交互、二维码渲染、保存/复制
│  └─ vendor/
│     ├─ qrcode.mjs            # qrcode-generator 2.0.4
│     └─ qrcode-generator.LICENSE
├─ tests/codec.test.mjs        # Node 回归测试
├─ docs/
│  ├─ FORMAT.md                # 逆向得到的编码格式
│  ├─ PUBLISHING.md            # 上传与 GitHub Pages 部署
│  └─ screenshot.png
├─ .github/workflows/test.yml  # CI：运行 Node 测试
├─ LICENSE                     # MIT
└─ README.md
```

## 发布到 GitHub

详细步骤见[发布到 GitHub](docs/PUBLISHING.md)。简短流程：

1. 在 GitHub 创建公开仓库 `psp-lens-qr`（不要在 GitHub 上额外初始化 README）。
2. 将本目录推送到该仓库的 `main` 分支。
3. 在仓库的 **Settings → Pages** 中选择 **Deploy from a branch → main → /(root)**。
4. 等待 Pages 构建完成，访问 `https://theresaaaad.github.io/psp-lens-qr/`。

## 兼容性与限制

- 目标设备：PICO Space Pro（B3110 / swan），已在 PICO OS 6.3.3 上验证。
- 当前默认的双眼 0.00D 处方已经过浏览器端编码与自动化测试，但没有单独在头显上实测；此前真机验证的处方为左 −1.50D / 右 −1.00D。
- 设备固件更新后，编码格式、序列号规则或校验行为可能变化；本项目不保证兼容其他版本或其他设备。
- 正柱镜输入会被拒绝，需先换算成负柱镜格式。
- 二维码包含处方信息和序列号。请只把生成的二维码用于自己的设备或已获授权的设备。
- 这是个人互操作性研究工具，不是医疗器械，也不是验光或眼科建议。

## 隐私

页面没有后端、统计、Cookie 或外部字体；输入和生成的二维码只在当前浏览器标签页中处理。生成的二维码和明文可能包含你的处方与镜片序列号，分享图片或二维码前请自行评估隐私影响。

## 重要说明

- 本项目与 PICO、字节跳动、ZEISS 无关联，也未获其认可或授权。
- 页面内嵌的 AES 兼容性密钥来自固件逆向分析，并**会随源码一起公开**。由于它是纯前端工具，任何访问者都可以从 JavaScript 中读取它；请不要把这个工具当成安全边界。
- 序列号字段只是处方记录的一部分，不是 PICO 账号或设备序列号。本工具没有服务器，也不会联网验证某个序列号是否对应真实出厂的镜片；`AZC1LC000000` 只是仅通过本地解析的占位值，不代表真实镜片库存编号。
- 公开仓库前，请自行确认所在地区关于固件逆向、互操作性、密钥使用和处方镜片校准的法律、监管及平台条款风险。作者不对使用本工具产生的后果负责。

## 许可证与致谢

项目代码以 [MIT License](LICENSE) 发布。

二维码绘制使用 [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) 2.0.4，同样是 MIT License；许可证原文见 `assets/vendor/qrcode-generator.LICENSE`。

## English

An open-source, browser-only QR generator for PICO Space Pro prescription lenses. It runs entirely client-side with no backend, no analytics, and no third-party network requests. Enter the sphere/cylinder/axis values for each eye to generate a QR code, save it as PNG, or copy its payload. Deploy the repository with GitHub Pages — see [docs/PUBLISHING.md](docs/PUBLISHING.md).

然后打开 `http://localhost:8000/`。也可以使用 `npx serve .` 或任何喜欢的静态服务器。

## 测试

需要 Node.js 20 或更高版本，不需要安装任何 npm 依赖：

```powershell
node --test tests/codec.test.mjs
```

测试会验证：

- 默认目标处方生成的二维码
- 负柱镜、非零轴位和占满整块的 PKCS#7 填充
- 不同球镜符号和序列号
- 非法输入（正柱镜、非 0.25D 步进、非法轴位、非法序列号）被拒绝
- 全角数字、全角负号等常见输入写法

开发过程中还将生成结果与三组官方镜片二维码逐字节比对，并用真机算法路径验证过目标处方；公开测试向量使用通用序列号，不包含真实镜片序列号。

## 项目结构

```text
.
├─ index.html                  # 页面
├─ favicon.svg
├─ assets/
│  ├─ style.css                # 响应式样式
│  ├─ psp-codec.js             # 处方校验、比特串构造、AES、Base64
│  ├─ app.js                   # 页面交互、二维码渲染、保存/复制
│  └─ vendor/
│     ├─ qrcode.mjs            # qrcode-generator 2.0.4
│     └─ qrcode-generator.LICENSE
├─ tests/codec.test.mjs        # Node 回归测试
├─ docs/
│  ├─ FORMAT.md                # 逆向得到的编码格式
│  ├─ PUBLISHING.md            # 上传与 GitHub Pages 部署
│  └─ screenshot.png
├─ .github/workflows/test.yml  # CI：运行 Node 测试
├─ LICENSE                     # MIT
└─ README.md
```

## 发布到 GitHub

详细步骤见[发布到 GitHub](docs/PUBLISHING.md)。简短流程：

1. 在 GitHub 创建公开仓库 `psp-lens-qr`（不要在 GitHub 上额外初始化 README）。
2. 将本目录推送到该仓库的 `main` 分支。
3. 在仓库的 **Settings → Pages** 中选择 **Deploy from a branch → main → /(root)**。
4. 等待 Pages 构建完成，访问 `https://theresaaaad.github.io/psp-lens-qr/`。

## 兼容性与限制

- 目标设备：PICO Space Pro（B3110 / swan），已在 PICO OS 6.3.3 上验证。
- 设备固件更新后，编码格式、序列号规则或校验行为可能变化；本项目不保证兼容其他版本或其他设备。
- 正柱镜输入会被拒绝，需先换算成负柱镜格式。
- 二维码包含处方信息和序列号。请只把生成的二维码用于自己的设备或已获授权的设备。
- 这是个人互操作性研究工具，不是医疗器械，也不是验光或眼科建议。

## 隐私

页面没有后端、统计、Cookie 或外部字体；输入和生成的二维码只在当前浏览器标签页中处理。生成的二维码和明文可能包含你的处方与镜片序列号，分享图片或二维码前请自行评估隐私影响。

## 重要说明

- 本项目与 PICO、字节跳动、ZEISS 无关联，也未获其认可或授权。
- 页面内嵌的 AES 兼容性密钥来自固件逆向分析，并**会随源码一起公开**。由于它是纯前端工具，任何访问者都可以从 JavaScript 中读取它；请不要把这个工具当成安全边界。
- 序列号字段只是处方记录的一部分，不是 PICO 账号或设备序列号。本工具没有服务器，也不会联网验证某个序列号是否对应真实出厂的镜片；`AZC1LC000000` 只是仅通过本地解析的占位值，不代表真实镜片库存编号。
- 公开仓库前，请自行确认所在地区关于固件逆向、互操作性、密钥使用和处方镜片校准的法律、监管及平台条款风险。作者不对使用本工具产生的后果负责。

## 许可证与致谢

项目代码以 [MIT License](LICENSE) 发布。

二维码绘制使用 [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) 2.0.4，同样是 MIT License；许可证原文见 `assets/vendor/qrcode-generator.LICENSE`。

## English

An open-source, browser-only QR generator for PICO Space Pro prescription lenses. It runs entirely client-side with no backend, no analytics, and no third-party network requests. Enter the sphere/cylinder/axis values for each eye to generate a QR code, save it as PNG, or copy its payload. Deploy the repository with GitHub Pages — see [docs/PUBLISHING.md](docs/PUBLISHING.md).
