# TheScenery · home.thescenery.top

> 在代码与模型之间，造一点风景。

这是 [TheScenery](https://home.thescenery.top/) 个人门户的源码仓库。博客源码已从
`TheScenery/blog` 迁移到这里，后续统一在本仓库维护。

## 技术栈

- [Hugo](https://gohugo.io/) 0.156+，无前端框架、无构建依赖
- 手写主题 `themes/thescenery-portal`：深黑底、酸性绿、大字排版、mono 标签
- 文章是普通 Markdown，放在 `content/posts/`
- 首页的「世界还在长」区块从 `data/agentic_world.json` 读取，由脚本从 my-agentic-world 同步

## 目录

```text
.github/workflows/deploy.yml      推送 master 后自动构建并发布 Pages
.github/workflows/sync-agentic-world.yml  定时从线上同步 AGENTIC WORLD 数据
content/posts/                    文章
themes/thescenery-portal/         当前使用的门户主题
  layouts/                        模板
  static/css/portal.css           设计系统与页面样式
  static/js/portal.js             交互（导航、滚动揭示、阅读进度、复制代码）
themes/hugo-theme-flat/           迁移前使用的旧主题，保留作参考，不再启用
data/agentic_world.json           从 AGENTIC WORLD 同步的作品索引
static/images/agentic-world/      同步过来的封面
static/blog/index.html            旧 /blog/ 链接的跳转页
scripts/sync-agentic-world.mjs    同步脚本
```

## 本地开发

```bash
brew install hugo
hugo server -D        # http://localhost:1313
# 或者
npm run dev
```

> CI 使用 Hugo 0.171.0；本地跟随 brew 安装的最新版即可。

## 写文章

```bash
hugo new posts/my-new-post.md
```

文章 front matter 里的 `draft: true` 不会出现在线上。图片放在 `static/images/`，Markdown 里写
`/images/xxx.png` 即可，主题会自动处理子路径部署。

## 同步 AGENTIC WORLD

线上会自动同步：`Sync AGENTIC WORLD` 工作流每 30 分钟拉取一次
<https://agentic-world.thescenery.top/works.json>，更新 `data/agentic_world.json`，
有变化时自动提交并触发 Pages 重新发布。也可以在 Actions 页面手动运行该工作流。

本地想立即同步线上数据：

```bash
cd TheScenery.github.io
node scripts/sync-agentic-world.mjs --remote
```

如果要用本地 `../my-agentic-world` 的构建产物（并把封面复制到
`static/images/agentic-world/`）：

```bash
cd ../my-agentic-world && npm run build
cd ../TheScenery.github.io && npm run sync:world
```

## 发布

推送到 `master` 后，GitHub Actions 会自动构建并发布到 GitHub Pages。

首次迁移到本仓库时，需要在 **Settings → Pages → Build and deployment** 中：

1. 将 **Source** 改为 **GitHub Actions**；
2. 确认 **Custom domain** 为 `home.thescenery.top`；
3. 等 `Deploy Hugo site to Pages` 工作流完成后访问首页验证。

### 迁移约定

- 旧的 `TheScenery/blog` 仓库不再作为发布源，保留为归档；
- 旧文章 URL 保持 `/posts/<slug>/` 不变；
- `static/blog/index.html` 会让旧的 `/blog/` 链接自动回到首页。
