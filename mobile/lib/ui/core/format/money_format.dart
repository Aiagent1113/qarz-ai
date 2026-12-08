class MoneyFormat {
  static String format(int amountMinor, String currency) {
    if (currency.toUpperCase() == 'USD') {
      final negative = amountMinor < 0;
      final absMinor = amountMinor.abs();
      final dollars = absMinor ~/ 100;
      final cents = absMinor % 100;
      final dStr = _withSpaces(dollars);
      final sign = negative ? '-' : '';
      if (cents == 0) {
        return '$sign\$$dStr';
      }
      return '$sign\$$dStr.${cents.toString().padLeft(2, '0')}';
    }
    final negative = amountMinor < 0;
    final formatted = _withSpaces(amountMinor.abs());
    return '${negative ? '-' : ''}$formatted so\'m';
  }

  static int? parseToMinor(String rawInput, String currency) {
    final cleaned = rawInput.replaceAll(RegExp(r'\s+'), '').replaceAll(',', '.').trim();
    if (cleaned.isEmpty) return null;
    final val = double.tryParse(cleaned);
    if (val == null || val.isNaN || val.isInfinite || val <= 0) return null;
    if (currency.toUpperCase() == 'USD') {
      return (val * 100).round();
    }
    return val.round();
  }

  static String _withSpaces(int number) {
    final s = number.toString();
    final buf = StringBuffer();
    for (var i = 0; i < s.length; i++) {
      if (i > 0 && (s.length - i) % 3 == 0) {
        buf.write(' ');
      }
      buf.write(s[i]);
    }
    return buf.toString();
  }
}
