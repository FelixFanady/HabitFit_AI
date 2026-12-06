import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../config/app_config.dart';
import '../models/habitfit_models.dart';
import '../services/habitfit_api_service.dart';

class HabitFitStore extends ChangeNotifier {
  final HabitFitApiService _apiService;

  HabitFitStore({HabitFitApiService? apiService})
    : _apiService = apiService ?? HabitFitApiService();

  UserProfile profile = UserProfile();

  int targetCalories = 2300;
  double targetProteinG = 101;
  bool medicalVetoTriggered = true;
  String medicalAdjustmentNote = 'Defisit 500 → 300 kkal';
  String medicalAdjustmentDetail = 'Riwayat maag; jadwal makan dibagi 4 kali';
  String coordinatorBanner =
      'Rencana hari ini siap. Latihan jogging ringan pukul 06.00. Catat sarapanmu di tab Nutrisi.';
  String progressEvalNote = 'Progress AI akan mengevaluasi catatanmu.';

  bool isDeliberating = false;
  bool usedLiveAi = false;
  String? lastProviderSummary;
  String? latestDeliberationSummary;

  List<AgentDeliberationMessage> deliberationMessages = [];
  List<RecommendedMeal> nutritionRecommendations = [];
  bool isLoadingNutritionRecommendations = false;

  List<AgendaItem> agendas = [
    AgendaItem(
      id: 'a1',
      timeLabel: '06.00',
      title: 'Jogging ringan',
      subtitle: '30 menit Â· Latihan pagi',
      agent: AgentDomain.fitness,
      isCompleted: true,
    ),
    AgendaItem(
      id: 'a2',
      timeLabel: '12.00',
      title: 'Makan siang',
      subtitle: 'Menu rendah asam',
      agent: AgentDomain.nutrition,
    ),
    AgendaItem(
      id: 'a3',
      timeLabel: '15.30',
      title: 'Camilan ringan',
      subtitle: 'Pisang atau biskuit gandum',
      agent: AgentDomain.medical,
    ),
    AgendaItem(
      id: 'a4',
      timeLabel: '18.30',
      title: 'Makan malam',
      subtitle: 'Porsi seimbang sebelum 19.30',
      agent: AgentDomain.nutrition,
    ),
    AgendaItem(
      id: 'a5',
      timeLabel: '22.00',
      title: 'Bersiap tidur',
      subtitle: 'Matikan gadget 30 menit awal',
      agent: AgentDomain.behavioral,
    ),
  ];

  List<WeeklyRoutine> weeklyRoutines = const [
    WeeklyRoutine(
      id: 'r1',
      title: 'Jogging ringan',
      dayOfWeek: 'Senin',
      timeLabel: '06.00',
      durationMinutes: 30,
      icon: Icons.directions_run,
    ),
    WeeklyRoutine(
      id: 'r2',
      title: 'Bersepeda',
      dayOfWeek: 'Jumat',
      timeLabel: '06.00',
      durationMinutes: 40,
      icon: Icons.directions_bike,
    ),
  ];

  /// Ensures the calendar always has a rolling two-week agenda window.
  void ensureAgendaWindow() {
    final today = _dateOnly(DateTime.now());
    final horizon = today.add(const Duration(days: 14));
    final latestDate = agendas.isEmpty
        ? today.subtract(const Duration(days: 1))
        : agendas
              .map((item) => item.agendaDate)
              .reduce((latest, date) => date.isAfter(latest) ? date : latest);

    // Extend the window when it is empty or the remaining range is almost over.
    if (latestDate.isAfter(today.add(const Duration(days: 3)))) return;

    var nextDate = latestDate.isBefore(today)
        ? today
        : latestDate.add(const Duration(days: 1));
    var sequence = 0;
    while (!nextDate.isAfter(horizon)) {
      _addGeneratedDailyAgendas(nextDate, sequence);
      sequence++;
      nextDate = nextDate.add(const Duration(days: 1));
    }
    notifyListeners();
  }

  DateTime _dateOnly(DateTime date) =>
      DateTime(date.year, date.month, date.day);

