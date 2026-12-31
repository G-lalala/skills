import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const PACKAGE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const BUNDLES = ["issue-base", "estimate-phase"];
export const DEFAULT_BUNDLES = ["issue-base"];

const SKILLS_DIR = ".claude/skills";
const PROJECT_DIR = ".claude/issue-base";
const LOCK = `${PROJECT_DIR}/lock.json`;
const OVERRIDES = `${PROJECT_DIR}/overrides`;
const CONFIG = ".claude/issue-base.yml";

// 改行コードだけの違い（git の autocrlf など）は変更とみなさない
const hash = (text) => createHash("sha256").update(text.replace(/\r\n/g, "\n")).digest("hex");
const read = (file) => (fs.existsSync(file) ? fs.readFileSync(file, "utf8") : null);

function write(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
}

function listFiles(dir, base = dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return listFiles(full, base);
    return entry.isFile() ? [path.relative(base, full).split(path.sep).join("/")] : [];
  });
}

/** lock.json か .git がある場所まで上へ探す。package.json がサブディレクトリにある PJ のため */
export function findProjectRoot(start) {
  for (const marker of [LOCK, ".git"]) {
    for (let dir = path.resolve(start); ; dir = path.dirname(dir)) {
      if (fs.existsSync(path.join(dir, marker))) return dir;
      if (dir === path.dirname(dir)) break;
    }
  }
  return path.resolve(start);
}

export function readLock(root) {
  const text = read(path.join(root, LOCK));
  return text === null ? null : JSON.parse(text);
}

export function packageVersion(packageRoot = PACKAGE_ROOT) {
  return JSON.parse(read(path.join(packageRoot, "package.json"))).version;
}

/** 配布ファイルの一覧: `.claude/skills/` からの相対パス → 内容 */
function upstreamFiles(packageRoot, bundles) {
  const files = new Map();
  for (const bundle of bundles) {
    if (!BUNDLES.includes(bundle)) {
      throw new Error(`不明なスキル群です: ${bundle}（使えるもの: ${BUNDLES.join(", ")}）`);
    }
    const dir = path.join(packageRoot, bundle);
    for (const file of listFiles(dir)) {
      if (file === "README.md") continue;
      files.set(file, read(path.join(dir, file)));
    }
  }
  return files;
}

/**
 * 配布ファイルを `.claude/skills/` へ反映する。
 * 手で編集されたファイルは上書きせず conflicts に入れる（force のときだけ上書きする）。
 */
export function sync({ root, packageRoot = PACKAGE_ROOT, bundles, force = false, dryRun = false }) {
  const lock = readLock(root);
  const selected = bundles ?? lock?.bundles ?? DEFAULT_BUNDLES;
  const upstream = upstreamFiles(packageRoot, selected);
  const previous = lock?.files ?? {};
  const files = {};
  const overrides = {};
  const result = {
    fromVersion: lock?.version ?? null,
    version: packageVersion(packageRoot),
    bundles: selected,
    written: [],
    removed: [],
    conflicts: [],
    kept: [],
    overridden: [],
    staleOverrides: [],
    unknownOverrides: [],
  };

  for (const file of listFiles(path.join(root, OVERRIDES))) {
    if (upstream.has(file)) result.overridden.push(file);
    else result.unknownOverrides.push(file);
  }

  for (const [file, upstreamText] of upstream) {
    const target = path.join(root, SKILLS_DIR, file);
    let text = upstreamText;
    if (result.overridden.includes(file)) {
      text = read(path.join(root, OVERRIDES, file));
      overrides[file] = hash(upstreamText);
      const seen = lock?.overrides?.[file];
      if (seen && seen !== overrides[file]) result.staleOverrides.push(file);
    }

    const current = read(target);
    const currentHash = current === null ? null : hash(current);
    if (currentHash === hash(text)) {
      files[file] = currentHash;
      continue;
    }
    if (current !== null && currentHash !== previous[file] && !force) {
      result.conflicts.push(file);
      if (previous[file]) files[file] = previous[file];
      continue;
    }
    result.written.push(file);
    files[file] = hash(text);
    if (!dryRun) write(target, text);
  }

  // 配布されなくなったファイル。手で編集されていたら PJ の持ち物として残す
  const skillsRoot = path.join(root, SKILLS_DIR);
  for (const file of Object.keys(previous)) {
    if (upstream.has(file)) continue;
    const target = path.resolve(skillsRoot, file);
    if (!target.startsWith(path.resolve(skillsRoot) + path.sep)) continue;
    const current = read(target);
    if (current === null) continue;
    if (hash(current) !== previous[file] && !force) {
      result.kept.push(file);
      continue;
    }
    result.removed.push(file);
    if (dryRun) continue;
    fs.rmSync(target);
    for (let dir = path.dirname(target); dir !== path.resolve(skillsRoot); dir = path.dirname(dir)) {
      if (fs.readdirSync(dir).length > 0) break;
      fs.rmdirSync(dir);
    }
  }

  const next = { version: result.version, bundles: selected, files, overrides };
  const nextText = `${JSON.stringify(next, null, 2)}\n`;
  result.lockChanged = read(path.join(root, LOCK)) !== nextText;
  if (!dryRun && result.lockChanged) write(path.join(root, LOCK), nextText);
  return result;
}

/** 設定の雛形を置く。既にあれば触らない */
export function createConfig({ root, packageRoot = PACKAGE_ROOT }) {
  const target = path.join(root, CONFIG);
  if (fs.existsSync(target)) return false;
  write(target, read(path.join(packageRoot, "issue-base/assets/issue-base.yml")));
  return true;
}

/** 配布ファイルを overrides へ写し、PJ 側で差し替えられるようにする */
export function eject({ root, file, packageRoot = PACKAGE_ROOT }) {
  const upstream = upstreamFiles(packageRoot, readLock(root)?.bundles ?? DEFAULT_BUNDLES);
  if (!upstream.has(file)) {
    throw new Error(`配布ファイルにありません: ${file}（例: references/gh-conventions.md）`);
  }
  const target = path.join(root, OVERRIDES, file);
  if (fs.existsSync(target)) throw new Error(`既に差し替えています: ${OVERRIDES}/${file}`);
  write(target, upstream.get(file));
  return `${OVERRIDES}/${file}`;
}

export function formatResult(result) {
  const lines = [];
  const section = (title, items) => {
    if (items.length > 0) lines.push(title, ...items.map((item) => `  - ${item}`));
  };
  const from = result.fromVersion && result.fromVersion !== result.version ? `${result.fromVersion} → ` : "";
  lines.push(`スキル ${from}${result.version}（${result.bundles.join(", ")}）`);
  section("書き込み:", result.written);
  section("削除（配布終了）:", result.removed);
  section("差し替え中（overrides）:", result.overridden);
  section("⚠ 差し替え元の配布ファイルが更新されました。overrides への取り込みを確認してください:", result.staleOverrides);
  section("⚠ 対応する配布ファイルが無い overrides です。パスを確認してください:", result.unknownOverrides);
  section("⚠ 配布が終了しましたが、編集されているため残しました:", result.kept);
  section("✖ 直接編集されているため更新しませんでした:", result.conflicts);
  if (result.conflicts.length > 0) {
    lines.push(
      `編集内容を ${PROJECT_DIR}/extensions/ か ${OVERRIDES}/ へ移してから \`g-skills sync --force\` で上書きしてください。`,
    );
  }
  return lines.join("\n");
}
