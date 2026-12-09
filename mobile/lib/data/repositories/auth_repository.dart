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

  bool _hasStoredToken = false;
  bool get hasPendingRestore => !isAuthenticated && _hasStoredToken;

  bool _initialized = false;
  bool get isInitialized => _initialized;

  Future<void> bootstrap() async {
    final token = await storage.readToken();
    _hasStoredToken = token != null && token.isNotEmpty;
    if (_hasStoredToken) {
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
      final rotatedToken = res.data!['sessionToken']?.toString();
      if (rotatedToken != null && rotatedToken.isNotEmpty) {
        await storage.writeToken(rotatedToken);
        _hasStoredToken = true;
      }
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

    final data = res.data!;
    final token = data['sessionToken']?.toString() ?? '';
    if (token.isNotEmpty) {
      await storage.writeToken(token);
      _hasStoredToken = true;

      if (data['user'] is Map<String, dynamic>) {
        final shopMap = data['shop'] as Map<String, dynamic>?;
        final roleStr = data['role']?.toString() ?? 'customer';
        final initialPayload = <String, dynamic>{
          'authenticated': true,
          'user': {
            ...data['user'] as Map<String, dynamic>,
            'telegramConnected': true,
            'telegramNotificationsEnabled': true,
          },
          'shop': shopMap == null
              ? null
              : {
                  ...shopMap,
                  'isDemo': shopMap['isDemo'] == true,
                },
          'shops': shopMap == null
              ? const []
              : [
                  {
                    ...shopMap,
                    'role': roleStr,
                    'isDemo': shopMap['isDemo'] == true,
                  }
                ],
          'role': roleStr,
          'unreadNotificationsCount': 0,
        };
        _session = MeSession.fromJson(initialPayload);
        await storage.writeSessionJson(jsonEncode(initialPayload));
        notifyListeners();
        await refreshSession();
      } else {
        final loaded = await refreshSession();
        if (!loaded) {
          await clearLocalSession();
          return ApiResponse.failure(
            500,
            'Sessiyani yuklab bo‘lmadi. Qaytadan urinib ko‘ring.',
          );
        }
      }
    }
    return ApiResponse.success(
      res.status,
      data['redirectTo']?.toString() ?? '/app',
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
    _hasStoredToken = false;
    _session = null;
    notifyListeners();
  }
}
