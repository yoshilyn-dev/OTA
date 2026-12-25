import { relative } from 'node:path';

import { isInside } from '../isInside';

import { cutText } from './cutText';
import { readServerTool } from './readServerTool';

import { nameAgent } from '~shared/nameAgent';

type Input = Record<string, unknown>;
type Step = {
  label: string;
  detail: string;
  change?: { before: string; after: string };
};

const LONGEST_CHANGE = 20_000;

const read = (input: Input, key: string) =>
  typeof input[key] === 'string' ? input[key] : '';

const shorten = (path: string, project: string) =>
  path && isInside(path, project)
    ? relative(project, path).replaceAll('\\', '/')
    : path;

export const describeStep = (
  tool: string,
  input: Input,
  project: string
): Step => {
  const text = (key: string) => read(input, key);
  const file = shorten(text('file_path') || text('notebook_path'), project);
  const change = (before: string, after: string) => ({
    before: cutText(before, LONGEST_CHANGE),
    after: cutText(after, LONGEST_CHANGE),
  });

  switch (tool) {
    case 'Bash':
    case 'PowerShell':
      return { label: 'Run', detail: text('command') };
    case 'Read':
      return { label: 'Read', detail: file };
    case 'Edit':
      return {
        label: 'Edit',
        detail: file,
        change: change(text('old_string'), text('new_string')),
      };
    case 'Write':
      return {
        label: 'Write',
        detail: file,
        change: change('', text('content')),
      };
    case 'NotebookEdit':
      return {
        label: 'Edit',
        detail: file,
        change: change('', text('new_source')),
      };
    case 'Grep':
    case 'Glob':
      return { label: 'Search for', detail: text('pattern') };
    case 'WebSearch':
      return { label: 'Search the web for', detail: text('query') };
    case 'WebFetch':
      return { label: 'Open', detail: text('url') };
    case 'Agent':
    case 'Task':
      return { label: 'Ask a helper', detail: text('description') };
    case 'Skill':
      return { label: 'Use the skill', detail: text('skill') };
    case 'AskUserQuestion':
      return { label: 'Question for you', detail: '' };
    case 'StructuredOutput':
      return { label: 'Hand over', detail: text('message') };
    case 'mcp__office__send_message':
      return { label: `Tell ${nameAgent(text('to'))}`, detail: text('text') };
    case 'mcp__office__mark_check':
      return {
        label: input.passed ? 'Pass check' : 'Fail check',
        detail: String(input.check ?? ''),
      };
    case 'ExitPlanMode':
      return { label: 'Plan for you', detail: '' };
    default: {
      const known = readServerTool(tool);
      if (known) return { label: `Use ${known.server}`, detail: known.name };
      return { label: `Use ${tool}`, detail: text('description') };
    }
  }
};
