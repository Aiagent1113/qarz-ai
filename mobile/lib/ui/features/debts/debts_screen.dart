import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shadcn_ui/shadcn_ui.dart';
import '../../../data/repositories/auth_repository.dart';
import '../../../data/repositories/debt_repository.dart';
import '../../../domain/models/debt_model.dart';
import '../../core/format/money_format.dart';
import '../../core/theme/theme_controller.dart';
import '../../core/widgets/app_scaffold.dart';

class DebtsScreen extends StatefulWidget {
  const DebtsScreen({
    super.key,
    required this.auth,
    required this.debts,
    required this.themeController,
  });

  final AuthRepository auth;
  final DebtRepository debts;
  final ThemeController themeController;

  @override
  State<DebtsScreen> createState() => _DebtsScreenState();
}

class _DebtsScreenState extends State<DebtsScreen> {
  final _searchCtrl = TextEditingController();
  String _filter = 'all';
  bool _loading = true;
  String? _error;
  ShopDebtsPayload? _payload;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _searchCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    final res = await widget.debts.fetchShopDebts(
      filter: _filter,
      query: _searchCtrl.text.trim(),
    );
    if (!mounted) return;
    setState(() {
      _loading = false;
      if (res.ok) {
        _payload = res.data;
      } else {
        _error = res.error;
      }
    });
  }

  Future<void> _openAddDebtDialog() async {
    final nameCtrl = TextEditingController();
    final amountCtrl = TextEditingController();
    final phoneCtrl = TextEditingController();
    final noteCtrl = TextEditingController();
    var currency = 'UZS';
    var requireConfirm = true;
    String? dialogErr;

    await showShadDialog<void>(
      context: context,
      builder: (dialogCtx) {
        return StatefulBuilder(
          builder: (ctx, setDialogState) {
            return ShadDialog(
              title: const Text('Yangi qarz yozish'),
              description: const Text(
                'Mijoz ma’lumotlari va summani kiriting.',
              ),
              actions: [
                ShadButton.outline(
                  onPressed: () => Navigator.of(dialogCtx).pop(),
                  child: const Text('Bekor qilish'),
                ),
                ShadButton(
                  onPressed: () async {
                    final name = nameCtrl.text.trim();
                    final minor = MoneyFormat.parseToMinor(
                      amountCtrl.text,
                      currency,
                    );
                    if (name.length < 2 || minor == null) {
                      setDialogState(
                        () => dialogErr = 'Mijoz ismi va to‘g‘ri summani kiriting',
                      );
                      return;
                    }
                    final due = DateTime.now()
                        .add(const Duration(days: 7))
                        .toIso8601String()
                        .substring(0, 10);
                    final res = await widget.debts.createDebt(
                      customerName: name,
                      phone: phoneCtrl.text,
                      amountMinor: minor,
                      currency: currency,
                      dueDate: due,
                      itemsNote: noteCtrl.text,
                      requireConfirmation: requireConfirm,
                    );
                    if (!dialogCtx.mounted) return;
                    if (!res.ok) {
                      setDialogState(() => dialogErr = res.error);
                      return;
                    }
                    Navigator.of(dialogCtx).pop();
                    final inviteUrl = res.data?['inviteUrl']?.toString() ?? '';
                    final sentTg = res.data?['sentTelegram'] == true;
                    if (mounted && requireConfirm && inviteUrl.isNotEmpty && !sentTg) {
                      _showInviteDialog(inviteUrl);
                    }
                    _load();
                  },
                  child: const Text('Saqlash'),
                ),
              ],
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  if (dialogErr != null) ...[
                    ShadAlert.destructive(description: Text(dialogErr!)),
                    const SizedBox(height: 10),
                  ],
                  ShadInput(
                    controller: nameCtrl,
                    placeholder: const Text('Mijoz ismi (masalan: Sadulla aka)'),
                  ),
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      Expanded(
                        flex: 2,
                        child: ShadInput(
                          controller: amountCtrl,
                          keyboardType: const TextInputType.numberWithOptions(decimal: true),
                          placeholder: const Text('Summa (500000)'),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: ShadSelect<String>(
                          initialValue: currency,
                          options: const [
                            ShadOption(value: 'UZS', child: Text("So'm")),
                            ShadOption(value: 'USD', child: Text('USD')),
                          ],
                          selectedOptionBuilder: (_, v) =>
                              Text(v == 'USD' ? 'USD' : "So'm"),
                          onChanged: (v) {
                            if (v != null) setDialogState(() => currency = v);
                          },
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  ShadInput(
                    controller: phoneCtrl,
                    keyboardType: TextInputType.phone,
                    placeholder: const Text('+998 90 ... (ixtiyoriy)'),
                  ),
                  const SizedBox(height: 10),
                  ShadInput(
                    controller: noteCtrl,
                    placeholder: const Text('Izoh / tovarlar'),
                  ),
                  const SizedBox(height: 12),
                  ShadSwitch(
                    value: requireConfirm,
                    onChanged: (v) => setDialogState(() => requireConfirm = v),
                    label: const Text('Mijozga tasdiqlash yuborish'),
                  ),
                ],
              ),
            );
          },
        );
      },
    );
  }

  Future<void> _showInviteDialog(String inviteUrl) async {
    await showShadDialog<void>(
      context: context,
      builder: (dialogCtx) => ShadDialog(
        title: const Text('Tasdiqlash havolasi'),
        description: const Text(
          'Mijoz hali Telegram botga ulanmagan. Havolani nusxalab mijozga yuboring:',
        ),
        actions: [
          ShadButton.outline(
            onPressed: () => Navigator.of(dialogCtx).pop(),
            child: const Text('Yopish'),
          ),
          ShadButton(
            leading: const Icon(LucideIcons.copy, size: 14),
            onPressed: () async {
              await Clipboard.setData(ClipboardData(text: inviteUrl));
              if (dialogCtx.mounted) Navigator.of(dialogCtx).pop();
            },
            child: const Text('Nusxa olish'),
          ),
        ],
        child: ShadCard(
          padding: const EdgeInsets.all(10),
          child: SelectableText(inviteUrl),
        ),
      ),
    );
  }

  Future<void> _openPaymentDialog(DebtEntryModel entry) async {
    final amountCtrl = TextEditingController(
      text: entry.currency == 'USD'
          ? (entry.remainingMinor / 100).toString()
          : entry.remainingMinor.toString(),
    );
    final noteCtrl = TextEditingController();
    String? dialogErr;

    await showShadDialog<void>(
      context: context,
      builder: (dialogCtx) {
        return StatefulBuilder(
          builder: (ctx, setDialogState) {
            return ShadDialog(
              title: const Text('To‘lov qabul qilish'),
              description: Text(
                '${entry.customerName} • Qoldiq: ${MoneyFormat.format(entry.remainingMinor, entry.currency)}',
              ),
              actions: [
                ShadButton.outline(
                  onPressed: () => Navigator.of(dialogCtx).pop(),
                  child: const Text('Bekor qilish'),
                ),
                ShadButton(
                  onPressed: () async {
                    final minor = MoneyFormat.parseToMinor(
                      amountCtrl.text,
                      entry.currency,
                    );
                    if (minor == null) {
                      setDialogState(() => dialogErr = 'Summani to‘g‘ri kiriting');
                      return;
                    }
                    final res = await widget.debts.recordPayment(
                      debtId: entry.id,
                      amountMinor: minor,
                      note: noteCtrl.text,
                    );
                    if (!dialogCtx.mounted) return;
                    if (!res.ok) {
                      setDialogState(() => dialogErr = res.error);
                      return;
                    }
                    Navigator.of(dialogCtx).pop();
                    _load();
                  },
                  child: const Text('Tasdiqlash'),
                ),
              ],
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  if (dialogErr != null) ...[
                    ShadAlert.destructive(description: Text(dialogErr!)),
                    const SizedBox(height: 10),
                  ],
                  ShadInput(
                    controller: amountCtrl,
                    keyboardType: const TextInputType.numberWithOptions(decimal: true),
                    placeholder: Text('Summa (${entry.currency})'),
                  ),
                  const SizedBox(height: 10),
                  ShadInput(
                    controller: noteCtrl,
                    placeholder: const Text('Izoh (naqd / karta)'),
                  ),
                ],
              ),
            );
          },
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final cs = ShadTheme.of(context).colorScheme;
    final data = _payload;

    return AppScaffold(
      title: 'Qarz Daftari',
      auth: widget.auth,
      themeController: widget.themeController,
      currentPath: '/app',
      floatingAction: ShadButton(
        onPressed: _openAddDebtDialog,
        leading: const Icon(LucideIcons.plus, size: 16),
        child: const Text('Qarz qo‘shish'),
      ),
      child: RefreshIndicator(
        onRefresh: _load,
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 88),
          children: [
            if (_error != null) ...[
              ShadAlert.destructive(description: Text(_error!)),
              const SizedBox(height: 12),
            ],
            if (data != null) ...[
              Row(
                children: [
                  Expanded(
                    child: ShadCard(
                      padding: const EdgeInsets.all(14),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'SO‘MDA QARZ',
                            style: TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.w600,
                              color: cs.mutedForeground,
                            ),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            MoneyFormat.format(data.totalUzs, 'UZS'),
                            style: TextStyle(
                              fontSize: 16,
                              fontWeight: FontWeight.w800,
                              color: cs.foreground,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: ShadCard(
                      padding: const EdgeInsets.all(14),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'USD QARZ',
                            style: TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.w600,
                              color: cs.mutedForeground,
                            ),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            MoneyFormat.format(data.totalUsd, 'USD'),
                            style: TextStyle(
                              fontSize: 16,
                              fontWeight: FontWeight.w800,
                              color: cs.foreground,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: ShadCard(
                      padding: const EdgeInsets.all(14),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'KECHIKKANLAR',
                            style: TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.w600,
                              color: cs.destructive,
                            ),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            '${data.overdueCount} ta',
                            style: TextStyle(
                              fontSize: 16,
                              fontWeight: FontWeight.w800,
                              color: cs.destructive,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
              if (data.pendingEntries.isNotEmpty) ...[
                const SizedBox(height: 14),
                Text(
                  'Tasdiqlanishi kutilmoqda (${data.pendingEntries.length})',
                  style: TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.w700,
                    color: cs.foreground,
                  ),
                ),
                const SizedBox(height: 8),
                ...data.pendingEntries.map(
                  (p) => Padding(
                    padding: const EdgeInsets.only(bottom: 8),
                    child: ShadCard(
                      padding: const EdgeInsets.all(12),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  p.customerName,
                                  style: const TextStyle(fontWeight: FontWeight.w700),
                                ),
                                const SizedBox(height: 4),
                                p.confirmationStatus == 'disputed'
                                    ? const ShadBadge.destructive(
                                        child: Text('Rad etildi'),
                                      )
                                    : const ShadBadge.secondary(
                                        child: Text('Kutilmoqda'),
                                      ),
                              ],
                            ),
                          ),
                          Text(
                            MoneyFormat.format(p.amountMinor, p.currency),
                            style: TextStyle(
                              fontWeight: FontWeight.w800,
                              color: cs.primary,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ],
              const SizedBox(height: 14),
            ],
            ShadInput(
              controller: _searchCtrl,
              placeholder: const Text('Mijoz ismi yoki telefon...'),
              leading: Icon(LucideIcons.search, size: 16, color: cs.mutedForeground),
              onSubmitted: (_) => _load(),
            ),
            const SizedBox(height: 10),
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                children: [
                  for (final item in const [
                    ('all', 'Hammasi'),
                    ('debtors', 'Qarzdorlar'),
                    ('overdue', 'Muddati o‘tgan'),
                    ('upcoming', 'Yaqinlashgan'),
                  ])
                    Padding(
                      padding: const EdgeInsets.only(right: 8),
                      child: _filter == item.$1
                          ? ShadButton(
                              size: ShadButtonSize.sm,
                              onPressed: () {},
                              child: Text(item.$2),
                            )
                          : ShadButton.outline(
                              size: ShadButtonSize.sm,
                              onPressed: () {
                                setState(() => _filter = item.$1);
                                _load();
                              },
                              child: Text(item.$2),
                            ),
                    ),
                ],
              ),
            ),
            const SizedBox(height: 14),
            if (_loading)
              const Padding(
                padding: EdgeInsets.all(32),
                child: Center(child: CircularProgressIndicator()),
              )
            else if (data == null || data.entries.isEmpty)
              ShadCard(
                child: Padding(
                  padding: const EdgeInsets.all(24),
                  child: Center(
                    child: Text(
                      'Asosiy ro‘yxatda qarzlar yo‘q.',
                      style: TextStyle(color: cs.mutedForeground),
                    ),
                  ),
                ),
              )
            else
              ...data.entries.map((entry) {
                return Padding(
                  padding: const EdgeInsets.only(bottom: 10),
                  child: ShadCard(
                    padding: const EdgeInsets.all(14),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Expanded(
                              child: Text(
                                entry.customerName,
                                style: TextStyle(
                                  fontSize: 16,
                                  fontWeight: FontWeight.w700,
                                  color: cs.foreground,
                                ),
                              ),
                            ),
                            Text(
                              MoneyFormat.format(entry.remainingMinor, entry.currency),
                              style: TextStyle(
                                fontSize: 15,
                                fontWeight: FontWeight.w800,
                                color: entry.dueKind == 'overdue'
                                    ? cs.destructive
                                    : cs.primary,
                              ),
                            ),
                          ],
                        ),
                        if (entry.itemsNote != null && entry.itemsNote!.isNotEmpty) ...[
                          const SizedBox(height: 4),
                          Text(
                            entry.itemsNote!,
                            style: TextStyle(fontSize: 12, color: cs.mutedForeground),
                          ),
                        ],
                        const SizedBox(height: 10),
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            if (entry.dueKind == 'overdue')
                              ShadBadge.destructive(
                                child: Text('${entry.daysDiff} kun kechikdi'),
                              )
                            else if (entry.confirmationStatus == 'confirmed')
                              const ShadBadge.secondary(
                                child: Text('Tasdiqlangan'),
                              )
                            else
                              const ShadBadge.outline(child: Text('Faol')),
                            if (entry.status == 'active')
                              ShadButton(
                                size: ShadButtonSize.sm,
                                leading: const Icon(LucideIcons.wallet, size: 14),
                                onPressed: () => _openPaymentDialog(entry),
                                child: const Text('To‘lov'),
                              ),
                          ],
                        ),
                      ],
                    ),
                  ),
                );
              }),
          ],
        ),
      ),
    );
  }
}
