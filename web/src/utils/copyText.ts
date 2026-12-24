/** The window may only use the microphone, so `navigator.clipboard` fails. */
export const copyText = (text: string) => {
  const put = (event: ClipboardEvent) => {
    event.preventDefault();
    event.clipboardData?.setData('text/plain', text);
  };
  document.addEventListener('copy', put);
  document.execCommand('copy');
  document.removeEventListener('copy', put);
};
