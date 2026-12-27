export function singletonOf<T>(load: () => Promise<T>, generation?: () => string): () => Promise<T> {
  let p: Promise<T> | null = null;
  let gen: string | undefined;
  return () => {
    const now = generation ? generation() : undefined;
    if (!p || now !== gen) {
      gen = now;
      const request = load().catch((e) => {
        if (p === request) p = null;
        throw e;
      });
      p = request;
    }
    return p;
  };
}
