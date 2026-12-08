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
        primary: Color(0xFF0F766E),
        primaryForeground: Color(0xFFFFFFFF),
        ring: Color(0xFF0F766E),
      ),
    );
  }

  static ShadThemeData dark() {
    return ShadThemeData(
      brightness: Brightness.dark,
      colorScheme: const ShadZincColorScheme.dark(
        background: Color(0xFF09090B),
        foreground: Color(0xFFFAFAFA),
        card: Color(0xFF121216),
        cardForeground: Color(0xFFFAFAFA),
        popover: Color(0xFF121216),
        popoverForeground: Color(0xFFFAFAFA),
        primary: Color(0xFF2DD4BF),
        primaryForeground: Color(0xFF042F2E),
        ring: Color(0xFF2DD4BF),
      ),
    );
  }
}
