#!/usr/bin/env bash
# 秘密情報のスキャン。コミット前のフックと CI で、同じ規則（.gitleaks.toml）を使う。
#
#   secret-scan.sh staged   ステージした差分を調べる（pre-commit フック）
#   secret-scan.sh pr       PR のすべてのコミットを調べる（CI。PR のマージコミットの上で、全履歴を取って実行する）
#
# gitleaks が無ければ、固定した版をその場で取得して .git の中に置く。取得できなければ、通さずに失敗する。
# 版を上げるときは GITLEAKS_VERSION と CHECKSUMS を一緒に変える
# （値は https://github.com/gitleaks/gitleaks/releases の gitleaks_<版>_checksums.txt）。
set -uo pipefail
cd "$(git rev-parse --show-toplevel)" || exit 1

GITLEAKS_VERSION=8.30.1
CHECKSUMS="
b40ab0ae55c505963e365f271a8d3846efbc170aa17f2607f13df610a9aeb6a5  darwin_arm64
dfe101a4db2255fc85120ac7f3d25e4342c3c20cf749f2c20a18081af1952709  darwin_x64
e4a487ee7ccd7d3a7f7ec08657610aa3606637dab924210b3aee62570fb4b080  linux_arm64
551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb  linux_x64
"

fail() {
  echo "NG  $1" >&2
  echo "    → $2" >&2
  exit 1
}

tmp="$(mktemp -d)" || exit 1
trap 'rm -rf "$tmp"' EXIT

find_gitleaks() {
  local dir os arch expected actual
  dir="$(cd "$(git rev-parse --git-common-dir)" && pwd)/tools"
  gitleaks="$dir/gitleaks-$GITLEAKS_VERSION"
  [ -x "$gitleaks" ] && return 0

  case "$(uname -s)" in Darwin) os=darwin ;; Linux) os=linux ;; *) fail "未対応の OS です（$(uname -s)）" "gitleaks の入れ方をこのファイルに足してください" ;; esac
  case "$(uname -m)" in arm64 | aarch64) arch=arm64 ;; x86_64 | amd64) arch=x64 ;; *) fail "未対応の CPU です（$(uname -m)）" "gitleaks の入れ方をこのファイルに足してください" ;; esac
  expected="$(echo "$CHECKSUMS" | awk -v t="${os}_$arch" '$2 == t { print $1 }')"

  echo "gitleaks $GITLEAKS_VERSION を取得します" >&2
  curl -fsSL --retry 2 -o "$tmp/gitleaks.tar.gz" \
    "https://github.com/gitleaks/gitleaks/releases/download/v$GITLEAKS_VERSION/gitleaks_${GITLEAKS_VERSION}_${os}_$arch.tar.gz" ||
    fail "gitleaks を取得できませんでした" "github.com につながるか確かめてください。スキャンしていないため、通しません"
  if command -v sha256sum >/dev/null 2>&1; then
    actual="$(sha256sum "$tmp/gitleaks.tar.gz" | awk '{ print $1 }')"
  else
    actual="$(shasum -a 256 "$tmp/gitleaks.tar.gz" | awk '{ print $1 }')"
  fi
  [ -n "$expected" ] && [ "$actual" = "$expected" ] || fail "gitleaks のチェックサムが一致しません" "GITLEAKS_VERSION と CHECKSUMS を確かめてください"
  tar -xzf "$tmp/gitleaks.tar.gz" -C "$tmp" gitleaks && mkdir -p "$dir" && mv "$tmp/gitleaks" "$gitleaks" && chmod +x "$gitleaks" ||
    fail "gitleaks を置けませんでした（$dir）" "書き込めるか確かめてください"
}

# 利用者の設定で差分に色が付くと、gitleaks が差分を読めず「問題なし」になるため、この中だけ色を止める
n="${GIT_CONFIG_COUNT:-0}"
export "GIT_CONFIG_KEY_$n=color.ui" "GIT_CONFIG_VALUE_$n=false" "GIT_CONFIG_KEY_$((n + 1))=color.diff" "GIT_CONFIG_VALUE_$((n + 1))=false"
export GIT_CONFIG_COUNT=$((n + 2))

