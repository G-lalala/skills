// テストを弱める書き方を、lint で止める（標準のテストルール references/testing.md）。
// eslint.config.mjs の最後で `...testingRules` を展開して使う。
//   npm i -D @vitest/eslint-plugin eslint-plugin-playwright @eslint-community/eslint-plugin-eslint-comments
//   （TypeScript 5 の PJ では、@vitest/eslint-plugin を 1.6.27 にする。1.6.28 からは 6 以上が要る）
//   package.json の scripts: "lint": "eslint --max-warnings 0 ."
// 1 件も確かめていないユニットテストは、vitest.config.mts の requireAssertions が止める
import comments from "@eslint-community/eslint-plugin-eslint-comments";
import vitest from "@vitest/eslint-plugin";
import playwright from "eslint-plugin-playwright";

const UNIT = ["src/**/*.test.{ts,tsx}"]; // *.int.test.ts も含む
const E2E = ["e2e/**/*.spec.ts"];

// 偽物にしてよい自前のモジュール。PJ のテストのドキュメントの「テストの境界」と同じにする。
// 相対パスで指定しているものと、自動生成のコードも、使うならここに書く
const BOUNDARIES = ["@/lib/db"];

// 自前のモジュールの書き方（パスの別名と相対パス）
const OWN_MODULE = "^(@/|\\.{1,2}/)";

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
const allowed = BOUNDARIES.map((b) => `${escape(b)}$`).join("|");
const ownModule = `/${allowed ? `^(?!${allowed})` : ""}${OWN_MODULE.replaceAll("/", "\\/")}/`;
const mock = "CallExpression[callee.object.name='vi'][callee.property.name=/^(mock|doMock)$/]";
const mockMessage =
  "自前のモジュールは偽物にしない。外部との境界なら BOUNDARIES とテストのドキュメントに足す（boundary-mocks）";
const alwaysTrue = "何も確かめていない。テスト対象の結果を確かめる（behavior-tests）";
const testMode = "テスト中かどうかでアプリの動作を変えない（no-test-gaming）";

// no-restricted-syntax は、同じファイルに当たる最後の設定だけが効く。
// PJ に既にあるときは、その内容をここへ移してまとめる
export default [
  {
    files: UNIT,
    plugins: { vitest },
    rules: {
      "vitest/no-focused-tests": "error",
      "vitest/no-disabled-tests": "error",
      "vitest/no-commented-out-tests": "error",
      "vitest/valid-expect": "error",
      "no-restricted-syntax": [
        "error",
        { selector: `${mock} > Literal.arguments:first-child[value=${ownModule}]`, message: mockMessage },
        {
          selector: `${mock} > ImportExpression.arguments:first-child > Literal[value=${ownModule}]`,
          message: mockMessage,
        },
        { selector: "CallExpression[callee.name='expect'] > Literal.arguments", message: alwaysTrue },
      ],
    },
  },
  // E2E が無い PJ では、この項目を消す
  {
    files: E2E,
    plugins: { playwright },
    rules: {
      "playwright/no-focused-test": "error",
      // 画面の幅などの条件と理由を書いた test.skip(条件, "理由") は通す
      "playwright/no-skipped-test": ["error", { allowConditional: true }],
      // 名前が expect で始まる手助けの関数も、確かめているとみなす
      "playwright/expect-expect": ["error", { assertFunctionPatterns: ["^expect"] }],
      "playwright/missing-playwright-await": "error",
      "no-restricted-syntax": [
        "error",
        { selector: "CallExpression[callee.name='expect'] > Literal.arguments", message: alwaysTrue },
      ],
    },
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: [...UNIT, "src/testing/**"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector:
            "BinaryExpression:has(MemberExpression[property.name=/^(NODE_ENV|MODE)$/]):has(Literal[value='test'])",
          message: testMode,
        },
        {
          selector: "MemberExpression[property.name=/^(VITEST|VITEST_WORKER_ID|JEST_WORKER_ID|PLAYWRIGHT_TEST)$/]",
          message: testMode,
        },
        { selector: "MemberExpression[object.type='MetaProperty'][property.name='vitest']", message: testMode },
      ],
    },
  },
  // 検査を外すコメントは、ルールの名前と理由が無ければ止める
  {
    files: ["src/**/*.{ts,tsx}", "e2e/**/*.ts"],
    plugins: { comments },
    linterOptions: { reportUnusedDisableDirectives: "error" },
    rules: {
      "comments/no-unlimited-disable": "error",
      "comments/require-description": ["error", { ignore: ["eslint-enable"] }],
    },
  },
];
