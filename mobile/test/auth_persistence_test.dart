import 'dart:convert';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:qarz_ai_mobile/data/repositories/auth_repository.dart';
import 'package:qarz_ai_mobile/data/services/api_client.dart';
import 'package:qarz_ai_mobile/data/services/secure_storage_service.dart';
import 'package:shared_preferences/shared_preferences.dart';

class _FailingSecureStorage extends FlutterSecureStorage {
  const _FailingSecureStorage();

  @override
  Future<String?> read({
    required String key,
    AppleOptions? iOptions,
    AndroidOptions? aOptions,
    LinuxOptions? lOptions,
    WebOptions? webOptions,
    AppleOptions? mOptions,
    WindowsOptions? wOptions,
  }) async {
    throw Exception('KeyStore unavailable after RAM/cache clear');
  }

  @override
  Future<void> write({
    required String key,
    required String? value,
    AppleOptions? iOptions,
    AndroidOptions? aOptions,
    LinuxOptions? lOptions,
    WebOptions? webOptions,
    AppleOptions? mOptions,
    WindowsOptions? wOptions,
  }) async {
    throw Exception('KeyStore unavailable');
  }

  @override
  Future<void> delete({
    required String key,
    AppleOptions? iOptions,
    AndroidOptions? aOptions,
    LinuxOptions? lOptions,
    WebOptions? webOptions,
    AppleOptions? mOptions,
    WindowsOptions? wOptions,
  }) async {}
}

class _MemorySessionStorage extends SecureStorageService {
  _MemorySessionStorage({this.token, this.sessionJson});

  String? token;
  String? sessionJson;

  @override
  Future<String?> readToken() async => token;

  @override
  Future<void> writeToken(String value) async => token = value;

  @override
  Future<String?> readSessionJson() async => sessionJson;

  @override
  Future<void> writeSessionJson(String json) async => sessionJson = json;

  @override
  Future<void> clearToken() async {
    token = null;
    sessionJson = null;
  }
}

