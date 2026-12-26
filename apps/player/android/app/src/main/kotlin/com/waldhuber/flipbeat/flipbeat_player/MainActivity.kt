package com.waldhuber.flipbeat.flipbeat_player

import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterActivity() {
    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        val preferences = getSharedPreferences("flipbeat_player", MODE_PRIVATE)
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "flipbeat/player_settings")
            .setMethodCallHandler { call, result ->
                when (call.method) {
                    "getPreferredService" -> result.success(preferences.getString("preferredService", null))
                    "setPreferredService" -> {
                        val service = call.arguments as? String
                        if (service != "spotify" && service != "appleMusic") {
                            result.error("unknown_service", "Unsupported preference", null)
                        } else {
                            preferences.edit().putString("preferredService", service).apply()
                            result.success(null)
                        }
                    }
                    else -> result.notImplemented()
                }
            }
    }
}
