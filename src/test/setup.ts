function createStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() { return data.size; },
    clear() { data.clear(); },
    getItem(key: string) { return data.get(String(key)) ?? null; },
    key(index: number) { return [...data.keys()][index] ?? null; },
    removeItem(key: string) { data.delete(String(key)); },
    setItem(key: string, value: string) { data.set(String(key), String(value)); },
  } as Storage;
}

function injectStorage(name: 'localStorage' | 'sessionStorage'): void {
  const storage = createStorage();
  const targets: object[] = [globalThis];
  const win = (globalThis as { window?: object }).window;
  if (win) targets.push(win);
  for (const target of targets) {
    Object.defineProperty(target, name, { value: storage, configurable: true });
  }
}

injectStorage('localStorage');
injectStorage('sessionStorage');
