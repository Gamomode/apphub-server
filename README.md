# AppHub · 应用与文件仓库（Node.js 真实后端）

类 GitHub Releases 风格的文件分发仓库。**上传 / 下载 / 重命名 / 删除全部为真实服务端操作**：
文件本体落盘到服务器 `uploads/` 目录，元数据写入 `data/files.json`，下载时由后端流式返回并累计下载次数。

## 技术栈

- Node.js（≥ 18，开发环境 v22）
- Express 5（HTTP 服务 + 静态页面托管）
- Multer 2（multipart 文件上传）

## 快速开始

```bash
# 1. 安装依赖（首次）
npm install

# 2. 启动服务
npm start
# 控制台输出：AppHub server running at http://0.0.0.0:3000
```

浏览器打开 `http://localhost:3000` 即可使用。
端口可用环境变量覆盖：`PORT=8080 npm start`。

## 目录结构

```
apphub-server/
├── server.js            # 后端服务：接口、上传落盘、元数据读写
├── package.json
├── package-lock.json
├── LICENSE
├── .gitignore
├── public/
│   └── index.html       # 前端页面（调用后端真实接口）
├── uploads/             # 实际上传的文件本体（运行时生成，不入库）
│   └── .gitkeep
└── data/
    └── files.json       # 元数据（运行时生成，不入库）
    └── .gitkeep
```

## 接口一览

| 方法   | 路径                      | 说明 |
|--------|---------------------------|------|
| GET    | `/api/files`              | 获取全部文件元数据列表 |
| POST   | `/api/upload`             | 上传多文件（表单字段 `files`，可选 `names` 对应显示名） |
| PATCH  | `/api/files/:id`          | 重命名（请求体 `{ "name": "新名称" }`） |
| DELETE | `/api/files/:id`          | 删除文件：移除磁盘文件 + 元数据记录 |
| GET    | `/api/files/:id/download` | 下载文件本体，下载次数 +1 |
| GET    | `/api/health`             | 健康检查 |

## 推送到你的 GitHub 仓库

> 依赖目录 `node_modules/`、运行时文件 `uploads/`、`data/` 已在 `.gitignore` 中排除，不会上传。

```bash
# 在工程目录内初始化并关联你的远程仓库
git init
git add .
git commit -m "init: AppHub 文件仓库后端"

# 替换为你自己的仓库地址
git remote add origin https://github.com/<你的账号>/<仓库名>.git
git branch -M main
git push -u origin main
```

推上去后，在 GitHub 仓库网页上直接点开 `server.js`、`public/index.html`、`README.md`，
点铅笔图标即可在线编辑，提交后再 `git pull` 同步到本地。

## 后续可选方向

- **对接 GitHub Release**：通过 GitHub API 把文件作为 Release 资产存到仓库，页面直接管理发行版。
- **客户端 APP**：基于本后端打包桌面端（Electron）或安卓 APP。
- **访问控制**：补充登录鉴权后再部署到公网。

## 说明

- 上传单文件上限 500MB，单次最多 20 个文件（可在 `server.js` 的 `limits` 调整）。
- 重命名只修改展示用的显示名，不改动磁盘上的实际存储文件名。
- 本工程未做登录鉴权，部署到公网前请自行补充身份校验与访问控制。
