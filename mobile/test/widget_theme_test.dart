import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:shadcn_ui/shadcn_ui.dart';
import 'package:qarz_ai_mobile/data/repositories/auth_repository.dart';
import 'package:qarz_ai_mobile/data/services/api_client.dart';
import 'package:qarz_ai_mobile/data/services/secure_storage_service.dart';
import 'package:qarz_ai_mobile/ui/core/theme/app_theme.dart';
import 'package:qarz_ai_mobile/ui/core/theme/theme_controller.dart';
import 'package:qarz_ai_mobile/ui/features/auth/login_screen.dart';
import 'package:qarz_ai_mobile/ui/features/settings/settings_screen.dart';

void main() {
  testWidgets('LoginScreen renders in Light and Dark ShadApp themes', (tester) async {
    SharedPreferences.setMockInitialValues({});
    final themeCtrl = ThemeController();
    final auth = AuthRepository(
      api: ApiClient(baseUrl: 'https://qarz-ai.vercel.app'),
      storage: SecureStorageService(),
    );

    await tester.pumpWidget(
      ListenableBuilder(
        listenable: themeCtrl,
        builder: (context, _) {
          return ShadApp(
            theme: AppTheme.light(),
            darkTheme: AppTheme.dark(),
            themeMode: themeCtrl.mode,
            home: LoginScreen(auth: auth, themeController: themeCtrl),
          );
        },
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('QARZ AI'), findsOneWidget);
    expect(find.text('Telegram bot orqali kod olish'), findsOneWidget);

    await themeCtrl.setMode(ThemeMode.dark);
    await tester.pumpAndSettle();
    expect(themeCtrl.mode, ThemeMode.dark);
  });

  testWidgets('SettingsScreen switches theme between Light and Dark modes', (tester) async {
    SharedPreferences.setMockInitialValues({});
    final themeCtrl = ThemeController();
    final auth = AuthRepository(
      api: ApiClient(baseUrl: 'https://qarz-ai.vercel.app'),
      storage: SecureStorageService(),
    );

    await tester.pumpWidget(
      ListenableBuilder(
        listenable: themeCtrl,
        builder: (context, _) {
          return ShadApp(
            theme: AppTheme.light(),
            darkTheme: AppTheme.dark(),
            themeMode: themeCtrl.mode,
            home: SettingsScreen(auth: auth, themeController: themeCtrl),
          );
        },
      ),
    );
    await tester.pumpAndSettle();

    await tester.tap(find.text('Qora (Dark)'));
    await tester.pumpAndSettle();
    expect(themeCtrl.mode, ThemeMode.dark);

    await tester.tap(find.text('Yorug‘ (Oq)'));
    await tester.pumpAndSettle();
    expect(themeCtrl.mode, ThemeMode.light);
  });
}
