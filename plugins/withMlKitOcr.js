const { withAppBuildGradle } = require('@expo/config-plugins');

const MARKER = '// kapametre: yazı okuma modeli uygulamanın içinde';

/**
 * Yazı okuma modelini uygulamanın İÇİNE koyar.
 *
 * expo-text-extractor, ML Kit'in modelini Google Play Hizmetleri'nden
 * indiren sürümüyle gelir. O sürümde model telefonda yoksa ilk deneme
 * "modül indiriliyor" hatasıyla boşa gider; internet ya da Play Hizmetleri
 * yoksa hiç gelmez (emülatörde birebir bunu gördük).
 *
 * Burada modeli APK'nın içinde taşıyan paketi de ekliyoruz. İkisi birlikte
 * durur: modülün kullandığı sınıflar eski pakette kalır (onu çıkarırsan
 * uygulama "sınıf bulunamadı" diye düşer — denedik), model ise içeriden gelir.
 * Karşılığı: uygulama birkaç MB büyür. Kazancı: görsel okuma kurulur kurulmaz,
 * internetsiz de çalışır ve "görsel telefondan çıkmıyor" sözü tam tutulur.
 */
module.exports = function withMlKitOcr(config) {
  return withAppBuildGradle(config, (mod) => {
    if (mod.modResults.contents.includes(MARKER)) return mod;
    mod.modResults.contents += `

${MARKER}
dependencies {
    implementation 'com.google.mlkit:text-recognition:16.0.1'
}
`;
    return mod;
  });
};
