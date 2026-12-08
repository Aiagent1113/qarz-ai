class MoneyFormat {
  static String format(int amountMinor, String currency) {
    if (currency.toUpperCase() == 'USD') {
      final negative = amountMinor < 0;
      final absMinor = amountMinor.abs();
      final dollars = absMinor ~/ 100;
      final cents = absMinor % 100;
      final dStr = _withSeparator(dollars, ',');
      final sign = negative ? '-' : '';
      if (cents == 0) {
        return '$sign\$$dStr';
      }
      return '$sign\$$dStr.${cents.toString().padLeft(2, '0')}';
    }
    final negative = amountMinor < 0;
    final formatted = _withSeparator(amountMinor.abs(), ' ');
    return '${negative ? '-' : ''}$formatted so\'m';
  }

  static int? parseToMinor(String rawInput, String currency) {
    var s = rawInput.replaceAll(RegExp(r'\s+'), '').trim();
    if (s.isEmpty || s.startsWith('-')) return null;

    final isUsd = currency.toUpperCase() == 'USD';

    // Handle comma-separated thousands (e.g. "500,000") vs decimal comma ("10,25").
    if (s.contains(',') && !s.contains('.')) {
      if (RegExp(r'^\d{1,3}(,\d{3})+$').hasMatch(s)) {
        s = s.replaceAll(',', '');
      } else {
        s = s.replaceAll(',', '.');
      }
    } else if (s.contains(',') && s.contains('.')) {
      s = s.replaceAll(',', '');
    }

    final match = RegExp(r'^(\d+)(?:\.(\d+))?$').firstMatch(s);
    if (match == null) return null;

    final whole = int.tryParse(match.group(1)!);
    if (whole == null) return null;
    final frac = match.group(2) ?? '';

    if (!isUsd) {
      if (whole <= 0) return null;
      return whole;
    }

    final padded = frac.padRight(3, '0');
    final centsPart = int.parse(padded.substring(0, 2));
    final thirdDigit = int.parse(padded.substring(2, 3));
    var totalCents = whole * 100 + centsPart + (thirdDigit >= 5 ? 1 : 0);
    return totalCents > 0 ? totalCents : null;
  }

  static String _withSeparator(int number, String sep) {
    final s = number.toString();
    final buf = StringBuffer();
    for (var i = 0; i < s.length; i++) {
      if (i > 0 && (s.length - i) % 3 == 0) {
        buf.write(sep);
      }
      buf.write(s[i]);
    }
    return buf.toString();
  }
}
