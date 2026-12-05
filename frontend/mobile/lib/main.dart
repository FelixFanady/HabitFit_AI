import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import 'config/app_config.dart';
import 'screens/deliberation_screen.dart';
import 'screens/main_shell_screen.dart';
import 'screens/onboarding_screen.dart';
import 'screens/plan_summary_screen.dart';
import 'screens/register_screen.dart';
import 'state/habitfit_store.dart';
import 'theme/habitfit_theme.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  if (AppConfig.isSupabaseConfigured) {
    await Supabase.initialize(
      url: AppConfig.supabaseUrl,
      publishableKey: AppConfig.supabaseAnonKey,
    );
  }
  runApp(const HabitFitApp());
}

enum _AppStage {
  register,
  onboarding,
  deliberation,
  summary,
  mainShell,
}

class HabitFitApp extends StatefulWidget {
  final HabitFitStore? store;
  const HabitFitApp({super.key, this.store});

  @override
  State<HabitFitApp> createState() => _HabitFitAppState();
}

class _HabitFitAppState extends State<HabitFitApp> {
  late final HabitFitStore _store;
  _AppStage _stage = _AppStage.register;

  @override
  void initState() {
    super.initState();
    _store = widget.store ?? HabitFitStore();
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: AppConfig.appName,
      debugShowCheckedModeBanner: false,
      theme: HabitFitTheme.light(),
      home: _buildCurrentScreen(),
    );
  }

  Widget _buildCurrentScreen() {
    switch (_stage) {
      case _AppStage.register:
        return RegisterScreen(
          store: _store,
          onSuccess: () => setState(() => _stage = _AppStage.onboarding),
        );
      case _AppStage.onboarding:
        return OnboardingFlowScreen(
          store: _store,
          onComplete: () => setState(() => _stage = _AppStage.deliberation),
        );
      case _AppStage.deliberation:
        return DeliberationScreen(
          store: _store,
          onViewSummary: () => setState(() => _stage = _AppStage.summary),
        );
      case _AppStage.summary:
        return PlanSummaryScreen(
          store: _store,
          onEditData: () => setState(() => _stage = _AppStage.onboarding),
          onStartJourney: () => setState(() => _stage = _AppStage.mainShell),
        );
      case _AppStage.mainShell:
        return MainShellScreen(
          store: _store,
          onReplan: () => setState(() => _stage = _AppStage.onboarding),
          onResetAll: () {
            _store.resetAllData();
            setState(() => _stage = _AppStage.register);
          },
        );
    }
  }
}
