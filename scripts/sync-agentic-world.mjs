#!/usr/bin/env node
/**
 * 把 AGENTIC WORLD 的作品索引同步到门户。
 *
 * 用法：
 *   node scripts/sync-agentic-world.mjs
 *     从 ../my-agentic-world 的本地构建产物同步，并把封面复制到 static/images/agentic-world/。
 *   node scripts/sync-agentic-world.mjs --remote
 *     从 https://agentic-world.thescenery.top/works.json 同步，封面直接使用线上 URL。
 *   node scripts/sync-agentic-world.mjs --remote https://example.com
 *     指定线上地址。
 *
 * 环境变量：
 *   AGENTIC_WORLD_URL  线上地址（默认 https://agentic-world.thescenery.top）
 *   AGENTIC_WORLD_DIR  本地仓库路径（默认 ~/programing/my-agentic-world）
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const root = process.cwd();
const args = process.argv.slice(2);
const remoteIndex = args.indexOf('--remote');
const isRemote = remoteIndex !== -1;
const remoteArg = isRemote ? args[remoteIndex + 1] : undefined;
const remoteBase =
  (remoteArg && !remoteArg.startsWith('--') ? remoteArg : process.env.AGENTIC_WORLD_URL) ??
  'https://agentic-world.thescenery.top';
const localSource = path.resolve(
  !isRemote && args[0] && !args[0].startsWith('--')
    ? args[0]
    : (process.env.AGENTIC_WORLD_DIR ?? path.join(process.env.HOME ?? '', 'programing/my-agentic-world')),
);

const outDir = path.join(root, 'static/images/agentic-world');
const dataFile = path.join(root, 'data/agentic_world.json');
const KIND_ORDER = ['images', 'videos', 'games', 'tools'];

async function readIndex() {
  if (isRemote) {
    const base = remoteBase.replace(/\/+$/, '');
    const url = `${base}/works.json`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'TheScenery-blog-sync' },
    });
    if (!res.ok) throw new Error(`拉取 ${url} 失败：HTTP ${res.status}`);
    return { index: await res.json(), base, publicDir: null };
  }

  const worksJson = path.join(localSource, 'dist/works.json');
  if (!fs.existsSync(worksJson)) {
    throw new Error(`找不到 ${worksJson}，先在 my-agentic-world 里 npm run build。`);
  }
  return {
    index: JSON.parse(fs.readFileSync(worksJson, 'utf8')),
    base: null,
    publicDir: path.join(localSource, 'public'),
  };
}

function remoteCover(work, base) {
  if (/^https?:\/\//i.test(work.cover)) return work.cover;
  return `${base}${work.cover.startsWith('/') ? '' : '/'}${work.cover}`;
}

/** 本地模式：复制封面并按首页需要压到 900px，返回站内路径 */
function localCover(work, publicDir) {
  const ext = path.extname(work.cover).toLowerCase();
  const from = path.join(publicDir, work.cover.replace(/^\//, ''));
  if (!fs.existsSync(from)) return null;

  let name = `${work.kind}${ext}`;
  let to = path.join(outDir, name);
  fs.copyFileSync(from, to);

  if (/\.(png|jpe?g|webp)$/i.test(ext)) {
    try {
      if (ext === '.webp') {
        const jpg = path.join(outDir, `${work.kind}.jpg`);
        execFileSync('sips', ['-s', 'format', 'jpeg', '-Z', '900', to, '--out', jpg], { stdio: 'ignore' });
        fs.unlinkSync(to);
        name = `${work.kind}.jpg`;
      } else {
        execFileSync('sips', ['-Z', '900', to], { stdio: 'ignore' });
      }
    } catch {}
  }

  return `/images/agentic-world/${name}`;
}

const { index, base, publicDir } = await readIndex();
if (!Array.isArray(index.works)) throw new Error('works.json 缺少 works 数组');

const works = [...index.works].sort((a, b) => String(b.date).localeCompare(String(a.date)));
const presentKinds = [...new Set(works.map((w) => w.kind))];
const kindOrder = [
  ...KIND_ORDER.filter((kind) => presentKinds.includes(kind)),
  ...presentKinds.filter((kind) => !KIND_ORDER.includes(kind)),
];
const kinds = Object.fromEntries(kindOrder.map((kind) => [kind, works.filter((w) => w.kind === kind).length]));

fs.mkdirSync(outDir, { recursive: true });
fs.mkdirSync(path.dirname(dataFile), { recursive: true });

const covers = [];
for (const kind of kindOrder) {
  const work = works.find((w) => w.kind === kind && w.cover);
  if (!work) continue;
  const file = isRemote ? remoteCover(work, base) : localCover(work, publicDir);
  if (!file) continue;
  covers.push({ kind, file, title: work.title, url: work.url });
}

const summary = {
  name: index.name ?? 'MY AGENTIC WORLD',
  updated: index.updated ?? new Date().toISOString().slice(0, 10),
  count: works.length,
  kinds,
  latest: works.slice(0, 6).map((w) => ({
    kind: w.kind,
    slug: w.slug,
    title: w.title,
    description: w.description ?? '',
    date: w.date,
    tags: w.tags ?? [],
    url: w.url,
  })),
  covers,
};

fs.writeFileSync(dataFile, `${JSON.stringify(summary, null, 2)}\n`);
console.log(`同步完成：${summary.count} 件作品，更新于 ${summary.updated}`);
console.log(`封面：${covers.map((c) => c.file).join(', ') || '无'}`);
console.log(`数据：${path.relative(root, dataFile)}`);
