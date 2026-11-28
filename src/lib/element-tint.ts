const ELEMENT_TINT: Record<string, number> = {
  Physical: 16,
  Fire: 30,
  Ice: 24,
  Thunder: 32,
  Wind: 20,
  Quantum: 46,
  Imaginary: 28,
};

export function elementTint(id: string | null | undefined): number {
  return (id && ELEMENT_TINT[id]) || 24;
}
