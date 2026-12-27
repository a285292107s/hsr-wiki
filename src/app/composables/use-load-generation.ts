
import { getCurrentScope, onScopeDispose } from 'vue';

export interface LoadGeneration {
  begin(): number;
  invalidate(): void;
  isCurrent(gen: number): boolean;
}

export function useLoadGeneration(): LoadGeneration {
  let gen = 0;
  const invalidate = (): void => { gen++; };
  if (getCurrentScope()) onScopeDispose(invalidate);
  return {
    begin: () => ++gen,
    invalidate,
    isCurrent: (g) => g === gen,
  };
}
