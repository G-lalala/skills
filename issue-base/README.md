# issue-base

GitHub Issue を中心に開発を回すためのスキル群。
**仕様と実装計画の正を Issue 本文に置き**、そこから実装 → コミット → ドキュメント反映 → PR までを一続きで扱う。

プロジェクト固有の値（リポジトリ名・Projects・ベースブランチ・ドキュメント配置）は
**スキルに持たせず**、対象リポジトリの `.claude/issue-base.yml` から読むか、`gh` / `git` から自動検出する。
値で表せない PJ 固有の手順は `.claude/issue-base/extensions/` に書く。
導入・更新・PJ ごとの変更の方法は [リポジトリの README](../README.md) を参照する。

---

## 構成

```
issue-base/
  base-setup/SKILL.md    # 初期設定を質問しながら埋め、動作を確かめる
  base-setup/CHANGELOG.md      # 更新履歴。版ごとに、更新した PJ が次に実行することを書く
  issue-create/SKILL.md        # 機能内容から Issue を起票する
  spec-analyze/SKILL.md        # Issue に仕様（EARS）を書く
  task-plan/SKILL.md           # Issue に実装計画を書く
  bug-fix/SKILL.md             # 不具合を再現し、原因を確かめてから直す
  bug-hunt/SKILL.md            # 別のエージェントに変更を壊させ、再現した不具合だけを報告する
  app-check/SKILL.md           # アプリを動かして確かめ、台本があれば録画する
  commit/SKILL.md              # セキュリティレビュー後に Conventional Commits でコミット
  products-doc-manage/SKILL.md # 実装後のドキュメントの更新をすべて行う（仕様・手順・README）
  pr-create/SKILL.md           # push して PR を作成

  references/                  # 全スキルが参照する共通仕様（唯一の正）
    config.md                  #   設定の読み込みと自動検出
    extensions.md              #   PJ ごとの拡張の読み込みと優先順位
    docs-targets.md            #   更新するドキュメントの一覧と、作るスキル・更新の条件
    follow-ups.md              #   追従ルール（あるファイルを変えたら別のファイルも変える）
    testing.md                 #   標準のテストルール（必須・推奨のレベル）
    refactoring.md             #   構造だけを変える変更の計画（/task-plan）
    app-check.md               #   動作確認と録画の標準ルール（設定で有効にする）
    design-options.md          #   試して決める手順と、設計案の比べ方（/task-plan）
    risk-assessment.md         #   仕様確定前のリスク評価（設定で有効にする）
    architecture-diagram.md    #   アーキテクチャ図の維持（設定で有効にする）
    branch.md                  #   ブランチ命名規則・マージ済み判定・リカバリ
    issue-sections.md          #   Issue 本文のセクション契約・タイトル規則・EARS
    security-review.md         #   セキュリティレビューの行い方（/commit と /pr-create）
    impact.md                  #   差分の外への影響と、安全の根拠の確かめ方（/pr-create）
    screen-hunt.md             #   画面を操作するバグ探しの手順（/bug-hunt）
    gh-conventions.md          #   gh 操作・承認フロー・質問の作法・共通エラー

  assets/                      # 対象リポジトリに配置する雛形
    issue-base.yml             #   設定ファイルの雛形
    feature.md                 #   Issue テンプレートの雛形
```

各スキルの `references/` と `assets/` は上の共通ディレクトリへのシンボリックリンクで、導入時に実体がコピーされる。

## 想定ワークフロー

```
/issue-create   → Issue 起票（概要・背景・スコープ）
/spec-analyze   → Issue に仕様を追記（EARS・入出力・AC）
/task-plan      → Issue に実装計画を追記（タスク・技術的決定・リスク）
   ↓ 作業ブランチを切って実装
/commit             → セキュリティレビュー → コミット
/products-doc-manage → Issue / PR からドキュメントへ反映（push 前）
/pr-create          → 検証 → レビュー漏れの確認 → /bug-hunt でバグ探し → 影響範囲の確認 →（台本があれば /app-check で録画）→ push → PR 作成
```