  void _addGeneratedDailyAgendas(DateTime date, int sequence) {
    final dateKey =
        '${date.year}${date.month.toString().padLeft(2, '0')}'
        '${date.day.toString().padLeft(2, '0')}';
    final templates = [
      (
        time: '06.00',
        title: 'Jogging ringan',
        subtitle: '30 menit · Latihan pagi',
        agent: AgentDomain.fitness,
      ),
      (
        time: '12.00',
        title: 'Makan siang',
        subtitle: 'Menu rendah asam',
        agent: AgentDomain.nutrition,
      ),
      (
        time: '15.30',
        title: 'Camilan ringan',
        subtitle: 'Pisang atau biskuit gandum',
        agent: AgentDomain.medical,
      ),
      (
        time: '18.30',
        title: 'Makan malam',
        subtitle: 'Porsi seimbang sebelum 19.30',
        agent: AgentDomain.nutrition,
      ),
      (
        time: '22.00',
        title: 'Bersiap tidur',
        subtitle: 'Matikan gadget 30 menit awal',
        agent: AgentDomain.behavioral,
      ),
    ];

    for (var index = 0; index < templates.length; index++) {
      final template = templates[index];
      agendas.add(
        AgendaItem(
          id: 'generated_${dateKey}_${sequence}_$index',
          agendaDate: date,
          timeLabel: template.time,
          title: template.title,
          subtitle: template.subtitle,
          agent: template.agent,
        ),
      );
    }
  }

  List<MealLog> loggedMeals = [];

  // Riwayat dimulai ketika berat pengguna selesai diisi pada onboarding.
  // Tidak ada data chart contoh; setiap titik berasal dari input pengguna.
  List<WeightEntry> weightHistory = [];

  void initializeWeightHistoryFromProfile() {
    if (weightHistory.isNotEmpty) return;
    final now = DateTime.now();
    weightHistory.add(
      WeightEntry(
        dateLabel: _formatWeightDate(now),
        weightKg: profile.weightKg,
        deltaKg: 0,
        recordedAt: now,
      ),
    );
    notifyListeners();
    _persistWeightEntry(weightHistory.last);
  }

  static String _formatWeightDate(DateTime date) {
    const months = [
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'Mei',
      'Jun',
      'Jul',
      'Agu',
      'Sep',
      'Okt',
      'Nov',
      'Des',
    ];
    return '${date.day} ${months[date.month - 1]} ${date.year}';
  }

  DateTime _todayOnly() {
    final now = DateTime.now();
    return DateTime(now.year, now.month, now.day);
  }

  bool _isToday(DateTime date) {
    final today = _todayOnly();
    return date.year == today.year &&
        date.month == today.month &&
        date.day == today.day;
  }

  List<MealLog> get todayMealLogs =>
      loggedMeals.where((meal) => _isToday(meal.loggedAt)).toList();

  int get consumedCalories =>
      todayMealLogs.fold(0, (sum, item) => sum + item.caloriesKcal);

  double get consumedProtein =>
      todayMealLogs.fold(0, (sum, item) => sum + item.proteinG);

  int get remainingCalories =>
      (targetCalories - consumedCalories).clamp(0, targetCalories);

  double get latestWeight =>
      weightHistory.isNotEmpty ? weightHistory.last.weightKg : profile.weightKg;

  double get totalWeightDrop {
    if (weightHistory.length < 2) return 0;
    return weightHistory.first.weightKg - weightHistory.last.weightKg;
  }

  int get consistencyDays {
    if (weightHistory.isEmpty) return 0;
    final dates =
        weightHistory
            .map(
              (entry) => DateTime(
                entry.recordedAt.year,
                entry.recordedAt.month,
                entry.recordedAt.day,
              ),
            )
            .toSet()
            .toList()
          ..sort((a, b) => b.compareTo(a));
    var days = 1;
    for (var index = 1; index < dates.length; index++) {
      if (dates[index - 1].difference(dates[index]).inDays != 1) break;
      days++;
    }
    return days;
  }

  String get progressAiEvaluation {
    final progressMessages = deliberationMessages.where(
      (message) => message.agent == AgentDomain.progress,
    );
    if (progressMessages.isNotEmpty) return progressMessages.last.message;
    return progressEvalNote;
  }

