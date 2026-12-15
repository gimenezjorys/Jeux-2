/**
 * Code de sauvegarde à copier-coller : la sauvegarde (déjà protégée par sa somme FNV) et le lancer du jour,
 * en base64url. Sert à changer d'appareil et de secours quand le navigateur ne garde rien.
 */
import { decodeSave } from './save';

const PREFIX = 'BG1.';

function toB64url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromB64url(code: string): string {
  const b64 = code.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

export function exportCode(save: string, daily: string | null): string {
  return PREFIX + toB64url(JSON.stringify({ s: save, j: daily }));
}

export interface ImportedCode {
  save: string;
  daily: string | null;
}

/** Code lu, ou null s'il est illisible, abîmé ou d'une version trop récente. Ne lève jamais. */
export function importCode(raw: string): ImportedCode | null {
  try {
    const code = raw.replace(/\s+/g, '');
    if (!code.startsWith(PREFIX)) return null;
    const o: unknown = JSON.parse(fromB64url(code.slice(PREFIX.length)));
    if (typeof o !== 'object' || o === null) return null;
    const { s, j } = o as { s?: unknown; j?: unknown };
    if (typeof s !== 'string') return null;
    const d = decodeSave(s);
    if (d.run === null || d.status === 'tooNew') return null;
    return { save: s, daily: typeof j === 'string' ? j : null };
  } catch {
    return null;
  }
}
