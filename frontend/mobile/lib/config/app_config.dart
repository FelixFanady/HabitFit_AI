/// Runtime configuration injected via `--dart-define` or local defaults.
class AppConfig {
  AppConfig._();

  static const String appName = 'HabitFit';

  /// Base URL of the FastAPI backend (`uvicorn backend.main:app --port 8000`).
  /// For Android emulator use `http://10.0.2.2:8000`.
  static const String backendUrl = String.fromEnvironment(
    'BACKEND_URL',
    defaultValue: 'http://localhost:8000',
  );

  /// Optional Supabase project URL & Anon Key.
  /// Leave empty to run in local/prototype mode until keys are provided.
  static const String supabaseUrl = String.fromEnvironment(
    'SUPABASE_URL',
    defaultValue: '',
  );

  static const String supabaseAnonKey = String.fromEnvironment(
    'SUPABASE_ANON_KEY',
    defaultValue: '',
  );

  static bool get isSupabaseConfigured =>
      supabaseUrl.isNotEmpty &&
      supabaseAnonKey.isNotEmpty &&
      !supabaseUrl.contains('your-project-ref');
}