  List<RecommendedMeal> get safeRecommendedMeals {
    if (nutritionRecommendations.isNotEmpty) return nutritionRecommendations;

    final mealCalories = (targetCalories * 0.25).round();
    final mealProtein = (targetProteinG * 0.25).roundToDouble();
    final conditionNote = profile.medicalHistory.isEmpty
        ? 'sesuai target harianmu'
        : 'disesuaikan dengan ${profile.medicalHistory.join(', ')}';
    return [
      RecommendedMeal(
        id: 'profile_fallback_1',
        name: 'Menu seimbang $conditionNote',
        caloriesKcal: mealCalories,
        proteinG: mealProtein,
      ),
      RecommendedMeal(
        id: 'profile_fallback_2',
        name: profile.dietPreference == 'Vegetarian'
            ? 'Tahu dan sayur kukus'
            : 'Ayam dan sayur kukus',
        caloriesKcal: (mealCalories * 0.9).round(),
        proteinG: mealProtein,
      ),
    ];
  }

  int get filteredOutMealsCount => 0;

  Future<void> refreshNutritionRecommendations() async {
    if (isLoadingNutritionRecommendations) return;
    isLoadingNutritionRecommendations = true;
    notifyListeners();
    try {
      String? userId;
      if (AppConfig.isSupabaseConfigured) {
        userId = Supabase.instance.client.auth.currentUser?.id;
      }
      final result = await _apiService.runMultiAgentConsultation(
        profile,
        userId: userId,
      );
      if (result != null) {
        _updateNutritionRecommendations(result['today_plan']);
      }
    } finally {
      isLoadingNutritionRecommendations = false;
      notifyListeners();
    }
  }

  void _updateNutritionRecommendations(dynamic rawPlan) {
    if (rawPlan is! Map || rawPlan['nutrition'] is! List) return;
    final nutritionItems = (rawPlan['nutrition'] as List)
        .map((item) => item.toString().trim())
        .where((item) => item.isNotEmpty)
        .toList();
    if (nutritionItems.isEmpty) return;

    final calorieFallback = (targetCalories / nutritionItems.length).round();
    final proteinFallback = targetProteinG / nutritionItems.length;
    nutritionRecommendations = nutritionItems.asMap().entries.map((entry) {
      final text = entry.value;
      final calories =
          _firstNumber(text, r'(\d{2,4})\s*(?:kkal|kalori)') ?? calorieFallback;
      final protein =
          _firstNumber(text, r'(\d+(?:[.,]\d+)?)\s*g\s*(?:protein)?') ??
          proteinFallback.round();
      return RecommendedMeal(
        id: 'ai_nutrition_${DateTime.now().millisecondsSinceEpoch}_${entry.key}',
        name: text,
        caloriesKcal: calories,
        proteinG: protein.toDouble(),
      );
    }).toList();
  }

  int? _firstNumber(String text, String pattern) {
    final match = RegExp(pattern, caseSensitive: false).firstMatch(text);
    if (match == null) return null;
    return int.tryParse(match.group(1)!.replaceAll(',', '.').split('.').first);
  }

  void fillSampleData() {
    profile = UserProfile(
      displayName: 'Budi Santoso',
      email: 'budi@sehat.id',
      sex: 'male',
      age: 24,
      heightCm: 170,
      weightKg: 72,
      targetWeightKg: 66,
      foodAllergies: ['Kacang', 'Seafood'],
      medicalHistory: ['Maag'],
    );
    notifyListeners();
  }

  Future<void> signUpOrContinue({
    required String name,
    required String email,
    required String password,
  }) async {
    profile.displayName = name.trim().isEmpty ? 'Nirel' : name.trim();
    profile.email = email.trim().isEmpty ? 'nirel@contoh.id' : email.trim();

    if (AppConfig.isSupabaseConfigured) {
      try {
        await Supabase.instance.client.auth.signUp(
          email: profile.email,
          password: password,
          data: {'display_name': profile.displayName},
        );
      } catch (_) {
        // Prototype resilience: allow continuing even if auth user already exists.
      }
    }
    notifyListeners();
  }

