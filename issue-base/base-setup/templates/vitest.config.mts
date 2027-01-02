import { configDefaults, defineConfig } from "vitest/config";

// package.json の scripts（--coverage が無いと、カバレッジの下限は判定されない）
//   "test": "vitest run --coverage --project unit"
//   "test:integration": "vitest run --project integration"

// テスト専用の DB。開発用の DB とは別の名前にし、.env からは読まない
const TEST_DATABASE_URL = "postgresql://app:app@localhost:5432/app_test";

export default defineConfig({
  test: {
    // 1 件も確かめずに終わったテスト、.only の残り、再試行での成功を失敗にする
    expect: { requireAssertions: true },
    allowOnly: false,
    retry: 0,
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          include: ["src/**/*.test.{ts,tsx}"],
          exclude: [...configDefaults.exclude, "**/*.int.test.ts"],
        },
      },
      // DB を使わない PJ では、この項目を消す
      {
        extends: true,
        test: {
          name: "integration",
          include: ["src/**/*.int.test.ts"],
          env: { DATABASE_URL: TEST_DATABASE_URL },
          // 実行のたびにテスト専用の DB を作り直し、マイグレーションを当てる
          globalSetup: ["src/testing/integration/global-setup.ts"],
          // 1 つの DB を共有するため、ファイルを並列にしない
          fileParallelism: false,
        },
      },
    ],
    coverage: {
      provider: "v8",
      // 一度も import されないファイルも分母に入る
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/testing/**", "src/**/*.test.{ts,tsx}"],
      reporter: ["text", "json-summary"],
      thresholds: { lines: 80, statements: 80, functions: 80, branches: 80 },
    },
  },
});
