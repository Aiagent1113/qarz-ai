import 'dart:convert';
import 'package:flutter/foundation.dart';
import '../../domain/models/session_model.dart';
import '../services/api_client.dart';
import '../services/secure_storage_service.dart';

class TelegramInitResult {
  const TelegramInitResult({required this.linkToken, required this.botUrl});
  final String linkToken;
  final String botUrl;
}

class AuthRepository extends ChangeNotifier {
  AuthRepository({
    required this.api,
    required this.storage,
  });

  final ApiClient api;
  final SecureStorageService storage;

  MeSession? _session;
  MeSession? get session => _session;
  bool get isAuthenticated => _session?.authenticated == true;

  bool _initialized = false;
  bool get isInitialized => _initialized;

  Future<void> bootstrap() async {
    final token = await storage.readToken();
    if (token != null && token.isNotEmpty) {
      final cachedJson = await storage.readSessionJson();
      if (cachedJson != null && cachedJson.isNotEmpty) {
        try {
          final decoded = jsonDecode(cachedJson);
          if (decoded is Map<String, dynamic>) {
            final cachedSession = MeSession.fromJson(decoded);
            if (cachedSession.authenticated) {
              _session = cachedSession;
            }
          }
        } catch (_) {
          // Ignore corrupted cached JSON; network refresh below will recover.
        }
      }

      // If we already restored a valid cached session, mark initialized immediately
      // and refresh in background so cold starts never block or drop to /login offline.
      if (_session != null) {
        _initialized = true;
        notifyListeners();
        await refreshSession();
        return;
      }

      await refreshSession();
    }
    _initialized = true;
    notifyListeners();
  }

  Future<bool> refreshSession() async {
    final res = await api.getJson('/api/auth/me');
    if (res.ok && res.data != null && res.data!['authenticated'] == true) {
      _session = MeSession.fromJson(res.data!);
      await storage.writeSessionJson(jsonEncode(res.data!));
      notifyListeners();
      return true;
    }
    if (res.status == 401) {
      await clearLocalSession();
    }
    return false;
  }

  Future<ApiResponse<TelegramInitResult>> initTelegramAuth() async {
    final res = await api.postJson('/api/auth/telegram-init');
    if (!res.ok || res.data == null) {
      return ApiResponse.failure(res.status, res.error);
    }
    return ApiResponse.success(
      res.status,
      TelegramInitResult(
        linkToken: res.data!['linkToken']?.toString() ?? '',
        botUrl: res.data!['botUrl']?.toString() ?? '',
      ),
    );
  }

  Future<ApiResponse<String>> verifyTelegramOtp({
    String? phone,
    String? linkToken,
    required String code,
  }) async {
    final res = await api.postJson('/api/auth/verify-telegram-otp', {
      if (phone != null && phone.trim().isNotEmpty) 'phone': phone.trim(),
      if (linkToken != null && linkToken.isNotEmpty) 'linkToken': linkToken,
      'code': code.trim(),
    });
    if (!res.ok || res.data == null) {
      return ApiResponse.failure(res.status, res.error);
    }

    final token = res.data!['sessionToken']?.toString() ?? '';
    if (token.isNotEmpty) {
      await storage.writeToken(token);
      final loaded = await refreshSession();
      if (!loaded) {
        await clearLocalSession();
        return ApiResponse.failure(
          500,
          'Sessiyani yuklab bo‘lmadi. Qaytadan urinib ko‘ring.',
        );
      }
    }
    return ApiResponse.success(
      res.status,
      res.data!['redirectTo']?.toString() ?? '/app',
    );
  }

  Future<ApiResponse<void>> switchShop(String shopId) async {
    final res = await api.postJson('/api/shop/switch', {'shopId': shopId});
    if (!res.ok) return ApiResponse.failure(res.status, res.error);
    final newToken = res.data?['sessionToken']?.toString();
    if (newToken != null && newToken.isNotEmpty) {
      await storage.writeToken(newToken);
    }
    await refreshSession();
    return ApiResponse.success(res.status, null);
  }

  Future<ApiResponse<void>> toggleTelegramNotifications(bool enabled) async {
    final res = await api.postJson('/api/profile/telegram-toggle', {'enabled': enabled});
    if (!res.ok) return ApiResponse.failure(res.status, res.error);
    await refreshSession();
    return ApiResponse.success(res.status, null);
  }

  Future<void> logout() async {
    await api.postJson('/api/auth/logout');
    await clearLocalSession();
  }

  Future<void> clearLocalSession() async {
    await storage.clearToken();
    _session = null;
    notifyListeners();
  }
}
