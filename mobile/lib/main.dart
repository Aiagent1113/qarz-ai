import 'package:flutter/widgets.dart';
import 'package:shadcn_ui/shadcn_ui.dart';
import 'data/repositories/auth_repository.dart';
import 'data/repositories/debt_repository.dart';
import 'data/services/api_client.dart';
import 'data/services/secure_storage_service.dart';
import 'ui/core/router/app_router.dart';
import 'ui/core/theme/app_theme.dart';
import 'ui/core/theme/theme_controller.dart';

const String kApiBaseUrl = String.fromEnvironment(
  'QARZ_AI_API_URL',
  defaultValue: 'https://qarz-ai.vercel.app',
);

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();

  final themeController = ThemeController();
  await themeController.load();

  final storage = SecureStorageService();
  late final AuthRepository authRepo;
  final apiClient = ApiClient(
    baseUrl: kApiBaseUrl,
    tokenProvider: storage.readToken,
    onUnauthorized: () => authRepo.clearLocalSession(),
  );
  authRepo = AuthRepository(api: apiClient, storage: storage);
  final debtRepo = DebtRepository(api: apiClient);

  await authRepo.bootstrap();

  runApp(
    QarzAiMobileApp(
      auth: authRepo,
      debts: debtRepo,
      themeController: themeController,
    ),
  );
}

class QarzAiMobileApp extends StatefulWidget {
  const QarzAiMobileApp({
    super.key,
    required this.auth,
    required this.debts,
    required this.themeController,
  });

  final AuthRepository auth;
  final DebtRepository debts;
  final ThemeController themeController;

  @override
  State<QarzAiMobileApp> createState() => _QarzAiMobileAppState();
}

class _QarzAiMobileAppState extends State<QarzAiMobileApp> {
  late final _router = buildAppRouter(
    auth: widget.auth,
    debts: widget.debts,
    themeController: widget.themeController,
  );

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: widget.themeController,
      builder: (context, _) {
        return ShadApp.router(
          title: 'Qarz AI',
          theme: AppTheme.light(),
          darkTheme: AppTheme.dark(),
          themeMode: widget.themeController.mode,
          routerConfig: _router,
        );
      },
    );
  }
}
