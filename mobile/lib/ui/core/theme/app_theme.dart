import 'package:flutter/widgets.dart';
import 'package:shadcn_ui/shadcn_ui.dart';

class AppTheme {
  static ShadThemeData light() {
    return ShadThemeData(
      brightness: Brightness.light,
      colorScheme: const ShadZincColorScheme.light(
        background: Color(0xFFFFFFFF),
        foreground: Color(0xFF09090B),
        card: Color(0xFFFFFFFF),
        cardForeground: Color(0xFF09090B),
        primary: Color(0xFF09090B),
        primaryForeground: Color(0xFFFAFAFA),
        destructive: Color(0xFFDC2626),
        destructiveForeground: Color(0xFFFAFAFA),
        ring: Color(0xFF09090B),
        custom: {
          'info': Color(0xFF2563EB),
          'success': Color(0xFF16A34A),
        },
      ),
    );
  }

  static ShadThemeData dark() {
    return ShadThemeData(
      brightness: Brightness.dark,
      colorScheme: const ShadZincColorScheme.dark(
        background: Color(0xFF09090B),
        foreground: Color(0xFFFAFAFA),
        card: Color(0xFF111113),
        cardForeground: Color(0xFFFAFAFA),
        popover: Color(0xFF111113),
        popoverForeground: Color(0xFFFAFAFA),
        primary: Color(0xFFFAFAFA),
        primaryForeground: Color(0xFF09090B),
        destructive: Color(0xFFF87171),
        destructiveForeground: Color(0xFF09090B),
        ring: Color(0xFFD4D4D8),
        custom: {
          'info': Color(0xFF60A5FA),
          'success': Color(0xFF4ADE80),
        },
      ),
    );
  }
}
