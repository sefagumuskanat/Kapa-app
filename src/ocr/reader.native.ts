import { extractTextFromImage, isSupported } from 'expo-text-extractor';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

import { nativeImagePath } from './path';

/**
 * Görseldeki yazıyı TELEFONDA okur.
 *
 * Android'de Google ML Kit, iOS'ta Apple Vision çalışır; ikisi de cihazın
 * üzerinde. Görsel hiçbir sunucuya gitmez, biz de saklamayız: seçilir,
 * yazısı okunur, geriye yalnızca metin kalır. "Fotoğraf tabanlı envanter
 * değil" kuralı bu yüzden bozulmuyor — fotoğraf tutmuyoruz, fişi okuyup
 * bırakıyoruz.
 */

export const ocrAvailable: boolean = isSupported;

export type PickSource = 'library' | 'camera';

export type PickResult =
  | { kind: 'ok'; lines: string[] }
  | { kind: 'cancelled' }
  | { kind: 'denied' }
  | { kind: 'error'; message: string };

export async function pickAndRead(source: PickSource): Promise<PickResult> {
  try {
    let picked: ImagePicker.ImagePickerResult;

    if (source === 'camera') {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) return { kind: 'denied' };
      picked = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 });
    } else {
      // Android'in kendi fotoğraf seçicisi açılır; galeri izni istemez.
      picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
    }

    if (picked.canceled || !picked.assets?.[0]?.uri) return { kind: 'cancelled' };

    const blocks = await extractTextFromImage(nativeImagePath(picked.assets[0].uri, Platform.OS));
    const lines = blocks
      .flatMap((block) => block.split(/\r?\n/))
      .map((line) => line.trim())
      .filter(Boolean);
    return { kind: 'ok', lines };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    // Kullanıcıya sade bir cümle gösteriyoruz; asıl sebep cihaz günlüğünde kalsın.
    console.warn('[akilli-ekleme] görsel okunamadı:', message);
    return { kind: 'error', message };
  }
}
