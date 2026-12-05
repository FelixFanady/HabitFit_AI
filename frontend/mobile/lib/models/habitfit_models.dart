import 'package:flutter/material.dart';

import '../theme/habitfit_theme.dart';

enum AgentDomain {
  coordinator,
  nutrition,
  medical,
  fitness,
  behavioral,
  progress,
}

extension AgentDomainMeta on AgentDomain {
  String get label {
    switch (this) {
      case AgentDomain.coordinator:
        return 'Coordinator';
      case AgentDomain.nutrition:
        return 'Nutrisi';
      case AgentDomain.medical:
        return 'Medis';
      case AgentDomain.fitness:
        return 'Fitness';
      case AgentDomain.behavioral:
        return 'Kebiasaan';
      case AgentDomain.progress:
        return 'Progres';
    }
  }

  String get fullName {
    switch (this) {
      case AgentDomain.coordinator:
        return 'Central Coordinator';
      case AgentDomain.nutrition:
        return 'Nutrition AI';
      case AgentDomain.medical:
        return 'Medical AI';
      case AgentDomain.fitness:
        return 'Fitness AI';
      case AgentDomain.behavioral:
        return 'Behavioral AI';
      case AgentDomain.progress:
        return 'Progress AI';
    }
  }

  Color get color {
    switch (this) {
      case AgentDomain.coordinator:
        return HabitFitColors.coordinator;
      case AgentDomain.nutrition:
        return HabitFitColors.nutrition;
      case AgentDomain.medical:
        return HabitFitColors.medical;
      case AgentDomain.fitness:
        return HabitFitColors.fitness;
      case AgentDomain.behavioral:
        return HabitFitColors.behavioral;
      case AgentDomain.progress:
        return HabitFitColors.progress;
    }
  }

  Color get tint {
    switch (this) {
      case AgentDomain.coordinator:
        return HabitFitColors.softBlueTint;
      case AgentDomain.nutrition:
        return HabitFitColors.nutritionTint;
      case AgentDomain.medical:
        return HabitFitColors.medicalTint;
      case AgentDomain.fitness:
        return HabitFitColors.fitnessTint;
      case AgentDomain.behavioral:
        return HabitFitColors.behavioralTint;
      case AgentDomain.progress:
        return HabitFitColors.progressTint;
    }
  }
}

class UserProfile {
  String displayName;
  String email;
  String sex; // 'male' | 'female'
  int age;
  double heightCm;
  double weightKg;
  double targetWeightKg;
  List<String> foodAllergies;
  List<String> medicalHistory;
  String dietPreference; // 'Bebas' | 'Vegetarian'
  String activityLevel; // 'Rendah' | 'Sedang' | 'Tinggi'
  String wakeTime;
  String busiestTime; // 'Pagi' | 'Siang' | 'Sore' | 'Malam'
  String goal; // 'Turunkan berat badan' | 'Bentuk otot' | 'Tetap bugar'

  UserProfile({
    this.displayName = 'Nirel',
    this.email = 'nirel@contoh.id',
    this.sex = 'male',
    this.age = 22,
    this.heightCm = 170,
    this.weightKg = 72,
    this.targetWeightKg = 66,
    List<String>? foodAllergies,
    List<String>? medicalHistory,
    this.dietPreference = 'Bebas',
    this.activityLevel = 'Sedang',
    this.wakeTime = '05:30',
    this.busiestTime = 'Siang',
    this.goal = 'Turunkan berat badan',
  }) : foodAllergies = foodAllergies ?? ['Kacang', 'Seafood'],
       medicalHistory = medicalHistory ?? ['Maag'];

  double get bmi {
    final meters = heightCm / 100;
    if (meters <= 0) return 0;
    return weightKg / (meters * meters);
  }

  String get bmiCategory {
    final val = bmi;
    if (val < 18.5) return 'Kurang';
    if (val < 25.0) return 'Normal';
    if (val < 30.0) return 'Kelebihan';
    return 'Obesitas';
  }

  Map<String, dynamic> toBackendPayload() {
    return {
      'profile': {
        'age': age,
        'sex': sex,
        'height_cm': heightCm,
        'weight_kg': weightKg,
        'target_weight_kg': targetWeightKg,
        'goal': goal,
        'activity_level': activityLevel.toLowerCase(),
        'dietary_preferences': [dietPreference.toLowerCase()],
        'food_allergies': foodAllergies.map((e) => e.toLowerCase()).toList(),
        'medical_history': medicalHistory.map((e) => e.toLowerCase()).toList(),
        'country': 'Indonesia',
      },
      'daily_context': {
        'preferred_workout_time': '06:00',
        'available_minutes': 30,
        'sleep_last_night': {'wake_time': wakeTime},
        'busiest_time': busiestTime.toLowerCase(),
      },
      'privacy': {'health_data_consent': true},
    };
  }
}

class AgendaItem {
  final String id;
  final String timeLabel;
  final String title;
  final String subtitle;
  final AgentDomain agent;
  final DateTime agendaDate;
  bool isCompleted;

  AgendaItem({
    required this.id,
    required this.timeLabel,
    required this.title,
    required this.subtitle,
    required this.agent,
    DateTime? agendaDate,
    this.isCompleted = false,
  }) : agendaDate = DateTime(
         (agendaDate ?? DateTime.now()).year,
         (agendaDate ?? DateTime.now()).month,
         (agendaDate ?? DateTime.now()).day,
       );
}

class WeeklyRoutine {
  final String id;
  final String title;
  final String dayOfWeek;
  final String timeLabel;
  final int durationMinutes;
  final IconData icon;

  const WeeklyRoutine({
    required this.id,
    required this.title,
    required this.dayOfWeek,
    required this.timeLabel,
    required this.durationMinutes,
    required this.icon,
  });
}

class MealLog {
  final String id;
  final String name;
  final int caloriesKcal;
  final double proteinG;
  final String safetyStatus; // 'safe' | 'caution' | 'veto'
  final String? note;
  final DateTime loggedAt;

  MealLog({
    required this.id,
    required this.name,
    required this.caloriesKcal,
    required this.proteinG,
    this.safetyStatus = 'safe',
    this.note,
    DateTime? loggedAt,
  }) : loggedAt = loggedAt ?? DateTime.now();
}

class RecommendedMeal {
  final String id;
  final String name;
  final int caloriesKcal;
  final double proteinG;
  final bool isSpicy;
  final List<String> allergens;
  final List<String> contraindications;

  const RecommendedMeal({
    required this.id,
    required this.name,
    required this.caloriesKcal,
    required this.proteinG,
    this.isSpicy = false,
    this.allergens = const [],
    this.contraindications = const [],
  });
}

class WeightEntry {
  final String dateLabel;
  final double weightKg;
  final double deltaKg;
  final DateTime recordedAt;

  WeightEntry({
    required this.dateLabel,
    required this.weightKg,
    required this.deltaKg,
    DateTime? recordedAt,
  }) : recordedAt = recordedAt ?? DateTime.now();
}

class AgentDeliberationMessage {
  final AgentDomain agent;
  final String tag;
  final String message;
  final String? fullRationale;
  final String? modelUsed;
  final String? providerUsed;
  final int? latencyMs;

  const AgentDeliberationMessage({
    required this.agent,
    required this.tag,
    required this.message,
    this.fullRationale,
    this.modelUsed,
    this.providerUsed,
    this.latencyMs,
  });
}
