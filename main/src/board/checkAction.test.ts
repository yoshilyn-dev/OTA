import { describe, expect, it } from 'vitest';

import { checkAction } from './checkAction';

const root = 'D:\\my\\shop';
const copy = 'D:\\my\\shop\\.claude\\worktrees\\office-1';
const place = { cwd: copy, root, copy };
const run = (command: string, where = place) =>
  checkAction('Bash', { command }, where);

describe('checkAction', () => {
  it.each([
    'npm test',
    'cd web && npx tsc -p ../tsconfig.json',
    'cd server && node ../scripts/seed.js --out=../out',
    'mkdir sub && cd sub && ls ../a.txt',
    '(cd web && cat ../a.ts); cat web/../a.ts',
    'cd "$PLACE" && ls ../..',
    'cd /tmp && ls ../x',
    `grep -rn "from '../" src`,
    "cat > web/a.ts <<'EOF'\nimport { a } from '../../../a';\nEOF",
    `node -e "require('../../x')"`,
    `node ${copy}\\web\\a.js`,
    'cat /d/my/shop/.claude/worktrees/office-1/a.ts',
    'ls /d/my/shop2/x',
    'node -e "console.log([...list])"',
    'git log main..HEAD && git diff HEAD~2...HEAD',
    'curl https://example.com/a/../b',
    'npm install && npm install left-pad && npm version',
    'rm -rf node_modules dist node_modules/.cache',
    'npm run ci && npm --prefix web run ci',
    'NODE_PATH=../lib env -C web node a.js',
    'for d in web api; do cd $d && npm test && cd ..; done',
    'if [ -d web ]; then cd web && cat ../package.json; fi',
    'grep -rn "../utils" src > found.txt',
    'echo "see ../../../notes" # it is in ../../..',
    `node -e "require(\\"../../x\\"); git push"`,
  ])('lets it run %s', (command) => {
    expect(run(command)).toBeUndefined();
  });

  it.each([
    'echo hi >> D:/my/shop/a.ts',
    'echo hi >> D:\\\\my\\\\shop\\\\a.ts',
    'cd /d/My/Shop && npm test',
    'cp a.ts ../../../src/',
    'cd web && cp a.ts ../../x',
    'env -C ../../.. rm a.txt',
    'env --chdir=../../.. npm install',
    'cd web; cd ..; echo x >../a.ts',
    '(cd web && ls); cat ../a.ts',
    '(cd web && ls); pwd; (cat ../a.ts)',
    'cd ../../.. ; rm a.ts',
    'node build.js --out=../dist',
    "# it's a test\ncd ../../.. && rm a.txt",
    'if [ -f a ]; then rm ../a; fi',
    'grep x a.txt > ../found.txt',
    'bash -c "cp a.ts ../../../src/"',
    'type "D:\\my\\shop\\.claude\\worktrees\\office-12\\a.ts"',
  ])('keeps it out of your folder: %s', (command) => {
    expect(run(command)).toContain('your own copy');
  });

  it.each([
    'git status && git diff HEAD',
    'git log --oneline -- src/commit.ts',
    'git diff -- merge.ts',
    'git branch --show-current && git branch -a && git branch',
    'git stash list && git worktree list && git tag -l "v*"',
    'git add . && git restore a.ts && git restore --staged .',
    'git checkout -- web/a.ts && git checkout HEAD~1 -- a.ts',
    'git branch --sort=-committerdate',
    'git restore -S . && git restore --staged --worktree a.ts',
    'timeout 10 git status && env -i git log && command -v git',
    'git ls-files | xargs -n 1 grep commit',
    "# Don't git push\ngit status",
    'grep -rn "git push" docs',
    'echo "run git commit yourself"',
  ])('lets git look around: %s', (command) => {
    expect(run(command)).toBeUndefined();
  });

  it.each([
    'git commit -m "x"',
    'npm test && git push',
    'git -C web --no-pager commit -am x',
    'GIT_EDITOR=true git rebase main',
    'git stash',
    'git restore .',
    'git restore --staged --worktree .',
    'git restore -SW .',
    'env -i git commit -m x',
    'env -u HOME A=1 git push',
    'timeout 10 git push',
    'timeout -s KILL 1.5m git push',
    'nice -n 5 git merge main',
    'echo main | xargs -I {} git merge {}',
    'env -i bash -c "git push"',
    'git checkout -- .',
    'git checkout main',
    "# Don't keep old changes\ngit reset --hard",
    'if npm test; then echo ok; else git commit -am x; fi',
    'for f in a; do git push; done',
    '{ git commit -m x; }',
    'git pull',
    'git am x.patch',
    'git clean -fdx',
    'git branch -D main',
    'git branch other',
    'git worktree add ../x',
    '"C:\\Program Files\\Git\\bin\\git.exe" merge main',
    'bash -c "npm test && git commit -am x"',
  ])('leaves git to you: %s', (command) => {
    expect(run(command)).toContain('Leave `git');
    const inFolder = { cwd: root, root, copy: root };
    expect(run(command, inFolder)).toContain('Leave `git');
  });

  it('keeps your packages', () => {
    for (const command of [
      'npm ci',
      'cd web && npm clean-install --silent',
      "# Let's install the packages\nnpm ci",
      'if [ ! -d web/node_modules/x ]; then npm ci; fi',
      'test -d node_modules/x || (cd web; npm ci)',
      'npm --prefix web ci',
      'rm -rf node_modules/',
      'rm -rf web/node_modules/*',
      'timeout 60 npm ci',
    ]) {
      expect(run(command)).toContain('npm install');
    }
    const shell = { command: 'cd "web\\"; npm ci' };
    expect(checkAction('PowerShell', shell, place)).toContain('npm install');
    for (const command of [
      'if (!(Test-Path node_modules/x)) {npm ci}',
      'Remove-Item -Recurse -Force node_modules\\*',
      'Remove-Item -Path .\\web\\node_modules\\*,dist -Recurse',
      'ri node_modules\\* -r -fo; npm install',
      'cmd /c "del /s /q node_modules\\*"',
    ]) {
      const said = checkAction('PowerShell', { command }, place);
      expect(said).toContain('npm install');
    }
    const link = { command: 'Remove-Item -Recurse -Force node_modules, dist' };
    expect(checkAction('PowerShell', link, place)).toBeUndefined();
    expect(run('npm version patch')).toContain('commits');
    expect(run('npm version patch --no-git-tag-version')).toBeUndefined();
    const inFolder = { cwd: root, root, copy: root };
    expect(run('npm ci && cat ../notes.txt', inFolder)).toBeUndefined();
  });

  it('checks where files are written', () => {
    const write = (file_path: string, where = place) =>
      checkAction('Write', { file_path }, where);
    expect(write(`${copy}\\new.ts`)).toBeUndefined();
    expect(write('new.ts')).toBeUndefined();
    expect(write(`${root}\\new.ts`)).toContain('only change files');
    expect(write('C:\\Windows\\new.ts')).toContain('only change files');
    expect(write(`${root}\\new.ts`, { ...place, copy: root })).toBeUndefined();
    expect(checkAction('Read', { file_path: root }, place)).toBeUndefined();
  });
});
