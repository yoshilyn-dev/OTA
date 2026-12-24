import { FileChange } from './components/FileChange/FileChange';

import { Problem } from '~/components/Problem/Problem';
import { useTicketChangesQuery } from '~/hooks/queries/boardQueries';
import { countOpenFiles } from '~/utils/countOpenFiles';

type Props = { project: string; ticket: number; onBack: () => void };

export const Changes = ({ project, ticket, onBack }: Props) => {
  const { data: files, ...query } = useTicketChangesQuery(project, ticket);
  const open = countOpenFiles(files?.map(({ patch }) => patch) ?? []);

  return (
    <section className='changes' aria-label='Changes'>
      <header className='chat-head'>
        <h2>Changes</h2>
        <button type='button' className='button line' onClick={onBack}>
          Back to comms
        </button>
        <p>
          {`Ticket ${ticket}`}
          {files &&
            `, ${files.length === 1 ? '1 file' : `${files.length} files`}`}
        </p>
      </header>
      {query.isPending && <p className='note'>Looking at the files.</p>}
      {query.isError && (
        <Problem
          text='The changes could not be read.'
          error={query.error}
          onRetry={query.refetch}
        />
      )}
      {files?.length === 0 && <p className='note'>Nothing changed yet.</p>}
      <ul>
        {files?.map((file, index) => (
          <FileChange key={file.path} file={file} isOpen={index < open} />
        ))}
      </ul>
    </section>
  );
};
