import type { PermissionUpdate } from '@anthropic-ai/claude-agent-sdk';

import { isInside } from '../isInside';

import { cutText } from './cutText';
import { describeAlways } from './describeAlways';
import { readServerTool } from './readServerTool';

import type { AskSchema, QuestionSchema } from '~shared/contract';

type Details = {
  description?: string;
  decisionReason?: string;
  blockedPath?: string;
  suggestions?: PermissionUpdate[];
};
type Input = Record<string, unknown>;

const LONGEST = 20_000;

const read = (input: Input, key: string) =>
  typeof input[key] === 'string' ? input[key] : '';

/** Opening whole folders for one session must not become permanent. */
export const pickLasting = (suggestions: PermissionUpdate[] = []) =>
  suggestions.flatMap((update) =>
    update.type === 'addRules' && update.behavior === 'allow'
      ? [{ ...update, destination: 'localSettings' as const }]
      : []
  );

const describeWhat = (tool: string, input: Input) => {
  const text = (key: string) => read(input, key);
  switch (tool) {
    case 'Bash':
    case 'PowerShell':
      return { title: 'Run a command', detail: text('command') };
    case 'Read':
      return { title: 'Read a file', detail: text('file_path') };
    case 'Edit':
      return {
        title: 'Change a file',
        detail: `${text('file_path')}\n\nReplace${input.replace_all ? ' everywhere' : ''}:\n${text('old_string')}\n\nWith:\n${text('new_string')}`,
      };
    case 'Write':
      return {
        title: 'Write a file',
        detail: `${text('file_path')}\n\n${text('content')}`,
      };
    case 'WebFetch':
      return { title: 'Open a web page', detail: text('url') };
    case 'WebSearch':
      return { title: 'Search the web', detail: text('query') };
    default: {
      const known = readServerTool(tool);
      return {
        title: known ? `Use ${known.name} from ${known.server}` : `Use ${tool}`,
        detail: JSON.stringify(input, null, 2),
      };
    }
  }
};

export const describeAsk = (
  id: string,
  tool: string,
  input: Input,
  details: Details,
  project: string
): AskSchema => {
  if (tool === 'AskUserQuestion') {
    const questions = input.questions as Partial<QuestionSchema>[];
    return {
      id,
      kind: 'question',
      questions: questions.map((each) => ({
        question: each.question ?? '',
        header: each.header ?? '',
        multiSelect: each.multiSelect ?? false,
        options: (each.options ?? []).map(({ label, description }) => ({
          label,
          description,
        })),
      })),
    };
  }
  if (tool === 'ExitPlanMode') {
    return { id, kind: 'plan', plan: read(input, 'plan') };
  }
  const { title, detail } = describeWhat(tool, input);
  const { blockedPath } = details;
  const isOutside = blockedPath && !isInside(blockedPath, project);
  const about = [
    read(input, 'description') || details.description,
    details.decisionReason,
    isOutside && `Outside this folder: ${blockedPath}`,
  ];
  return {
    id,
    kind: 'permission',
    title,
    detail: cutText(detail, LONGEST),
    about: about.filter(Boolean).join('\n'),
    always: describeAlways(
      pickLasting(details.suggestions).flatMap(({ rules }) => rules)
    ),
  };
};
