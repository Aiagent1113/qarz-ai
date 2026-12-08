import 'package:flutter_test/flutter_test.dart';
import 'package:qarz_ai_mobile/ui/core/format/money_format.dart';

void main() {
  group('MoneyFormat', () {
    test('formats UZS with spaces and USD with cents correctly', () {
      expect(MoneyFormat.format(500000, 'UZS'), "500 000 so'm");
      expect(MoneyFormat.format(0, 'UZS'), "0 so'm");
      expect(MoneyFormat.format(1050, 'USD'), r'$10.50');
      expect(MoneyFormat.format(1000, 'USD'), r'$10');
    });

    test('parses user decimal/integer input to minor units without drift', () {
      expect(MoneyFormat.parseToMinor('500 000', 'UZS'), 500000);
      expect(MoneyFormat.parseToMinor('10.50', 'USD'), 1050);
      expect(MoneyFormat.parseToMinor('10,25', 'USD'), 1025);
      expect(MoneyFormat.parseToMinor('-5', 'UZS'), isNull);
      expect(MoneyFormat.parseToMinor('abc', 'UZS'), isNull);
    });
  });
}
