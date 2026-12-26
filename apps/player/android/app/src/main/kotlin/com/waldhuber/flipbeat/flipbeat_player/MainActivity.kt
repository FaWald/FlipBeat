package com.waldhuber.flipbeat.flipbeat_player

import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import android.provider.Settings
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
                    "openAppSettings" -> {
                        try {
                            val app = Uri.fromParts("package", packageName, null)
                            startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, app))
                            result.success(null)
                        } catch (_: ActivityNotFoundException) {
                            result.error("settings_unavailable", "No settings activity", null)
                        }
                    }
                    else -> result.notImplemented()
                }
            }
    }
}
