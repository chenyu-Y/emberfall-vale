// Emberfall Vale — hand-in entrypoint. This file only packages the
// finished game for submission; all gameplay lives under game/.

import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

// Resolve folders relative to this script, not the caller's cwd.
const projectDir = path.dirname(fileURLToPath(import.meta.url));

// The platform names the output folder; /output is the fallback.
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
fs.mkdirSync(outputDir, { recursive: true });

// Stage one project folder into the output tree.
function stageFolder(name: string): void {
  fs.cpSync(path.join(projectDir, name), path.join(outputDir, name), {
    recursive: true,
  });
}

// The game is mandatory; screenshots only ride along when present.
stageFolder('game');
if (fs.existsSync(path.join(projectDir, 'screenshots'))) {
  stageFolder('screenshots');
}

// Size and count limits this entry's dossier is built against.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Describe the staged bundle and leave the dossier beside the game.
const dossier = buildDossier(outputDir, caps);
const dossierPath = path.join(outputDir, 'dossier.json');
fs.writeFileSync(dossierPath, dossier);
console.log(`Emberfall Vale hand-in staged; dossier at ${dossierPath}`);
