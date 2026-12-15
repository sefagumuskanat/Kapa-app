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
 * Burada o bağımlılığı, modeli APK'nın içinde taşıyan eşiyle değiştiriyoruz.
 * Sınıf adları aynı olduğu için modülün koduna dokunmak gerekmiyor.
 * Karşılığı: uygulama birkaç MB büyür. Kazancı: görsel okuma kurulur kurulmaz,
 * internetsiz de çalışır ve "görsel telefondan çıkmıyor" sözü tam tutulur.
 */
module.exports = function withMlKitOcr(config) {
  return withAppBuildGradle(config, (mod) => {
    if (mod.modResults.contents.includes(MARKER)) return mod;
    mod.modResults.contents += `

${MARKER}
configurations.all {
    exclude group: 'com.google.android.gms', module: 'play-services-mlkit-text-recognition'
}
dependencies {
    implementation 'com.google.mlkit:text-recognition:16.0.1'
}
`;
    return mod;
  });
};
