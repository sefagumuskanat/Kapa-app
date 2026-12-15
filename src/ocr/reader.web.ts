/**
 * Tarayıcıda görselden yazı okuma yok (cihaz üstü okuyucu yalnızca telefonda).
 * Ekran bu durumda yalnızca "metni yapıştır" yolunu gösterir.
 */

export const ocrAvailable = false;

export type PickSource = 'library' | 'camera';

export type PickResult =
  | { kind: 'ok'; lines: string[] }
  | { kind: 'cancelled' }
  | { kind: 'denied' }
  | { kind: 'error'; message: string };

export async function pickAndRead(_source: PickSource): Promise<PickResult> {
  return { kind: 'error', message: 'Bu ortamda görsel okunamıyor.' };
}
