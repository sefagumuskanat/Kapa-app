/**
 * Kullanıcının yazdığı sayıyı okur.
 *
 * Ekleme ekranının içinde duruyordu; buraya taşındı. Hem saf bir fonksiyon
 * olduğu için ekran dosyasında işi yoktu, hem de test edilebilmesi için
 * `react-native` çeken bir dosyadan çıkması gerekiyordu — oysa bu uygulamada
 * sessizce yanlış sayı üreten tek yer burasıydı.
 */

/**
 * Türkçe yazımı okur: nokta binlik, virgül ondalık ayıracıdır.
 *
 * Ama herkes öyle yazmıyor. Eskiden bütün noktalar silindiği için nokta ile
 * yazılan ondalıklar sessizce bozuluyordu: `0.5` → 5, `0.0015` → 15. Kripto
 * küsuratla yazıldığı için bu 10.000 katlık hatalar demekti ve kullanıcıya
 * hiçbir uyarı vermiyordu.
 *
 * Kural: virgül varsa Türkçe yazımdır. Yoksa noktadan önce yalnızca `0`
 * varsa ondalıktır (kimse binliği 0 diye yazmaz), ya da noktadan sonra 3
 * haneden farklı sayıda hane varsa ondalıktır (`12.5`). Geri kalanı
 * binliktir (`1.234`, `1.234.567`).
 *
 * `null`/`undefined` kabul eder: miktar alanının adı türe göre değiştiği
 * için çağıran taraf eksik bir anahtar okuyabiliyor. Eskiden burada
 * doğrudan `.replace()` çağrılıyordu ve o durumda hata fırlatıyordu —
 * "Ekle gitsin" düğmesinin hiç tepki vermemesinin sebebi buydu.
 */
export function parseNumber(input: string | null | undefined): number | null {
  if (input == null) return null;
  const cleaned = input.replace(/\s/g, '');
  if (!cleaned) return null;

  let normalized: string;
  if (cleaned.includes(',')) {
    normalized = cleaned.replace(/\./g, '').replace(',', '.');
  } else {
    const parts = cleaned.split('.');
    const decimalDot =
      parts.length === 2 && (parts[0] === '0' || parts[0] === '' || parts[1].length !== 3);
    normalized = decimalDot ? cleaned : cleaned.replace(/\./g, '');
  }

  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}

/**
 * Formdaki miktarı okur.
 *
 * Miktar alanının adı türe göre değişiyor: takıda `gram`, sikkede `adet`,
 * döviz ve kriptoda `miktar`. Bir zamanlar burada yalnızca ilk ikisi
 * okunuyordu, yani BÜTÜN kripto ve dövizler hiç eklenemiyordu. Sıra
 * korunuyor (adet → gram → miktar): hem gram hem adet tanımlayan türlerde
 * (külçe, takı) adet önceliklidir.
 *
 * Ev/arsa gibi miktarı olmayan türlerde `null` döner; çağıran taraf 1'e
 * düşürür (bir ev bir tanedir).
 */
export function parseQuantity(attributes: Record<string, string>): number | null {
  return parseNumber(attributes.adet ?? attributes.gram ?? attributes.miktar);
}
