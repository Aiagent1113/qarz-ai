import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:shared_preferences/shared_preferences.dart';

class SecureStorageService {
  SecureStorageService({
    FlutterSecureStorage? storage,
    Future<SharedPreferences> Function()? prefsProvider,
  })  : _storage = storage ??
            const FlutterSecureStorage(
              aOptions: AndroidOptions(resetOnError: true),
            ),
        _prefsProvider = prefsProvider ?? SharedPreferences.getInstance;

  static const _tokenKey = 'qarz_ai_session_token';
  static const _sessionJsonKey = 'qarz_ai_session_json';
  final FlutterSecureStorage _storage;
  final Future<SharedPreferences> Function() _prefsProvider;

  Future<String?> readToken() async {
    try {
      final secureToken = await _storage.read(key: _tokenKey);
      if (secureToken != null && secureToken.isNotEmpty) {
        return secureToken;
      }
    } catch (_) {
      // Fall back to SharedPreferences if Android Keystore fails after RAM/cache clear.
    }

    try {
      final prefs = await _prefsProvider();
      final fallbackToken = prefs.getString(_tokenKey);
      if (fallbackToken != null && fallbackToken.isNotEmpty) {
        // Best-effort re-sync back into secure storage.
        try {
          await _storage.write(key: _tokenKey, value: fallbackToken);
        } catch (_) {}
        return fallbackToken;
      }
    } catch (_) {}

    return null;
  }

  Future<void> writeToken(String token) async {
    try {
      await _storage.write(key: _tokenKey, value: token);
    } catch (_) {}
    try {
      final prefs = await _prefsProvider();
      await prefs.setString(_tokenKey, token);
    } catch (_) {}
  }

  Future<String?> readSessionJson() async {
    try {
      final secureJson = await _storage.read(key: _sessionJsonKey);
      if (secureJson != null && secureJson.isNotEmpty) {
        return secureJson;
      }
    } catch (_) {}

    try {
      final prefs = await _prefsProvider();
      final fallbackJson = prefs.getString(_sessionJsonKey);
      if (fallbackJson != null && fallbackJson.isNotEmpty) {
        return fallbackJson;
      }
    } catch (_) {}

    return null;
  }

  Future<void> writeSessionJson(String json) async {
    try {
      await _storage.write(key: _sessionJsonKey, value: json);
    } catch (_) {}
    try {
      final prefs = await _prefsProvider();
      await prefs.setString(_sessionJsonKey, json);
    } catch (_) {}
  }

  Future<void> clearToken() async {
    try {
      await _storage.delete(key: _tokenKey);
    } catch (_) {}
    try {
      await _storage.delete(key: _sessionJsonKey);
    } catch (_) {}
    try {
      final prefs = await _prefsProvider();
      await prefs.remove(_tokenKey);
      await prefs.remove(_sessionJsonKey);
    } catch (_) {}
  }
}
