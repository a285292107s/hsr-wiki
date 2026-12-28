export function singletonOf<T>(load: () => Promise<T>): () => Promise<T> {
  let p: Promise<T> | null = null;
  return () => {
    if (!p) {
      const request = load().catch((e) => {
        if (p === request) p = null;
        throw e;
      });
      p = request;
    }
    return p;
  };
}