scan() { # <設定を読む場所（:0 か HEAD）> <gitleaks git の引数...>
  local status source="$1"
  shift
  # 作業ツリーではなく、コミットされる側の設定を使う
  if git cat-file -e "$source:.gitleaks.toml" 2>/dev/null; then
    git show "$source:.gitleaks.toml" >"$tmp/config.toml" || fail ".gitleaks.toml を読めませんでした" "上のエラーを確かめてください"
  else
    # --config を渡さないと、コミットされない作業ツリーの .gitleaks.toml が使われる
    printf '[extend]\nuseDefault = true\n' >"$tmp/config.toml"
  fi
  # 除外は .gitleaks.toml に書いたものだけを認める（行内の gitleaks:allow は効かせない）。値は伏せて出す
  "$gitleaks" git "$@" --config "$tmp/config.toml" --no-banner --no-color --log-level warn --verbose --redact \
    --ignore-gitleaks-allow --exit-code 3 . 2>"$tmp/stderr"
  status=$?
  cat "$tmp/stderr" >&2
  # gitleaks は、中で呼んだ git が失敗しても 0 で終わることがある
  if grep -qE '(^| )(ERR|FTL) ' "$tmp/stderr"; then status=1; fi
  case "$status" in
    0) ;;
    3) found=1 ;;
    *) fail "gitleaks の実行に失敗しました" "上のエラーを確かめてください。スキャンしていないため、通しません" ;;
  esac
}

# git がバイナリとして扱うファイル（画像、UTF-16 の文書、.gitattributes の -diff など）は、差分に中身が出ないため調べられない
warn_binary() { # <git diff の引数...>
  local files
  files="$(git diff --numstat --diff-filter=d "$@" | awk -F '\t' '$1 == "-" { print "      " $3 }')"
  [ -z "$files" ] || printf '注意  中身を調べていないファイルがあります（git がバイナリとして扱うため）\n%s\n' "$files" >&2
}

[ ! -e .gitleaksignore ] || fail ".gitleaksignore は使えません" "理由を残せる .gitleaks.toml の [[allowlists]] に移してください"

found=0
case "${1:-}" in
  staged)
    find_gitleaks
    warn_binary --cached
    scan :0 --pre-commit --staged
    ;;
  pr)
    git rev-parse --verify --quiet 'HEAD^2' >/dev/null || fail "HEAD が PR のマージコミットではありません" "pull_request のイベントで、fetch-depth: 0 の checkout の後に実行してください"
    [ "$(git rev-parse --is-shallow-repository)" = false ] || fail "履歴が途中までしかありません" "checkout に fetch-depth: 0 を指定してください"
    find_gitleaks
    # --remerge-diff は、親が 3 つ以上のマージの中身を出さない
    octopus="$(git rev-list --min-parents=3 HEAD^1..HEAD)" || fail "履歴を読めませんでした" "上のエラーを確かめてください"
    [ -z "$octopus" ] || fail "親が 3 つ以上のマージコミットは調べられません: $octopus" "1 つずつマージし直してください"
    warn_binary HEAD^1 HEAD
    # 途中のコミットにだけあった値も、push した時点で漏れている。
    # --remerge-diff は、マージコミットで新しく入った内容（コンフリクトの解消など）だけを出す（git 2.35 以降）
    scan HEAD --log-opts="--remerge-diff HEAD^1..HEAD"
    ;;
  *) fail "引数が違います" "secret-scan.sh staged / secret-scan.sh pr" ;;
esac

[ "$found" -eq 0 ] && exit 0
{
  echo "NG  秘密情報と見られる値が見つかりました（上の RuleID・File・Line）"
  echo "    → 本物なら取り除く。push 済みなら、コミットを消しても漏れたものとして扱い、値を無効にして作り直す"
  echo "    → 誤検知なら .gitleaks.toml の [[allowlists]] に、理由（description）を付けて足す"
} >&2
exit 1
