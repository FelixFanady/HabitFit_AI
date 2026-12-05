import 'package:flutter/material.dart';

/// Strict Flat Structuralism design tokens derived from DESIGN.md.
class HabitFitColors {
  HabitFitColors._();

  static const Color canvas = Color(0xFFF4F5F7);
  static const Color surface = Color(0xFFFFFFFF);
  static const Color border = Color(0xFFE6E9ED);

  static const Color textPrimary = Color(0xFF16202E);
  static const Color textSecondary = Color(0xFF6B7684);

  static const Color primaryOrange = Color(0xFFF2683C);
  static const Color primaryOrangeDark = Color(0xFFD9542A);
  static const Color softOrangeTint = Color(0xFFFDEEE8);

  static const Color primaryBlue = Color(0xFF2457A6);
  static const Color softBlueTint = Color(0xFFEAF0F8);

  // Domain-Specific Agent Tokens
  static const Color coordinator = Color(0xFF16202E);
  static const Color nutrition = Color(0xFF2E7D5B);
  static const Color nutritionTint = Color(0xFFEAF5EE);
  static const Color medical = Color(0xFFC0392B);
  static const Color medicalTint = Color(0xFFFBEBEB);
  static const Color fitness = Color(0xFF2457A6);
  static const Color fitnessTint = Color(0xFFEAF0F8);
  static const Color behavioral = Color(0xFFF2683C);
  static const Color behavioralTint = Color(0xFFFDEEE8);
  static const Color progress = Color(0xFF6B7684);
  static const Color progressTint = Color(0xFFF4F5F7);
}

class HabitFitTheme {
  HabitFitTheme._();

  static ThemeData light() {
    return ThemeData(
      useMaterial3: true,
      scaffoldBackgroundColor: HabitFitColors.canvas,
      colorScheme: const ColorScheme.light(
        primary: HabitFitColors.primaryOrange,
        onPrimary: Colors.white,
        secondary: HabitFitColors.primaryBlue,
        onSecondary: Colors.white,
        surface: HabitFitColors.surface,
        onSurface: HabitFitColors.textPrimary,
        error: HabitFitColors.medical,
        onError: Colors.white,
      ),
      appBarTheme: const AppBarTheme(
        backgroundColor: HabitFitColors.canvas,
        foregroundColor: HabitFitColors.textPrimary,
        elevation: 0,
        scrolledUnderElevation: 0,
        centerTitle: false,
      ),
      cardTheme: CardThemeData(
        color: HabitFitColors.surface,
        elevation: 0,
        margin: EdgeInsets.zero,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(14),
          side: const BorderSide(color: HabitFitColors.border, width: 1),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: HabitFitColors.surface,
        contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(10),
          borderSide: const BorderSide(color: HabitFitColors.border, width: 1),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(10),
          borderSide: const BorderSide(color: HabitFitColors.border, width: 1),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(10),
          borderSide: const BorderSide(color: HabitFitColors.primaryOrange, width: 1.5),
        ),
        hintStyle: const TextStyle(color: HabitFitColors.textSecondary, fontSize: 14),
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: HabitFitColors.primaryOrange,
          foregroundColor: Colors.white,
          elevation: 0,
          shadowColor: Colors.transparent,
          minimumSize: const Size.fromHeight(48),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
          textStyle: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          backgroundColor: HabitFitColors.surface,
          foregroundColor: HabitFitColors.textPrimary,
          elevation: 0,
          minimumSize: const Size.fromHeight(48),
          side: const BorderSide(color: HabitFitColors.border, width: 1),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
          textStyle: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600),
        ),
      ),
    );
  }
}
