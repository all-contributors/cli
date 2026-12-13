import { describe, expect, test } from 'vitest';

import { generate } from '../index.js';
import contributors from './fixtures/contributors.json';

/**
 * Returns test fixtures including options, sample contributor, and markdown content.
 * The content includes ALL-CONTRIBUTORS-LIST comment tags where the contributor
 * table should be injected.
 *
 * @returns {Object} Test data with options, jfmengels contributor, and sample content
 */
function fixtures() {
  const options = {
    projectOwner: 'kentcdodds',
    projectName: 'all-contributors',
    imageSize: 100,
    contributorsPerLine: 5,
    contributors,
    contributorTemplate: '<%= contributor.name %> is awesome!',
  };

  const jfmengels = {
    login: 'jfmengels',
    name: 'Jeroen Engels',
    html_url: 'https://github.com/jfmengels',
    avatar_url: 'https://avatars.githubusercontent.com/u/3869412?v=3',
    contributions: ['doc'],
  };

  const content = [
    '# project',
    '',
    'Description',
    '',
    '## Contributors',
    'These people contributed to the project:',
    '<!-- ALL-CONTRIBUTORS-LIST:START -->FOO BAR BAZ<!-- ALL-CONTRIBUTORS-LIST:END -->',
    '',
    'Thanks a lot everyone!',
  ].join('\n');

  return { options, jfmengels, content };
}

