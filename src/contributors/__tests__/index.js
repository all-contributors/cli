import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { expect, test } from 'vitest';

import { addContributor } from '../index.js';

async function setup() {
  const contributors = [{ login: 'jakebolam', name: 'Jake Bolam', contributions: ['code'] }];
  const dir = await mkdtemp(join(tmpdir(), 'all-contributors-'));
  const config = join(dir, '.all-contributorsrc');
  await writeFile(
    config,
    JSON.stringify({ projectName: 'cli', projectOwner: 'all-contributors', contributors }),
  );
  return { options: { config, contributors } };
}

test('adding a contribution for an existing login is reported as an update', async () => {
  const { options } = await setup();

  const result = await addContributor(options, 'jakebolam', 'doc');

  expect(result.newContributor).toBe(false);
});

test('an existing login is matched case-insensitively when reporting an update', async () => {
  const { options } = await setup();

  const result = await addContributor(options, 'JakeBolam', 'doc');

  expect(result.contributors).toHaveLength(1);
  expect(result.newContributor).toBe(false);
});
