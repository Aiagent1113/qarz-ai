class ShopSummary {
  const ShopSummary({
    required this.id,
    required this.name,
    required this.role,
    required this.isDemo,
  });

  factory ShopSummary.fromJson(Map<String, dynamic> json) {
    return ShopSummary(
      id: json['id']?.toString() ?? '',
      name: json['name']?.toString() ?? '',
      role: json['role']?.toString() ?? 'seller',
      isDemo: json['isDemo'] == true,
    );
  }

  final String id;
  final String name;
  final String role;
  final bool isDemo;
}

class SessionUser {
  const SessionUser({
    required this.id,
    required this.phone,
    required this.fullName,
    required this.language,
    required this.telegramConnected,
    required this.telegramNotificationsEnabled,
  });

  factory SessionUser.fromJson(Map<String, dynamic> json) {
    return SessionUser(
      id: json['id']?.toString() ?? '',
      phone: json['phone']?.toString() ?? '',
      fullName: json['fullName']?.toString() ?? '',
      language: json['language']?.toString() ?? 'uz',
      telegramConnected: json['telegramConnected'] == true,
      telegramNotificationsEnabled: json['telegramNotificationsEnabled'] != false,
    );
  }

  final String id;
  final String phone;
  final String fullName;
  final String language;
  final bool telegramConnected;
  final bool telegramNotificationsEnabled;
}

class MeSession {
  const MeSession({
    required this.authenticated,
    required this.user,
    required this.shop,
    required this.shops,
    required this.role,
    required this.unreadNotificationsCount,
  });

  factory MeSession.fromJson(Map<String, dynamic> json) {
    final shopsJson = json['shops'] as List<dynamic>? ?? const [];
    final shopMap = json['shop'] as Map<String, dynamic>?;
    return MeSession(
      authenticated: json['authenticated'] == true,
      user: SessionUser.fromJson(
        (json['user'] as Map<String, dynamic>?) ?? const {},
      ),
      shop: shopMap == null
          ? null
          : ShopSummary(
              id: shopMap['id']?.toString() ?? '',
              name: shopMap['name']?.toString() ?? '',
              role: json['role']?.toString() ?? 'owner',
              isDemo: shopMap['isDemo'] == true,
            ),
      shops: shopsJson
          .whereType<Map<String, dynamic>>()
          .map(ShopSummary.fromJson)
          .toList(),
      role: json['role']?.toString() ?? 'customer',
      unreadNotificationsCount:
          (json['unreadNotificationsCount'] as num?)?.toInt() ?? 0,
    );
  }

  final bool authenticated;
  final SessionUser user;
  final ShopSummary? shop;
  final List<ShopSummary> shops;
  final String role;
  final int unreadNotificationsCount;
}
