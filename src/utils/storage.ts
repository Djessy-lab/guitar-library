/**
 * Accès sûr au localStorage : en navigation privée, quota dépassé ou stockage
 * désactivé, les appels lèvent des exceptions. L'application doit continuer
 * de fonctionner (simplement sans persistance).
 */

const PREFIX = 'guitar-library:'

export function readJson<T>(key: string, fallback: T, validate?: (value: unknown) => value is T): T {
  try {
    const raw = window.localStorage.getItem(PREFIX + key)
    if (raw === null) return fallback
    const parsed: unknown = JSON.parse(raw)
    if (validate && !validate(parsed)) return fallback
    return parsed as T
  } catch {
    return fallback
  }
}

export function writeJson(key: string, value: unknown): boolean {
  try {
    window.localStorage.setItem(PREFIX + key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

/** Appelle `callback` quand un autre onglet modifie la clé. */
export function onExternalChange(key: string, callback: () => void): () => void {
  const handler = (e: StorageEvent) => {
    if (e.key === PREFIX + key) callback()
  }
  window.addEventListener('storage', handler)
  return () => window.removeEventListener('storage', handler)
}

export function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}
