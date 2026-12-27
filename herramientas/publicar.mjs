// Sube la carpeta dist/ a la rama gh-pages, que es la que muestra GitHub Pages. Se usa con: npm run publicar
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const git = (...a) => execFileSync('git', a, { encoding: 'utf8' }).trim();
if (git('status', '--porcelain')) { console.error('Hay cambios sin guardar. Hacé el commit primero.'); process.exit(1); }
// Publicar reemplaza la página entera: desde una copia atrasada se borraría lo que ya publicó el otro
git('fetch', 'origin', 'main');
if (git('rev-parse', 'HEAD') !== git('rev-parse', 'FETCH_HEAD')) { console.error('Solo se publica el último main de GitHub. Juntá tu cambio y después: git switch main, git pull, npm run publicar.'); process.exit(1); }
if (!existsSync('dist/index.html')) { console.error('Falta armar el juego: npm run construir'); process.exit(1); }

const version = git('rev-parse', '--short', 'HEAD'), copia = mkdtempSync(join(tmpdir(), 'publicar-'));
const yaExiste = git('ls-remote', '--heads', 'origin', 'gh-pages') !== '';
if (yaExiste) { git('fetch', 'origin', 'gh-pages'); git('worktree', 'add', '--detach', copia, 'FETCH_HEAD'); }
else { git('worktree', 'add', '--detach', copia); git('-C', copia, 'checkout', '--orphan', `publicar-${version}`); }
try {
  for (const f of readdirSync(copia)) if (f !== '.git') rmSync(join(copia, f), { recursive: true });
  cpSync('dist', copia, { recursive: true }); cpSync('LICENCIAS.md', join(copia, 'LICENCIAS.md')); writeFileSync(join(copia, '.nojekyll'), '');
  git('-C', copia, 'add', '-A');
  if (!git('-C', copia, 'status', '--porcelain')) console.log('La página ya tiene esta versión.');
  else { git('-C', copia, 'commit', '-m', `Publicar la versión ${version}`); git('-C', copia, 'push', 'origin', 'HEAD:refs/heads/gh-pages'); console.log('Subido. En un par de minutos se ve en la página.'); }
} finally { git('worktree', 'remove', '--force', copia); }
