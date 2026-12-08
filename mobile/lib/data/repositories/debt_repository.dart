import '../../domain/models/debt_model.dart';
import '../services/api_client.dart';

class DebtRepository {
  DebtRepository({required this.api});

  final ApiClient api;

  Future<ApiResponse<ShopDebtsPayload>> fetchShopDebts({
    String filter = 'all',
    String query = '',
  }) async {
    final qParam = Uri.encodeQueryComponent(query);
    final res = await api.getJson(
      '/api/debts?direction=receivable&filter=$filter&q=$qParam',
    );
    if (!res.ok || res.data == null) {
      return ApiResponse.failure(res.status, res.error);
    }
    final data = res.data!;
    final summary = (data['summary'] as Map<String, dynamic>?) ?? const {};
    final entries = (data['entries'] as List<dynamic>? ?? const [])
        .whereType<Map<String, dynamic>>()
        .map(DebtEntryModel.fromShopJson)
        .toList();
    final pending = (data['pendingEntries'] as List<dynamic>? ?? const [])
        .whereType<Map<String, dynamic>>()
        .map(DebtEntryModel.fromShopJson)
        .toList();

    return ApiResponse.success(
      res.status,
      ShopDebtsPayload(
        entries: entries,
        pendingEntries: pending,
        totalUzs: (summary['totalUzs'] as num?)?.toInt() ?? 0,
        totalUsd: (summary['totalUsd'] as num?)?.toInt() ?? 0,
        overdueCount: (summary['overdueCount'] as num?)?.toInt() ?? 0,
      ),
    );
  }

  Future<ApiResponse<Map<String, dynamic>>> createDebt({
    required String customerName,
    String? phone,
    required int amountMinor,
    required String currency,
    required String dueDate,
    String? itemsNote,
    int installmentCount = 1,
    bool requireConfirmation = true,
  }) {
    return api.postJson('/api/debts', {
      'customerName': customerName,
      if (phone != null && phone.trim().isNotEmpty) 'phone': phone.trim(),
      'amountMinor': amountMinor,
      'currency': currency,
      'dueDate': dueDate,
      if (itemsNote != null && itemsNote.trim().isNotEmpty) 'itemsNote': itemsNote.trim(),
      'installmentCount': installmentCount,
      'direction': 'receivable',
      'requireConfirmation': requireConfirmation,
    });
  }

  Future<ApiResponse<Map<String, dynamic>>> recordPayment({
    required String debtId,
    required int amountMinor,
    String? note,
  }) {
    return api.postJson('/api/debts/$debtId/payments', {
      'amountMinor': amountMinor,
      if (note != null && note.trim().isNotEmpty) 'note': note.trim(),
    });
  }

  Future<ApiResponse<MyDebtsPayload>> fetchMyDebts() async {
    final res = await api.getJson('/api/my-debts');
    if (!res.ok || res.data == null) {
      return ApiResponse.failure(res.status, res.error);
    }
    final data = res.data!;
    final summary = (data['summary'] as Map<String, dynamic>?) ?? const {};
    List<DebtEntryModel> mapList(String key) =>
        (data[key] as List<dynamic>? ?? const [])
            .whereType<Map<String, dynamic>>()
            .map(DebtEntryModel.fromCustomerJson)
            .toList();

    return ApiResponse.success(
      res.status,
      MyDebtsPayload(
        pending: mapList('pending'),
        disputed: mapList('disputed'),
        active: mapList('active'),
        paid: mapList('paid'),
        totalUzs: (summary['totalUzs'] as num?)?.toInt() ?? 0,
        totalUsd: (summary['totalUsd'] as num?)?.toInt() ?? 0,
      ),
    );
  }

  Future<ApiResponse<Map<String, dynamic>>> confirmMyDebt(String id) =>
      api.postJson('/api/my-debts/$id/confirm');

  Future<ApiResponse<Map<String, dynamic>>> disputeMyDebt(
    String id,
    String reason,
  ) =>
      api.postJson('/api/my-debts/$id/dispute', {'reason': reason});

  Future<ApiResponse<String>> askAdvisor(String question, {String language = 'uz'}) async {
    final res = await api.postJson('/api/ai/advisor', {
      'question': question,
      'language': language,
    });
    if (!res.ok || res.data == null) {
      return ApiResponse.failure(res.status, res.error);
    }
    return ApiResponse.success(
      res.status,
      res.data!['answer']?.toString() ?? 'Javob topilmadi',
    );
  }
}
