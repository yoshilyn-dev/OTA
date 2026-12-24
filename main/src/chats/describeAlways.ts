import type { PermissionRuleValue } from '@anthropic-ai/claude-agent-sdk';

const describeRule = ({ toolName, ruleContent }: PermissionRuleValue) => {
  if (!ruleContent) return `Anything with ${toolName}`;
  if (toolName === 'Bash' || toolName === 'PowerShell') {
    const start = ruleContent.match(/^(.+?)(:| )\*$/)?.[1];
    return start
      ? `Run any command that starts with "${start}"`
      : `Run "${ruleContent}"`;
  }
  const verb = toolName === 'Edit' ? 'Change' : toolName;
  return `${verb} ${ruleContent}`;
};

export const describeAlways = (rules: PermissionRuleValue[]): string | null =>
  rules.length ? rules.map(describeRule).join(', ') : null;
