// Gera o APK localmente (sem EAS): prebuild do Expo + Gradle. Saída em dist/.
// Uso: pnpm --filter @hub/tablet apk
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const env = { ...process.env, EXPO_NO_TELEMETRY: "1", EXPO_OFFLINE: "1", NODE_ENV: "production" };
const win = process.platform === "win32";

for (const name of ["JAVA_HOME", "ANDROID_HOME"]) {
  if (!env[name]) {
    console.error(`Falta a variável ${name}. Veja docs/ambiente.md.`);
    process.exit(1);
  }
}

function run(cmd, args, cwd) {
  const r = spawnSync(cmd, args, { cwd, env, stdio: "inherit", shell: win });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

run("pnpm", ["exec", "expo", "prebuild", "--platform", "android", "--clean", "--no-install"], root);
const android = join(root, "android");
run(
  join(android, win ? "gradlew.bat" : "gradlew"),
  ["assembleRelease", "--console=plain"],
  android,
);

const { version } = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const out = join(root, "dist", `hub-procon-es-${version}.apk`);
mkdirSync(dirname(out), { recursive: true });
copyFileSync(join(root, "android/app/build/outputs/apk/release/app-release.apk"), out);
console.warn(`APK gerado: ${out}`);
