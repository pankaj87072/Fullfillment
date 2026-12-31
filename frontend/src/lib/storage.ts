// src/lib/storage.ts — localStorage that never throws
export function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(`fulfillaudit:${key}`);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function save(key: string, value: unknown) {
  try {
    localStorage.setItem(`fulfillaudit:${key}`, JSON.stringify(value));
  } catch {
    /* storage blocked or full: the app still works for this session */
  }
}
