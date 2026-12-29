// ESLint 9 flat config. Expo'nun hazır kuralları + bu projede gerçekten
// hata yakalayan birkaç ek kural. Amaç stil tartışması değil: kullanılmayan
// kod, yanlış hook kullanımı ve sessiz tip kaçakları.
const expoConfig = require('eslint-config-expo/flat');

module.exports = [
  ...expoConfig,
  {
    ignores: ['dist/**', 'dist-offline/**', 'android/**', 'ios/**', 'node_modules/**', '.expo/**'],
  },
  {
    rules: {
      'no-console': ['warn', { allow: ['warn', 'error'] }],
      eqeqeq: ['warn', 'smart'],

      /**
       * React Compiler kuralları. Bu proje derleyiciyi kullanmıyor; bu
       * kurallar burada React Native'in standart animasyon kalıbına takılıyor
       * (`useRef(new Animated.Value(0)).current`, `useMemo` içinde
       * `Date.now()`). Gerçek hata değiller, o yüzden hata değil uyarı:
       * derleyiciye geçersek açılacak liste olarak duruyorlar.
       */
      'react-hooks/refs': 'warn',
      'react-hooks/purity': 'warn',
      'react-hooks/immutability': 'warn',
      'react-hooks/set-state-in-effect': 'warn',
    },
  },
  {
    // Derleme betikleri terminale yazar; orada console doğru araç.
    files: ['scripts/**/*.mjs', 'scripts/**/*.js', 'scripts/**/*.cjs'],
    rules: { 'no-console': 'off' },
  },
  {
    // CommonJS betikleri Node'da çalışır; __dirname orada tanımlı.
    files: ['scripts/**/*.cjs'],
    languageOptions: { globals: { __dirname: 'readonly', __filename: 'readonly' } },
  },
];
