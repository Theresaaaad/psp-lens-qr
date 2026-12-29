# 发布到 GitHub 与 GitHub Pages

这个仓库是纯静态网页项目，不需要构建。按下面的步骤就能发布成可访问的网站。

> 当前仓库已发布：<https://github.com/Theresaaaad/psp-lens-qr>  
> 当前在线地址：<https://theresaaaad.github.io/psp-lens-qr/>
>
> 下面保留完整流程，方便之后更新部署，或供 Fork 本项目的用户参考。

## 发布前检查

- 只上传本目录内的文件；不要上传旧的桌面版 exe、`.psp_dump`、手机备份或本地日志。
- 默认镜片序列号已改为通用占位值 `AZC1LC000000`，公开测试向量中没有真实镜片序列号。
- 页面内嵌的兼容性密钥会随源码公开。确认你接受这一安排并已自行评估相关风险。
- 可以在推送前修改 `LICENSE` 中的版权人、`README.md` 中的项目说明和许可证类型。

## 第一步：在 GitHub 新建空仓库

1. 登录 GitHub，点击右上角 **+ → New repository**。
2. Repository name 填 `psp-lens-qr`。
3. 选择 **Public**。
4. 不要勾选 “Add a README file”“Add .gitignore”“Choose a license”；本目录已经包含这些文件。
5. 点击 **Create repository**。

## 第二步：上传代码

### 方案 A：Git 命令行（推荐）

在本地 `psp-lens-qr` 目录中执行：

```powershell
cd "<放代码的目录>\psp-lens-qr"

git init -b main
git config user.name "你的名字"
git config user.email "你的 GitHub 邮箱"
git add .
git commit -m "Initial release: browser-based PSP lens QR generator"
git remote add origin https://github.com/Theresaaaad/psp-lens-qr.git
git push -u origin main
```

如果这台电脑第一次用 Git 推送，浏览器可能弹出 GitHub 登录窗口，或者命令行会询问用户名和密码。按提示完成认证即可。

如果仓库地址需要更换：

```powershell
git remote set-url origin https://github.com/Theresaaaad/psp-lens-qr.git
```

### 方案 B：GitHub 网页上传

如果不想用命令行：

1. 在新建的空仓库页面点击 **uploading an existing file**。
2. 打开本地的 `psp-lens-qr` 目录，选中其中**所有内容**（不要选外面的父目录），拖到 GitHub 上传区域。
3. 确认 `assets/`、`docs/`、`tests/`、`README.md`、`LICENSE` 等目录和文件都在。
4. 填写提交信息并点击 **Commit changes**。

网页上传对隐藏目录 `.github` 的处理不如 Git 命令行可靠；如果 `.github/workflows/test.yml` 没上传上去，只是少了自动测试，不影响网站本身。

## 第三步：启用 GitHub Pages

1. 打开仓库 **Settings → Pages**。
2. 在 **Build and deployment** 中，把 **Source** 设为 **Deploy from a branch**。
3. Branch 选择 `main`，目录选择 `/(root)`，点击 **Save**。
4. 等待 1–2 分钟，在仓库 **Actions** 页面可以看到 `pages build and deployment` 工作流运行完成。

完成后访问：

```text
https://theresaaaad.github.io/psp-lens-qr/
```

如果 Fork 到自己账号下部署，请把这里的用户名替换成你自己的 GitHub 用户名。

## 可选：让仓库更完整

在仓库首页点击右上角 **About** 旁边的齿轮，可以补充：

### Description

```text
Browser-only prescription-lens QR generator for PICO Space Pro.
```

### Topics

```text
pico
pico-space-pro
prescription-lens
zeiss
qrcode
github-pages
reverse-engineering
```

## 自动测试

仓库包含 `.github/workflows/test.yml`，每次 push 和 Pull Request 都会在 Node.js 环境运行：

```text
node --test tests/codec.test.mjs
```

不需要在 GitHub 仓库里配置 npm 依赖或 Secrets。测试失败不会阻止页面被手动发布，但建议先修复测试问题。

## 常见问题

### 页面打开后一直显示“正在加载二维码生成器…”

- 确认是通过 HTTPS 或 `http://localhost` 打开，而不是直接双击 `index.html`（`file://` 下 ES Modules 会受跨域限制）。
- 在浏览器开发者工具 Console 中查看是否有脚本加载错误。
- 确认 `assets/` 目录中的文件都上传完整。

### 按钮都变灰、提示浏览器不支持 Web Crypto

请使用较新的 Chrome、Edge、Firefox 或 Safari，并通过 HTTPS（GitHub Pages 默认就是 HTTPS）或 localhost 访问。

### GitHub Pages 404

- 确认 Settings → Pages 已经 Save，且分支是 `main`、目录是 `/(root)`。
- 刚启用 Pages 时需要等待一到两分钟。
- 确认仓库根目录有 `index.html`。

### 仓库必须是公开的吗

GitHub Pages 对公开仓库可免费使用。私有仓库是否可以使用 Pages 取决于账号套餐；如果想完全免费公开部署，使用 **Public** 仓库。
