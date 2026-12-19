// 喵喵飞行员 · 云端快递 —— make.fun「Make the best flight game」的参赛入口。
//
// 玩法：一只橘猫飞行员开着小螺旋桨飞机送快递，2D 横向追逐视角，地面视差滚动
// （草地、河流、小镇、远山、云层）。键盘 ↑↓ 调油门、←→ 爬升 / 俯冲、空格投包裹，
// 鼠标也能拖油门条。油门与姿态决定速度和升力：乱推油门会失速或超速抖动，
// 燃油烧光只能滑翔，损伤攒满就坠毁。
//
// 三关，目标各不相同：
//   第 1 关 · 金环穿行 —— 穿过 5 个金色目标环，至少穿中 4 个才能晋级；
//   第 2 关 · 空投包裹 —— 飞到标记屋顶上方按空格投包裹，4 个包裹，投中 2 处屋顶晋级；
//   第 3 关 · 跑道降落 —— 燃油有限，减速、对准跑道、轻轻落下，太快或太陡就是坠毁。
// 通关后是胜利得分卡（三只猫头像 + 奖牌），失败则写清原因（撞山 / 失速 / 没油了）并给重飞按钮。
// HUD 常驻：高度（米）、速度（节）、航向、燃油条、损伤条、分数、当前关卡目标，
// 另有转速表 / 高度表小圆表 + 数字仪表。
//
// 这个文件只做一件事：把 game/（静态文件，game/index.html 为入口，src/ 下按单一职责
// 分文件：main.js 游戏循环、plane.js 飞机物理、world.js 地形与目标、render.js 绘制、
// input.js 输入、hud.js 仪表、audio.js 合成音效、shots.js 截图摆拍、random.js 可复现随机）
// 和 screenshots/ 复制到输出目录，再用 vendored 的 make.fun 库写出 dossier.json，
// 也就是评委读到的那份参赛摘要。
//
// 截图约定：screenshots/ 里正好 4 张 1280×800 的真实渲染图（?shot=title|play|drop|win 定格，
// 见 game/src/shots.js），按文件名排序，第一张 1-title.jpg 是封面；每张不超过 256 KiB。
// 写 dossier 之前先做一轮赛前自检：截图数量、大小和 game/index.html 有一项不对就报错退出，
// 不让有问题的版本混进提交。
//
// 本地跑：mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// 评分容器里：MAKEFUN_OUTPUT_DIR 不设，默认写 /output。
// 另可用 `node serve.ts` 在 http://localhost:8080 本地试玩。

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import {
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// 截图的硬性约定：正好 4 张，每张不超过 256 KiB，只收 PNG / JPEG。
const EXPECTED_SHOT_COUNT = 4;
const MAX_SHOT_BYTES = 262144;
const SHOT_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg']);

main();

function main(): void {
  // 1. 赛前自检：截图与入口有一项不对就报错退出，不写 dossier。
  const shots = preflightCheck(here);

  // 2. 把游戏与截图复制到输出目录。
  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  if (existsSync(join(here, 'screenshots'))) {
    cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
  }

  // 3. 写 dossier.json；buildDossier 只报第一个拒绝原因，
  //    下面 explainRefusals 会把全部原因一次列出来。
  try {
    writeFileSync(join(out, 'dossier.json'), buildDossier(out, dossierCaps()));
    console.log(
      `main.ts: dossier.json written for 喵喵飞行员 · 云端快递 — ` +
        `${shots.length} screenshots, cover ${shots[0]}.`,
    );
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(refusalReport(out, err));
    process.exitCode = 1;
  }
}

// 评分方 gate.json 的上限：只有 text_max_bytes 会影响 dossier 的字节数，
// 其余几项是“评分方会拒收，我先拒收”的门槛（截图超过 4 张或单张超 256 KiB；
// game/ 超过 993 个条目或 48 MiB；game/ 下某条路径超 1000 字节）。
function dossierCaps(): DossierCaps {
  return {
    text_max_bytes: 163840,
    screenshots: { max: EXPECTED_SHOT_COUNT, max_bytes: MAX_SHOT_BYTES },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  };
}

/**
 * 赛前自检：在复制、写 dossier 之前，先确认参赛材料齐全且合规。
 * 返回按文件名排好序的截图名（第一张即封面）。
 * 有一项不合格就把全部问题打印到 stderr 并以退出码 1 结束——不静默通过，
 * 也不让半成品 dossier 混出去。
 */
function preflightCheck(rootDir: string): string[] {
  const problems: string[] = [];

  const indexHtml = join(rootDir, 'game', 'index.html');
  if (!existsSync(indexHtml)) {
    problems.push('game/index.html is missing (the page a browser opens, at game/\'s root)');
  } else if (!statSync(indexHtml).isFile()) {
    problems.push('game/index.html is not a file');
  }

  const shotsDir = join(rootDir, 'screenshots');
  let shots: string[] = [];
  if (!existsSync(shotsDir) || !statSync(shotsDir).isDirectory()) {
    problems.push('screenshots/ is missing or not a directory (it holds the 4 PNG/JPEG screenshots)');
  } else {
    const names = readdirSync(shotsDir)
      .filter((name) => !name.startsWith('.'))
      .sort();
    shots = names.filter((name) => isShotFile(name));
    for (const name of names) {
      if (!isShotFile(name)) {
        problems.push(`screenshots/${name} is not a PNG or JPEG image (keep only the screenshots here)`);
      }
    }
    if (shots.length !== EXPECTED_SHOT_COUNT) {
      problems.push(
        `screenshots/: expected exactly ${EXPECTED_SHOT_COUNT} images, found ${shots.length}` +
          (shots.length > 0 ? ` (${shots.join(', ')})` : ' (none)'),
      );
    }
    for (const name of shots) {
      const path = join(shotsDir, name);
      const bytes = statSync(path).size;
      if (bytes > MAX_SHOT_BYTES) {
        problems.push(
          `screenshots/${name} is ${bytes.toLocaleString('en-US')} bytes, over the 256 KiB cap (${MAX_SHOT_BYTES.toLocaleString('en-US')})`,
        );
      }
      if (!hasImageMagic(path)) {
        problems.push(`screenshots/${name} is neither a PNG nor a JPEG (checked its first bytes)`);
      }
    }
  }

  if (problems.length > 0) {
    console.error(
      ['main.ts: preflight check failed, nothing was copied or written:', ...problems.map((p) => `  ${p}`)].join('\n'),
    );
    process.exit(1);
  }
  return shots;
}

function isShotFile(name: string): boolean {
  const dot = name.lastIndexOf('.');
  if (dot <= 0) return false;
  return SHOT_EXTENSIONS.has(name.slice(dot).toLowerCase());
}

/** 读文件头 8 个字节：PNG 签名，或 JPEG 的 FF D8 FF 开头。 */
function hasImageMagic(path: string): boolean {
  const head = readFileSync(path).subarray(0, 8);
  const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return head.equals(pngMagic) || (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff);
}

// ---- dossier 被拒时：把 buildDossier 会挑出的全部毛病一次列全 ----

/**
 * buildDossier 只在第一个拒绝处停下；这里按它同样的走法（只读目录列表和每张截图
 * 的头 8 个字节）把 `out` 里所有会让它拒绝的项都找出来，一行一条。
 * 这样本地跑一次就能看到完整清单，而不是改一个、再跑一次、再冒出下一个。
 */
function explainRefusals(outDir: string, caps: DossierCaps): string[] {
  const lines: string[] = [];
  lines.push(...checkGameTree(outDir, caps));
  lines.push(...checkShots(outDir, caps));
  return lines;
}

/** game/ 这棵树：条目数、总字节、超长路径、index.html 是否在、是否超大、符号链接。 */
function checkGameTree(outDir: string, caps: DossierCaps): string[] {
  const lines: string[] = [];
  const fmt = (n: number): string => n.toLocaleString('en-US');
  const gameDir = join(outDir, 'game');
  if (!existsSync(gameDir) || !statSync(gameDir).isDirectory()) {
    return ['dossier: game/ is missing or not a directory (it is a directory of static files, its index.html at its root)'];
  }

  const files: { rel: string; bytes: number }[] = [];
  const dirs: string[] = [];
  let entries = 0;
  const perTopLevel = new Map<string, number>();
  const overlongPaths: string[] = [];
  const walk = (relDir: string): void => {
    let listing;
    try {
      listing = readdirSync(relDir === '' ? gameDir : join(gameDir, relDir), { withFileTypes: true });
    } catch {
      lines.push(`dossier: game/${relDir === '' ? '' : `${relDir}/`} cannot be read`);
      return;
    }
    for (const entry of listing) {
      const rel = relDir === '' ? entry.name : `${relDir}/${entry.name}`;
      entries++;
      if (relDir === '') perTopLevel.set(entry.name, (perTopLevel.get(entry.name) ?? 0) + 1);
      if (Buffer.byteLength(rel) > (caps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES)) {
        overlongPaths.push(
          `dossier cap: game/${rel} is a path of ${fmt(Buffer.byteLength(rel))} bytes (max ${fmt(caps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES)})`,
        );
      }
      const full = join(gameDir, rel);
      if (entry.isDirectory()) {
        dirs.push(rel);
        walk(rel);
      } else if (entry.isFile()) {
        files.push({ rel, bytes: statSync(full).size });
      } else {
        lines.push(`dossier: game/${rel} is a symbolic link or special file (game/ holds plain files and directories only)`);
      }
    }
  };
  walk('');

  lines.push(...overlongPaths.slice(0, 5));
  if (overlongPaths.length > 5) {
    lines.push(`dossier cap: ... and ${fmt(overlongPaths.length - 5)} more paths under game/ over ${fmt(caps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES)} bytes`);
  }
  const maxEntries = caps.game_max_files ?? Infinity;
  if (entries > maxEntries) {
    const biggest = [...perTopLevel.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([top, count]) => `game/${top}/ (${fmt(count)})`);
    lines.push(
      `dossier cap: game/ has ${fmt(entries)} files and directories (max ${fmt(maxEntries)})` +
        (biggest.length > 0 ? `; the most in ${biggest.join(', ')}` : ''),
    );
  }
  const totalBytes = files.reduce((sum, f) => sum + f.bytes, 0);
  const maxBytes = caps.game_max_bytes ?? Infinity;
  if (totalBytes > maxBytes) {
    const largest = [...files]
      .sort((a, b) => b.bytes - a.bytes)
      .slice(0, 3)
      .map((f) => `game/${f.rel} (${fmt(f.bytes)} bytes)`);
    lines.push(`dossier cap: game/'s files come to ${fmt(totalBytes)} bytes (max ${fmt(maxBytes)}); the largest: ${largest.join(', ')}`);
  }
  const index = files.find((f) => f.rel === 'index.html');
  if (dirs.includes('index.html')) {
    lines.push('dossier: game/index.html is a directory, not the page');
  } else if (index === undefined) {
    lines.push('dossier: game/index.html is missing (the page a browser opens, at game/\'s root)');
  } else if (index.bytes > INDEX_HTML_MAX_BYTES) {
    lines.push(`dossier cap: game/index.html is ${fmt(index.bytes)} bytes (max ${fmt(INDEX_HTML_MAX_BYTES)})`);
  }
  return lines;
}

/** screenshots/：张数、单张大小、文件名格式、PNG/JPEG 文件头。 */
function checkShots(outDir: string, caps: DossierCaps): string[] {
  const lines: string[] = [];
  const fmt = (n: number): string => n.toLocaleString('en-US');
  const shotsDir = join(outDir, 'screenshots');
  if (!existsSync(shotsDir) || !statSync(shotsDir).isDirectory()) {
    return ['dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)'];
  }
  let names: string[];
  try {
    names = readdirSync(shotsDir)
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
  } catch {
    return ['dossier: screenshots/ cannot be read'];
  }
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (names.length === 0) {
    lines.push('dossier: screenshots/ holds no image (the first by name is the cover)');
  }
  if (names.length > maxShots) {
    lines.push(`dossier cap: screenshots/ has ${fmt(names.length)} files (max ${fmt(maxShots)}): ${names.join(', ')}`);
  }
  for (const name of names) {
    const path = join(shotsDir, name);
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      lines.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
    }
    const bytes = statSync(path).size;
    if (bytes > maxShotBytes) {
      lines.push(`dossier cap: screenshots/${name} is ${fmt(bytes)} bytes (max ${fmt(maxShotBytes)})`);
    }
    if (!hasImageMagic(path)) {
      lines.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images: keep a file such as shots.json beside it)`);
    }
  }
  return lines;
}

/** buildDossier 拒绝时 main.ts 在 stderr 打印的内容：全部原因 + 它自己停下的那一条。 */
function refusalReport(outDir: string, err: Error): string {
  let found: string[] = [];
  try {
    found = explainRefusals(outDir, dossierCaps());
  } catch {
    // 走查中途有文件消失：下面 buildDossier 自己的话仍会点出它拒绝的那一项。
  }
  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length === 1 ? '1 reason' : `${found.length} reasons`}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
