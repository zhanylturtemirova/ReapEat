/** Image `source` for a photo uri: a bare absolute path gets file:// and is percent-encoded. */
export function photoSource(uri: string): { uri: string } {
  return { uri: uri.startsWith('/') ? `file://${encodeURI(uri)}` : uri };
}
