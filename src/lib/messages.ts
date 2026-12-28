import messages from './messages.json';

const labels: Readonly<Record<string, string>> = messages;

export function labelText(key: string, values?: Record<string, unknown>): string {
  const text = Object.prototype.hasOwnProperty.call(labels, key) ? labels[key] : key;
  return values ? text.replace(/\{(\w+)\}/g, (_, name) => String(values[name] ?? '')) : text;
}

export function labelTextOr(key: string, fallback: string): string {
  return Object.prototype.hasOwnProperty.call(labels, key) ? labels[key] : fallback;
}
