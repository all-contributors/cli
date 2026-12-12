import path from 'path';

import { describe, expect, test } from 'vitest';

import { formatConfig } from '../formatting.js';

const content = { contributors: [{ id: 'abc123' }] };

const absentFile = '/!@#*&^DefinitelyDoesNotExistAllContributorsCLI$!@#';
const absentConfigFileExpected = `{
  "contributors": [
    {
      "id": "abc123"
    }
  ]
}`;

const presentFile = path.join(__dirname, '__stubs__', 'file.json');
const presentConfigFileExpected = `{
	"contributors": [
		{
			"id": "abc123"
		}
	]
}`;

describe('formatConfig', () => {
  test('falls back to JSON.stringify when the configPath cannot resolve to a config', async () => {
    const output = await formatConfig(absentFile, content);

    expect(output).toBe(absentConfigFileExpected);
  });

  test('uses Prettier when the configPath can resolve to a config', async () => {
    const output = await formatConfig(presentFile, content);

    expect(output).toBe(presentConfigFileExpected);
  });
});
