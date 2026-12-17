// Sube la versión según los commits que han llegado a main desde el último tag v*.
//
//   feat: …              sube la menor (1.8.0 → 1.9.0)
//   fix: …               sube el parche (1.8.0 → 1.8.1)
//   feat!: … o «BREAKING CHANGE:» en el cuerpo   sube la mayor (1.8.0 → 2.0.0)
//   chore:, docs:, …     no suben nada
//
// Escribe el número nuevo en package.json y package-lock.json y añade la entrada al CHANGELOG.md.
// No hace commit ni tag: de eso se encarga el workflow deploy.yml.
//
//   node scripts/version.ts                     aplica la subida
//   node scripts/version.ts --dry-run           solo dice qué haría
//   node scripts/version.ts --notes fichero.md  además guarda las notas para la Release de GitHub
//
// En GitHub Actions deja en GITHUB_OUTPUT «released=true|false» y «version=X.Y.Z».

import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const repoUrl = 'https://github.com/miguelmatg/games-boards';
const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const notesIndex = args.indexOf('--notes');
const notesPath = notesIndex >= 0 ? args[notesIndex + 1] : undefined;

type Bump = 'major' | 'minor' | 'patch';
type Entry = { type: string; scope?: string; subject: string; hash: string; breaking: boolean };

function git(...gitArgs: string[]): string {
  return execFileSync('git', gitArgs, { cwd: root, encoding: 'utf8' }).trim();
}

function output(values: Record<string, string>): void {
  const file = process.env.GITHUB_OUTPUT;
  if (!file) return;
  appendFileSync(file, Object.entries(values).map(([k, v]) => `${k}=${v}\n`).join(''));
}

function readEntries(since: string): Entry[] {
  const log = git('log', '--no-merges', '--reverse', '--format=%H%x1f%s%x1f%b%x1e', `${since}..HEAD`);
  const seen = new Set<string>();
  const entries: Entry[] = [];
  for (const record of log.split('\x1e')) {
    const [hash, header, body = ''] = record.trim().split('\x1f');
    if (!hash || !header) continue;
    const match = /^(\w+)(?:\(([^)]+)\))?(!)?: (.+)$/.exec(header);
    if (!match) continue;
    const [, type, scope, bang, subject] = match;
    // El mismo commit puede llegar dos veces (rama fusionada en dos PR): se cuenta una sola vez.
    const key = `${type}|${scope ?? ''}|${subject}`;
    if (seen.has(key)) continue;
    seen.add(key);
    entries.push({ type, scope, subject, hash, breaking: bang === '!' || /^BREAKING[ -]CHANGE:/m.test(body) });
  }
  return entries;
}

function bumpFor(entries: Entry[]): Bump | undefined {
  if (entries.some((e) => e.breaking)) return 'major';
  if (entries.some((e) => e.type === 'feat')) return 'minor';
  if (entries.some((e) => e.type === 'fix')) return 'patch';
  return undefined;
}

function next(version: string, bump: Bump): string {
  const [major, minor, patch] = version.split('.').map(Number);
  if (bump === 'major') return `${major + 1}.0.0`;
  if (bump === 'minor') return `${major}.${minor + 1}.0`;
  return `${major}.${minor}.${patch + 1}`;
}

function line(e: Entry): string {
  const scope = e.scope ? `**${e.scope}:** ` : '';
  return `* ${scope}${e.subject} ([${e.hash.slice(0, 7)}](${repoUrl}/commit/${e.hash}))`;
}

function sections(entries: Entry[]): string {
  const groups: [string, Entry[]][] = [
    ['⚠ BREAKING CHANGES', entries.filter((e) => e.breaking)],
    ['Features', entries.filter((e) => e.type === 'feat')],
    ['Bug Fixes', entries.filter((e) => e.type === 'fix')],
  ];
  return groups
    .filter(([, list]) => list.length > 0)
    .map(([title, list]) => `### ${title}\n\n${list.map(line).join('\n')}\n`)
    .join('\n');
}

/** Cambia solo el campo "version" de la raíz, sin reformatear el resto del fichero. */
function setVersion(file: string, from: string, to: string, times: number): void {
  const path = resolve(root, file);
  let text = readFileSync(path, 'utf8');
  for (let i = 0; i < times; i++) {
    const updated = text.replace(`"version": "${from}"`, `"version": "${to}"`);
    if (updated === text) throw new Error(`${file}: no encuentro "version": "${from}"`);
    text = updated;
  }
  writeFileSync(path, text);
}

const lastTag = git('describe', '--tags', '--abbrev=0', '--match', 'v[0-9]*');
const current = (JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8')) as { version: string }).version;
if (`v${current}` !== lastTag) {
  console.error(`✗ package.json dice ${current} pero el último tag es ${lastTag}`);
  process.exit(1);
}

const entries = readEntries(lastTag);
const bump = bumpFor(entries);
if (!bump) {
  console.log(`Sin feat ni fix desde ${lastTag}: la versión se queda en ${current}.`);
  output({ released: 'false', version: current });
  process.exit(0);
}

const version = next(current, bump);
const date = new Date().toISOString().slice(0, 10);
const body = sections(entries);
const changelogEntry = `## [${version}](${repoUrl}/compare/${lastTag}...v${version}) (${date})\n\n\n${body}`;

console.log(`${current} → ${version} (${bump})\n\n${body}`);
if (dryRun) process.exit(0);

setVersion('package.json', current, version, 1);
setVersion('package-lock.json', current, version, 2); // raíz y packages[""]

const changelogPath = resolve(root, 'CHANGELOG.md');
const changelog = readFileSync(changelogPath, 'utf8');
const header = '# Changelog\n\n';
if (!changelog.startsWith(header)) throw new Error('CHANGELOG.md no empieza por «# Changelog»');
writeFileSync(changelogPath, `${header}${changelogEntry}\n${changelog.slice(header.length)}`);

if (notesPath) writeFileSync(notesPath, body);
output({ released: 'true', version });
