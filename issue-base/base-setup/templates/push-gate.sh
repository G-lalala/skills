#!/usr/bin/env bash
# Claude が検証とセキュリティレビューを飛ばして push できないようにする関門。
# 通したものをコミットの中身（tree）ごとに .git の中へ記録し、pre-push フックが、Claude からの push のときだけ確かめる。
# 人が手で push するときは何もしない。記録はこの clone の中だけに残る。
# 見るのは push する最後のコミットの中身だけ。途中のコミットにだけあった値は、コミット前と CI のスキャン（secret-scan.sh）で見つける。
#
#   push-gate.sh run <名前> '<コマンド>'   検証を 1 つ実行し、成功したら記録する（名前は issue-base.yml の verify のキー。
#                                          コマンドは verify に書いたとおりに渡し、後ろに ; で足さない。失敗が隠れることがある）
#   push-gate.sh skip <名前> '<理由>'      条件（paths・when）で対象外になった検証を、理由と一緒に記録する
#   push-gate.sh review                    HEAD を「レビュー済み」と記録する（ブランチの差分全体をレビューした後）
#   push-gate.sh review --staged           ステージした中身を「レビュー済み」と記録する（/commit のレビューの後）
#   push-gate.sh check [<コミット>]        記録がそろっているか確かめる。足りなければ終了コード 1
#   push-gate.sh pre-push                  pre-push フックの本体
#
# macOS の bash 3.2 と git だけで動くように書く。
set -uo pipefail
cd "$(git rev-parse --show-toplevel)" || exit 1

# 記録の後にここに一致するファイルだけを変えた場合は、同じ記録で通す（空白区切りの glob。例: "docs/**/*.md"）。
# テストとレビューの結果が変わらないものだけを書く。Markdown が動作を決めるリポジトリでは、Markdown を入れない。
EXEMPT=""

config=.claude/issue-base.yml

fail() {
  echo "NG  $1" >&2
  echo "    → $2" >&2
  exit 1
}

dir="$(cd "$(git rev-parse --git-common-dir)" && pwd)/issue-base-gate" || exit 1

# ベースブランチ: 設定 → origin/HEAD の順で決める。分からなければ空（ベースに入っているかの判定をしない）
base="$(sed -n "s/^base_branch:[[:space:]]*[\"']\{0,1\}\([^\"'[:space:]#]*\).*/\1/p" "$config" 2>/dev/null | head -n 1)"
if [ -n "$base" ]; then
  base_ref="refs/remotes/origin/$base"
else
  base_ref="$(git symbolic-ref --quiet refs/remotes/origin/HEAD)" || base_ref=""
fi

