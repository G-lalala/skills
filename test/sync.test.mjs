import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeEach, test } from "node:test";
import { BUNDLES, PACKAGE_ROOT, eject, findProjectRoot, readLock, sync } from "../src/sync.mjs";

let packageRoot;
let root;

const put = (base, file, text) => {
  const target = path.join(base, file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, text);
};
const skill = (file) => path.join(root, ".claude/skills", file);
const get = (file) => fs.readFileSync(skill(file), "utf8");
const release = (version, files) => {
  fs.rmSync(path.join(packageRoot, "issue-base"), { recursive: true, force: true });
  put(packageRoot, "package.json", JSON.stringify({ version }));
  for (const [file, text] of Object.entries(files)) put(packageRoot, `issue-base/${file}`, text);
};

beforeEach(() => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), "g-skills-"));
  packageRoot = path.join(base, "package");
  root = path.join(base, "project");
  fs.mkdirSync(path.join(root, ".git"), { recursive: true });
  release("1.0.0", { "README.md": "配布しない", "commit/SKILL.md": "v1", "references/a.md": "a1" });
});

test("導入と更新で配布ファイルが反映される", () => {
  sync({ root, packageRoot });
  assert.equal(get("commit/SKILL.md"), "v1");
  assert.equal(fs.existsSync(skill("README.md")), false);

  release("1.1.0", { "commit/SKILL.md": "v2", "references/a.md": "a1" });
  const result = sync({ root, packageRoot });
  assert.deepEqual(result.written, ["commit/SKILL.md"]);
  assert.equal(get("commit/SKILL.md"), "v2");
  assert.equal(readLock(root).version, "1.1.0");
});

test("PJ の拡張・PJ 独自のスキルには触れない", () => {
  put(root, ".claude/issue-base/extensions/commit.md", "PJ");
  put(root, ".claude/skills/own/SKILL.md", "独自");
  sync({ root, packageRoot, force: true });
  assert.equal(fs.readFileSync(path.join(root, ".claude/issue-base/extensions/commit.md"), "utf8"), "PJ");
  assert.equal(get("own/SKILL.md"), "独自");
});

test("直接編集されたファイルは更新せず、force で上書きする", () => {
  sync({ root, packageRoot });
  put(root, ".claude/skills/commit/SKILL.md", "手で編集");
  release("1.1.0", { "commit/SKILL.md": "v2", "references/a.md": "a2" });

  assert.deepEqual(sync({ root, packageRoot }).conflicts, ["commit/SKILL.md"]);
  assert.equal(get("commit/SKILL.md"), "手で編集");
  assert.equal(get("references/a.md"), "a2");
  // もう一度同期しても、競合のまま残る
  assert.deepEqual(sync({ root, packageRoot }).conflicts, ["commit/SKILL.md"]);

  sync({ root, packageRoot, force: true });
  assert.equal(get("commit/SKILL.md"), "v2");
});

test("導入前からある同名のスキルを黙って上書きしない", () => {
  put(root, ".claude/skills/commit/SKILL.md", "以前のスキル");
  assert.deepEqual(sync({ root, packageRoot }).conflicts, ["commit/SKILL.md"]);
  assert.equal(get("commit/SKILL.md"), "以前のスキル");
});

test("差し替えは更新後も残り、差し替え元の更新を知らせる", () => {
  sync({ root, packageRoot });
  eject({ root, packageRoot, file: "references/a.md" });
  put(root, ".claude/issue-base/overrides/references/a.md", "PJ 版");
  put(root, ".claude/issue-base/overrides/references/typo.md", "x");
  const first = sync({ root, packageRoot });
  assert.equal(get("references/a.md"), "PJ 版");
  assert.deepEqual(first.staleOverrides, []);
  assert.deepEqual(first.unknownOverrides, ["references/typo.md"]);

  release("1.1.0", { "commit/SKILL.md": "v1", "references/a.md": "a2" });
  assert.deepEqual(sync({ root, packageRoot }).staleOverrides, ["references/a.md"]);
  assert.equal(get("references/a.md"), "PJ 版");
});

test("配布が終了したファイルは消し、編集済みなら残す", () => {
  release("1.0.0", { "commit/SKILL.md": "v1", "old/SKILL.md": "x", "old2/SKILL.md": "x" });
  sync({ root, packageRoot });
  put(root, ".claude/skills/old2/SKILL.md", "編集");
  release("2.0.0", { "commit/SKILL.md": "v1" });
  const result = sync({ root, packageRoot });
  assert.deepEqual(result.removed, ["old/SKILL.md"]);
  assert.deepEqual(result.kept, ["old2/SKILL.md"]);
  assert.equal(fs.existsSync(skill("old")), false);
});

test("dryRun は何も書かず、改行コードの違いは変更とみなさない", () => {
  assert.equal(sync({ root, packageRoot, dryRun: true }).written.length, 2);
  assert.equal(readLock(root), null);
  release("1.0.0", { "commit/SKILL.md": "a\nb\n" });
  sync({ root, packageRoot });
  put(root, ".claude/skills/commit/SKILL.md", "a\r\nb\r\n");
  const result = sync({ root, packageRoot, dryRun: true });
  assert.deepEqual([result.written, result.conflicts, result.lockChanged], [[], [], false]);
});

test("package.json がサブディレクトリにあってもリポジトリのルートを見つける", () => {
  fs.mkdirSync(path.join(root, "app/sub"), { recursive: true });
  assert.equal(findProjectRoot(path.join(root, "app/sub")), root);
});

test("配布するスキルの相対リンクが、導入後の配置で切れていない", () => {
  sync({ root, bundles: BUNDLES });
  const base = path.join(root, ".claude/skills");
  const names = fs.readdirSync(base);
  for (const name of names) {
    for (const file of fs.readdirSync(path.join(base, name)).filter((f) => f.endsWith(".md"))) {
      const text = get(`${name}/${file}`);
      if (file === "SKILL.md") assert.match(text, new RegExp(`^---\nname: ${name}\n`), name);
      for (const [, link] of text.matchAll(/\.\.\/((?:references|assets)\/[\w.-]+\.\w+)/g)) {
        assert.ok(fs.existsSync(path.join(base, link)), `${name}/${file} → ${link}`);
      }
      if (name === "references") {
        for (const [, link] of text.matchAll(/`(?:references\/)?([a-z-]+\.md)`/g)) {
          if (["common.md", "commit.md"].includes(link)) continue;
          assert.ok(fs.existsSync(path.join(base, "references", link)), `${name}/${file} → ${link}`);
        }
      }
    }
  }
  assert.ok(fs.existsSync(path.join(PACKAGE_ROOT, "issue-base/README.md")));
});
