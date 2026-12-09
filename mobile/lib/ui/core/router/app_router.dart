import 'package:go_router/go_router.dart';
import '../../../data/repositories/auth_repository.dart';
import '../../../data/repositories/debt_repository.dart';
import '../theme/theme_controller.dart';
import '../../features/ai/ai_screen.dart';
import '../../features/auth/login_screen.dart';
import '../../features/auth/restore_session_screen.dart';
import '../../features/debts/debts_screen.dart';
import '../../features/my_debts/my_debts_screen.dart';
import '../../features/settings/settings_screen.dart';

GoRouter buildAppRouter({
  required AuthRepository auth,
  required DebtRepository debts,
  required ThemeController themeController,
}) {
  return GoRouter(
    initialLocation: '/login',
    refreshListenable: auth,
    redirect: (context, state) {
      final loggedIn = auth.isAuthenticated;
      final pendingRestore = auth.hasPendingRestore;
      final loc = state.matchedLocation;

      if (pendingRestore) {
        return loc == '/restore' ? null : '/restore';
      }
      if (!loggedIn && loc != '/login') return '/login';
      if (loggedIn && (loc == '/login' || loc == '/restore')) {
        return auth.session?.shop != null ? '/app' : '/app/my-debts';
      }
      return null;
    },
    routes: [
      GoRoute(
        path: '/restore',
        builder: (context, state) => RestoreSessionScreen(auth: auth),
      ),
      GoRoute(
        path: '/login',
        builder: (context, state) => LoginScreen(
          auth: auth,
          themeController: themeController,
        ),
      ),
      GoRoute(
        path: '/app',
        builder: (context, state) => DebtsScreen(
          auth: auth,
          debts: debts,
          themeController: themeController,
        ),
      ),
      GoRoute(
        path: '/app/ai',
        builder: (context, state) => AiAdvisorScreen(
          auth: auth,
          debts: debts,
          themeController: themeController,
        ),
      ),
      GoRoute(
        path: '/app/my-debts',
        builder: (context, state) => MyDebtsScreen(
          auth: auth,
          debts: debts,
          themeController: themeController,
        ),
      ),
      GoRoute(
        path: '/app/settings',
        builder: (context, state) => SettingsScreen(
          auth: auth,
          themeController: themeController,
        ),
      ),
    ],
  );
}