  Future<void> runMultiAgentDeliberation() async {
    isDeliberating = true;
    usedLiveAi = false;
    latestDeliberationSummary = null;
    deliberationMessages = _buildLocalDeliberationPreview();
    notifyListeners();

    String? userId;
    if (AppConfig.isSupabaseConfigured) {
      userId = Supabase.instance.client.auth.currentUser?.id;
    }

    final liveResult = await _apiService.runMultiAgentConsultation(
      profile,
      userId: userId,
    );

    if (liveResult != null && liveResult['agent_reasoning'] is Map) {
      usedLiveAi = true;
      final cal = liveResult['daily_calorie_target_kcal'];
      final prot = liveResult['daily_protein_target_g'];
      if (cal is num) targetCalories = cal.round();
      if (prot is num) targetProteinG = prot.toDouble();
      if (liveResult['medical_veto_triggered'] is bool) {
        medicalVetoTriggered = liveResult['medical_veto_triggered'] as bool;
      }
      if (liveResult['medical_adjustment_note'] is String &&
          (liveResult['medical_adjustment_note'] as String).isNotEmpty) {
        medicalAdjustmentDetail =
            liveResult['medical_adjustment_note'] as String;
      }
      if (liveResult['summary'] is String &&
          (liveResult['summary'] as String).isNotEmpty) {
        coordinatorBanner = liveResult['summary'] as String;
      }
      _updateNutritionRecommendations(liveResult['today_plan']);

      final feed = liveResult['deliberation_feed'];
      final reasoning = liveResult['agent_reasoning'] as Map<String, dynamic>;
      if (feed is List && feed.isNotEmpty) {
        deliberationMessages = [
          AgentDeliberationMessage(
            agent: AgentDomain.coordinator,
            tag: 'Baru saja',
            message:
                'Profil diterima: ${profile.age} tahun, ${profile.heightCm.round()} cm, ${profile.weightKg.round()} kg (BMI ${profile.bmi.toStringAsFixed(1).replaceAll('.', ',')}). Saya minta usulan dari setiap agen.',
          ),
          ...feed.map((item) {
            final map = item as Map<String, dynamic>;
            final agentName = map['agent']?.toString() ?? 'Coordinator';
            final domain = _domainFromName(agentName);
            final rawDetails = reasoning[agentName] as Map<String, dynamic>?;
            return AgentDeliberationMessage(
              agent: domain,
              tag: map['tag']?.toString() ?? 'Usulan',
              message: map['summary']?.toString() ?? '',
              fullRationale: rawDetails?['auditable_rationale']?.toString(),
              modelUsed: map['model_used']?.toString(),
              providerUsed: map['provider_used']?.toString(),
              latencyMs: map['latency_ms'] is num
                  ? (map['latency_ms'] as num).round()
                  : null,
            );
          }),
        ];
      }
      lastProviderSummary = (liveResult['fallback_triggered'] == true)
          ? 'OpenRouter (Failover)'
          : 'Gemini / OpenRouter';
      latestDeliberationSummary = liveResult['summary']?.toString();
      _applyAiAgenda(liveResult['today_plan']);
    } else {
      // Deterministic clinical baseline when API keys are not yet filled.
      targetCalories = _estimateTargetCalories();
      targetProteinG = (profile.weightKg * 1.4).roundToDouble();
      medicalVetoTriggered =
          profile.medicalHistory.isNotEmpty || profile.foodAllergies.isNotEmpty;
      deliberationMessages = _buildLocalDeliberationPreview();
      lastProviderSummary = _apiService.lastError == null
          ? 'Mode Simulasi Lokal (backend tidak memberikan hasil AI)'
          : 'Mode Simulasi Lokal â€” ${_apiService.lastError}';
    }

    isDeliberating = false;
    notifyListeners();
  }

  int _estimateTargetCalories() {
    final bmr = profile.sex == 'male'
        ? (10 * profile.weightKg) +
              (6.25 * profile.heightCm) -
              (5 * profile.age) +
              5
        : (10 * profile.weightKg) +
              (6.25 * profile.heightCm) -
              (5 * profile.age) -
              161;
    final factor = switch (profile.activityLevel.toLowerCase()) {
      'rendah' => 1.25,
      'tinggi' => 1.6,
      _ => 1.45,
    };
    final tdee = (bmr * factor).round();
    final hasMaag = profile.medicalHistory.any(
      (c) => c.toLowerCase().contains('maag'),
    );
    if (profile.goal == 'Turunkan berat badan') {
      return (tdee - (hasMaag ? 300 : 500)).clamp(1400, 3500);
    }
    if (profile.goal == 'Bentuk otot') {
      return (tdee + 250).clamp(1600, 4000);
    }
    return tdee;
  }

