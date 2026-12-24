/** A number of bytes as a person reads it: "157 B", "12.4 KB", "1.4 MB". */
export function formatFileSize(bytes: number): string {
  if (bytes < KB) return `${bytes} B`;
  if (bytes < MB) return `${oneDecimal(bytes / KB)} KB`;
  return `${oneDecimal(bytes / MB)} MB`;
}

const KB = 1024;
const MB = 1024 * KB;

function oneDecimal(value: number): string {
  return String(Math.round(value * 10) / 10);
}

// BF-00-22: a read gives a file's size as a text of bytes ("1471213B"), not as a number.
const BYTES_AS_TEXT = /^(\d+)B$/;

/**
 * The size a read gives for a stored file, as a person reads it, or null when the read gives
 * none (an auction's file list has no sizes). A text in another form is shown as it comes.
 */
export function formatStoredSize(size: string | null | undefined): string | null {
  if (!size) return null;
  const bytes = BYTES_AS_TEXT.exec(size)?.[1];
  return bytes ? formatFileSize(Number(bytes)) : size;
}
