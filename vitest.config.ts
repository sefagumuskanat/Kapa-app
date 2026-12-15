import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';

/**
 * Test koşucusu olarak Vitest, jest-expo değil.
 *
 * Test edilen her şey — değerleme, eskime eğrisi, enflasyon, biçimlendirme,
 * katalog — saf TypeScript; hiçbiri `react-native`'den bir şey çekmiyor.
 * React Native dönüştürücüsü kurmak bu dosyalar için gereksiz bir yük
 * olurdu. Bileşen (render) testi eklenirse jest-expo'ya geçmek gerekir.
 */
export default defineConfig({
  resolve: {
    alias: { '@': resolve(__dirname, 'src') },
  },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
