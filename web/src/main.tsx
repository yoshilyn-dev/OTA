import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import {
  focusManager,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';

import '@fontsource-variable/geist';
import '@fontsource-variable/geist-mono';

import './styles/base.css';
import './styles/controls.css';
import './styles/board.css';
import './styles/detail.css';
import './styles/talk.css';
import './styles/chat.css';
import './styles/stage.css';
import './styles/comms.css';
import './styles/setup.css';
import './styles/jobs.css';
import './styles/usage.css';
import './styles/jump.css';

import { Office } from '~/pages/Office/Office';

const root = document.getElementById('root');
if (!root) throw new Error('The page has no #root');

const client = new QueryClient({
  defaultOptions: {
    // Everything comes from this computer, so being offline changes nothing.
    queries: {
      retry: false,
      networkMode: 'always',
    },
    mutations: { networkMode: 'always' },
  },
});

// You can come back from the terminal, where a chat or a folder went on.
focusManager.setEventListener((onFocus) => {
  const handleFocus = () => onFocus();
  window.addEventListener('focus', handleFocus);
  return () => window.removeEventListener('focus', handleFocus);
});

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={client}>
      <Office />
    </QueryClientProvider>
  </StrictMode>
);
