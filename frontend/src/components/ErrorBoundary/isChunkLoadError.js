// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C

// A lazy page (React.lazy) whose file could not be downloaded: the user is
// offline, or a new version was deployed and the old file name is gone.
// Reloading the page fixes the second case, so the fallback offers that.
export function isChunkLoadError(error) {
  return /dynamically imported module|Importing a module script failed|Loading chunk|error loading dynamically/i.test(
    String(error?.message ?? ''),
  )
}
