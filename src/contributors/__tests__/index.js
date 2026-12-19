import { beforeEach, describe, expect, it, vi } from 'vitest';

import { add } from '../add.js';
import { addContributor } from '../index.js';
import { prompt } from '../prompt.js';

vi.mock('../prompt.js', () => ({ prompt: vi.fn() }));
vi.mock('../add.js', () => ({ add: vi.fn() }));
vi.mock('../../util/index.js', () => ({
  configFile: { writeContributors: vi.fn(() => Promise.resolve()) },
}));
vi.mock('../../repo/index.js', () => ({ getUserInfo: vi.fn() }));

const options = {
  config: '.all-contributorsrc',
  contributors: [
    { login: 'jakebolam', name: 'Jake Bolam', contributions: ['code'] },
    { name: 'No Login', contributions: ['doc'] },
  ],
};

function answer(username) {
  vi.mocked(prompt).mockResolvedValue({ username, contributions: ['doc'] });
}

describe('addContributor', () => {
  beforeEach(() => {
    vi.mocked(prompt).mockReset();
    vi.mocked(add).mockReset().mockResolvedValue(options.contributors);
  });

  it('reports a login that is not in the list as a new contributor', async () => {
    answer('newuser');

    const result = await addContributor(options, 'newuser', 'doc');

    expect(result.newContributor).toBe(true);
  });

  it('reports an existing login as an update', async () => {
    answer('jakebolam');

    const result = await addContributor(options, 'jakebolam', 'doc');

    expect(result.newContributor).toBe(false);
  });

  it('reports an existing login in a different case as an update', async () => {
    answer('JakeBolam');

    const result = await addContributor(options, 'JakeBolam', 'doc');

    expect(result.newContributor).toBe(false);
  });

  it('returns undefined when the prompt is cancelled', async () => {
    vi.mocked(prompt).mockResolvedValue(undefined);

    expect(await addContributor(options, 'jakebolam', 'doc')).toBeUndefined();
    expect(add).not.toHaveBeenCalled();
  });

  it('enables replacement when contributions are selected interactively', async () => {
    answer('jakebolam');

    await addContributor(options, 'jakebolam', undefined);

    expect(add).toHaveBeenCalledWith(
      { ...options, replace: true },
      'jakebolam',
      ['doc'],
      expect.any(Function),
    );
  });

  it('keeps explicit CLI/API additions additive', async () => {
    answer('jakebolam');

    await addContributor(options, 'jakebolam', 'doc');

    expect(add).toHaveBeenCalledWith(options, 'jakebolam', ['doc'], expect.any(Function));
  });
});
