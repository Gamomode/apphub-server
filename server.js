/**
 * AppHub 应用与文件仓库 · 真实后端
 * 运行：npm start  →  http://0.0.0.0:3000
 *
 * 目录结构：
 *   uploads/        实际上传的文件本体（按 UUID 重命名落盘）
 *   data/files.json 元数据（名称、类型、大小、上传时间、下载次数）
 *   public/         前端页面
 */
const express = require('express');
const multer  = require('multer');
const fs      = require('fs');
const path    = require('path');
const crypto  = require('crypto');

const ROOT       = __dirname;
const UPLOAD_DIR = path.join(ROOT, 'uploads');
const DATA_DIR   = path.join(ROOT, 'data');
const DATA_FILE  = path.join(DATA_DIR, 'files.json');
const PORT       = process.env.PORT || 3000;

fs.mkdirSync(UPLOAD_DIR, { recursive: true });
fs.mkdirSync(DATA_DIR,   { recursive: true });

/* ---------------- 元数据读写 ---------------- */
function loadMeta() {
  try { return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')); }
  catch { return []; }
}
function saveMeta(list) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(list, null, 2));
}
let meta = loadMeta();

/* ---------------- 文件类型归类 ---------------- */
function classify(name) {
  const ext = (name.split('.').pop() || '').toLowerCase();
  if (ext === 'apk')                                            return { type: 'apk',   ext };
  if (['exe','msi','aab','ipa','dmg','pkg'].includes(ext))     return { type: 'app',   ext };
  if (['zip','rar','7z','jar','tar','gz','bz2','xz'].includes(ext)) return { type: 'zip', ext };
  if (['pdf','doc','docx','xls','xlsx','ppt','pptx','txt','md','csv','json','epub'].includes(ext)) return { type: 'doc', ext };
  if (['png','jpg','jpeg','gif','webp','svg','bmp','ico','heic'].includes(ext)) return { type: 'img', ext };
  return { type: 'other', ext };
}

/* ---------------- 上传配置 ---------------- */
const storage = multer.diskStorage({
  destination: UPLOAD_DIR,
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, crypto.randomUUID() + ext);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 500 * 1024 * 1024, files: 20 }
});

/* ---------------- 应用 ---------------- */
const app = express();
app.use(express.json());
app.use(express.static(path.join(ROOT, 'public')));

/* 列表 */
app.get('/api/files', (req, res) => {
  res.json(meta);
});

/* 上传（多文件；names 为与文件顺序对应的显示名） */
app.post('/api/upload', upload.array('files', 20), (req, res) => {
  const files = req.files || [];
  if (!files.length) return res.status(400).json({ error: '未收到文件' });

  const names = Array.isArray(req.body.names)
    ? req.body.names
    : (req.body.names ? [req.body.names] : []);

  const added = files.map((f, i) => {
    const { type, ext } = classify(f.originalname);
    const item = {
      id:           crypto.randomUUID(),
      displayName:  (names[i] || f.originalname).trim() || f.originalname,
      originalName: f.originalname,
      ext, type,
      size:         f.size,
      uploadedAt:   Date.now(),
      downloads:    0,
      storedName:   f.filename
    };
    meta.unshift(item);
    return item;
  });

  saveMeta(meta);
  res.status(201).json(added);
});

/* 重命名（仅改元数据显示名，不动磁盘文件） */
app.patch('/api/files/:id', (req, res) => {
  const item = meta.find(i => i.id === req.params.id);
  if (!item) return res.status(404).json({ error: '文件不存在' });

  const name = String(req.body.name || '').trim();
  if (!name) return res.status(400).json({ error: '名称不能为空' });

  item.displayName = name;
  saveMeta(meta);
  res.json(item);
});

/* 删除（删磁盘文件 + 元数据记录） */
app.delete('/api/files/:id', (req, res) => {
  const idx = meta.findIndex(i => i.id === req.params.id);
  if (idx < 0) return res.status(404).json({ error: '文件不存在' });

  const [item] = meta.splice(idx, 1);
  fs.promises.unlink(path.join(UPLOAD_DIR, item.storedName)).catch(() => {});
  saveMeta(meta);
  res.json({ ok: true });
});

/* 下载（流式返回文件本体，下载次数 +1） */
app.get('/api/files/:id/download', (req, res) => {
  const item = meta.find(i => i.id === req.params.id);
  if (!item) return res.status(404).send('Not found');

  const fp = path.join(UPLOAD_DIR, item.storedName);
  if (!fs.existsSync(fp)) return res.status(404).send('文件本体已丢失');

  item.downloads = (item.downloads || 0) + 1;
  saveMeta(meta);

  /* Content-Disposition：attachment 强制浏览器直接下载；
     filename* 承载 UTF-8 文件名，filename 提供 ASCII 回退名 */
  const fallback = item.displayName.replace(/[^\x20-\x7E]/g, '_') || 'file';
  const encoded  = encodeURIComponent(item.displayName);
  res.setHeader('Content-Disposition', `attachment; filename="${fallback}"; filename*=UTF-8''${encoded}`);
  res.sendFile(fp, err => {
    if (err && !res.headersSent) res.status(404).send('文件读取失败');
  });
});

/* 健康检查 */
app.get('/api/health', (req, res) => res.json({ ok: true, time: Date.now() }));

app.listen(PORT, '0.0.0.0', () => {
  console.log(`AppHub server running at http://0.0.0.0:${PORT}`);
});
