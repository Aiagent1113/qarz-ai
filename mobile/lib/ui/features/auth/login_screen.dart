import 'package:material_ui/material_ui.dart';
import 'package:go_router/go_router.dart';
import 'package:shadcn_ui/shadcn_ui.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../../data/repositories/auth_repository.dart';
import '../../core/theme/theme_controller.dart';

class LoginScreen extends StatefulWidget {
  const LoginScreen({
    super.key,
    required this.auth,
    required this.themeController,
  });

  final AuthRepository auth;
  final ThemeController themeController;

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _phoneCtrl = TextEditingController();
  final _codeCtrl = TextEditingController();

  String _linkToken = '';
  String _botUrl = '';
  bool _loadingBot = false;
  bool _submitting = false;
  String? _error;

  @override
  void dispose() {
    _phoneCtrl.dispose();
    _codeCtrl.dispose();
    super.dispose();
  }

  Future<void> _openTelegramBot() async {
    setState(() {
      _loadingBot = true;
      _error = null;
    });
    final res = await widget.auth.initTelegramAuth();
    if (!mounted) return;
    setState(() => _loadingBot = false);

    if (!res.ok || res.data == null) {
      setState(() => _error = res.error);
      return;
    }

    setState(() {
      _linkToken = res.data!.linkToken;
      _botUrl = res.data!.botUrl;
    });

    final uri = Uri.tryParse(res.data!.botUrl);
    if (uri != null) {
      await launchUrl(uri, mode: LaunchMode.externalApplication);
    }
  }

  Future<void> _verifyOtp() async {
    final code = _codeCtrl.text.trim();
    if (!RegExp(r'^\d{5}$').hasMatch(code)) {
      setState(() => _error = 'Telegram botdan olingan 5 xonali kodni kiriting');
      return;
    }
    if (_linkToken.isEmpty && _phoneCtrl.text.trim().length < 7) {
      setState(() => _error = 'Telefon raqamni kiriting yoki avval bot tugmasini bosing');
      return;
    }

    setState(() {
      _submitting = true;
      _error = null;
    });

    final res = await widget.auth.verifyTelegramOtp(
      phone: _phoneCtrl.text,
      linkToken: _linkToken,
      code: code,
    );

    if (!mounted) return;
    setState(() => _submitting = false);

    if (!res.ok) {
      setState(() => _error = res.error);
      return;
    }

    final target = res.data == '/app/my-debts' ? '/app/my-debts' : '/app';
    context.go(target);
  }

  @override
  Widget build(BuildContext context) {
    final theme = ShadTheme.of(context);
    final cs = theme.colorScheme;
    final isDark = theme.brightness == Brightness.dark;

    return Scaffold(
      backgroundColor: cs.background,
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(20),
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 420),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Row(
                        children: [
                          Container(
                            width: 36,
                            height: 36,
                            alignment: Alignment.center,
                            decoration: BoxDecoration(
                              color: cs.primary,
                              borderRadius: BorderRadius.circular(10),
                            ),
                            child: Text(
                              'Q',
                              style: TextStyle(
                                fontSize: 16,
                                fontWeight: FontWeight.w800,
                                color: cs.primaryForeground,
                              ),
                            ),
                          ),
                          const SizedBox(width: 10),
                          Text(
                            'QARZ AI',
                            style: TextStyle(
                              fontSize: 18,
                              fontWeight: FontWeight.w800,
                              color: cs.foreground,
                            ),
                          ),
                        ],
                      ),
                      ShadIconButton.outline(
                        icon: Icon(
                          isDark ? LucideIcons.sun : LucideIcons.moon,
                          size: 18,
                        ),
                        onPressed: () {
                          widget.themeController.setMode(
                            isDark ? ThemeMode.light : ThemeMode.dark,
                          );
                        },
                      ),
                    ],
                  ),
                  const SizedBox(height: 24),
                  ShadCard(
                    title: const Text('Kirish va Ro‘yxatdan o‘tish'),
                    description: const Text(
                      'Telegram botda /start bosib telefon raqamingizni ulashing va 5 xonali kodni kiriting.',
                    ),
                    child: Padding(
                      padding: const EdgeInsets.only(top: 16),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          if (_error != null) ...[
                            ShadAlert.destructive(
                              icon: const Icon(LucideIcons.circleAlert, size: 16),
                              description: Text(_error!),
                            ),
                            const SizedBox(height: 12),
                          ],
                          ShadButton(
                            onPressed: _loadingBot ? null : _openTelegramBot,
                            leading: const Icon(LucideIcons.send, size: 16),
                            child: Flexible(
                              child: Text(
                                _loadingBot
                                    ? 'Tayyorlanmoqda...'
                                    : 'Telegram bot orqali kod olish',
                                overflow: TextOverflow.ellipsis,
                              ),
                            ),
                          ),
                          if (_botUrl.isNotEmpty) ...[
                            const SizedBox(height: 8),
                            Text(
                              'Bot havolasi tayyor. Kodni olgach quyiga kiriting.',
                              style: TextStyle(
                                fontSize: 12,
                                color: cs.primary,
                                fontWeight: FontWeight.w600,
                              ),
                              textAlign: TextAlign.center,
                            ),
                          ],
                          const SizedBox(height: 16),
                          Text(
                            _linkToken.isNotEmpty
                                ? 'Telefon raqam (ixtiyoriy)'
                                : 'Telefon raqam',
                            style: TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w600,
                              color: cs.mutedForeground,
                            ),
                          ),
                          const SizedBox(height: 6),
                          ShadInput(
                            controller: _phoneCtrl,
                            keyboardType: TextInputType.phone,
                            placeholder: const Text('+998 90 000 00 00'),
                            leading: Icon(
                              LucideIcons.phone,
                              size: 16,
                              color: cs.mutedForeground,
                            ),
                          ),
                          const SizedBox(height: 14),
                          Text(
                            '5 xonali Telegram kodi',
                            style: TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w600,
                              color: cs.mutedForeground,
                            ),
                          ),
                          const SizedBox(height: 6),
                          ShadInput(
                            controller: _codeCtrl,
                            keyboardType: TextInputType.number,
                            maxLength: 5,
                            placeholder: const Text('•••••'),
                            leading: Icon(
                              LucideIcons.keyRound,
                              size: 16,
                              color: cs.mutedForeground,
                            ),
                          ),
                          const SizedBox(height: 18),
                          ShadButton(
                            onPressed: _submitting ? null : _verifyOtp,
                            trailing: const Icon(LucideIcons.arrowRight, size: 16),
                            child: Flexible(
                              child: Text(
                                _submitting
                                    ? 'Tekshirilmoqda...'
                                    : 'Tasdiqlash va kirish',
                                overflow: TextOverflow.ellipsis,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
