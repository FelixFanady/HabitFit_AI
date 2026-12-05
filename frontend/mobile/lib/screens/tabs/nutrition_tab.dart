import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';

import '../../state/habitfit_store.dart';
import '../../theme/habitfit_theme.dart';
import '../../widgets/habitfit_components.dart';

class NutritionTab extends StatefulWidget {
  final HabitFitStore store;
  const NutritionTab({super.key, required this.store});

  @override
  State<NutritionTab> createState() => _NutritionTabState();
}

class _NutritionTabState extends State<NutritionTab> {
  final ImagePicker _picker = ImagePicker();
  bool _scanning = false;

  Future<void> _scanFoodPhoto() async {
    final file = await _picker.pickImage(
      source: ImageSource.gallery,
      maxWidth: 1024,
      imageQuality: 80,
    );
    if (file == null) return;

    setState(() => _scanning = true);
    final bytes = await file.readAsBytes();
    final result = await widget.store.scanFoodPhoto(
      imageBytes: bytes,
      mimeType: 'image/jpeg',
    );
    if (!mounted) return;
    setState(() => _scanning = false);

    final name = result['food_name']?.toString() ?? 'Makanan terdeteksi';
    final kcal = (result['calories_kcal'] as num?)?.round() ?? 350;
    final protein = (result['protein_g'] as num?)?.toDouble() ?? 20;
    final safetyStatus = result['medical_safety_status']?.toString() ?? 'safe';
    final warning = result['medical_warning']?.toString() ?? '';

    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Hasil Food Vision AI'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              name,
              style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
            ),
            const SizedBox(height: 6),
            Text('$kcal kkal · Protein ${protein.round()} g'),
            if (warning.isNotEmpty) ...[
              const SizedBox(height: 10),
              Container(
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: safetyStatus == 'safe'
                      ? HabitFitColors.nutritionTint
                      : HabitFitColors.medicalTint,
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Text(
                  warning,
                  style: TextStyle(
                    fontSize: 12,
                    color: safetyStatus == 'safe'
                        ? HabitFitColors.nutrition
                        : HabitFitColors.medical,
                  ),
                ),
              ),
            ],
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Tutup'),
          ),
          ElevatedButton(
            onPressed: () {
              widget.store.addMealLog(
                name: name,
                caloriesKcal: kcal,
                proteinG: protein,
                safetyStatus: safetyStatus,
              );
              Navigator.pop(ctx);
            },
            child: const Text('Catat ke hari ini'),
          ),
        ],
      ),
    );
  }

  Future<void> _showManualAddDialog() async {
    final nameCtrl = TextEditingController();
    final calCtrl = TextEditingController(text: '350');
    final protCtrl = TextEditingController(text: '20');

    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Tambah menu manual'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(
              controller: nameCtrl,
              decoration: const InputDecoration(hintText: 'Nama makanan'),
            ),
            const SizedBox(height: 8),
            TextField(
              controller: calCtrl,
              keyboardType: TextInputType.number,
              decoration: const InputDecoration(
                hintText: 'Kalori',
                suffixText: 'kkal',
              ),
            ),
            const SizedBox(height: 8),
            TextField(
              controller: protCtrl,
              keyboardType: TextInputType.number,
              decoration: const InputDecoration(
                hintText: 'Protein',
                suffixText: 'g',
              ),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Batal'),
          ),
          ElevatedButton(
            onPressed: () {
              if (nameCtrl.text.trim().isNotEmpty) {
                widget.store.addMealLog(
                  name: nameCtrl.text.trim(),
                  caloriesKcal: int.tryParse(calCtrl.text) ?? 300,
                  proteinG: double.tryParse(protCtrl.text) ?? 15,
                );
              }
              Navigator.pop(ctx);
            },
            child: const Text('Tambah'),
          ),
        ],
      ),
    );
  }

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted && widget.store.nutritionRecommendations.isEmpty) {
        widget.store.refreshNutritionRecommendations();
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final store = widget.store;
    final calPercent = store.targetCalories > 0
        ? (store.consumedCalories / store.targetCalories).clamp(0.0, 1.0)
        : 0.0;
    final proteinPercent = store.targetProteinG > 0
        ? (store.consumedProtein / store.targetProteinG).clamp(0.0, 1.0)
        : 0.0;
    final proteinGap = (store.targetProteinG - store.consumedProtein)
        .clamp(0, 999)
        .round();
    final safeMeals = store.nutritionRecommendations.isNotEmpty
        ? store.nutritionRecommendations
        : store.safeRecommendedMeals;
    final todayMeals = store.todayMealLogs;
    final recommendationHint = safeMeals.isNotEmpty
        ? safeMeals.first.name
        : 'menu yang sesuai target harianmu';

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        const Text(
          'Nutrisi',
          style: TextStyle(fontSize: 24, fontWeight: FontWeight.w700),
        ),
        const SizedBox(height: 4),
        const Text(
          'Menu dipantau Medical AI sesuai alergi dan kondisimu.',
          style: TextStyle(fontSize: 13, color: HabitFitColors.textSecondary),
        ),
        const SizedBox(height: 16),
        FlatCard(
          child: Column(
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Expanded(
                    child: Text(
                      'Ringkasan hari ini',
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 10,
                      vertical: 3,
                    ),
                    decoration: BoxDecoration(
                      color: HabitFitColors.softBlueTint,
                      borderRadius: BorderRadius.circular(9999),
                    ),
                    child: const Text(
                      'Target Harian',
                      style: TextStyle(
                        fontSize: 10,
                        fontWeight: FontWeight.w600,
                        color: HabitFitColors.primaryBlue,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 14),
              Row(
                children: [
                  CalorieRingWidget(
                    consumed: store.consumedCalories,
                    target: store.targetCalories,
                    size: 104,
                    subLabel: 'dari ${store.targetCalories} kkal',
                  ),
                  const SizedBox(width: 16),
                  Expanded(
                    child: Column(
                      children: [
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            const Text(
                              'Protein',
                              style: TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                            Text(
                              '${store.consumedProtein.round()} / ${store.targetProteinG.round()} g',
                              style: const TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w600,
                                color: HabitFitColors.primaryBlue,
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 4),
                        ClipRRect(
                          borderRadius: BorderRadius.circular(9999),
                          child: LinearProgressIndicator(
                            value: proteinPercent,
                            minHeight: 8,
                            backgroundColor: HabitFitColors.softBlueTint,
                            valueColor: const AlwaysStoppedAnimation(
                              HabitFitColors.primaryBlue,
                            ),
                          ),
                        ),
                        const SizedBox(height: 12),
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            const Text(
                              'Kalori harian',
                              style: TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                            Text(
                              '${(calPercent * 100).round()}%',
                              style: const TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w600,
                                color: HabitFitColors.primaryOrange,
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 4),
                        ClipRRect(
                          borderRadius: BorderRadius.circular(9999),
                          child: LinearProgressIndicator(
                            value: calPercent,
                            minHeight: 8,
                            backgroundColor: HabitFitColors.softBlueTint,
                            valueColor: const AlwaysStoppedAnimation(
                              HabitFitColors.primaryOrange,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 14),
              Container(
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: HabitFitColors.softBlueTint,
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Icon(
                      Icons.eco_outlined,
                      size: 18,
                      color: HabitFitColors.nutrition,
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text(
                            'Nutrition AI',
                            style: TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w700,
                              color: HabitFitColors.primaryBlue,
                            ),
                          ),
                          Text(
                            'Protein masih kurang $proteinGap g. Nutrition AI menyarankan: $recommendationHint.',
                            style: const TextStyle(fontSize: 12),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        FlatCard(
          child: Column(
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Text(
                    'Tercatat hari ini',
                    style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700),
                  ),
                  Text(
                    '${todayMeals.length} menu',
                    style: const TextStyle(
                      fontSize: 11,
                      color: HabitFitColors.textSecondary,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              ...todayMeals.map(
                (m) => Padding(
                  padding: const EdgeInsets.symmetric(vertical: 6),
                  child: Row(
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              m.name,
                              style: const TextStyle(
                                fontSize: 14,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            Text(
                              '${m.caloriesKcal} kkal · protein ${m.proteinG.round()} g',
                              style: const TextStyle(
                                fontSize: 12,
                                color: HabitFitColors.textSecondary,
                              ),
                            ),
                          ],
                        ),
                      ),
                      IconButton(
                        onPressed: () => store.removeMealLog(m.id),
                        icon: const Icon(
                          Icons.delete_outline,
                          size: 18,
                          color: HabitFitColors.textSecondary,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 8),
              Row(
                children: [
                  Expanded(
                    child: OutlinedButton.icon(
                      onPressed: _scanning ? null : _scanFoodPhoto,
                      icon: _scanning
                          ? const SizedBox(
                              width: 16,
                              height: 16,
                              child: CircularProgressIndicator(strokeWidth: 2),
                            )
                          : const Icon(Icons.camera_alt_outlined, size: 18),
                      label: const Text(
                        'Scan Foto AI',
                        style: TextStyle(fontSize: 12),
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: ElevatedButton.icon(
                      onPressed: _showManualAddDialog,
                      style: ElevatedButton.styleFrom(
                        backgroundColor: HabitFitColors.softOrangeTint,
                        foregroundColor: HabitFitColors.primaryOrange,
                      ),
                      icon: const Icon(Icons.add, size: 18),
                      label: const Text(
                        'Tambah Manual',
                        style: TextStyle(fontSize: 12),
                      ),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),
        // Alert Bar: Medical AI Filter
        if (store.filteredOutMealsCount > 0)
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: HabitFitColors.medicalTint,
              borderRadius: BorderRadius.circular(14),
              border: Border.all(
                color: HabitFitColors.medical.withValues(alpha: 0.3),
              ),
            ),
            child: Row(
              children: [
                Container(
                  width: 34,
                  height: 34,
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: const Icon(
                    Icons.shield_outlined,
                    color: HabitFitColors.medical,
                    size: 20,
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        '${store.filteredOutMealsCount} menu disembunyikan Medical AI',
                        style: const TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w700,
                          color: HabitFitColors.medical,
                        ),
                      ),
                      Text(
                        'Disaring karena ${store.profile.medicalHistory.join(', ').toLowerCase()} & alergi ${store.profile.foodAllergies.join('/').toLowerCase()}.',
                        style: const TextStyle(
                          fontSize: 11,
                          color: HabitFitColors.textSecondary,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        const SizedBox(height: 14),
        FlatCard(
          child: Column(
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Expanded(
                    child: Text(
                      'Disarankan untukmu',
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 8,
                      vertical: 3,
                    ),
                    decoration: BoxDecoration(
                      color: HabitFitColors.nutritionTint,
                      borderRadius: BorderRadius.circular(9999),
                    ),
                    child: const Row(
                      children: [
                        Icon(
                          Icons.check_circle_outline,
                          size: 13,
                          color: HabitFitColors.nutrition,
                        ),
                        SizedBox(width: 4),
                        Text(
                          'Aman untukmu',
                          style: TextStyle(
                            fontSize: 10,
                            fontWeight: FontWeight.w600,
                            color: HabitFitColors.nutrition,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              ...safeMeals.map(
                (rec) => Padding(
                  padding: const EdgeInsets.symmetric(vertical: 6),
                  child: Row(
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                Flexible(
                                  child: Text(
                                    rec.name,
                                    style: const TextStyle(
                                      fontSize: 14,
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                                ),
                                if (rec.isSpicy) ...[
                                  const SizedBox(width: 6),
                                  Container(
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: 6,
                                      vertical: 2,
                                    ),
                                    decoration: BoxDecoration(
                                      color: HabitFitColors.softOrangeTint,
                                      borderRadius: BorderRadius.circular(4),
                                    ),
                                    child: const Text(
                                      'Pedas',
                                      style: TextStyle(
                                        fontSize: 10,
                                        fontWeight: FontWeight.w600,
                                        color: HabitFitColors.primaryOrangeDark,
                                      ),
                                    ),
                                  ),
                                ],
                              ],
                            ),
                            Text(
                              '${rec.caloriesKcal} kkal · protein ${rec.proteinG.round()} g',
                              style: const TextStyle(
                                fontSize: 12,
                                color: HabitFitColors.textSecondary,
                              ),
                            ),
                          ],
                        ),
                      ),
                      IconButton(
                        onPressed: () => store.addMealLog(
                          name: rec.name,
                          caloriesKcal: rec.caloriesKcal,
                          proteinG: rec.proteinG,
                        ),
                        style: IconButton.styleFrom(
                          backgroundColor: HabitFitColors.softOrangeTint,
                          foregroundColor: HabitFitColors.primaryOrange,
                        ),
                        icon: const Icon(Icons.add, size: 18),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}
