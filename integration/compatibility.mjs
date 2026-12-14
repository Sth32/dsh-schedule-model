import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const prefix = process.argv[2];
assert(prefix, 'Usage: node integration/compatibility.mjs /path/to/isolated/dsh-npm-prefix');
const manifest = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
const appBoot = pathToFileURL(resolve(prefix, 'node_modules/@deepseek-ai/dsh-app-boot/lib/index.js'));
const { evaluatePluginCompatibility } = await import(appBoot);

// Run the native installer check without exemptions. Hypothetical versions
// exercise manifest boundaries only, not runtime compatibility.
assert.equal(manifest.engines.dsh, '>=0.2.2-rc.1');
const matrix = new Map([
  ['0.1.9', false], ['0.2.1', false], ['0.2.2-alpha.1', false],
  ['0.2.2-rc.0', false], ['0.2.2-rc.1', true], ['0.2.2-rc.5', true],
  ['0.2.2', true], ['0.2.3-alpha.4', true], ['0.3.0-alpha.1', true],
  ['0.3.0-alpha.2', true], ['0.3.0-rc.0', true], ['0.3.0-rc.1', true],
  ['0.3.0-rc.2', true], ['0.3.0-rc.3', true], ['0.3.0', true],
  ['0.3.1-alpha.1', true], ['0.3.1', true], ['0.4.0-0', true],
  ['0.4.0-alpha.1', true], ['0.4.0-rc.1', true], ['0.4.0', true],
  ['1.0.0-alpha.1', true], ['1.0.0', true],
]);
for (const [version, expected] of matrix) {
  const issue = evaluatePluginCompatibility(manifest, {}, version);
  assert.equal(issue === undefined, expected, `Unexpected admission for ${version}`);
  if (issue) {
    assert.equal(issue.exempted, false);
    assert.equal(issue.requirements['engines.dsh'], manifest.engines.dsh);
  }
}
console.log(`PASS: native DSH version check matched ${matrix.size} supported / rejected boundaries.`);
