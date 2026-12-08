import 'package:material_ui/material_ui.dart';
import 'package:shadcn_ui/shadcn_ui.dart';
import '../../../data/repositories/auth_repository.dart';
import '../../../data/repositories/debt_repository.dart';
import '../../core/theme/theme_controller.dart';
import '../../core/widgets/app_scaffold.dart';

class AiAdvisorScreen extends StatefulWidget {
  const AiAdvisorScreen({
    super.key,
    required this.auth,
    required this.debts,
    required this.themeController,
  });

  final AuthRepository auth;
  final DebtRepository debts;
  final ThemeController themeController;

  @override
  State<AiAdvisorScreen> createState() => _AiAdvisorScreenState();
}

class _AiAdvisorScreenState extends State<AiAdvisorScreen> {
  final _ctrl = TextEditingController();
  final List<({bool isUser, String text})> _messages = [
    (
      isUser: false,
      text: 'Assalomu alaykum! Do‘koningiz qarzlari bo‘yicha savol bering.',
    ),
  ];
  bool _loading = false;

  @override
  void dispose() {
    _ctrl.dispose();
    super.dispose();
  }

  Future<void> _send([String? override]) async {
    final q = (override ?? _ctrl.text).trim();
    if (q.isEmpty || _loading) return;
    _ctrl.clear();
    setState(() {
      _messages.add((isUser: true, text: q));
      _loading = true;
    });
    final res = await widget.debts.askAdvisor(q);
    if (!mounted) return;
    setState(() {
      _loading = false;
      _messages.add((isUser: false, text: res.ok ? (res.data ?? '') : res.error));
    });
  }

  @override
  Widget build(BuildContext context) {
    final cs = ShadTheme.of(context).colorScheme;

    return AppScaffold(
      title: 'AI Maslahatchi',
      auth: widget.auth,
      themeController: widget.themeController,
      currentPath: '/app/ai',
      child: Column(
        children: [
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 4),
            child: Row(
              children: [
                for (final chip in const [
                  'Kimning muddati o‘tgan?',
                  'Jami qancha qarzim bor?',
                ])
                  Padding(
                    padding: const EdgeInsets.only(right: 8),
                    child: ShadButton.outline(
                      size: ShadButtonSize.sm,
                      onPressed: () => _send(chip),
                      child: Text(chip),
                    ),
                  ),
              ],
            ),
          ),
          Expanded(
            child: ListView.builder(
              padding: const EdgeInsets.all(16),
              itemCount: _messages.length + (_loading ? 1 : 0),
              itemBuilder: (context, idx) {
                if (idx == _messages.length) {
                  return Padding(
                    padding: const EdgeInsets.symmetric(vertical: 8),
                    child: Text(
                      'AI hisoblamoqda...',
                      style: TextStyle(fontSize: 12, color: cs.mutedForeground),
                    ),
                  );
                }
                final msg = _messages[idx];
                return Align(
                  alignment:
                      msg.isUser ? Alignment.centerRight : Alignment.centerLeft,
                  child: Container(
                    margin: const EdgeInsets.only(bottom: 10),
                    padding: const EdgeInsets.symmetric(
                      horizontal: 14,
                      vertical: 10,
                    ),
                    constraints: const BoxConstraints(maxWidth: 310),
                    decoration: BoxDecoration(
                      color: msg.isUser ? cs.primary : cs.muted,
                      borderRadius: BorderRadius.circular(14),
                    ),
                    child: Text(
                      msg.text,
                      style: TextStyle(
                        color: msg.isUser ? cs.primaryForeground : cs.foreground,
                        fontSize: 14,
                      ),
                    ),
                  ),
                );
              },
            ),
          ),
          Container(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 12),
            decoration: BoxDecoration(
              color: cs.background,
              border: Border(top: BorderSide(color: cs.border)),
            ),
            child: Row(
              children: [
                Expanded(
                  child: ShadInput(
                    controller: _ctrl,
                    placeholder: const Text('Savolingizni yozing...'),
                    onSubmitted: (_) => _send(),
                  ),
                ),
                const SizedBox(width: 8),
                ShadButton(
                  onPressed: _loading ? null : _send,
                  child: const Icon(LucideIcons.send, size: 16),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