不具合（`[不具合]` の Issue）は、仕様と計画の代わりに `/bug-fix` を使う。

```
/issue-create   → Issue 起票（症状・本来の動作）
/bug-fix        → 再現 → 原因の特定 → 失敗するテスト → 修正 → 確認。結果を Issue に追記
   ↓ 仕様の判断や設計の変更が要ると分かったときだけ /spec-analyze → /task-plan へ
/commit → /products-doc-manage → /pr-create
```

`docs_timing: before_commit` にすると `/products-doc-manage` → `/commit` の順になり、実装とドキュメントが同じコミットに入る。

ドキュメントを最初に作るのは `/base-setup`（テスト・動かし方）と `/products-doc-manage --init`（プロダクトの仕様）、
実装に合わせた更新はすべて `/products-doc-manage`。対象は `references/docs-targets.md` を参照。

Issue 本文のセクション分担は `references/issue-sections.md` を参照。

## 初回の実行

`/base-setup` を実行すると、質問に答えながら設定を埋め、検証コマンドや GitHub の操作が動くことまで確かめられる。

設定が無くても自動検出で動く。検出できない項目（Projects の番号など）だけ聞かれ、
実行の最後に `.claude/issue-base.yml` への保存を提案される。

Issue テンプレートが無いリポジトリでは、`/issue-create` の初回実行時に
`assets/feature.md` を `.github/ISSUE_TEMPLATE/feature.md` として配置するか確認される。

## 設定

全項目が省略可能。詳細と自動検出の挙動は `references/config.md` を参照。

| キー | 既定 / 自動検出 |
|------|----------------|
| `repo` | `gh repo view --json nameWithOwner` |
| `base_branch` | リポジトリのデフォルトブランチ |
| `merge_strategy` | `gh repo view` の `*MergeAllowed` から判定 |
| `project.owner` / `project.number` | `gh project list`。**未設定なら Projects 連携をしない** |
| `issue_template` | `.github/ISSUE_TEMPLATE/` を探索 |
| `docs_index` / `docs_root` | `docs/products.md` / `docs/products` |
| `labels` | `references/issue-sections.md` の既定表 |
| `branch_types` | `feature` / `fix` / `docs` / `refactor` / `chore` / `test` / `ci` |
| `docs_timing` | `before_push`。`before_commit` も選べる |
| `verify.*` | `lint` / `test` / `build` は `package.json` / `Makefile` 等から検出（実行前に確認）。それ以外は書いたときだけ実行 |
| `gate` | 無し（push を止めない）。`/base-setup gate` が書く |
| `testing` | 無し（ルールを適用しない）。`/base-setup` が標準のルールで書く |
| `app_check` | 無し（ルールを適用しない）。画面のある PJ で `/base-setup` が書く |
| `follow_ups` | 無し |
| `changelog_skip` | 無し（更新後にやることのうち、まだのものをすべて知らせる） |
| `spec.risk_assessment` | `false` |
| `diagrams.architecture` | 無し |
| `language` | `ja` |

## 前提

- `gh` CLI がインストール済み・認証済みであること（`gh auth login`）
- Projects 連携を使う場合は `gh auth refresh -s project`
- `pr-create` のコンフリクト判定は git 2.38 以降で `git merge-tree --write-tree` を使う（未満はフォールバックあり）

## 改修時の注意

- リポジトリ名・ブランチ名・Projects 名・ドキュメントパス・検証コマンドを **SKILL.md に直接書かない**。
  設定項目にするか、自動検出の手順として `references/config.md` に書く
- 複数スキルにまたがるルール（ブランチ規則、Issue のセクション構成、gh の作法）は
  `references/` を更新する。SKILL.md 側に複写しない
- 動作・ルール・雛形・設定項目を変えたら、同じ PR で `base-setup/CHANGELOG.md` に版を足す（書き方はリポジトリの README）
