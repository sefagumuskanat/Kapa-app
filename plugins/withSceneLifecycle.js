const { withAppDelegate, withInfoPlist } = require('@expo/config-plugins');

const MARKER = '// kapametre: pencere sahnede (UIScene) kurulur';

/**
 * iOS'ta pencereyi "sahne" (UIScene) yaşam döngüsüyle açar.
 *
 * Güncel iOS SDK'sıyla derlenen bir uygulama sahne yaşam döngüsünü
 * benimsememişse açılır açılmaz sistem tarafından kapatılır (çökme kaydında
 * `UIApplicationEvaluateRuntimeIssueForNoSceneLifecycleAdoption`; iPhone'da
 * birebir bunu gördük). Expo'nun ürettiği AppDelegate pencereyi hâlâ
 * `didFinishLaunching` içinde kuruyor.
 *
 * Burada:
 *  1. Info.plist'e sahne bildirimi eklenir.
 *  2. Pencerenin kurulması AppDelegate'ten SceneDelegate'e taşınır.
 *  3. `appDelegate.window` yine doldurulur: expo-system-ui gibi modüller
 *     pencereye oradan ulaşıyor.
 */
const SCENE_DELEGATE = `

${MARKER}
class SceneDelegate: UIResponder, UIWindowSceneDelegate {
  var window: UIWindow?

  func scene(
    _ scene: UIScene,
    willConnectTo session: UISceneSession,
    options connectionOptions: UIScene.ConnectionOptions
  ) {
    guard
      let windowScene = scene as? UIWindowScene,
      let appDelegate = UIApplication.shared.delegate as? AppDelegate,
      let factory = appDelegate.reactNativeFactory
    else { return }

    let window = UIWindow(windowScene: windowScene)
    self.window = window
    appDelegate.window = window
    factory.startReactNative(
      withModuleName: "main",
      in: window,
      launchOptions: appDelegate.launchOptionsForScene)

    // Uygulama bir bağlantıyla soğuk açıldıysa bağlantı buraya gelir.
    self.scene(scene, openURLContexts: connectionOptions.urlContexts)
  }

  func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
    guard let appDelegate = UIApplication.shared.delegate as? AppDelegate else { return }
    for context in URLContexts {
      _ = appDelegate.application(UIApplication.shared, open: context.url, options: [:])
    }
  }
}
`;

const WINDOW_IN_APP_DELEGATE =
  /#if os\(iOS\) \|\| os\(tvOS\)\n\s*window = UIWindow\(frame: UIScreen\.main\.bounds\)\n\s*factory\.startReactNative\(\n\s*withModuleName: "main",\n\s*in: window,\n\s*launchOptions: launchOptions\)\n#endif\n/;

module.exports = function withSceneLifecycle(config) {
  config = withInfoPlist(config, (mod) => {
    mod.modResults.UIApplicationSceneManifest = {
      UIApplicationSupportsMultipleScenes: false,
      UISceneConfigurations: {
        UIWindowSceneSessionRoleApplication: [
          {
            UISceneConfigurationName: 'Default Configuration',
            UISceneDelegateClassName: '$(PRODUCT_MODULE_NAME).SceneDelegate',
          },
        ],
      },
    };
    return mod;
  });

  return withAppDelegate(config, (mod) => {
    let source = mod.modResults.contents;
    if (source.includes(MARKER)) return mod;
    if (mod.modResults.language !== 'swift' || !WINDOW_IN_APP_DELEGATE.test(source)) {
      // Sessizce geçmek, açılmayan bir uygulama demek; derlemeyi burada durdur.
      throw new Error(
        'withSceneLifecycle: AppDelegate beklenen biçimde değil (Expo şablonu değişmiş olabilir). ' +
          'plugins/withSceneLifecycle.js güncellenmeli.',
      );
    }
    source = source.replace(
      WINDOW_IN_APP_DELEGATE,
      "    // Pencere SceneDelegate'te kurulur (dosyanın sonu).\n    launchOptionsForScene = launchOptions\n",
    );
    source = source.replace(
      '  var window: UIWindow?\n',
      '  var window: UIWindow?\n  var launchOptionsForScene: [UIApplication.LaunchOptionsKey: Any]?\n',
    );
    mod.modResults.contents = source + SCENE_DELEGATE;
    return mod;
  });
};
