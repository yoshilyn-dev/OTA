import { useEffect, useState } from 'react';

import { copyText } from '~/utils/copyText';

const SHOWN_FOR = 1500;

export const CodeBlock = ({ text }: { text: string }) => {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), SHOWN_FOR);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = () => {
    copyText(text);
    setCopied(true);
  };

  return (
    <div className='code'>
      <pre>
        <code>{text}</code>
      </pre>
      <button type='button' onClick={copy}>
        <span aria-live='polite'>{copied ? 'Copied' : 'Copy'}</span>
      </button>
    </div>
  );
};
