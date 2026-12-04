#!/usr/bin/env node
// Writes the field and operator tables of docs/rules.md from packages/notification-rules, so they cannot drift.
//   node tools/gen-rule-docs.mjs          rewrite the generated blocks
//   node tools/gen-rule-docs.mjs --check  exit 1 when docs/rules.md is stale
import { createRequire } from 'node:module';
import { mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const engine = join(root, 'packages/notification-rules');
const require = createRequire(join(engine, 'package.json'));
const ts = require('typescript');

const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === 'node_modules' ? [] : walk(path);
    return path.endsWith('.ts') && !path.endsWith('.spec.ts') ? [path] : [];
  });

const out = mkdtempSync(join(tmpdir(), 'rules-docs-'));
try {
  const src = join(engine, 'src');
  for (const file of walk(src)) {
    const js = ts.transpileModule(readFileSync(file, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    const target = join(out, relative(src, file).replace(/\.ts$/, '.js'));
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, js);
  }
  const lib = require(join(out, 'index.js'));
  const { FIELDS, OPERATORS_BY_TYPE, VALUE_KIND } = lib;

  const appliesTo = (f) =>
    f.messageTypes ? f.messageTypes.map((t) => `\`${t}\``).join(', ') : f.resourceTypes.map((r) => `\`${r}\``).join(', ');
  const values = (f) =>
    f.enumValues ? f.enumValues.map((v) => `\`${v}\``).join(', ') : f.enumSource === 'orderStates' ? 'the Project’s order States (by key)' : '';
  const type = (f) => (f.unit === 'cents' ? `${f.type} (amount in cents; the builder takes decimals)` : f.type);

  const fieldTable = [
    '| Field | Path | Type | Applies to | Values |',
    '|---|---|---|---|---|',
    ...FIELDS.map((f) => `| ${f.label} | \`${f.path}\` | ${type(f)} | ${appliesTo(f)} | ${values(f)} |`),
  ].join('\n');

  const opTable = [
    '| Field type | Operators |',
    '|---|---|',
    ...Object.entries(OPERATORS_BY_TYPE).map(
      ([t, ops]) => `| ${t} | ${ops.map((o) => `\`${o}\`${VALUE_KIND[o] === 'list' ? ' (list)' : ''}`).join(', ')} |`
    ),
  ].join('\n');

  const replaceBlock = (text, name, body) => {
    const re = new RegExp(`(<!-- generated:${name} -->)[\\s\\S]*?(<!-- /generated:${name} -->)`);
    if (!re.test(text)) throw new Error(`docs/rules.md has no generated:${name} block`);
    return text.replace(re, `$1\n${body}\n$2`);
  };

  const file = join(root, 'docs/rules.md');
  const current = readFileSync(file, 'utf8');
  const next = replaceBlock(replaceBlock(current, 'fields', fieldTable), 'operators', opTable);
  if (process.argv.includes('--check')) {
    if (next !== current) {
      console.error('docs/rules.md is out of date. Run: node tools/gen-rule-docs.mjs');
      process.exit(1);
    }
    console.log('docs/rules.md field tables are up to date.');
  } else {
    writeFileSync(file, next);
    console.log('docs/rules.md updated.');
  }
} finally {
  rmSync(out, { recursive: true, force: true });
}
