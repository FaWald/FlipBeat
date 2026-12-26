import Flutter
import UIKit

@main
@objc class AppDelegate: FlutterAppDelegate, FlutterImplicitEngineDelegate {
  override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?
  ) -> Bool {
    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }

  func didInitializeImplicitFlutterEngine(_ engineBridge: FlutterImplicitEngineBridge) {
    GeneratedPluginRegistrant.register(with: engineBridge.pluginRegistry)
    let settings = FlutterMethodChannel(
      name: "flipbeat/player_settings",
      binaryMessenger: engineBridge.applicationRegistrar.messenger()
    )
    settings.setMethodCallHandler { call, result in
      let preferences = UserDefaults.standard
      switch call.method {
      case "getPreferredService":
        result(preferences.string(forKey: "preferredService"))
      case "setPreferredService":
        guard let service = call.arguments as? String,
              service == "spotify" || service == "appleMusic" else {
          result(FlutterError(code: "unknown_service", message: "Unsupported preference", details: nil))
          return
        }
        preferences.set(service, forKey: "preferredService")
        result(nil)
      case "openAppSettings":
        guard let url = URL(string: UIApplication.openSettingsURLString) else {
          result(FlutterError(code: "settings_unavailable", message: nil, details: nil))
          return
        }
        UIApplication.shared.open(url) { opened in
          if opened {
            result(nil)
          } else {
            result(FlutterError(code: "settings_unavailable", message: nil, details: nil))
          }
        }
      default:
        result(FlutterMethodNotImplemented)
      }
    }
  }
}
