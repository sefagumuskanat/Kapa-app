const { AndroidConfig, withAndroidManifest } = require('@expo/config-plugins');

/**
 * Yazı okuma modelini uygulama KURULURKEN indirtir.
 *
 * ML Kit'in metin tanıma modeli Google Play Hizmetleri üzerinden gelir.
 * Bu satır olmazsa model ilk kullanımda iner ve kullanıcının ilk denemesi
 * "modül indiriliyor" hatasıyla boşa gider. Okuma yine cihazın üzerinde
 * yapılır; inen şey modeldir, giden bir veri yoktur.
 */
module.exports = function withMlKitOcr(config) {
  return withAndroidManifest(config, (mod) => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(mod.modResults);
    AndroidConfig.Manifest.addMetaDataItemToMainApplication(
      app,
      'com.google.mlkit.vision.DEPENDENCIES',
      'ocr',
    );
    return mod;
  });
};
