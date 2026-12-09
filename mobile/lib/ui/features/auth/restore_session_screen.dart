import 'package:material_ui/material_ui.dart';
import 'package:shadcn_ui/shadcn_ui.dart';
import '../../../data/repositories/auth_repository.dart';

class RestoreSessionScreen extends StatefulWidget {
  const RestoreSessionScreen({
    super.key,
    required this.auth,
  });

  final AuthRepository auth;

  @override
  State<RestoreSessionScreen> createState() => _RestoreSessionScreenState();
}

class _RestoreSessionScreenState extends State<RestoreSessionScreen> {
  bool _retrying = false;
  String? _error;

  Future<void> _retry() async {
    setState(() {
      _retrying = true;
      _error = null;
    });
    final ok = await widget.auth.refreshSession();
    if (!mounted) return;
    setState(() {
      _retrying = false;
      if (!ok && widget.auth.hasPendingRestore) {
        _error = 'Internetga ulanib bo‘lmadi. Aloqani tekshirib qayta urining.';
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final cs = ShadTheme.of(context).colorScheme;
    return Scaffold(
      backgroundColor: cs.background,
      body: SafeArea(
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 380),
            child: Padding(
              padding: const EdgeInsets.all(24),
              child: ShadCard(
                padding: const EdgeInsets.all(20),
                title: const Text('Kabinetga ulanilmoqda'),
                description: const Text(
                  'Saqlangan hisobingiz tiklanmoqda. Qayta Telegram kod kiritish shart emas.',
                ),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    if (_error != null) ...[
                      const SizedBox(height: 12),
                      ShadAlert.destructive(description: Text(_error!)),
                    ],
                    const SizedBox(height: 16),
                    ShadButton(
                      onPressed: _retrying ? null : _retry,
                      child: Text(_retrying ? 'Tekshirilmoqda...' : 'Qayta urinish'),
                    ),
                    const SizedBox(height: 10),
                    ShadButton.outline(
                      onPressed: _retrying ? null : () => widget.auth.clearLocalSession(),
                      child: const Text('Boshqa hisobdan kirish'),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