  List<AgentDeliberationMessage> _buildLocalDeliberationPreview() {
    final allergiesStr = profile.foodAllergies.isEmpty
        ? 'tidak ada alergi'
        : 'alergi ${profile.foodAllergies.join(', ').toLowerCase()}';
    final condStr = profile.medicalHistory.isEmpty
        ? 'tanpa riwayat kondisi khusus'
        : 'riwayat ${profile.medicalHistory.join(', ').toLowerCase()}';
    final hasMaag = profile.medicalHistory.any(
      (c) => c.toLowerCase().contains('maag'),
    );
    final workoutHour = profile.busiestTime == 'Siang' ? '06.00' : '17.00';

    return [
      AgentDeliberationMessage(
        agent: AgentDomain.coordinator,
        tag: 'Baru saja',
        message:
            'Profil diterima: ${profile.age} tahun, ${profile.heightCm.round()} cm, ${profile.weightKg.round()} kg (BMI ${profile.bmi.toStringAsFixed(1).replaceAll('.', ',')}). Saya minta usulan dari setiap agen.',
      ),
      AgentDeliberationMessage(
        agent: AgentDomain.nutrition,
        tag: 'Usulan 1',
        message:
            'Kebutuhan energimu sekitar ${_estimateTargetCalories() + (hasMaag ? 300 : 500)} kkal per hari. Saya usulkan defisit ${hasMaag ? 500 : 300} kkal.',
      ),
      AgentDeliberationMessage(
        agent: AgentDomain.medical,
        tag: 'Koreksi',
        message: hasMaag
            ? 'Tahan dulu, ada riwayat maag dan $allergiesStr. Saya batasi defisit menjadi 300 kkal dan makan dibagi 4 kali sehari.'
            : 'Kondisi tercatat ($condStr, $allergiesStr). Semua menu dan intensitas disaring demi keamanan.',
      ),
      const AgentDeliberationMessage(
        agent: AgentDomain.fitness,

        tag: 'Usulan 2',
        message: 'Saya usulkan 4 sesi per minggu: jogging ringan, bersepeda, latihan beban.',
      ),
      AgentDeliberationMessage(
        agent: AgentDomain.behavioral,
        tag: 'Penyesuaian',
        message:
            'Waktu tersibukmu ${profile.busiestTime.toLowerCase()}, jadi latihan saya letakkan pukul $workoutHour.',
      ),
    ];
  }

  void _applyAiAgenda(dynamic rawPlan) {
    if (rawPlan is! Map) return;
    final today = DateTime.now();
    agendas.removeWhere(
      (item) =>
          item.agendaDate.year == today.year &&
          item.agendaDate.month == today.month &&
          item.agendaDate.day == today.day &&
          item.id.startsWith('ai_'),
    );

    final sections = <String, AgentDomain>{
      'nutrition': AgentDomain.nutrition,
      'movement': AgentDomain.fitness,
      'habit': AgentDomain.behavioral,
    };
    var sequence = 0;
    for (final entry in sections.entries) {
      final values = rawPlan[entry.key];
      if (values is! List) continue;
      for (final value in values) {
        final title = value.toString().trim();
        if (title.isEmpty) continue;
        agendas.add(
          AgendaItem(
            id: 'ai_${today.millisecondsSinceEpoch}_${sequence++}',
            agendaDate: today,
            timeLabel: entry.key == 'movement' ? '06.00' : 'Hari ini',
            title: title,
            subtitle: 'Rencana ${entry.key} dari AI',
            agent: entry.value,
          ),
        );
      }
    }
  }

  AgentDomain _domainFromName(String name) {
    final lower = name.toLowerCase();
    if (lower.contains('medical')) return AgentDomain.medical;
    if (lower.contains('nutrition')) return AgentDomain.nutrition;
    if (lower.contains('fitness')) return AgentDomain.fitness;
    if (lower.contains('behavioral')) return AgentDomain.behavioral;
    if (lower.contains('progress')) return AgentDomain.progress;
    return AgentDomain.coordinator;
  }

