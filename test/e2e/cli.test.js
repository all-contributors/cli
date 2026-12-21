import { readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';

import { describe, expect } from 'vitest';

import { it as baseIt } from './fixtures.js';
import { runCli, runGit } from './run-cli.js';

const it = baseIt.extend({
  projectWithoutReadme: async ({ project }, use) => {
    await rm(path.join(project, 'README.md'));
    await use(project);
  },
  projectWithoutConfig: async ({ project }, use) => {
    await rm(path.join(project, '.all-contributorsrc'));
    await use(project);
  },
  projectWithMalformedConfig: async ({ project }, use) => {
    await writeFile(path.join(project, '.all-contributorsrc'), '{');
    await use(project);
  },
  projectWithRepoHost: async ({ project }, use) => {
    const server = createServer((request, response) => {
      response.setHeader('Content-Type', 'application/json');
      if (request.url !== '/api/v3/repos/test-owner/test-project/contributors?per_page=100') {
        response.statusCode = 404;
        response.end(JSON.stringify({ message: 'Not Found' }));
        return;
      }
      response.end(JSON.stringify([{ login: 'octocat' }, { login: 'hubot' }]));
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

    const configPath = path.join(project, '.all-contributorsrc');
    const config = JSON.parse(await readFile(configPath, 'utf8'));
    const repoHost = `http://127.0.0.1:${server.address().port}`;
    await writeFile(configPath, JSON.stringify({ ...config, repoHost }));

    await use(project);
    await new Promise((resolve) => server.close(resolve));
  },
});

describe('cli e2e', () => {
  it('--help exits 0 and lists the commands', async ({ tmpDir }) => {
    const result = await runCli(['--help'], { cwd: tmpDir });

    expect(result.code).toBe(0);
    expect(result.stdout).toContain('generate');
  });

  it('--help does not create any files', async ({ tmpDir }) => {
    await runCli(['--help'], { cwd: tmpDir });

    expect(await readdir(tmpDir)).toEqual([]);
  });

  it("--version prints the version from the CLI's own package.json", async ({
    installedCli,
    tmpDir,
  }) => {
    const result = await runCli(['--version'], { cliPath: installedCli.path, cwd: tmpDir });

    expect(result.code).toBe(0);
    expect(result.stdout.trim()).toBe(installedCli.version);
  });

  it('generate adds contributors to the README', async ({ project }) => {
    const result = await runCli(['generate'], { cwd: project });
    const newReadme = await readFile(path.join(project, 'README.md'), 'utf8');

    expect(result.code).toBe(0);
    expect(newReadme).toContain('The Octocat');
    expect(newReadme).toContain('https://github.com/octocat');
  });

  it('add --commit commits the changed files with the whole message', async ({ gitProject }) => {
    const result = await runCli(['add', 'octocat', 'doc', '--commit'], { cwd: gitProject });
    const subject = await runGit(['log', '-1', '--format=%s'], { cwd: gitProject });
    const files = await runGit(['show', '--name-only', '--format='], { cwd: gitProject });

    expect(result.code).toBe(0);
    expect(subject).toBe('docs: update @octocat as a contributor');
    expect(files.split('\n').sort()).toEqual(['.all-contributorsrc', 'README.md']);
  });

  it('add --commit with an existing login in a different case commits an update', async ({
    gitProject,
  }) => {
    const result = await runCli(['add', 'OctoCat', 'doc', '--commit'], { cwd: gitProject });
    const subject = await runGit(['log', '-1', '--format=%s'], { cwd: gitProject });
    const config = JSON.parse(await readFile(path.join(gitProject, '.all-contributorsrc'), 'utf8'));

    expect(result.code).toBe(0);
    expect(subject).toBe('docs: update @OctoCat as a contributor');
    expect(config.contributors).toHaveLength(1);
    expect(config.contributors[0].contributions).toEqual(['code', 'doc']);
  });

  it('add --commit=false overrides commit: true in the config', async ({
    gitProjectWithCommitEnabled,
  }) => {
    const initialCommit = await runGit(['rev-parse', 'HEAD'], {
      cwd: gitProjectWithCommitEnabled,
    });

    const result = await runCli(['add', 'octocat', 'doc', '--commit=false'], {
      cwd: gitProjectWithCommitEnabled,
    });
    const currentCommit = await runGit(['rev-parse', 'HEAD'], {
      cwd: gitProjectWithCommitEnabled,
    });
    const changedFiles = await runGit(['status', '--short'], {
      cwd: gitProjectWithCommitEnabled,
    });

    expect(result.code).toBe(0);
    expect(currentCommit).toBe(initialCommit);
    expect(changedFiles).toContain('.all-contributorsrc');
    expect(changedFiles).toContain('README.md');
  });

  it('add --commit does not run the commit message in a shell', async ({ gitProject }) => {
    const commitTemplate = 'docs: update @octocat & echo pwned > pwned.txt &';
    const result = await runCli(
      ['add', 'octocat', 'doc', '--commit', '--commitTemplate', commitTemplate],
      {
        cwd: gitProject,
      },
    );
    const subject = await runGit(['log', '-1', '--format=%s'], { cwd: gitProject });

    expect(result.code).toBe(0);
    expect(subject).toBe(commitTemplate);
    expect(await readdir(gitProject)).not.toContain('pwned.txt');
  });

  it('generate exits 1 when the README is missing', async ({ projectWithoutReadme }) => {
    const result = await runCli(['generate'], { cwd: projectWithoutReadme });

    expect(result.code).toBe(1);
    expect(result.stdout).toContain('Uh oh! Something went wrong');
    expect(result.stdout).toContain('Oops! There was an error');
    expect(result.stdout).toContain("Couldn't find README.md");
    expect(result.stderr).not.toContain('ENOENT');
    expect(result.stderr).not.toContain('at readFileToUpdate');
  });

  it('generate exits 0 when the default config is missing', async ({ projectWithoutConfig }) => {
    const result = await runCli(['generate'], { cwd: projectWithoutConfig });

    expect(result.code).toBe(0);
  });

  it('generate exits 1 when the default config has malformed JSON', async ({
    projectWithMalformedConfig,
  }) => {
    const result = await runCli(['generate'], { cwd: projectWithMalformedConfig });

    expect(result.code).toBe(1);
    expect(result.stdout).toContain('Oops! There was an error');
    expect(result.stdout).toContain('Configuration file has malformed JSON');
    expect(result.stdout).toContain('.all-contributorsrc');
    expect(result.stdout).toContain('all-contributors init');
    expect(result.stderr).not.toContain('at readConfigFile');
  });

  it('check lists the repository contributors missing from the config', async ({
    projectWithRepoHost,
  }) => {
    const result = await runCli(['check'], { cwd: projectWithRepoHost });

    expect(result.code).toBe(0);
    expect(result.stdout).toContain('Missing contributors in .all-contributorsrc');
    expect(result.stdout).toContain('hubot');
    expect(result.stdout).not.toContain('Unknown contributors');
  });

  it('check exits 1 when the repository has no contributors', async ({ projectWithRepoHost }) => {
    const result = await runCli(['check', '--projectName', 'missing-project'], {
      cwd: projectWithRepoHost,
    });

    expect(result.code).toBe(1);
    expect(result.stdout).toContain('Uh oh! Something went wrong');
    expect(result.stdout).toContain('No contributors found on the GitHub repository');
  });

  it('bare command waits on the prompt', async ({ project }) => {
    const result = await runCli([], {
      cwd: project,
      timeout: 5000,
      waitFor: 'What do you want to do?',
    });

    expect(result.killed).toBe(true);
    expect(result.stdout).toContain('What do you want to do?');
  });

  it('exits 1 for an unknown command', async ({ tmpDir }) => {
    const result = await runCli(['nope'], { cwd: tmpDir });

    expect(result.code).toBe(1);
    expect(result.stdout).toContain('Oops! There was an error');
    expect(result.stdout).toContain('Unknown command: nope');
    expect(result.stdout).toContain('all-contributors --help');
    expect(result.stderr).not.toContain('at run');
  });

  it('exits 1 when the -c config file does not exist', async ({ tmpDir }) => {
    const result = await runCli(['generate', '-c', 'missing.json'], {
      cwd: tmpDir,
    });

    expect(result.code).toBe(1);
    expect(result.stdout).toContain('Oops! There was an error');
    expect(result.stdout).toContain('Configuration file not found');
    expect(result.stdout).toContain('all-contributors init');
    expect(result.stderr).not.toContain('at readConfigFile');
  });
});
