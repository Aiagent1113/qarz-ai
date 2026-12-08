import 'package:material_ui/material_ui.dart';
import 'package:go_router/go_router.dart';
import 'package:shadcn_ui/shadcn_ui.dart';
import '../../../data/repositories/auth_repository.dart';
import '../../core/theme/theme_controller.dart';
import '../../core/widgets/app_scaffold.dart';

class SettingsScreen extends StatelessWidget {
  const SettingsScreen({
    super.key,
    required this.auth,
    required this.themeController,
  });

  final AuthRepository auth;
  final ThemeController themeController;

  @override
  Widget build(BuildContext context) {
    final cs = ShadTheme.of(context).colorScheme;
    final session = auth.session;

    return AppScaffold(
      title: 'Kabinet va Sozlamalar',
      auth: auth,
      themeController: themeController,
      currentPath: '/app/settings',
      child: ListenableBuilder(
        listenable: Listenable.merge([auth, themeController]),
        builder: (context, _) {
          final mode = themeController.mode;
          return ListView(
            padding: const EdgeInsets.all(16),
            children: [
              ShadCard(
                title: const Text('Ko‘rinish mavzusi (Oq / Qora fon)'),
                description: const Text(
                  'Ilova yorug‘ (oq) yoki qora (Dark Mode) fonda ishlashini tanlang.',
                ),
                child: Padding(
                  padding: const EdgeInsets.only(top: 12),
                  child: Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      _themeButton(
                        label: 'Yorug‘ (Oq)',
                        icon: LucideIcons.sun,
                        active: mode == ThemeMode.light,
                        onPressed: () => themeController.setMode(ThemeMode.light),
                      ),
                      _themeButton(
                        label: 'Qora (Dark)',
                        icon: LucideIcons.moon,
                        active: mode == ThemeMode.dark,
                        onPressed: () => themeController.setMode(ThemeMode.dark),
                      ),
                      _themeButton(
                        label: 'Tizim',
                        icon: LucideIcons.monitor,
                        active: mode == ThemeMode.system,
                        onPressed: () => themeController.setMode(ThemeMode.system),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 14),
              if (session != null) ...[
                ShadCard(
                  title: Text(session.user.fullName),
                  description: Text(session.user.phone),
                  child: Padding(
                    padding: const EdgeInsets.only(top: 12),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                'Telegram bildirishnomalar',
                                style: TextStyle(
                                  fontWeight: FontWeight.w600,
                                  color: cs.foreground,
                                ),
                              ),
                              Text(
                                session.user.telegramConnected
                                    ? 'Bot ulangan'
                                    : 'Bot ulanmagan',
                                style: TextStyle(
                                  fontSize: 12,
                                  color: cs.mutedForeground,
                                ),
                              ),
                            ],
                          ),
                        ),
                        ShadSwitch(
                          value: session.user.telegramNotificationsEnabled,
                          onChanged: (v) => auth.toggleTelegramNotifications(v),
                        ),
                      ],
                    ),
                  ),
                ),
                if (session.shops.length > 1) ...[
                  const SizedBox(height: 14),
                  ShadCard(
                    title: const Text('Faol do‘konni almashtirish'),
                    child: Padding(
                      padding: const EdgeInsets.only(top: 12),
                      child: Wrap(
                        spacing: 8,
                        runSpacing: 8,
                        children: session.shops.map((s) {
                          final active = s.id == session.shop?.id;
                          return active
                              ? ShadButton(
                                  size: ShadButtonSize.sm,
                                  onPressed: () {},
                                  child: Text(s.name),
                                )
                              : ShadButton.outline(
                                  size: ShadButtonSize.sm,
                                  onPressed: () => auth.switchShop(s.id),
                                  child: Text(s.name),
                                );
                        }).toList(),
                      ),
                    ),
                  ),
                ],
              ],
              const SizedBox(height: 20),
              ShadButton.destructive(
                leading: const Icon(LucideIcons.logOut, size: 16),
                onPressed: () async {
                  await auth.logout();
                  if (context.mounted) {
                    context.go('/login');
                  }
                },
                child: const Text('Chiqish'),
              ),
            ],
          );
        },
      ),
    );
  }

  Widget _themeButton({
    required String label,
    required IconData icon,
    required bool active,
    required VoidCallback onPressed,
  }) {
    return active
        ? ShadButton(
            size: ShadButtonSize.sm,
            leading: Icon(icon, size: 14),
            onPressed: onPressed,
            child: Text(label),
          )
        : ShadButton.outline(
            size: ShadButtonSize.sm,
            leading: Icon(icon, size: 14),
            onPressed: onPressed,
            child: Text(label),
          );
  }
}
