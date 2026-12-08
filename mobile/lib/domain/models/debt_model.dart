class DebtEntryModel {
  const DebtEntryModel({
    required this.id,
    required this.customerId,
    required this.customerName,
    required this.amountMinor,
    required this.paidMinor,
    required this.remainingMinor,
    required this.currency,
    required this.status,
    required this.confirmationStatus,
    this.dueDate,
    this.itemsNote,
    this.disputeReason,
    this.dueKind = 'active',
    this.daysDiff = 0,
    this.isStale5Min = false,
  });

  factory DebtEntryModel.fromShopJson(Map<String, dynamic> json) {
    final customer = (json['customer'] as Map<String, dynamic>?) ?? const {};
    final dueInfo = (json['dueInfo'] as Map<String, dynamic>?) ?? const {};
    return DebtEntryModel(
      id: json['id']?.toString() ?? '',
      customerId: customer['id']?.toString() ?? '',
      customerName: customer['name']?.toString() ?? 'Mijoz',
      amountMinor: (json['amountMinor'] as num?)?.toInt() ?? 0,
      paidMinor: (json['paidMinor'] as num?)?.toInt() ?? 0,
      remainingMinor: (json['remainingMinor'] as num?)?.toInt() ?? 0,
      currency: json['currency']?.toString() ?? 'UZS',
      status: json['status']?.toString() ?? 'active',
      confirmationStatus: json['confirmationStatus']?.toString() ?? 'not_required',
      dueDate: json['dueDate']?.toString(),
      itemsNote: json['itemsNote']?.toString(),
      disputeReason: json['disputeReason']?.toString(),
      dueKind: dueInfo['kind']?.toString() ?? 'active',
      daysDiff: (dueInfo['daysDiff'] as num?)?.toInt() ?? 0,
      isStale5Min: json['isStale5Min'] == true,
    );
  }

  factory DebtEntryModel.fromCustomerJson(Map<String, dynamic> json) {
    final shop = (json['shop'] as Map<String, dynamic>?) ?? const {};
    return DebtEntryModel(
      id: json['id']?.toString() ?? '',
      customerId: '',
      customerName: shop['name']?.toString() ?? 'Do\'kon',
      amountMinor: (json['amountMinor'] as num?)?.toInt() ?? 0,
      paidMinor: (json['paidMinor'] as num?)?.toInt() ?? 0,
      remainingMinor: (json['remainingMinor'] as num?)?.toInt() ?? 0,
      currency: json['currency']?.toString() ?? 'UZS',
      status: json['status']?.toString() ?? 'active',
      confirmationStatus: json['confirmationStatus']?.toString() ?? 'pending',
      dueDate: json['dueDate']?.toString(),
      itemsNote: json['itemsNote']?.toString(),
      disputeReason: json['disputeReason']?.toString(),
    );
  }

  final String id;
  final String customerId;
  final String customerName;
  final int amountMinor;
  final int paidMinor;
  final int remainingMinor;
  final String currency;
  final String status;
  final String confirmationStatus;
  final String? dueDate;
  final String? itemsNote;
  final String? disputeReason;
  final String dueKind;
  final int daysDiff;
  final bool isStale5Min;
}

class ShopDebtsPayload {
  const ShopDebtsPayload({
    required this.entries,
    required this.pendingEntries,
    required this.totalUzs,
    required this.totalUsd,
    required this.overdueCount,
  });

  final List<DebtEntryModel> entries;
  final List<DebtEntryModel> pendingEntries;
  final int totalUzs;
  final int totalUsd;
  final int overdueCount;
}

class MyDebtsPayload {
  const MyDebtsPayload({
    required this.pending,
    required this.disputed,
    required this.active,
    required this.paid,
    required this.totalUzs,
    required this.totalUsd,
  });

  final List<DebtEntryModel> pending;
  final List<DebtEntryModel> disputed;
  final List<DebtEntryModel> active;
  final List<DebtEntryModel> paid;
  final int totalUzs;
  final int totalUsd;
}
