import { mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/** Pasta temporária de imagens para os testes. */
export const TEST_ASSETS_DIR = join(tmpdir(), "hub-procon-es-test-assets");
mkdirSync(TEST_ASSETS_DIR, { recursive: true });
