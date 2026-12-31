---
name: create-customer-dir
description: 顧客企業ごとの提案ドキュメント用テンプレートディレクトリを作成する。企業名を入力すると、その名前のディレクトリ配下に README.md と proposal/ origins/ spec/（見積もり・ER図・システム要件）サブディレクトリ（.gitkeep 付き）を生成する。
---

# create-customer-dir

> **PJ 拡張**: `.claude/issue-base/extensions/common.md` と `.claude/issue-base/extensions/create-customer-dir.md` があれば最初に読み、このファイルと食い違う場合は拡張を優先する。

顧客企業ごとの提案ドキュメント用テンプレートディレクトリを作成するスキル。

## 実行手順

1. **企業名を取得する**
   - `args` に企業名が渡されている場合はそれを使う。
   - 渡されていない場合は `AskUserQuestion` で企業名を 1 問だけ尋ねる。
     - question: 「作成する企業名を入力してください（ディレクトリ名に使用します）」
     - header: 「企業名」
     - 選択肢は提示せず、ユーザーに「その他」で自由入力させる。
   - 入力された企業名はそのままディレクトリ名として使う（前後の空白のみ trim）。

2. **既存ディレクトリのチェック**
   - リポジトリのルート（`docs-customer-propsal/`）配下に同名ディレクトリが既に存在する場合は、上書きせずユーザーに確認する。
   - 存在しない場合のみ次のステップに進む。

3. **ディレクトリとファイルを作成する**

   以下を 1 回の `Bash` 実行でまとめて作成する（`{COMPANY}` は入力された企業名に置換）。

   ```bash
   mkdir -p "{COMPANY}/proposal" "{COMPANY}/origins" \
     "{COMPANY}/spec/estimate" "{COMPANY}/spec/er-diagram" "{COMPANY}/spec/system-requirements"
   touch "{COMPANY}/proposal/.gitkeep" "{COMPANY}/origins/.gitkeep" \
     "{COMPANY}/spec/estimate/.gitkeep" "{COMPANY}/spec/er-diagram/.gitkeep" "{COMPANY}/spec/system-requirements/.gitkeep"
   ```

4. **README.md を生成する**

   `Write` ツールで `{COMPANY}/README.md` を以下の内容で作成する。

   ```markdown
   # {COMPANY}

   {COMPANY} 様向けの提案ドキュメントを管理するディレクトリです。

   ## ディレクトリ構成

   - `proposal/` — 提案書を配置する
   - `origins/` — 提案の元になる資料（議事録・要件メモ・参考資料など）を配置する
   - `spec/` — 見積もり・設計・要件をまとめる
     - `estimate/` — 見積もりを配置する
     - `er-diagram/` — ER図を配置する
     - `system-requirements/` — システム要件を配置する
   ```

5. **ルート README.md に企業 README へのリンクを追加する**

   リポジトリルートの `README.md` に、作成した企業 README へのリンクを追記する。

   - ルート `README.md` に `## 顧客一覧` セクションが無い場合は、末尾に以下を追加する。

     ```markdown
     ## 顧客一覧

     - [{COMPANY}]({COMPANY}/README.md)
     ```

   - 既に `## 顧客一覧` セクションがある場合は、そのリスト末尾に `- [{COMPANY}]({COMPANY}/README.md)` を 1 行追加する。
   - 同じ企業のリンクが既に存在する場合は重複して追加しない。
   - リンク以外の既存の内容は変更しない。

6. **完了報告**
   - 作成したパスを 1〜2 行で報告する（例: `{COMPANY}/ を作成しました（README.md / proposal/ / origins/）。ルート README に一覧リンクを追加しました`）。
   - 余計な要約や次のステップ提案は書かない。

## 注意

- 既存の他企業ディレクトリには触れない。
- `.gitkeep` は空ファイルでよい。
- 企業名にスラッシュなどパスを壊す文字が含まれていた場合のみ、ユーザーに再入力を求める。
