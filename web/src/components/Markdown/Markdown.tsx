import { type ComponentProps, memo, type ReactNode } from 'react';

import MarkdownToJsx, {
  type MarkdownToJSX,
  RuleType,
} from 'markdown-to-jsx/react';

import { CodeBlock } from '~/components/CodeBlock/CodeBlock';

const isWebAddress = (url: string | null | undefined) =>
  /^https?:\/\//i.test(url ?? '');

const Link = ({ href, children }: ComponentProps<'a'>) =>
  isWebAddress(href) ? (
    <a href={href} target='_blank' rel='noreferrer'>
      {children}
    </a>
  ) : (
    <span>{children}</span>
  );

const BigHeading = ({ children }: { children?: ReactNode }) => (
  <h3>{children}</h3>
);
const SmallHeading = ({ children }: { children?: ReactNode }) => (
  <h4>{children}</h4>
);
const Table = ({ children }: { children?: ReactNode }) => (
  <div className='table'>
    <table>{children}</table>
  </div>
);

const OPTIONS: MarkdownToJSX.Options = {
  disableParsingRawHTML: true,
  disableFrontmatter: true,
  forceBlock: true,
  wrapper: 'div',
  forceWrapper: true,
  overrides: {
    a: Link,
    h1: BigHeading,
    h2: BigHeading,
    h3: SmallHeading,
    h4: SmallHeading,
    h5: SmallHeading,
    h6: SmallHeading,
    table: Table,
  },
  renderRule: (next, node, _, state) => {
    if (node.type === RuleType.codeBlock) {
      return <CodeBlock key={state.key} text={node.text} />;
    }
    // Loading it would tell its server that you read this. A link does not.
    if (node.type === RuleType.image) {
      return (
        <Link key={state.key} href={node.target ?? undefined}>
          {node.alt || 'Picture'}
        </Link>
      );
    }
    return next();
  },
};
const LIVE_OPTIONS = { ...OPTIONS, optimizeForStreaming: true };

type Props = {
  text: string;
  live?: boolean;
};

export const Markdown = memo(({ text, live }: Props) => (
  <MarkdownToJsx className='prose' options={live ? LIVE_OPTIONS : OPTIONS}>
    {text}
  </MarkdownToJsx>
));
