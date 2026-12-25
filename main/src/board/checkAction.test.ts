import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { checkAction } from './checkAction';

const root = 'D:\\my\\shop';
const copy = 'D:\\my\\shop\\.claude\\worktrees\\office-1';
const place = { cwd: copy, root, copy };
const run = (
  command: string,
  where: Parameters<typeof checkAction>[2] = place
) => checkAction('Bash', { command }, where);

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

  it.each([
    'git push',
    'git commit -m x',
    'while true; do git push; sleep 30; done',
    'echo `git push`',
  ])('checks Monitor like Bash: %s', (command) => {
    const said = checkAction('Monitor', { command }, place);
    expect(said).toContain('Leave `git');
    expect(said).toBe(run(command));
  });

  it.each([
    { command: 'tail -f dev.log | grep --line-buffered "ERROR"' },
    { ws: { url: 'wss://example.com/stream' } },
  ])('lets Monitor watch %j', (input) => {
    expect(checkAction('Monitor', input, place)).toBeUndefined();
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

  it.each([
    ['git add a.ts web/b.ts', true],
    ['git -C shop commit -m "fix: all of it"', true],
    ["git commit -F - <<'EOF'\nfix: a -a\nEOF", true],
    ['git status && git diff', true],
    ['git add .', false],
    ['git add -A', false],
    ['git add --all web', false],
    ['git commit -am "x"', false],
    ['git commit --amend', false],
    ['git commit --no-verify -m x', false],
    ['git push', false],
    ['git reset --hard', false],
    [`git commit -m "$(cat <<'EOF'\nfeat: a\n\n- b .\nEOF\n)"`, true],
    ['git commit -qm "fix: \\`a\\`" -- a.ts', true],
    ['git -c color.ui=never diff && git restore --staged .', true],
    ['git config user.name && git log -5 && git stash list', true],
    ['git commit -nm x', false],
    ['git commit -m x .', false],
    ['git commit -m x -- .', false],
    ['git commit --amen -m x', false],
    ['git commit --no-verif -m x', false],
    ['git commit -m x -a', false],
    ['git -c core.hooksPath=/dev/null commit -m x', false],
    ['GIT_CONFIG_COUNT=1 git commit -m x', false],
    ['git stage .', false],
    ['git stage -A', false],
    ['git add --al', false],
    ['git add ./.', false],
    ['git add ..', false],
    ['git add ":(top)"', false],
    ['git add D:/my/shop', false],
    ['git add /d/my/shop', false],
    ['git add "src/*.ts"', false],
    ['git add -f .env', false],
    ['cd "$PLACE" && git add a.ts', false],
    ['git restore a.ts', false],
    ['git checkout -- a.ts', false],
    ['git rm -r --cached src', false],
    ['git add', false],
    ['git ls-files -m | xargs git add', false],
    ['git ls-files -m | xargs git commit -m x', false],
    ['git ls-files | xargs git diff --', true],
    ['find . -name "*.ts" -exec git add {} +', false],
    ['find . -name "*.ts" -exec git add {} \\;', false],
    ['git add "app/[id]/page.tsx"', true],
  ])('lets whoever commits run %s: %s', (command, isFine) => {
    const own = { cwd: root, root, copy: root, mayCommit: true };
    expect(run(command, own) === undefined).toBe(isFine);
    expect(run('git commit -m x', { ...own, mayCommit: false })).toContain(
      'to the app'
    );
  });

  it('stages files, not folders', () => {
    const cwd = join(import.meta.dirname, '..');
    const own = { cwd, root: cwd, copy: cwd, mayCommit: true };
    expect(run('git add board/checkGit.ts', own)).toBeUndefined();
    expect(run('git add board', own)).toContain('git add board');
    expect(run('git -C board add ../board', own)).toContain('Not with');
  });

  it.each([
    ['Bash', 'git -c alias.p=push p'],
    ['Bash', 'git config alias.p push && git p'],
    ['Bash', 'git config alias.c "commit --amend"; git c'],
    ['Bash', 'git config alias.p list'],
    ['Bash', 'GIT_CONFIG_COUNT=1 git status'],
    ['Bash', 'git p'],
    ['Bash', 'bash <<EOF\ncd web\ngit push\nEOF'],
    ['Bash', 'find . -name x -exec git push \\;'],
    ['Bash', 'npx cross-env A=1 git push'],
    ['Bash', 'git\\\n push'],
    ['Bash', 'git fetch origin main:main'],
    ['Bash', 'git reflog expire --expire=now --all'],
    ['Bash', 'git stash push -m list'],
    ['PowerShell', '. git push'],
    ['Bash', 'cmd /c git push'],
    ['Bash', 'cmd //c git push'],
    ['Bash', 'powershell -Command git push'],
    ['Bash', 'powershell -exec bypass -c "git push"'],
    ['Bash', 'eval "git push"'],
    ['Bash', 'echo "$(git push)"'],
    ['Bash', 'echo `git push`'],
    ['Bash', 'git update-ref refs/heads/main HEAD~1'],
    ['PowerShell', 'iex "git push"'],
    ['PowerShell', 'Start-Process git push'],
    ['PowerShell', "Start-Process git -ArgumentList 'push','-f' -Wait"],
    ['PowerShell', '$x = git push'],
    ['PowerShell', '$x=git push'],
    ['PowerShell', '& git push'],
    ['PowerShell', 'Write-Output "$(git push)"'],
  ])('sees git in %s through %s', (tool, command) => {
    const own = { cwd: root, root, copy: root };
    for (const where of [place, own, { ...own, mayCommit: true }]) {
      expect(checkAction(tool, { command }, where)).toBeDefined();
    }
  });

  it.each([
    ['Bash', "sed -i 's/10/50/' .claude/office.json"],
    ['Bash', 'cd .claude && echo {} > office.json'],
    ['Bash', 'git checkout HEAD~1 -- .claude/office.json'],
    ['Bash', 'git restore .claude/office.json'],
    ['Bash', 'git checkout HEAD~1 -- .claude'],
    ['Bash', 'cp x .claude/'],
    ['Bash', 'rm -rf .claude'],
    ['Bash', 'echo {} > .claude/./office.json'],
    ['Bash', "perl -pi -e 's/10/50/' .claude/office.json"],
    ['Bash', "node -e \"fs.writeFileSync('.claude/office.json', '')\""],
    ['Bash', 'find . -name office.json -delete'],
    ['Bash', "python - <<'EOF'\nopen('.claude/office.json', 'w')\nEOF"],
    ['Bash', 'node <<EOF\nwrite(".claude/office.json")\nEOF'],
    ['Bash', 'bash <<EOF\necho {} > .claude/office.json\nEOF'],
    ['Bash', 'cp x .claude/office*'],
    ['Bash', 'cp x .claude/office.json'],
    ['Bash', 'cp x .claude/office.json -f'],
    ['Bash', 'cp x .claude/office.json 2>/dev/null'],
    ['Bash', 'cp x .claude/office.json >/dev/null 2>&1'],
    ['Bash', 'cp --target-directory=.claude src/office.json'],
    ['Bash', 'cp -t .claude src/office.json'],
    ['Bash', 'cd .claude && cp ../src/office.json .'],
    ['Bash', 'cd .claude && rm *'],
    ['Bash', 'sort -o .claude/office.json x'],
    ['PowerShell', 'Copy-Item x .claude\\office.json -Force'],
    ['PowerShell', 'Copy-Item x .claude\\office.json -Recurse'],
    ['PowerShell', 'Copy-Item x -Destination .claude\\office.json'],
    ['PowerShell', 'copy x .claude\\office.json -Force'],
    ['PowerShell', 'sc .claude/office.json x'],
    ['PowerShell', 'cpi a.json .claude/office.json'],
    ['PowerShell', 'ren .claude/office.json old.json'],
    ['PowerShell', 'New-Item .claude/office.json -Force'],
    ['PowerShell', 'cd .claude; Set-Content office.json x'],
  ])('keeps your limits in %s from %s', (tool, command) => {
    const own = { cwd: root, root, copy: root };
    expect(checkAction(tool, { command }, own)).toContain('Setup');
  });

  it.each([
    'cat .claude/office.json | jq .mostRuns',
    'git diff .claude/office.json',
    'sed -n 1,5p .claude/office.json',
    'grep mostRuns .claude/office.json',
    'cat > a.ts <<EOF\nread(".claude/office.json")\nEOF',
    'cp a.md .claude/rules/a.md',
    'cat main/my-office.json.ts > b.ts',
    'npx vitest run main/src/office.json.test.ts',
    'npx vitest run -t "office.json"',
    'npx prettier --write src/office.json',
    'cp -r .claude backup && cp .claude/office.json x.json',
    'cp -f .claude/office.json x.json 2>/dev/null',
    'for f in src/*.js .claude/office.json; do cat $f; done',
    'sort .claude/office.json && cd .claude && cp a.md rules/',
    'git lfs ls-files && git bisect log && git sparse-checkout list',
    'git remote -v && git remote && git reflog -5 && git fetch origin main',
    'npx tsc --noEmit && npx biome check --write .',
  ])('lets it look at the setup: %s', (command) => {
    expect(run(command)).toBeUndefined();
  });

  it('keeps agents away from your routes and limits', () => {
    const own = { cwd: root, root, copy: root };
    const file = `${root}\\.claude\\office.json`;
    expect(checkAction('Edit', { file_path: file }, own)).toContain('Setup');
    expect(checkAction('Write', { file_path: file }, place)).toBeDefined();
    expect(run('echo {} > .claude/office.json', own)).toContain('Setup');
    expect(run('mv a.json .claude/office.json', own)).toContain('Setup');
    expect(run('cat .claude/office.json', own)).toBeUndefined();
    const other = `${root}\\.claude\\agents\\ann.md`;
    expect(checkAction('Edit', { file_path: other }, own)).toBeUndefined();
  });
});
