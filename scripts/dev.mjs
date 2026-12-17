// Sobe todo o ambiente de desenvolvimento com um comando só: `pnpm dev` na raiz.
//   1. Docker Desktop (abre se estiver fechado) e o Postgres (`infra/docker-compose.yml`)
//   2. Migrations pendentes do banco
//   3. Túnel do adb para o tablet no cabo (`adb reverse tcp:3000`), se houver tablet
//   4. API (recarrega ao salvar) e painel (Vite), com a saída dos dois aqui
// Ctrl+C desliga a API e o painel. O Postgres continua ligado (`pnpm db:down` desliga).
import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { createConnection } from "node:net";
import { join } from "node:path";

const ROOT = join(import.meta.dirname, "..");
const ENV_FILE = join(ROOT, "infra", ".env");
const COMPOSE = ["compose", "-f", "infra/docker-compose.yml", "--env-file", "infra/.env"];
const CONTAINER = "hub-procon-es-postgres-1";
const API_PORT = 3000;
const PANEL_PORT = 5173;

const say = (msg) => process.stdout.write(`\x1b[36m›\x1b[0m ${msg}\n`);
const fail = (msg) => {
  console.error(`\x1b[31m✗\x1b[0m ${msg}`);
  process.exit(1);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const run = (cmd, args, opts = {}) =>
  spawnSync(cmd, args, { cwd: ROOT, encoding: "utf8", shell: false, ...opts });

/** Algo já escuta nessa porta? (outra API ou painel aberto em outro terminal) */
const portBusy = (port) =>
  new Promise((resolve) => {
    const s = createConnection({ port, host: "127.0.0.1" });
    s.once("connect", () => (s.destroy(), resolve(true)));
    s.once("error", () => resolve(false));
  });

async function ensureDocker() {
  if (run("docker", ["info"]).status === 0) return;
  const exe = join(
    process.env.LOCALAPPDATA ?? "",
    "Programs",
    "DockerDesktop",
    "Docker Desktop.exe",
  );
  const alt = "C:\\Program Files\\Docker\\Docker\\Docker Desktop.exe";
  const desktop = [exe, alt].find((p) => existsSync(p));
  if (!desktop) fail("Docker não está rodando. Abra o Docker Desktop e rode de novo.");
  say("Abrindo o Docker Desktop (pode levar um minuto)…");
  spawn(desktop, [], { detached: true, stdio: "ignore" }).unref();
  for (let i = 0; i < 60; i++) {
    await sleep(3000);
    if (run("docker", ["info"]).status === 0) return;
  }
  fail("O Docker Desktop não respondeu em 3 minutos. Confira se ele abriu.");
}

async function ensurePostgres() {
  if (!existsSync(ENV_FILE))
    fail("Falta infra/.env. Copie infra/.env.example para infra/.env (ver docs/ambiente.md).");
  say("Subindo o Postgres…");
  const up = run("docker", [...COMPOSE, "up", "-d"], { stdio: "inherit" });
  if (up.status !== 0) fail("Não consegui subir o Postgres (veja a mensagem acima).");
  for (let i = 0; i < 40; i++) {
    const s = run("docker", ["inspect", "-f", "{{.State.Health.Status}}", CONTAINER]);
    if (s.stdout.trim() === "healthy") return;
    await sleep(1500);
  }
  fail("O Postgres não ficou pronto. Veja os logs com: pnpm db:logs");
}

function migrate() {
  say("Aplicando migrations pendentes…");
  const r = run("pnpm", ["--filter", "@hub/api", "db:migrate"], { stdio: "inherit", shell: true });
  if (r.status !== 0) fail("As migrations falharam (veja a mensagem acima).");
}

function tabletTunnel() {
  const sdk = process.env.ANDROID_HOME ?? process.env.ANDROID_SDK_ROOT;
  const adb = sdk ? join(sdk, "platform-tools", "adb.exe") : "adb";
  const devices = run(adb, ["devices"]);
  if (devices.status !== 0) return say("adb não encontrado: sem túnel para o tablet.");
  const connected = devices.stdout.split("\n").filter((l) => /\tdevice\s*$/.test(l)).length;
  if (connected === 0) return say("Nenhum tablet no cabo: sem túnel (tudo bem).");
  const r = run(adb, ["reverse", `tcp:${API_PORT}`, `tcp:${API_PORT}`]);
  say(
    r.status === 0
      ? `Túnel do tablet ligado: no tablet, a API é http://localhost:${API_PORT}`
      : "Não consegui ligar o túnel do tablet (adb reverse).",
  );
}

const children = [];
function start(name, color, args) {
  const child = spawn("pnpm", args, {
    cwd: ROOT,
    shell: true,
    env: { ...process.env, FORCE_COLOR: "1" },
  });
  const prefix = `\x1b[${color}m[${name}]\x1b[0m `;
  const pipe = (stream, out) => {
    let rest = "";
    stream.on("data", (chunk) => {
      const lines = (rest + chunk).split(/\r?\n/);
      rest = lines.pop() ?? "";
      for (const line of lines) if (line.trim()) out.write(prefix + line + "\n");
    });
  };
  pipe(child.stdout, process.stdout);
  pipe(child.stderr, process.stderr);
  child.on("exit", (code) => {
    if (!stopping) {
      console.error(`${prefix}parou (código ${code}). Desligando o resto…`);
      stop(1);
    }
  });
  children.push(child);
}

let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const c of children) {
    // No Windows o pnpm abre processos filhos: derruba a árvore inteira.
    if (process.platform === "win32" && c.pid) run("taskkill", ["/pid", String(c.pid), "/T", "/F"]);
    else c.kill("SIGTERM");
  }
  process.stdout.write(
    "\nAPI e painel desligados. O Postgres continua ligado (pnpm db:down desliga).\n",
  );
  process.exit(code);
}
process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));

if (await portBusy(API_PORT))
  fail(`A porta ${API_PORT} já está em uso: feche a API que está rodando em outro terminal.`);
if (await portBusy(PANEL_PORT))
  fail(`A porta ${PANEL_PORT} já está em uso: feche o painel que está rodando em outro terminal.`);

await ensureDocker();
await ensurePostgres();
migrate();
tabletTunnel();

say("Ligando a API e o painel (Ctrl+C desliga os dois)…");
start("api", "33", ["--filter", "@hub/api", "dev"]);
start("painel", "35", ["--filter", "@hub/admin", "dev"]);
say(`Painel: http://localhost:${PANEL_PORT}/painel/   ·   API: http://localhost:${API_PORT}`);
