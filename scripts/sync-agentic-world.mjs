#!/usr/bin/env node
/**
 * 把 my-agentic-world 的作品索引同步到门户：
 *   data/agentic_world.json          —— 首页统计 / 最新作品
 *   static/images/agentic-world/*    —— 首页用到的封面与先导片海报
 *
 * 用法：node scripts/sync-agentic-world.mjs [path-to-my-agentic-world]
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const root = process.cwd();
const source = path.resolve(
  process.argv[2] ?? path.join(process.env.HOME, 'programing/my-agentic-world'),
);
const worksJson = path.join(source, 'dist/works.json');
const publicDir = path.join(source, 'public');
const outDir = path.join(root, 'static/images/agentic-world');
const dataFile = path.join(root, 'data/agentic_world.json');

if (!fs.existsSync(worksJson)) {
  console.error(`找不到 ${worksJson}，先在 my-agentic-world 里 npm run build。`);
  process.exit(1);
}

const index = JSON.parse(fs.readFileSync(worksJson, 'utf8'));
const works = [...index.works].sort((a, b) => b.date.localeCompare(a.date));

fs.mkdirSync(outDir, { recursive: true });
fs.mkdirSync(path.dirname(dataFile), { recursive: true });

/** 取每个频道最新的一件，作为首页卡片里的小图 */
const picks = ['images', 'videos', 'games'].map((kind) => works.find((w) => w.kind === kind));

const copies = [];
for (const work of picks) {
  if (!work?.cover) continue;
  const ext = path.extname(work.cover).toLowerCase();
  const from = path.join(publicDir, work.cover.replace(/^\//, ''));
  if (!fs.existsSync(from)) continue;
  let name = `${work.kind}${ext}`;
  let to = path.join(outDir, name);
  fs.copyFileSync(from, to);
  // 顺手压一下位图；webp 统一转成 jpg，首页不需要原尺寸
  if (/\.(png|jpe?g|webp)$/i.test(ext)) {
    try {
      if (ext === '.webp') {
        const jpg = path.join(outDir, `${work.kind}.jpg`);
        execFileSync('sips', ['-s', 'format', 'jpeg', '-Z', '900', to, '--out', jpg], { stdio: 'ignore' });
        fs.unlinkSync(to);
        name = `${work.kind}.jpg`;
        to = jpg;
      } else {
        execFileSync('sips', ['-Z', '900', to], { stdio: 'ignore' });
      }
    } catch {}
  }
  copies.push({ kind: work.kind, file: `/images/agentic-world/${name}`, title: work.title, url: work.url });
}

const summary = {
  name: index.name,
  updated: index.updated,
  count: index.count,
  kinds: Object.fromEntries(
    ['images', 'videos', 'games'].map((kind) => [kind, works.filter((w) => w.kind === kind).length]),
  ),
  latest: works.slice(0, 6).map((w) => ({
    kind: w.kind,
    slug: w.slug,
    title: w.title,
    description: w.description ?? '',
    date: w.date,
    tags: w.tags ?? [],
    url: w.url,
  })),
  covers: copies,
};

fs.writeFileSync(dataFile, `${JSON.stringify(summary, null, 2)}\n`);
console.log(`同步完成：${summary.count} 件作品，更新于 ${summary.updated}`);
console.log(`封面：${copies.map((c) => c.file).join(', ') || '无'}`);
console.log(`数据：${path.relative(root, dataFile)}`);
