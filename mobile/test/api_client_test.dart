import 'dart:convert';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:qarz_ai_mobile/data/repositories/auth_repository.dart';
import 'package:qarz_ai_mobile/data/services/api_client.dart';
import 'package:qarz_ai_mobile/data/services/secure_storage_service.dart';

class _InMemoryStorage extends SecureStorageService {
  String? _token;
  @override
  Future<String?> readToken() async => _token;
  @override
  Future<void> writeToken(String token) async => _token = token;
  @override
  Future<void> clearToken() async => _token = null;
}

void main() {
  group('ApiClient', () {
    test('injects Authorization Bearer header when token is provided', () async {
      String? capturedAuth;
      final client = MockClient((req) async {
        capturedAuth = req.headers['Authorization'];
        return http.Response(jsonEncode({'ok': true}), 200);
      });

      final api = ApiClient(
        baseUrl: 'https://qarz-ai.vercel.app',
        httpClient: client,
        tokenProvider: () async => 'tok_abc_123',
      );

      final res = await api.getJson('/api/auth/me');
      expect(res.ok, isTrue);
      expect(capturedAuth, 'Bearer tok_abc_123');
    });

    test('handles HTTP 500 with empty body safely without FormatException', () async {
      final client = MockClient((_) async => http.Response('', 500));
      final api = ApiClient(
        baseUrl: 'https://qarz-ai.vercel.app',
        httpClient: client,
      );

      final res = await api.postJson('/api/auth/verify-telegram-otp', {'code': '12345'});
      expect(res.ok, isFalse);
      expect(res.status, 500);
      expect(res.error, contains('500'));
    });

    test('triggers onUnauthorized callback on 401', () async {
      var unauthorizedCalls = 0;
      final client = MockClient(
        (_) async => http.Response(jsonEncode({'error': 'Unauthorized'}), 401),
      );
      final api = ApiClient(
        baseUrl: 'https://qarz-ai.vercel.app',
        httpClient: client,
        onUnauthorized: () async {
          unauthorizedCalls++;
        },
      );

      final res = await api.getJson('/api/debts');
      expect(res.ok, isFalse);
      expect(res.status, 401);
      expect(unauthorizedCalls, 1);
    });

    test('AuthRepository returns failure when post-OTP /api/auth/me fails', () async {
      final client = MockClient((req) async {
        if (req.url.path == '/api/auth/verify-telegram-otp') {
          return http.Response(
            jsonEncode({'ok': true, 'sessionToken': 'tok_123', 'redirectTo': '/app'}),
            200,
          );
        }
        return http.Response('', 500);
      });
      final storage = _InMemoryStorage();
      final api = ApiClient(
        baseUrl: 'https://qarz-ai.vercel.app',
        httpClient: client,
        tokenProvider: storage.readToken,
      );
      final auth = AuthRepository(api: api, storage: storage);
      final res = await auth.verifyTelegramOtp(code: '12345', linkToken: 'auth_1');
      expect(res.ok, isFalse);
      expect(auth.isAuthenticated, isFalse);
      expect(await storage.readToken(), isNull);
    });
  });
}
