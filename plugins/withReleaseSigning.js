/**
 * Release imzası — prebuild'den sağ çıkan hâli.
 *
 * SORUN: Expo'nun android şablonu `release` yapısını da debug anahtarıyla
 * imzalar (`signingConfig signingConfigs.debug`). Elden kurup denemek için
 * sorun değil ama Play Store debug anahtarıyla imzalanmış paketi almaz.
 * `android/` klasörü prebuild ile her seferinde yeniden üretildiği (ve
 * .gitignore'da olduğu) için build.gradle'ı elle düzeltmek kalıcı değil —
 * bir sonraki prebuild silip atıyor. O yüzden bu config plugin var.
 *
 * NE YAPAR: build.gradle'a `release` adında bir signingConfig ekler ve
 * release yapısını ona bağlar. Anahtarın yeri ve parolaları Gradle
 * özelliklerinden okunur:
 *
 *   KAPAMETRE_UPLOAD_STORE_FILE      (keystore'un TAM yolu)
 *   KAPAMETRE_UPLOAD_STORE_PASSWORD
 *   KAPAMETRE_UPLOAD_KEY_ALIAS
 *   KAPAMETRE_UPLOAD_KEY_PASSWORD
 *
 * Bunlar ~/.gradle/gradle.properties içinde durur — depoda DEĞİL, ortam
 * değişkeninde DEĞİL. Dördü birden tanımlı değilse hiçbir şey değişmez,
 * release yine debug anahtarıyla imzalanır; yani anahtarı olmayan bir
 * makinede (CI, başka bir geliştirici) derleme kırılmaz.
 *
 * Anahtarın kendisi de asla depoya girmez: .gitignore `*.jks`, `*.p12`,
 * `*.key` kapsıyor.
 */
const { withAppBuildGradle } = require('@expo/config-plugins');

const SIGNING_CONFIG = `
        release {
            // KAPAMETRE: parolalar ~/.gradle/gradle.properties'ten gelir.
            if (project.hasProperty('KAPAMETRE_UPLOAD_STORE_FILE')) {
                storeFile file(KAPAMETRE_UPLOAD_STORE_FILE)
                storePassword KAPAMETRE_UPLOAD_STORE_PASSWORD
                keyAlias KAPAMETRE_UPLOAD_KEY_ALIAS
                keyPassword KAPAMETRE_UPLOAD_KEY_PASSWORD
            }
        }`;

const RELEASE_SELECTOR = `
            // KAPAMETRE: anahtar tanımlıysa gerçek imza, değilse debug.
            if (project.hasProperty('KAPAMETRE_UPLOAD_STORE_FILE')) {
                signingConfig signingConfigs.release
            } else {
                signingConfig signingConfigs.debug
            }`;

function patch(contents) {
  if (contents.includes('KAPAMETRE_UPLOAD_STORE_FILE')) return contents;

  let next = contents;

  // 1) signingConfigs bloğuna release'i ekle (debug bloğunun hemen ardına).
  const debugBlock = next.match(/signingConfigs\s*\{[\s\S]*?\n(\s*)debug\s*\{[\s\S]*?\n\1\}/);
  if (!debugBlock) {
    throw new Error(
      'withReleaseSigning: build.gradle içinde signingConfigs.debug bulunamadı. ' +
        'Expo şablonu değişmiş olabilir — eklenti güncellenmeli.',
    );
  }
  next = next.replace(debugBlock[0], `${debugBlock[0]}${SIGNING_CONFIG}`);

  // 2) release yapısındaki `signingConfig signingConfigs.debug` satırını değiştir.
  const releaseLine = /(\n\s*)signingConfig signingConfigs\.debug(?![\s\S]*signingConfig signingConfigs\.debug)/;
  if (!releaseLine.test(next)) {
    throw new Error(
      'withReleaseSigning: release yapısında signingConfigs.debug satırı bulunamadı.',
    );
  }
  next = next.replace(releaseLine, RELEASE_SELECTOR);

  return next;
}

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    if (cfg.modResults.language !== 'groovy') {
      throw new Error('withReleaseSigning: yalnızca groovy build.gradle destekleniyor.');
    }
    cfg.modResults.contents = patch(cfg.modResults.contents);
    return cfg;
  });
};

// Test edilebilsin diye: saf dönüşüm ayrıca dışa veriliyor.
module.exports.patch = patch;