Map<String, dynamic> _sampleMePayload() => {
      'authenticated': true,
      'user': {
        'id': 'u_1',
        'phone': '+998901234567',
        'fullName': 'Ali Valiyev',
        'language': 'uz',
        'telegramConnected': true,
        'telegramNotificationsEnabled': true,
      },
      'shop': {
        'id': 's_1',
        'name': 'Baraka Do\'koni',
        'isDemo': false,
      },
      'shops': [
        {
          'id': 's_1',
          'name': 'Baraka Do\'koni',
          'role': 'owner',
          'isDemo': false,
        }
      ],
      'role': 'owner',
      'unreadNotificationsCount': 0,
    };

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('Session persistence across app restarts and cache clears', () {
    test('SecureStorageService falls back to SharedPreferences if KeyStore throws', () async {
      SharedPreferences.setMockInitialValues({});
      final storage = SecureStorageService(
        storage: const _FailingSecureStorage(),
      );

      await storage.writeToken('persisted_tok_123');
      await storage.writeSessionJson(jsonEncode(_sampleMePayload()));

      expect(await storage.readToken(), 'persisted_tok_123');
      expect(await storage.readSessionJson(), isNotNull);

      await storage.clearToken();
      expect(await storage.readToken(), isNull);
      expect(await storage.readSessionJson(), isNull);
    });

    test('AuthRepository.bootstrap keeps user logged in from cached session when offline', () async {
      final storage = _MemorySessionStorage(
        token: 'valid_tok_123',
        sessionJson: jsonEncode(_sampleMePayload()),
      );
      final client = MockClient((_) async {
        throw http.ClientException('Network unreachable');
      });
      late final AuthRepository auth;
      final api = ApiClient(
        baseUrl: 'https://qarz-ai.vercel.app',
        httpClient: client,
        tokenProvider: storage.readToken,
        onUnauthorized: () => auth.clearLocalSession(),
      );
      auth = AuthRepository(api: api, storage: storage);

      await auth.bootstrap();

      expect(auth.isInitialized, isTrue);
      expect(auth.isAuthenticated, isTrue);
      expect(auth.session?.user.fullName, 'Ali Valiyev');
      expect(await storage.readToken(), 'valid_tok_123');
    });

    test('verifyTelegramOtp persists initial session even if follow-up /api/auth/me fails offline', () async {
      final storage = _MemorySessionStorage();
      var calls = 0;
      final client = MockClient((req) async {
        calls++;
        if (req.url.path == '/api/auth/verify-telegram-otp') {
          return http.Response(
            jsonEncode({
              'ok': true,
              'sessionToken': 'fresh_tok_999',
              'user': {
                'id': 'u_9',
                'phone': '+998901112233',
                'fullName': 'Dilshod',
                'language': 'uz',
              },
              'shop': {'id': 's_9', 'name': 'Omad Savdo'},
              'role': 'owner',
              'redirectTo': '/app',
            }),
            200,
          );
        }
        throw http.ClientException('Transient network drop right after OTP');
      });
      late final AuthRepository auth;
      final api = ApiClient(
        baseUrl: 'https://qarz-ai.vercel.app',
        httpClient: client,
        tokenProvider: storage.readToken,
        onUnauthorized: () => auth.clearLocalSession(),
      );
      auth = AuthRepository(api: api, storage: storage);

      final res = await auth.verifyTelegramOtp(
        phone: '+998901112233',
        code: '12345',
      );

      expect(calls, greaterThanOrEqualTo(2));
      expect(res.ok, isTrue);
      expect(auth.isAuthenticated, isTrue);
      expect(auth.session?.user.fullName, 'Dilshod');
      expect(await storage.readToken(), 'fresh_tok_999');
      expect(await storage.readSessionJson(), isNotNull);
    });

    test('refreshSession stores rotated sliding sessionToken from /api/auth/me', () async {
      final storage = _MemorySessionStorage(
        token: 'old_tok_1',
        sessionJson: jsonEncode(_sampleMePayload()),
      );
      final client = MockClient((_) async {
        final payload = _sampleMePayload();
        payload['sessionToken'] = 'rotated_tok_2';
        return http.Response(jsonEncode(payload), 200);
      });
      late final AuthRepository auth;
      final api = ApiClient(
        baseUrl: 'https://qarz-ai.vercel.app',
        httpClient: client,
        tokenProvider: storage.readToken,
        onUnauthorized: () => auth.clearLocalSession(),
      );
      auth = AuthRepository(api: api, storage: storage);

      await auth.bootstrap();

      expect(auth.isAuthenticated, isTrue);
      expect(await storage.readToken(), 'rotated_tok_2');
    });

    test('bootstrap keeps hasPendingRestore true instead of logging out when token exists, cache empty, and offline', () async {
      final storage = _MemorySessionStorage(
        token: 'valid_tok_no_cache',
        sessionJson: null,
      );
      final client = MockClient((_) async {
        throw http.ClientException('Offline after phone reboot');
      });
      late final AuthRepository auth;
      final api = ApiClient(
        baseUrl: 'https://qarz-ai.vercel.app',
        httpClient: client,
        tokenProvider: storage.readToken,
        onUnauthorized: () => auth.clearLocalSession(),
      );
      auth = AuthRepository(api: api, storage: storage);

      await auth.bootstrap();

      expect(auth.isInitialized, isTrue);
      expect(auth.isAuthenticated, isFalse);
      expect(auth.hasPendingRestore, isTrue);
      expect(await storage.readToken(), 'valid_tok_no_cache');
    });

    test('AuthRepository.bootstrap clears session when server returns 401', () async {
      final storage = _MemorySessionStorage(
        token: 'expired_tok_123',
        sessionJson: jsonEncode(_sampleMePayload()),
      );
      final client = MockClient(
        (_) async => http.Response(jsonEncode({'error': 'Unauthorized'}), 401),
      );
      late final AuthRepository auth;
      final api = ApiClient(
        baseUrl: 'https://qarz-ai.vercel.app',
        httpClient: client,
        tokenProvider: storage.readToken,
        onUnauthorized: () => auth.clearLocalSession(),
      );
      auth = AuthRepository(api: api, storage: storage);

      await auth.bootstrap();

      expect(auth.isInitialized, isTrue);
      expect(auth.isAuthenticated, isFalse);
      expect(await storage.readToken(), isNull);
      expect(await storage.readSessionJson(), isNull);
    });
  });
}