# verify の直下のキーだけを読む。値は文字列でもマップ（run・paths など）でもよい。
# 読めない書き方を黙って飛ばすと、その検証が求められなくなる。1 行でもあれば "!" を付けて出し、呼び出し側で止める
verify_names() {
  awk '
    { sub(/\r$/, "") }
    /^verify[ \t]*:/ {
      on = 1; rest = $0; sub(/^verify[ \t]*:[ \t]*/, "", rest)
      if (rest != "" && rest !~ /^#/) print "!" $0
      next
    }
    /^[ \t]*(#.*)?$/ { next }
    /^[^ \t]/ { on = 0 }
    on {
      match($0, /^[ \t]*/); n = RLENGTH
      if (!indent) indent = n
      if (n > indent) next
      key = substr($0, n + 1)
      if (n == indent && match(key, /^[A-Za-z0-9_-]+:([ \t]|$)/)) { sub(/:.*/, "", key); print key } else print "!" $0
    }' "$config" 2>/dev/null
}

names=""
load_names() {
  local bad
  names="$(verify_names)"
  bad="$(printf '%s\n' "$names" | sed -n 's/^!//p')"
  [ -z "$bad" ] || fail "$config の verify に読めない行があります: $bad" "「名前: コマンド」か「名前:」の下に run などを書く形にし、名前は引用符なしの半角英数字・-・_ にしてください"
  [ -n "$names" ] || fail "$config の verify に検証コマンドがありません" "/base-setup verify で設定してください"
}

in_base() { [ -n "$base_ref" ] && git merge-base --is-ancestor "$1" "$base_ref" 2>/dev/null; }

# 記録した中身と同じか、EXEMPT に一致するファイルだけが違うか
covered() { # <記録の名前> <tree>
  local recorded rest glob
  [ -f "$dir/$1" ] || return 1
  while read -r recorded rest; do
    [ "$recorded" = "$2" ] && return 0
  done <"$dir/$1"
  [ -n "$EXEMPT" ] || return 1
  set -f
  # shellcheck disable=SC2086
  set -- "$1" "$2" $EXEMPT
  set +f
  local name="$1" tree="$2"
  shift 2
  local specs=(.)
  for glob in "$@"; do specs+=(":(exclude,glob)$glob"); done
  while read -r recorded rest; do
    git cat-file -e "$recorded^{tree}" 2>/dev/null || continue
    git diff --quiet --ignore-submodules=none "$recorded" "$tree" -- "${specs[@]}" 2>/dev/null && return 0
  done <"$dir/$name"
  return 1
}

record() { # <記録の名前> <tree> [<補足>]
  mkdir -p "$dir" && printf '%s %s\n' "$2" "${3:-}" >>"$dir/$1" || fail "記録できませんでした（$dir）" "書き込めるか確かめてください"
}

need_clean() {
  local dirty
  dirty="$(git status --porcelain --untracked-files=normal --ignore-submodules=none)" || fail "git status が失敗しました" "上のエラーを確かめてください"
  [ -z "$dirty" ] || fail "コミットしていない変更か、git の対象のファイルが残っています" "コミットするか .gitignore に入れてから実行してください（git status で確かめられます）"
}

need_name() {
  load_names
  printf '%s\n' "$names" | grep -qxF -- "$1" || fail "$config の verify に「$1」がありません" "verify に書いた名前を指定してください"
}

check() { # <コミット>
  local tree name missing=""
  tree="$(git rev-parse --verify --quiet "$1^{tree}")" || fail "コミットが見つかりません（$1）" "コミットを指定してください"
  in_base "$1" && return 0
  load_names
  covered review "$tree" || missing="$missing セキュリティレビュー"
  for name in $names; do
    covered "verify-$name" "$tree" || missing="$missing verify.$name"
  done
  [ -z "$missing" ] && return 0
  echo "NG  通した記録がありません:$missing" >&2
  echo "    → /pr-create の「push 前の検証」と「セキュリティレビューの確認」を行ってから push してください（--no-verify で飛ばさない）" >&2
  return 1
}

case "${1:-}" in
  run)
    [ $# -eq 3 ] && [ -n "$3" ] || fail "引数が違います" "push-gate.sh run <名前> '<コマンド>'"
    need_name "$2"
    need_clean
    tree="$(git rev-parse 'HEAD^{tree}')"
    # パイプの途中や、; でつないだ前のコマンドの失敗も、失敗として扱う
    bash -eo pipefail -c "$3" </dev/null || fail "$2 が失敗しました" "直してコミットしてから、もう一度実行してください"
    [ "$(git rev-parse 'HEAD^{tree}')" = "$tree" ] || fail "実行中にコミットが変わりました" "もう一度実行してください"
    git diff --quiet --ignore-submodules=none HEAD || fail "$2 がファイルを書き換えました" "生成物ならコミットしてから、もう一度実行してください"
    record "verify-$2" "$tree"
    echo "OK  $2 を通した記録を残しました"
    ;;
  skip)
    [ $# -eq 3 ] && [ -n "$3" ] || fail "引数が違います" "push-gate.sh skip <名前> '<理由>'"
    need_name "$2"
    need_clean
    record "verify-$2" "$(git rev-parse 'HEAD^{tree}')" "対象外: $(printf '%s' "$3" | tr '\n' ' ')"
    echo "OK  $2 を対象外として記録しました（$3）"
    ;;
  review)
    case "${2:-}" in
      "")
        need_clean
        record review "$(git rev-parse 'HEAD^{tree}')"
        ;;
      --staged)
        # 見たのはステージした差分だけ。土台の HEAD が未レビューなら、全体をレビューしたことにならない
        if ! in_base HEAD && ! covered review "$(git rev-parse 'HEAD^{tree}')"; then
          echo "記録しません: 今の HEAD に、セキュリティレビューの記録が無いコミットがあります（/pr-create が差分全体をレビューします）"
          exit 0
        fi
        tree="$(git write-tree)" || exit 1
        record review "$tree"
        ;;
      *) fail "引数が違います" "push-gate.sh review [--staged]" ;;
    esac
    echo "OK  セキュリティレビューを通した記録を残しました"
    ;;
  check) check "${2:-HEAD}" && echo "OK  記録はそろっています" ;;
  pre-push)
    # Claude Code が実行するコマンドには CLAUDECODE=1 が付く
    [ -n "${CLAUDECODE:-}" ] || exit 0
    status=0 seen=0
    while read -r _ sha remote_ref _ || [ -n "${sha:-}" ]; do
      seen=1
      case "$sha" in *[!0]*) ;; *) continue ;; esac # ブランチの削除
      case "$remote_ref" in refs/heads/* | refs/tags/*) ;; *) continue ;; esac
      (check "$sha") || status=1
    done
    # フックを管理する道具が push の内容を渡さないときは、素通りさせずに HEAD を見る
    [ "$seen" -eq 1 ] || (check HEAD) || status=1
    exit "$status"
    ;;
  *) fail "引数が違います" "このファイルの先頭の説明を読んでください" ;;
esac
