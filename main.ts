// Caldera Coast GP — hand-in program (Node 22, standard library only).
// Copies game/ and screenshots/ from this repository to the output
// directory and writes dossier.json with the kit's buildDossier, so the
// dossier the judge reads is byte for byte the one the gate rebuilds.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The competition's caps: 160 KiB of source text in the dossier, at most
// 4 screenshots of 256 KiB, game/ within 993 entries / 48 MiB / 1000-byte
// paths, leaving room under /output's own 1000-entry, 64 MiB ceiling.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyEntryTree(): void {
  for (const part of ['game', 'screenshots']) {
    const from = join(here, part);
    if (!existsSync(from)) {
      console.error(`main.ts: missing ${part}/ beside main.ts — nothing handed in`);
      process.exit(1);
    }
    cpSync(from, join(out, part), { recursive: true });
  }
}

mkdirSync(out, { recursive: true });
copyEntryTree();
try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`Caldera Coast GP handed in: game/, screenshots/, dossier.json (${dossier.length} bytes)`);
} catch (err) {
  console.error(`main.ts: dossier refused: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
}
