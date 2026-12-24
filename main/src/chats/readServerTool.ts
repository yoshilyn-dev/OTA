export const readServerTool = (tool: string) => {
  const [, server, name] = tool.match(/^mcp__(.+?)__(.+)$/) ?? [];
  return server && name ? { server, name } : null;
};