describe('generate', () => {
  test('throws when contributors is undefined (caller must await and pass resolved array)', () => {
    const { options, content } = fixtures();
    expect(() => generate(options, undefined, content)).toThrow('contributors must be an array');
  });

  test('replace the content between the ALL-CONTRIBUTORS-LIST tags by a table of contributors', () => {
    const { kentcdodds, bogas04 } = contributors;
    const { options, jfmengels, content } = fixtures();
    const contributorList = [kentcdodds, bogas04, jfmengels];
    const result = generate(options, contributorList, content);

    expect(result).toMatchSnapshot();
  });

  test('replace the content between the ALL-CONTRIBUTORS-LIST tags by a table of contributors with linkToUsage', () => {
    const { kentcdodds, bogas04 } = contributors;
    const { options, jfmengels, content } = fixtures();
    const contributorList = [kentcdodds, bogas04, jfmengels];
    const result = generate(
      Object.assign(options, { linkToUsage: true }),
      contributorList,
      content,
    );

    expect(result).toMatchSnapshot();
  });

  test('the usage footer logo is a self-closing image with descriptive alt text', () => {
    const { options, jfmengels, content } = fixtures();
    const result = generate({ ...options, linkToUsage: true }, [jfmengels], content);

    expect(result).toMatch(
      /<img src="[^"]*logo-small\.svg" alt="All Contributors logo: a purple laurel wreath around a star" \/>/,
    );
    expect(result).not.toContain('</img>');
  });

  test('replace the content between the ALL-CONTRIBUTORS-LIST tags by a table of contributors without linkToUsage', () => {
    const { kentcdodds, bogas04 } = contributors;
    const { options, jfmengels, content } = fixtures();
    const contributorList = [kentcdodds, bogas04, jfmengels];
    const result = generate(
      Object.assign(options, { linkToUsage: false }),
      contributorList,
      content,
    );

    expect(result).toMatchSnapshot();
  });

  test('replace the content between the ALL-CONTRIBUTORS-LIST tags by a custom wrapper around the list of contributors contained in the "bodyContent" tag', () => {
    const { kentcdodds, bogas04 } = contributors;
    const { options, jfmengels, content } = fixtures();
    const contributorList = [kentcdodds, bogas04, jfmengels];
    const result = generate(
      Object.assign(options, { wrapperTemplate: '<p><%= bodyContent %></p>' }),
      contributorList,
      content,
    );

    expect(result).toMatchSnapshot();
  });

  test('split contributors into multiples lines when there are too many', () => {
    const { kentcdodds } = contributors;
    const { options, content } = fixtures();
    const contributorList = [
      kentcdodds,
      kentcdodds,
      kentcdodds,
      kentcdodds,
      kentcdodds,
      kentcdodds,
      kentcdodds,
    ];
    const result = generate(options, contributorList, content);

    expect(result).toMatchSnapshot();
  });

  test('split contributors into multiples lines when there are too many with linkToUsage', () => {
    const { kentcdodds } = contributors;
    const { options, content } = fixtures();
    const contributorList = [
      kentcdodds,
      kentcdodds,
      kentcdodds,
      kentcdodds,
      kentcdodds,
      kentcdodds,
      kentcdodds,
    ];
    const result = generate(
      Object.assign(options, { linkToUsage: true }),
      contributorList,
      content,
    );

    expect(result).toMatchSnapshot();
  });

  test('sorts the list of contributors if contributorsSortAlphabetically=true', () => {
    const { kentcdodds, bogas04 } = contributors;
    const { options, jfmengels, content } = fixtures();

    const resultPreSorted = generate(options, [bogas04, jfmengels, kentcdodds], content);

    options.contributorsSortAlphabetically = true;
    const resultAutoSorted = generate(options, [jfmengels, kentcdodds, bogas04], content);

    expect(resultPreSorted).toEqual(resultAutoSorted);
  });

  test('sorts the list of contributors case-insensitively when contributorsSortAlphabetically=true', () => {
    const { options, content } = fixtures();
    options.contributorsSortAlphabetically = true;

    const contributorA = {
      login: 'adam',
      name: 'adam',
      avatar_url: 'https://avatars.githubusercontent.com/u/1',
      profile: 'https://github.com/adam',
      contributions: ['doc'],
    };
    const contributorB = {
      login: 'Bob',
      name: 'Bob',
      avatar_url: 'https://avatars.githubusercontent.com/u/2',
      profile: 'https://github.com/Bob',
      contributions: ['code'],
    };
    const contributorC = {
      login: 'charlie',
      name: 'charlie',
      avatar_url: 'https://avatars.githubusercontent.com/u/3',
      profile: 'https://github.com/charlie',
      contributions: ['bug'],
    };

    const resultAutoSorted = generate(options, [contributorB, contributorC, contributorA], content);

    const resultExpected = generate(
      { ...options, contributorsSortAlphabetically: false },
      [contributorA, contributorB, contributorC],
      content,
    );

    expect(resultAutoSorted).toEqual(resultExpected);
  });

  test('sorts contributors falling back to login when name is not provided', () => {
    const { options, content } = fixtures();
    options.contributorsSortAlphabetically = true;

    const contributorNoNameA = {
      login: 'alice',
      avatar_url: 'https://avatars.githubusercontent.com/u/1',
      profile: 'https://github.com/alice',
      contributions: ['doc'],
    };
    const contributorWithNameB = {
      login: 'bob_user',
      name: 'Bob',
      avatar_url: 'https://avatars.githubusercontent.com/u/2',
      profile: 'https://github.com/bob_user',
      contributions: ['code'],
    };

    const resultAutoSorted = generate(options, [contributorWithNameB, contributorNoNameA], content);

    const resultExpected = generate(
      { ...options, contributorsSortAlphabetically: false },
      [contributorNoNameA, contributorWithNameB],
      content,
    );

    expect(resultAutoSorted).toEqual(resultExpected);
  });

  test('not inject anything if there is no tags to inject content in', () => {
    const { kentcdodds } = contributors;
    const { options } = fixtures();
    const contributorList = [kentcdodds];
    const content = ['# project', '', 'Description', '', 'License: MIT'].join('\n');

    const result = generate(options, contributorList, content);
    expect(result).toBe(content);
  });

  test('not inject anything if start tag is malformed', () => {
    const { kentcdodds } = contributors;
    const { options } = fixtures();
    const contributorList = [kentcdodds];
    const content = [
      '# project',
      '',
      'Description',
      '<!-- ALL-CONTRIBUTORS-LIST:SSSSSSSTART -->',
      '<!-- ALL-CONTRIBUTORS-LIST:END -->',
      '',
      'License: MIT',
    ].join('\n');

    const result = generate(options, contributorList, content);
    expect(result).toBe(content);
  });

  test('not inject anything if end tag is malformed', () => {
    const { kentcdodds } = contributors;
    const { options } = fixtures();
    const contributorList = [kentcdodds];
    const content = [
      '# project',
      '',
      'Description',
      '<!-- ALL-CONTRIBUTORS-LIST:START -->',
      '<!-- ALL-CONTRIBUTORS-LIST:EEEEEEEND -->',
      '',
      'License: MIT',
    ].join('\n');

    const result = generate(options, contributorList, content);
    expect(result).toBe(content);
  });

  test('inject nothing if there are no contributors', () => {
    const { options, content } = fixtures();
    const contributorList = [];
    const expected = [
      '# project',
      '',
      'Description',
      '',
      '## Contributors',
      'These people contributed to the project:',
      '<!-- ALL-CONTRIBUTORS-LIST:START -->',
      '<!-- prettier-ignore-start -->',
      '<!-- markdownlint-disable -->',
      '<!-- markdownlint-restore -->',
      '<!-- prettier-ignore-end -->',
      '',
      '<!-- ALL-CONTRIBUTORS-LIST:END -->',
      '',
      'Thanks a lot everyone!',
    ].join('\n');

    const result = generate(options, contributorList, content);

    expect(result).toBe(expected);
  });

  test('replace all-contributors badge if present', () => {
    const { kentcdodds } = contributors;
    const { options } = fixtures();
    const contributorList = [kentcdodds];
    const content = [
      '# project',
      '',
      'Badges',
      [
        '[![version](https://img.shields.io/npm/v/@all-contributors/cli.svg?style=flat-square)](http://npm.im/@all-contributors/cli)',
        '<!-- ALL-CONTRIBUTORS-BADGE:START - Do not remove or modify this section -->\n',
        '[![All Contributors](https://img.shields.io/badge/all_contributors-0-orange.svg?style=flat-square)](#contributors-)\n',
        '<!-- ALL-CONTRIBUTORS-BADGE:END -->\n',
        '[![version](https://img.shields.io/npm/v/@all-contributors/cli.svg?style=flat-square)](http://npm.im/@all-contributors/cli)',
      ].join(''),
      '',
      'License: MIT',
    ].join('\n');
    const expected = [
      '# project',
      '',
      'Badges',
      [
        '[![version](https://img.shields.io/npm/v/@all-contributors/cli.svg?style=flat-square)](http://npm.im/@all-contributors/cli)',
        '<!-- ALL-CONTRIBUTORS-BADGE:START - Do not remove or modify this section -->\n',
        '[![All Contributors](https://img.shields.io/badge/all_contributors-1-orange.svg?style=flat-square)](#contributors-)\n',
        '<!-- ALL-CONTRIBUTORS-BADGE:END -->\n',
        '[![version](https://img.shields.io/npm/v/@all-contributors/cli.svg?style=flat-square)](http://npm.im/@all-contributors/cli)',
      ].join(''),
      '',
      'License: MIT',
    ].join('\n');

    const result = generate(options, contributorList, content);

    expect(result).toBe(expected);
  });

  test('validate if cell width attribute is floored correctly', () => {
    const { kentcdodds } = contributors;
    const { options, content } = fixtures();
    const contributorList = [kentcdodds, kentcdodds, kentcdodds];

    options.contributorsPerLine = 7;
    const result = generate(options, contributorList, content);

    expect(result).toMatchSnapshot();
  });

  test('inject the table when the ALL-CONTRIBUTORS-LIST tag starts the file', () => {
    const { kentcdodds, bogas04 } = contributors;
    const { options } = fixtures();
    const contributorList = [kentcdodds, bogas04];
    const content = [
      '<!-- ALL-CONTRIBUTORS-LIST:START -->FOO BAR BAZ<!-- ALL-CONTRIBUTORS-LIST:END -->',
      '',
      'Thanks a lot everyone!',
    ].join('\n');

    const result = generate(options, contributorList, content);

    expect(result).toContain('<table>');
    expect(result).toContain('<!-- ALL-CONTRIBUTORS-LIST:END -->');
    expect(result).not.toContain('FOO BAR BAZ');
  });

  test('does not re-add markdownlint comments to a generated list that had them removed', () => {
    const { kentcdodds } = contributors;
    const { options } = fixtures();
    const content = [
      '<!-- ALL-CONTRIBUTORS-LIST:START -->',
      '<!-- prettier-ignore-start -->',
      '<table></table>',
      '',
      '<!-- prettier-ignore-end -->',
      '',
      '<!-- ALL-CONTRIBUTORS-LIST:END -->',
    ].join('\n');

    const result = generate(options, [kentcdodds], content);

    expect(result).not.toContain('markdownlint');
    expect(result).toContain('</table>\n\n<!-- prettier-ignore-end -->\n\n');
  });

  test('keeps markdownlint comments in a generated list that has them', () => {
    const { kentcdodds } = contributors;
    const { options } = fixtures();
    const content = [
      '<!-- ALL-CONTRIBUTORS-LIST:START -->',
      '<!-- prettier-ignore-start -->',
      '<!-- markdownlint-disable -->',
      '<table></table>',
      '',
      '<!-- markdownlint-restore -->',
      '<!-- prettier-ignore-end -->',
      '',
      '<!-- ALL-CONTRIBUTORS-LIST:END -->',
    ].join('\n');

    const result = generate(options, [kentcdodds], content);

    expect(result).toContain(
      '<!-- prettier-ignore-start -->\n<!-- markdownlint-disable -->\n<table>',
    );
    expect(result).toContain(
      '</table>\n\n<!-- markdownlint-restore -->\n<!-- prettier-ignore-end -->',
    );
  });

  test('adds markdownlint comments to a new list by default', () => {
    const { kentcdodds } = contributors;
    const { options, content } = fixtures();

    const result = generate(options, [kentcdodds], content);

    expect(result).toContain(
      '<!-- prettier-ignore-start -->\n<!-- markdownlint-disable -->\n<table>',
    );
    expect(result).toContain(
      '</table>\n\n<!-- markdownlint-restore -->\n<!-- prettier-ignore-end -->',
    );
  });

  test('adds markdownlint comments to a generated list that had them removed when withMarkdownlint=true', () => {
    const { kentcdodds } = contributors;
    const { options } = fixtures();
    const content = [
      '<!-- ALL-CONTRIBUTORS-LIST:START -->',
      '<!-- prettier-ignore-start -->',
      '<table></table>',
      '',
      '<!-- prettier-ignore-end -->',
      '',
      '<!-- ALL-CONTRIBUTORS-LIST:END -->',
    ].join('\n');

    const result = generate(
      Object.assign(options, { withMarkdownlint: true }),
      [kentcdodds],
      content,
    );

    expect(result).toContain(
      '<!-- prettier-ignore-start -->\n<!-- markdownlint-disable -->\n<table>',
    );
    expect(result).toContain(
      '</table>\n\n<!-- markdownlint-restore -->\n<!-- prettier-ignore-end -->',
    );
  });
});
