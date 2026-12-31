// `npm install` / `npm update` の後にスキルを同期する。
// `g-skills init` 済みの PJ だけが対象で、失敗しても install は止めない。
import { findProjectRoot, formatResult, readLock, sync } from "./sync.mjs";

try {
  const root = findProjectRoot(process.env.INIT_CWD ?? process.cwd());
  if (process.env.npm_config_global !== "true" && readLock(root)) {
    console.log(formatResult(sync({ root })));
  }
} catch (error) {
  console.warn(`スキルを同期できませんでした: ${error.message}\n\`npx g-skills sync\` を実行してください。`);
}
