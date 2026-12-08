import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';
import 'package:go_router/go_router.dart';
import 'package:shadcn_ui/shadcn_ui.dart';
import '../../../data/repositories/auth_repository.dart';
import '../theme/theme_controller.dart';

class AppScaffold extends StatelessWidget {
  const AppScaffold({
    super.key,
    required this.title,
    required this.auth,
    required this.themeController,
    required this.currentPath,
    required this.child,
    this.floatingAction,
  });

  final String title;
  final AuthRepository auth;
  final ThemeController themeController;
  final String currentPath;
  final Widget child;
  final Widget? floatingAction;

  @override
  Widget build(BuildContext context) {
    final cs = ShadTheme.of(context).colorScheme;
    final hasShop = auth.session?.shop != null;
    final isDark = ShadTheme.of(context).brightness == Brightness.dark;

    final items = <_NavItem>[
      if (hasShop) _NavItem(path: '/app', label: 'Daftar', icon: LucideIcons.bookOpen),
      if (hasShop) _NavItem(path: '/app/ai', label: 'AI', icon: LucideIcons.sparkles),
      _NavItem(path: '/app/my-debts', label: 'Qarzlarim', icon: LucideIcons.walletCards),
      _NavItem(path: '/app/settings', label: 'Kabinet', icon: LucideIcons.settings),
    ];

    return Scaffold(
      backgroundColor: cs.background,
      floatingActionButton: floatingAction,
      body: SafeArea(
        child: Column(
          children: [
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
              decoration: BoxDecoration(
                color: cs.background,
                border: Border(bottom: BorderSide(color: cs.border)),
              ),
              child: Row(
                children: [
                  Container(
                    width: 34,
                    height: 34,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      color: cs.primary,
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: Text(
                      'Q',
                      style: TextStyle(
                        fontSize: 15,
                        fontWeight: FontWeight.w800,
                        color: cs.primaryForeground,
                      ),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          title,
                          style: TextStyle(
                            color: cs.foreground,
                            fontSize: 16,
                            fontWeight: FontWeight.w700,
                          ),
                          overflow: TextOverflow.ellipsis,
                        ),
                        if (auth.session?.shop != null)
                          Text(
                            auth.session!.shop!.name,
                            style: TextStyle(
                              color: cs.mutedForeground,
                              fontSize: 12,
                            ),
                            overflow: TextOverflow.ellipsis,
                          ),
                      ],
                    ),
                  ),
                  ShadIconButton.outline(
                    icon: Icon(
                      isDark ? LucideIcons.sun : LucideIcons.moon,
                      size: 18,
                    ),
                    onPressed: () {
                      HapticFeedback.lightImpact();
                      themeController.setMode(
                        isDark ? ThemeMode.light : ThemeMode.dark,
                      );
                    },
                  ),
                ],
              ),
            ),
            Expanded(child: child),
          ],
        ),
      ),
      bottomNavigationBar: Container(
        decoration: BoxDecoration(
          color: cs.card,
          border: Border(top: BorderSide(color: cs.border)),
        ),
        child: SafeArea(
          top: false,
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceAround,
            children: items.map((item) {
              final active = currentPath == item.path;
              return Expanded(
                child: InkWell(
                  onTap: () {
                    HapticFeedback.selectionClick();
                    context.go(item.path);
                  },
                  child: Padding(
                    padding: const EdgeInsets.symmetric(vertical: 10),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(
                          item.icon,
                          size: 20,
                          color: active ? cs.primary : cs.mutedForeground,
                        ),
                        const SizedBox(height: 4),
                        Text(
                          item.label,
                          style: TextStyle(
                            fontSize: 11,
                            fontWeight: active ? FontWeight.w700 : FontWeight.w500,
                            color: active ? cs.primary : cs.mutedForeground,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              );
            }).toList(),
          ),
        ),
      ),
    );
  }
}

class _NavItem {
  const _NavItem({required this.path, required this.label, required this.icon});
  final String path;
  final String label;
  final IconData icon;
}
