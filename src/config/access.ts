import { sha256Hex } from '@/utils/sha256';

/**
 * Erişim kodu.
 *
 * Google Play incelemecileri abonelik satın alamıyor, deneme süresi de
 * kullanamıyor; ama premium dahil her şeyi görebilmeleri şart. Onlara (ve
 * gerekirse destek verdiğimiz kullanıcılara) elden verilen kod premium'u bu
 * telefonda açar.
 *
 * Kodun kendisi BURADA YOK ve depoya girmez (depo herkese açık). Burada
 * yalnızca tuzlanmış SHA-256 özeti duruyor; kod rastgele 16 karakter olduğu
 * için özetten geri bulunamaz. Yeni kod üretmek için: rastgele kodu
 * `accessCodeDigest` ile özetle, özeti aşağıya ekle.
 */
const SALT = 'kapametre:erisim:v1:';

const ACCESS_CODE_DIGESTS: readonly string[] = [
  'cb8206ab9997237f5f30e76fb22ba4eb7143e9145700ca4f267729533b3a00df',
];

/** Yazım farklarını siler: boşluk, tire, küçük harf. "kapa-ab12" = "KAPAAB12". */
export function normalizeAccessCode(input: string): string {
  // Türkçe klavyede "i" büyütülünce "İ" olur; önce ASCII'ye indiriyoruz.
  return input
    .replace(/[ıİ]/g, 'I')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

export function accessCodeDigest(input: string): string {
  return sha256Hex(SALT + normalizeAccessCode(input));
}

export function isValidAccessCode(
  input: string,
  digests: readonly string[] = ACCESS_CODE_DIGESTS,
): boolean {
  const normalized = normalizeAccessCode(input);
  // Kısa girişleri özetlemeye bile gerek yok; gerçek kod 20 karakter.
  if (normalized.length < 12) return false;
  return digests.includes(accessCodeDigest(normalized));
}
