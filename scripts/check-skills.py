#!/usr/bin/env python3
"""issue-base のスキルの書き方を検査する。違反があれば 1 で終わる。

1. `references/<ファイル>`「見出し」の参照先が実在する
2. `--repo` に特定のリポジトリ名を直接書いていない
3. 同じ MUST / NEVER / SHOULD の行が、1 つの SKILL.md に 2 回出てこない

実行: python3 scripts/check-skills.py
"""
import re
import sys
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent / "issue-base"
REFERENCES = BASE / "references"

SECTION_REF = re.compile(r"`(?:references/)?([a-z-]+\.md)`「([^」]+)」")
FILE_REF = re.compile(r"references/([a-z-]+\.md)")
HARDCODED_REPO = re.compile(r"--repo[ =][\"']?[\w.-]+/[\w.-]+")
RULE = re.compile(r"^\s*- ((?:MUST|NEVER|SHOULD): .+)$")


def plain(text):
    """強調・コードの記号と空白の違いを無視して比べる。"""
    return re.sub(r"[`*\s]", "", text).rstrip("。")


def headings(path):
    found = []
    in_code = False
    for line in path.read_text(encoding="utf-8").splitlines():
        if line.startswith("```"):
            in_code = not in_code
        elif not in_code and re.match(r"#+ ", line):
            found.append(plain(re.sub(r"^#+ ", "", line)))
    return found


def check(path):
    problems = []
    seen = {}
    for number, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        for name in FILE_REF.findall(line):
            if not (REFERENCES / name).is_file():
                problems.append((number, f"references/{name} がありません"))
        for name, heading in SECTION_REF.findall(line):
            target = REFERENCES / name
            if target.is_file() and not any(plain(heading) in h for h in headings(target)):
                problems.append((number, f"{name} に見出し「{heading}」がありません"))
        if HARDCODED_REPO.search(line):
            problems.append((number, "--repo に特定のリポジトリ名を書かないでください"))
        rule = RULE.match(line)
        if rule and path.name == "SKILL.md":
            key = plain(rule.group(1))
            if key in seen:
                problems.append((number, f"{seen[key]} 行目と同じ指示です。1 か所にまとめてください"))
            else:
                seen[key] = number
    return problems


def main():
    files = sorted(BASE.glob("*/SKILL.md")) + sorted(REFERENCES.glob("*.md"))
    if not files:
        sys.exit(f"検査するファイルがありません: {BASE}")
    failed = False
    for path in files:
        for number, message in check(path):
            failed = True
            print(f"{path.relative_to(BASE.parent)}:{number}: {message}")
    if failed:
        sys.exit(1)
    print(f"問題なし（{len(files)} ファイル）")


if __name__ == "__main__":
    main()
