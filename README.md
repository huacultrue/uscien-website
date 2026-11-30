# USCIEN U科技 · 外贸服务官网

零依赖静态网站：内容存放在 `content/` 目录（JSON），运行 `node build.js` 生成 `dist/` 静态页面。
配套 Decap CMS 可视化后台（`/admin`），通过 GitHub 账号登录后即可在线添加案例、发布文章、修改联系方式，保存后 Vercel 自动重新构建上线。

## 本地开发与预览

```bash
node build.js        # 构建到 dist/
node scripts/serve.js  # 本地预览 http://localhost:3000
```

## 目录结构

| 路径 | 说明 |
| --- | --- |
| `content/site.json` | 站点基本信息：电话、邮箱、地址、首页文案、数据带 |
| `content/services.json` | 服务项目（6 项，可增删） |
| `content/about.json` | 关于我们：介绍、优势、合作流程 |
| `content/products/*.json` | 案例作品（后台可新增） |
| `content/news/*.json` | 外贸资讯（后台可新增） |
| `uploads/` | 图片目录（后台上传的图片也存这里） |
| `admin/` | Decap CMS 后台页面与配置 |
| `api/` | 后台登录用的 GitHub OAuth 代理（Vercel Serverless） |
| `build.js` | 构建脚本（零依赖） |

## 上线步骤（GitHub + Vercel + 自定义域名）

### 1. 推送到 GitHub

在 GitHub 新建空仓库（如 `uscien-website`），然后：

```bash
git init
git add .
git commit -m "init: USCIEN website"
git branch -M main
git remote add origin https://github.com/<你的用户名>/uscien-website.git
git push -u origin main
```

### 2. 导入 Vercel

1. 打开 https://vercel.com/new ，用 GitHub 登录，选择刚建的仓库
2. 构建设置会自动读取 `vercel.json`（Build Command: `node build.js`，Output: `dist`），直接点 Deploy
3. Hobby（免费）计划即可，无需信用卡

### 3. 绑定域名 www.uscien.com

1. Vercel 项目 → Settings → Domains → 添加 `www.uscien.com` 和 `uscien.com`
2. 到域名注册商（Google Domains 已迁移至 Squarespace Domains）的 DNS 设置中添加：
   - `A` 记录：`@` → `216.198.79.1`
   - `CNAME` 记录：`www` → `abf168043c84bbaa.vercel-dns-017.com.`
   （以 Vercel 域名页实际显示的值为准；不要把 `www` 指向 `*.vercel.app`，国内网络可能无法解析）
3. 等待 DNS 生效（几分钟到几小时），Vercel 会自动签发 HTTPS 证书

### 4. 开启可视化后台（Decap CMS）

1. GitHub → Settings → Developer settings → OAuth Apps → New OAuth App
   - Homepage URL: `https://www.uscien.com`
   - Authorization callback URL: `https://www.uscien.com/api/callback`
2. 拿到 Client ID 和 Client Secret，填入 Vercel → 项目 → Settings → Environment Variables：
   - `GITHUB_OAUTH_CLIENT_ID`
   - `GITHUB_OAUTH_CLIENT_SECRET`
3. 把 `admin/config.yml` 里的 `repo: YOUR_GITHUB_USERNAME/uscien-website` 改成你的仓库，提交推送
4. 访问 `https://www.uscien.com/admin/`，点击“使用 GitHub 登录”，授权你的 GitHub 账号即可使用后台
   - 后台里改动保存后会直接提交到 GitHub，Vercel 检测到 push 自动重新构建（约 1 分钟生效）

### 5. 激活联系表单（FormSubmit，免费）

网站联系表单使用 https://formsubmit.co 免费转发到 `38308953@qq.com`：
- 部署后在官网表单里提交一次测试信息
- 到 38308953@qq.com 邮箱里点击 FormSubmit 发来的确认链接激活
- 之后所有表单提交都会转发到该邮箱

## 需要修改的占位内容

- **联系电话**：`content/site.json` 的 `phone` 字段（当前是占位号 `+86 138 0000 0000`），或后台“站点设置 → 基本信息”里改
- **地址 / 微信号 / 公司名**：同上
- **案例作品**：当前 4 个案例为示例内容，请在后台替换为真实项目
- **ICP 备案号**：如日后使用国内服务器需备案，把备案号填入 `icp` 字段即会显示在页脚

## 关于免费方案的说明

- Vercel Hobby 免费版对个人/企业展示站完全够用：无限带宽政策内、自动 HTTPS、全球 CDN
- 服务器在海外，国内访问不需要备案，但速度一般（通常 1-3 秒）；如主要客户在国内且要求速度，可考虑国内服务器 + ICP 备案
- 内容以静态 HTML 输出，Google/百度抓取友好；上线后请到 Google Search Console 和百度站长平台提交 `sitemap.xml`
