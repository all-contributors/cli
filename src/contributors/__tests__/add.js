import { describe, expect, test, vi } from 'vitest';

import { add } from '../add.js';
import fixtures from './fixtures/index.js';

/**
 * Mock function that simulates fetching contributor info from an API.
 * Returns a promise resolving to contributor data without making real API calls.
 *
 * @param {string} username - GitHub username to fetch
 * @returns {Promise<Object>} Contributor info (login, name, avatar_url, profile)
 */
function mockInfoFetcher(username) {
  return Promise.resolve({
    login: username,
    name: 'Some name',
    avatar_url: 'www.avatar.url',
    profile: 'www.profile.url',
  });
}

/**
 * Returns test options with one contributor that has a capitalized login ('Login1').
 * Used for testing that case-insensitive username matching works correctly.
 *
 * @returns {Object} Options object with contributors array containing one entry
 */
function caseFixtures() {
  const options = {
    contributors: [
      {
        login: 'Login1',
        name: 'Some name',
        avatar_url: 'www.avatar.url',
        profile: 'www.profile.url',
        contributions: ['code'],
      },
    ],
  };
  return { options };
}

describe('add', () => {
  test('callback with error if infoFetcher fails', async () => {
    const { options } = fixtures();
    const username = 'login3';
    const contributions = ['doc'];
    const error = new Error('infoFetcher error');
    function infoFetcher() {
      return Promise.reject(error);
    }
    const resolvedError = await add(options, username, contributions, infoFetcher).catch((e) => e);

    expect(resolvedError).toBe(error);
  });

  test('calls infoFetcher with (username, options.repoType, options.repoHost) when adding new contributor', async () => {
    const { options } = fixtures();
    options.repoType = 'github';
    options.repoHost = 'https://github.com';
    const username = 'newuser';
    const contributions = ['doc'];
    const infoFetcher = vi.fn().mockResolvedValue({
      login: username,
      name: 'New User',
      avatar_url: '',
      profile: '',
    });

    await add(options, username, contributions, infoFetcher);

    expect(infoFetcher).toHaveBeenCalledWith(username, 'github', 'https://github.com');
  });

  test('add new contributor at the end of the list of contributors', () => {
    const { options } = fixtures();
    const username = 'login3';
    const contributions = ['doc'];

    return add(options, username, contributions, mockInfoFetcher).then((contributors) => {
      expect(contributors).toHaveLength(options.contributors.length + 1);
      expect(contributors[options.contributors.length]).toEqual({
        login: 'login3',
        name: 'Some name',
        avatar_url: 'www.avatar.url',
        profile: 'www.profile.url',
        contributions: ['doc'],
      });
    });
  });

  test('add new contributor at the end of the list of contributors with a url link', () => {
    const { options } = fixtures();
    const username = 'login3';
    const contributions = ['doc'];
    options.url = 'www.foo.bar';

    return add(options, username, contributions, mockInfoFetcher).then((contributors) => {
      expect(contributors).toHaveLength(options.contributors.length + 1);
      expect(contributors[options.contributors.length]).toEqual({
        login: 'login3',
        name: 'Some name',
        avatar_url: 'www.avatar.url',
        profile: 'www.profile.url',
        contributions: [{ type: 'doc', url: 'www.foo.bar' }],
      });
    });
  });

  test(`should not update an existing contributor's contributions where nothing has changed`, () => {
    const { options } = fixtures();
    const username = 'login2';
    const contributions = ['blog', 'code'];

    return add(options, username, contributions, mockInfoFetcher).then((contributors) => {
      expect(contributors).toEqual(options.contributors);
    });
  });

  test(`should not update an existing contributor's contributions where nothing has changed but the casing`, () => {
    const { options } = caseFixtures();
    const username = 'login1';
    const contributions = ['code'];

    return add(options, username, contributions, mockInfoFetcher).then((contributors) => {
      expect(contributors).toEqual(options.contributors);
    });
  });

  test(`should update an existing contributor's contributions if a new type is added`, () => {
    const { options } = fixtures();
    const username = 'login1';
    const contributions = ['bug'];
    return add(options, username, contributions, mockInfoFetcher).then((contributors) => {
      expect(contributors).toHaveLength(options.contributors.length);
      expect(contributors[0]).toEqual({
        login: 'login1',
        name: 'Some name',
        avatar_url: 'www.avatar.url',
        profile: 'www.profile.url',
        contributions: ['code', 'bug'],
      });
    });
  });

  test(`should update an existing contributor's contributions if a new type is added with different username case`, () => {
    const { options } = caseFixtures();
    const username = 'login1';
    const contributions = ['bug'];
    return add(options, username, contributions, mockInfoFetcher).then((contributors) => {
      expect(contributors).toHaveLength(1);
      expect(contributors[0]).toEqual({
        login: 'Login1',
        name: 'Some name',
        avatar_url: 'www.avatar.url',
        profile: 'www.profile.url',
        contributions: ['code', 'bug'],
      });
    });
  });

  test(`should update an existing contributor's contributions if a new type is added with a link`, () => {
    const { options } = fixtures();
    const username = 'login1';
    const contributions = ['bug'];
    options.url = 'www.foo.bar';

    return add(options, username, contributions, mockInfoFetcher).then((contributors) => {
      expect(contributors).toHaveLength(options.contributors.length);
      expect(contributors[0]).toEqual({
        login: 'login1',
        name: 'Some name',
        avatar_url: 'www.avatar.url',
        profile: 'www.profile.url',
        contributions: ['code', { type: 'bug', url: 'www.foo.bar' }],
      });
    });
  });

  test(`should preserve existing contributions when an existing type is re-added`, () => {
    const { options } = fixtures();
    const username = 'login2';
    const contributions = ['code'];

    return add(options, username, contributions, mockInfoFetcher).then((contributors) => {
      expect(contributors).toHaveLength(options.contributors.length);
      expect(contributors[1]).toEqual(options.contributors[1]);
    });
  });

  test.each([
    ['shorter', ['code'], ['code']],
    ['same-length', ['code', 'doc'], ['code', 'doc']],
    ['longer', ['code', 'doc', 'bug'], ['code', 'doc', 'bug']],
  ])(
    'should replace existing contributions with a %s selection when options.replace is enabled',
    async (_label, contributions, expected) => {
      const { options } = fixtures();
      options.replace = true;

      const contributors = await add(options, 'login2', contributions, mockInfoFetcher);
      expect(contributors).toHaveLength(options.contributors.length);
      expect(contributors[1].contributions).toEqual(expected);
    },
  );

  test(`should preserve all existing contributions when adding a subset that includes an existing type (#371)`, () => {
    const options = {
      contributors: [
        {
          login: 'login1',
          name: 'Some name',
          avatar_url: 'www.avatar.url',
          profile: 'www.profile.url',
          contributions: ['code', 'bug'],
        },
      ],
    };
    const username = 'login1';
    const contributions = ['code'];

    return add(options, username, contributions, mockInfoFetcher).then((contributors) => {
      expect(contributors).toHaveLength(options.contributors.length);
      expect(contributors[0]).toEqual({
        ...options.contributors[0],
        contributions: ['code', 'bug'],
      });
    });
  });
});
