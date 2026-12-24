type Props = {
  text: string;
  error?: Error | null;
  onRetry?: () => void;
};

export const Problem = ({ text, error, onRetry }: Props) => (
  <div className='problem' role='alert'>
    <p>{error ? `${text} ${error.message}` : text}</p>
    {onRetry && (
      <button type='button' className='button line' onClick={onRetry}>
        Try again
      </button>
    )}
  </div>
);
