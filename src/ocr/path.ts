/**
 * Seçicinin verdiği adresi okuyucunun anladığı biçime çevirir.
 *
 * Seçici "file:///data/…/x.png" verir. Android'deki okuyucu bunu düz dosya
 * yolu sanıp "dosya yok" der (emülatörde birebir bunu gördük); o yüzden
 * Android'de "file://" önekini atıp yolu çözüyoruz. iOS adresi olduğu gibi ister.
 */
export function nativeImagePath(uri: string, os: string): string {
  if (os !== 'android' || !uri.startsWith('file://')) return uri;
  const path = uri.slice('file://'.length);
  try {
    return decodeURIComponent(path);
  } catch {
    return path;
  }
}
