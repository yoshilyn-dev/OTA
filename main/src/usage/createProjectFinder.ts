import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';

/** Agents work on a ticket in a copy inside the project. */
const COPY = /[\\/]\.claude[\\/]worktrees[\\/].*$/i;

const findProject = (cwd: string): string => {
  const own = cwd.replace(COPY, '');
  let folder = own;
  while (!existsSync(join(folder, '.git'))) {
    const parent = dirname(folder);
    if (parent === folder) return own;
    folder = parent;
  }
  return folder;
};

/** Claude moves around while it works, so a subfolder counts for its project. */
export const createProjectFinder = () => {
  const projects = new Map<string, string>();
  // Windows saves one folder with and without capitals. Keep one spelling.
  const spelling = new Map<string, string>();

  return (cwd: string): string => {
    const known = projects.get(cwd);
    if (known) return known;
    const found = findProject(cwd);
    const project = spelling.get(found.toLowerCase()) ?? found;
    spelling.set(project.toLowerCase(), project);
    projects.set(cwd, project);
    return project;
  };
};
