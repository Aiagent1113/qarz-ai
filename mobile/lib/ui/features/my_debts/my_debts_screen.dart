import 'package:material_ui/material_ui.dart';
import 'package:shadcn_ui/shadcn_ui.dart';
import '../../../data/repositories/auth_repository.dart';
import '../../../data/repositories/debt_repository.dart';
import '../../../domain/models/debt_model.dart';
import '../../core/format/money_format.dart';
import '../../core/theme/theme_controller.dart';
import '../../core/widgets/app_scaffold.dart';

class MyDebtsScreen extends StatefulWidget {
  const MyDebtsScreen({
    super.key,
    required this.auth,
    required this.debts,
    required this.themeController,
  });

  final AuthRepository auth;
  final DebtRepository debts;
  final ThemeController themeController;

  @override
  State<MyDebtsScreen> createState() => _MyDebtsScreenState();
}

class _MyDebtsScreenState extends State<MyDebtsScreen> {
  bool _loading = true;
  String? _feedback;
  MyDebtsPayload? _payload;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    final res = await widget.debts.fetchMyDebts();
    if (!mounted) return;
    setState(() {
      _loading = false;
      if (res.ok) {
        _payload = res.data;
      } else {
        _feedback = res.error;
      }
    });
  }

  Future<void> _confirm(String id) async {
    final res = await widget.debts.confirmMyDebt(id);
    if (!mounted) return;
    setState(
      () => _feedback = res.ok ? 'Qarz tasdiqlandi!' : res.error,
    );
    if (res.ok) _load();
  }

  Future<void> _openDisputeDialog(String id) async {
    final reasonCtrl = TextEditingController();
    await showShadDialog<void>(
      context: context,
      builder: (dialogCtx) => ShadDialog(
        title: const Text('Qarzga e’tiroz bildirish'),
        description: const Text('Xato summani yoki sababni yozing:'),
        actions: [
          ShadButton.outline(
            onPressed: () => Navigator.of(dialogCtx).pop(),
            child: const Text('Bekor qilish'),
          ),
          ShadButton.destructive(
            onPressed: () async {
              final reason = reasonCtrl.text.trim();
              if (reason.isEmpty) return;
              final res = await widget.debts.disputeMyDebt(id, reason);
              if (!dialogCtx.mounted) return;
              Navigator.of(dialogCtx).pop();
              setState(
                () => _feedback = res.ok ? 'E’tiroz do‘konga yuborildi.' : res.error,
              );
              if (res.ok) _load();
            },
            child: const Text('Yuborish'),
          ),
        ],
        child: ShadInput(
          controller: reasonCtrl,
          placeholder: const Text('Masalan: summa 450 000 edi'),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final cs = ShadTheme.of(context).colorScheme;
    final data = _payload;

    return AppScaffold(
      title: 'Mening Qarzlarim',
      auth: widget.auth,
      themeController: widget.themeController,
      currentPath: '/app/my-debts',
      child: RefreshIndicator(
        onRefresh: _load,
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            if (_feedback != null) ...[
              ShadAlert(description: Text(_feedback!)),
              const SizedBox(height: 12),
            ],
            if (data != null) ...[
              ShadCard(
                padding: const EdgeInsets.all(16),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Jami qarzim (So‘m)',
                          style: TextStyle(fontSize: 12, color: cs.mutedForeground),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          MoneyFormat.format(data.totalUzs, 'UZS'),
                          style: TextStyle(
                            fontSize: 18,
                            fontWeight: FontWeight.w800,
                            color: cs.foreground,
                          ),
                        ),
                      ],
                    ),
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.end,
                      children: [
                        Text(
                          'Dollar',
                          style: TextStyle(fontSize: 12, color: cs.mutedForeground),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          MoneyFormat.format(data.totalUsd, 'USD'),
                          style: TextStyle(
                            fontSize: 18,
                            fontWeight: FontWeight.w800,
                            color: cs.foreground,
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 16),
              if (data.pending.isNotEmpty) ...[
                Text(
                  'Tasdiqlashingiz kutilmoqda (${data.pending.length})',
                  style: TextStyle(
                    fontSize: 15,
                    fontWeight: FontWeight.w700,
                    color: cs.foreground,
                  ),
                ),
                const SizedBox(height: 8),
                ...data.pending.map((item) => Padding(
                      padding: const EdgeInsets.only(bottom: 10),
                      child: ShadCard(
                        padding: const EdgeInsets.all(14),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Text(
                                  item.customerName,
                                  style: const TextStyle(fontWeight: FontWeight.w700),
                                ),
                                Text(
                                  MoneyFormat.format(item.amountMinor, item.currency),
                                  style: TextStyle(
                                    fontWeight: FontWeight.w800,
                                    color: cs.primary,
                                  ),
                                ),
                              ],
                            ),
                            if (item.itemsNote != null) ...[
                              const SizedBox(height: 4),
                              Text(
                                item.itemsNote!,
                                style: TextStyle(
                                  fontSize: 12,
                                  color: cs.mutedForeground,
                                ),
                              ),
                            ],
                            const SizedBox(height: 10),
                            Row(
                              children: [
                                ShadButton(
                                  size: ShadButtonSize.sm,
                                  onPressed: () => _confirm(item.id),
                                  child: const Text('Tasdiqlayman'),
                                ),
                                const SizedBox(width: 8),
                                ShadButton.destructive(
                                  size: ShadButtonSize.sm,
                                  onPressed: () => _openDisputeDialog(item.id),
                                  child: const Text('Rad etish'),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                    )),
                const SizedBox(height: 12),
              ],
              Text(
                'Tasdiqlangan qarzlar',
                style: TextStyle(
                  fontSize: 15,
                  fontWeight: FontWeight.w700,
                  color: cs.foreground,
                ),
              ),
              const SizedBox(height: 8),
              if (data.active.isEmpty)
                ShadCard(
                  padding: const EdgeInsets.all(20),
                  child: Center(
                    child: Text(
                      'Faol qarzlar yo‘q.',
                      style: TextStyle(color: cs.mutedForeground),
                    ),
                  ),
                )
              else
                ...data.active.map((d) => Padding(
                      padding: const EdgeInsets.only(bottom: 8),
                      child: ShadCard(
                        padding: const EdgeInsets.all(14),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    d.customerName,
                                    style: const TextStyle(fontWeight: FontWeight.w700),
                                  ),
                                  if (d.itemsNote != null)
                                    Text(
                                      d.itemsNote!,
                                      style: TextStyle(
                                        fontSize: 12,
                                        color: cs.mutedForeground,
                                      ),
                                    ),
                                ],
                              ),
                            ),
                            Text(
                              MoneyFormat.format(d.remainingMinor, d.currency),
                              style: TextStyle(
                                fontWeight: FontWeight.w800,
                                color: cs.foreground,
                              ),
                            ),
                          ],
                        ),
                      ),
                    )),
            ] else if (_loading)
              const Padding(
                padding: EdgeInsets.all(32),
                child: Center(child: CircularProgressIndicator()),
              ),
          ],
        ),
      ),
    );
  }
}
