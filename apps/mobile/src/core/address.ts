/** Cleans a server address. Plain http is accepted only for a test server on the same private network. */
export function serverAddress(text: string): string | null {
  const m = /^(?:(https?):\/\/)?([a-z0-9.-]+)(?::(\d{1,5}))?\/?$/i.exec(text.trim());
  if (!m) return null;
  const host = m[2]!.toLowerCase();
  const home = host === 'localhost' || /^(127|10)\.\d+\.\d+\.\d+$|^192\.168\.\d+\.\d+$|^172\.(1[6-9]|2\d|3[01])\.\d+\.\d+$/.test(host);
  const scheme = m[1]?.toLowerCase() ?? (home ? 'http' : 'https');
  if (scheme === 'http' && !home) return null;
  return `${scheme}://${host}${m[3] ? `:${m[3]}` : ''}`;
}