  void toggleAgenda(String id) {
    final idx = agendas.indexWhere((a) => a.id == id);
    if (idx != -1) {
      agendas[idx].isCompleted = !agendas[idx].isCompleted;
      notifyListeners();
    }
  }

  void addAgenda({
    required String timeLabel,
    required String title,
    required String subtitle,
    required AgentDomain agent,
    DateTime? agendaDate,
  }) {
    agendas.add(
      AgendaItem(
        id: 'a_${DateTime.now().millisecondsSinceEpoch}',
        timeLabel: timeLabel,
        title: title,
        subtitle: subtitle,
        agent: agent,
        agendaDate: agendaDate,
      ),
    );
    notifyListeners();
  }

  void addMealLog({
    required String name,
    required int caloriesKcal,
    required double proteinG,
    String safetyStatus = 'safe',
    String? note,
  }) {
    loggedMeals.add(
      MealLog(
        id: 'm_${DateTime.now().millisecondsSinceEpoch}',
        name: name,
        caloriesKcal: caloriesKcal,
        proteinG: proteinG,
        safetyStatus: safetyStatus,
        note: note,
        loggedAt: DateTime.now(),
      ),
    );
    notifyListeners();
  }

  void removeMealLog(String id) {
    loggedMeals.removeWhere((m) => m.id == id);
    notifyListeners();
  }

  Future<Map<String, dynamic>> scanFoodPhoto({
    required Uint8List imageBytes,
    required String mimeType,
  }) async {
    String? userId;
    if (AppConfig.isSupabaseConfigured) {
      userId = Supabase.instance.client.auth.currentUser?.id;
    }
    final live = await _apiService.analyzeFoodPhoto(
      imageBytes: imageBytes,
      mimeType: mimeType,
      profile: profile,
      userId: userId,
    );
    if (live != null) {
      return live;
    }
    // Safe fallback response if backend/API keys are not filled yet.
    return {
      'food_name': 'Makanan terdeteksi (estimasi lokal)',
      'estimated_portion': 'Porsi standar',
      'calories_kcal': 0,
      'protein_g': 0,
      'carbs_g': 0,
      'fat_g': 0,
      'is_safe': true,
      'medical_safety_status': 'caution',
      'medical_warning': 'AI Nutrisi belum tersedia. Periksa kembali estimasi sebelum mencatat.',
      'nutrition_note': 'Hasil sementara karena layanan AI belum tersedia.',
      'provider_used': 'local-preview',
    };
  }

  void addWeightEntry(double newWeight) {
    if (weightHistory.isEmpty) {
      initializeWeightHistoryFromProfile();
    }
    final prev = latestWeight;
    final delta = double.parse((newWeight - prev).toStringAsFixed(1));
    final now = DateTime.now();
    const months = [
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'Mei',
      'Jun',
      'Jul',
      'Agu',
      'Sep',
      'Okt',
      'Nov',
      'Des',
    ];
    final label = '${now.day} ${months[now.month - 1]} ${now.year}';
    weightHistory.add(
      WeightEntry(
        dateLabel: label,
        weightKg: newWeight,
        deltaKg: delta,
        recordedAt: now,
      ),
    );
    profile.weightKg = newWeight;
    notifyListeners();
    _persistWeightEntry(weightHistory.last);
  }

  Future<void> _persistWeightEntry(WeightEntry entry) async {
    if (!AppConfig.isSupabaseConfigured) return;
    try {
      final userId = Supabase.instance.client.auth.currentUser?.id;
      if (userId == null) return;
      await Supabase.instance.client.from('weight_logs').insert({
        'user_id': userId,
        'recorded_date': entry.recordedAt.toIso8601String().split('T').first,
        'weight_kg': entry.weightKg,
        'delta_kg': entry.deltaKg,
      });
    } catch (_) {
      // Chart tetap dapat digunakan secara lokal jika sinkronisasi gagal.
    }
  }

  void resetAllData() {
    profile = UserProfile();
    loggedMeals = [];
    weightHistory = [];
    deliberationMessages = [];
    notifyListeners();
  }
}
