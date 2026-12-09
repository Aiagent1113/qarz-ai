import 'dart:convert';
import 'package:http/http.dart' as http;

class ApiResponse<T> {
  const ApiResponse._({
    required this.ok,
    required this.status,
    this.data,
    this.error = '',
  });

  factory ApiResponse.success(int status, T data) =>
      ApiResponse._(ok: true, status: status, data: data);

  factory ApiResponse.failure(int status, String error) =>
      ApiResponse._(ok: false, status: status, error: error);

  final bool ok;
  final int status;
  final T? data;
  final String error;
}

typedef TokenProvider = Future<String?> Function();
typedef UnauthorizedHandler = Future<void> Function();

class ApiClient {
  ApiClient({
    required this.baseUrl,
    http.Client? httpClient,
    this.tokenProvider,
    this.onUnauthorized,
  }) : _http = httpClient ?? http.Client();

  final String baseUrl;
  final http.Client _http;
  final TokenProvider? tokenProvider;
  final UnauthorizedHandler? onUnauthorized;

  Future<ApiResponse<Map<String, dynamic>>> getJson(String path) =>
      _request('GET', path);

  Future<ApiResponse<Map<String, dynamic>>> postJson(
    String path, [
    Map<String, dynamic>? body,
  ]) =>
      _request('POST', path, body: body);

  Future<ApiResponse<Map<String, dynamic>>> patchJson(
    String path,
    Map<String, dynamic> body,
  ) =>
      _request('PATCH', path, body: body);

  Future<ApiResponse<Map<String, dynamic>>> deleteJson(String path) =>
      _request('DELETE', path);

  Future<ApiResponse<Map<String, dynamic>>> _request(
    String method,
    String path, {
    Map<String, dynamic>? body,
  }) async {
    final uri = Uri.parse('${baseUrl.replaceAll(RegExp(r'/$'), '')}$path');
    final headers = <String, String>{
      'Accept': 'application/json',
      if (body != null) 'Content-Type': 'application/json',
    };

    final token = await tokenProvider?.call();
    if (token != null && token.isNotEmpty) {
      headers['Authorization'] = 'Bearer $token';
    }

    late http.Response res;
    const timeout = Duration(seconds: 15);
    try {
      switch (method) {
        case 'GET':
          res = await _http.get(uri, headers: headers).timeout(timeout);
          break;
        case 'POST':
          res = await _http
              .post(
                uri,
                headers: headers,
                body: body != null ? jsonEncode(body) : null,
              )
              .timeout(timeout);
          break;
        case 'PATCH':
          res = await _http
              .patch(
                uri,
                headers: headers,
                body: jsonEncode(body),
              )
              .timeout(timeout);
          break;
        case 'DELETE':
          res = await _http.delete(uri, headers: headers).timeout(timeout);
          break;
        default:
          return ApiResponse.failure(0, 'Unsupported HTTP method');
      }
    } catch (_) {
      return ApiResponse.failure(
        0,
        'Tarmoqqa ulanib bo\'lmadi. Internetni tekshiring.',
      );
    }

    Map<String, dynamic>? decoded;
    if (res.body.trim().isNotEmpty) {
      try {
        final raw = jsonDecode(res.body);
        if (raw is Map<String, dynamic>) {
          decoded = raw;
        }
      } catch (_) {
        decoded = null;
      }
    }

    if (res.statusCode == 401) {
      await onUnauthorized?.call();
    }

    if (res.statusCode < 200 || res.statusCode >= 300) {
      final serverMsg = decoded?['error']?.toString() ?? '';
      final fallback = res.statusCode == 401
          ? 'Sessiya tugagan. Qaytadan kiring.'
          : res.statusCode == 429
              ? 'So\'rovlar juda ko\'p. Biroz kuting.'
              : 'Server xatoligi (${res.statusCode}). Qaytadan urinib ko\'ring.';
      return ApiResponse.failure(
        res.statusCode,
        serverMsg.isNotEmpty ? serverMsg : fallback,
      );
    }

    return ApiResponse.success(res.statusCode, decoded ?? <String, dynamic>{});
  }
}
