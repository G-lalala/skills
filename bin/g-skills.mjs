#!/usr/bin/env node
import { parseArgs } from "node:util";
import { BUNDLES, createConfig, eject, findProjectRoot, formatResult, readLock, sync } from "../src/sync.mjs";

const HELP = `使い方: g-skills <コマンド>

  init [--bundle <名前>]...   スキルを .claude/skills/ に入れ、設定の雛形を作る
  sync [--force]              インストール済みの版をスキルに反映する
  check                       反映漏れ・直接編集が無いか調べる（あれば終了コード 1）
  eject <パス>                配布ファイルを overrides へ写して差し替える

オプション:
  --bundle <名前>   ${BUNDLES.join(" / ")}（既定: issue-base）
  --force           直接編集されたファイルも上書きする
  --root <パス>     対象リポジトリのルート（既定: 自動検出）`;

function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      bundle: { type: "string", multiple: true },
      force: { type: "boolean" },
      root: { type: "string" },
      help: { type: "boolean", short: "h" },
    },
  });
  const [command, argument] = positionals;
  if (values.help || !command) return console.log(HELP);

  const root = values.root ?? findProjectRoot(process.cwd());
  const { force } = values;

  if (command === "init") {
    const result = sync({ root, bundles: values.bundle, force });
    console.log(formatResult(result));
    if (createConfig({ root })) console.log("設定の雛形を作りました: .claude/issue-base.yml");
    if (result.conflicts.length > 0) process.exitCode = 1;
    return;
  }
  if (!["sync", "check", "eject"].includes(command)) throw new Error(`不明なコマンドです: ${command}\n\n${HELP}`);
  if (!readLock(root)) throw new Error("まだ導入されていません。先に `g-skills init` を実行してください。");

  if (command === "eject") {
    if (!argument) throw new Error("差し替えるパスを指定してください（例: g-skills eject references/gh-conventions.md）");
    console.log(`写しました: ${eject({ root, file: argument })}\n編集してから \`g-skills sync\` で反映してください。`);
    return;
  }
  const dryRun = command === "check";
  const result = sync({ root, bundles: values.bundle, force: force && !dryRun, dryRun });
  console.log(formatResult(result));
  const pending = result.written.length + result.removed.length > 0 || result.lockChanged;
  if (result.conflicts.length > 0 || (dryRun && pending)) process.exitCode = 1;
  if (dryRun && pending) console.log("✖ 反映していない変更があります。`g-skills sync` を実行してください。");
}

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
