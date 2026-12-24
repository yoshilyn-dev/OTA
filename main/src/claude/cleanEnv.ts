/** Without API keys, agents always run on the signed-in plan. */
export const cleanEnv = (env: NodeJS.ProcessEnv): NodeJS.ProcessEnv =>
  Object.fromEntries(
    Object.entries(env).filter(
      ([key]) =>
        key.toUpperCase() === 'CLAUDE_CONFIG_DIR' ||
        !/^(CLAUDE|ANTHROPIC)/i.test(key)
    )
  );
