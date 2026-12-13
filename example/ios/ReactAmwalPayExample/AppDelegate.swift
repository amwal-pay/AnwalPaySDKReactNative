import UIKit

@main
class AppDelegate: UIResponder, UIApplicationDelegate, RCTBridgeDelegate {
  // Kept for code that still reads AppDelegate.window. The visible window is
  // owned by SceneDelegate: iOS 27 terminates apps built with the iOS 27 SDK
  // that do not adopt the UIScene lifecycle.
  var window: UIWindow?
  var bridge: RCTBridge?

  func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    bridge = RCTBridge(delegate: self, launchOptions: launchOptions)
    return true
  }

  func application(
    _ application: UIApplication,
    configurationForConnecting connectingSceneSession: UISceneSession,
    options: UIScene.ConnectionOptions
  ) -> UISceneConfiguration {
    let configuration = UISceneConfiguration(name: "Default Configuration", sessionRole: connectingSceneSession.role)
    configuration.delegateClass = SceneDelegate.self
    return configuration
  }

  func sourceURL(for bridge: RCTBridge) -> URL? {
#if DEBUG
    return RCTBundleURLProvider.sharedSettings().jsBundleURL(forBundleRoot: "index")
#else
    return Bundle.main.url(forResource: "main", withExtension: "jsbundle")
#endif
  }
}

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
  var window: UIWindow?

  func scene(
    _ scene: UIScene,
    willConnectTo session: UISceneSession,
    options connectionOptions: UIScene.ConnectionOptions
  ) {
    guard let windowScene = scene as? UIWindowScene,
          let appDelegate = UIApplication.shared.delegate as? AppDelegate,
          let bridge = appDelegate.bridge
    else { return }

    let rootView = RCTRootView(
      bridge: bridge,
      moduleName: "ReactAmwalPayExample",
      initialProperties: nil
    )
    let rootViewController = UIViewController()
    rootViewController.view = rootView

    let window = UIWindow(windowScene: windowScene)
    window.rootViewController = rootViewController
    window.makeKeyAndVisible()
    self.window = window
    appDelegate.window = window
  }
}
