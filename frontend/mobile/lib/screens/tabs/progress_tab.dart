import 'package:flutter/material.dart';

import '../../state/habitfit_store.dart';
import '../../theme/habitfit_theme.dart';
import '../../widgets/habitfit_components.dart';

class ProgressTab extends StatefulWidget {
  final HabitFitStore store;
  const ProgressTab({super.key, required this.store});

  @override
  State<ProgressTab> createState() => _ProgressTabState();
}

class _ProgressTabState extends State<ProgressTab> {
  late final TextEditingController _weightCtrl;

  @override
  void initState() {
    super.initState();
    _weightCtrl = TextEditingController(
      text: widget.store.latestWeight.toStringAsFixed(1),
    );
  }

  @override
  void dispose() {
    _weightCtrl.dispose();
    super.dispose();
  }

  void _saveWeight() {
    final parsed = double.tryParse(
      _weightCtrl.text.replaceAll(',', '.').trim(),
    );
    if (parsed != null && parsed >= 20 && parsed <= 400) {
      widget.store.addWeightEntry(parsed);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('Berat ${parsed.toStringAsFixed(1)} kg disimpan.'),
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final store = widget.store;
    final startW = store.weightHistory.isNotEmpty
        ? store.weightHistory.first.weightKg
        : store.profile.weightKg;
    final targetW = store.profile.targetWeightKg;
    final totalGoalDiff = (startW - targetW).abs();
    final achievedDiff = (startW - store.latestWeight).clamp(
      0.0,
      totalGoalDiff,
    );
    final goalPercent = totalGoalDiff > 0
        ? (achievedDiff / totalGoalDiff).clamp(0.0, 1.0)
        : 0.0;

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            const Text(
              'Progres',
              style: TextStyle(fontSize: 24, fontWeight: FontWeight.w700),
            ),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
              decoration: BoxDecoration(
                color: HabitFitColors.softBlueTint,
                borderRadius: BorderRadius.circular(9999),
              ),
              child: const Row(
                children: [
                  CircleAvatar(
                    radius: 3.5,
                    backgroundColor: HabitFitColors.primaryOrange,
                  ),
                  SizedBox(width: 6),
                  Text(
                    'Siklus Aktif',
                    style: TextStyle(fontSize: 11, fontWeight: FontWeight.w600),
                  ),
                ],
              ),
            ),
          ],
        ),
        const SizedBox(height: 4),
        const Text(
          'Evaluasi mengikuti catatan dan analisis Progress AI.',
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
                    child: Row(
                      children: [
                        Icon(
                          Icons.show_chart,
                          size: 18,
                          color: HabitFitColors.primaryBlue,
                        ),
                        SizedBox(width: 6),
                        Expanded(
                          child: Text(
                            'Tren berat badan',
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              fontSize: 15,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(width: 8),
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 10,
                      vertical: 3,
                    ),
                    decoration: BoxDecoration(
                      color: HabitFitColors.softOrangeTint,
                      borderRadius: BorderRadius.circular(9999),
                    ),
                    child: Text(
                      '${store.weightHistory.length} catatan',
                      style: const TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w600,
                        color: HabitFitColors.primaryOrangeDark,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              WeightTrendChart(
                entries: store.weightHistory,
                targetWeight: targetW,
              ),
              const SizedBox(height: 14),
              Container(
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: HabitFitColors.softBlueTint,
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Row(
                  children: [
                    const Icon(
                      Icons.scale_outlined,
                      size: 18,
                      color: HabitFitColors.primaryOrangeDark,
                    ),
                    const SizedBox(width: 8),
                    const Expanded(
                      child: Text(
                        'Berat hari ini',
                        style: TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                    SizedBox(
                      width: 78,
                      height: 36,
                      child: TextField(
                        controller: _weightCtrl,
                        keyboardType: const TextInputType.numberWithOptions(
                          decimal: true,
                        ),
                        textAlign: TextAlign.right,
                        decoration: const InputDecoration(
                          contentPadding: EdgeInsets.symmetric(
                            horizontal: 8,
                            vertical: 6,
                          ),
                          suffixText: 'kg',
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    ElevatedButton(
                      onPressed: _saveWeight,
                      style: ElevatedButton.styleFrom(
                        minimumSize: const Size(0, 36),
                        padding: const EdgeInsets.symmetric(horizontal: 14),
                      ),
                      child: const Text(
                        'Simpan',
                        style: TextStyle(fontSize: 12),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),
        Row(
          children: [
            Expanded(
              child: FlatCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'Total penurunan',
                      style: TextStyle(
                        fontSize: 11,
                        color: HabitFitColors.textSecondary,
                      ),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      '${store.totalWeightDrop.toStringAsFixed(1).replaceAll('.', ',')} kg',
                      style: const TextStyle(
                        fontSize: 22,
                        fontWeight: FontWeight.w700,
                        color: HabitFitColors.primaryOrangeDark,
                      ),
                    ),
                    const Text(
                      'sejak awal',
                      style: TextStyle(
                        fontSize: 11,
                        color: HabitFitColors.textSecondary,
                      ),
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: FlatCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'Konsistensi',
                      style: TextStyle(
                        fontSize: 11,
                        color: HabitFitColors.textSecondary,
                      ),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      '${store.consistencyDays} hari',
                      style: const TextStyle(
                        fontSize: 22,
                        fontWeight: FontWeight.w700,
                        color: HabitFitColors.primaryBlue,
                      ),
                    ),
                    const Text(
                      'aktif beruntun',
                      style: TextStyle(
                        fontSize: 11,
                        color: HabitFitColors.textSecondary,
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: 14),
        FlatCard(
          child: Column(
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Text(
                    'Menuju target',
                    style: TextStyle(fontSize: 14, fontWeight: FontWeight.w600),
                  ),
                  Text(
                    '${startW.round()} → ${targetW.round()} kg',
                    style: const TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                      color: HabitFitColors.primaryBlue,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              ClipRRect(
                borderRadius: BorderRadius.circular(9999),
                child: LinearProgressIndicator(
                  value: goalPercent,
                  minHeight: 9,
                  backgroundColor: HabitFitColors.softBlueTint,
                  valueColor: const AlwaysStoppedAnimation(
                    HabitFitColors.primaryOrange,
                  ),
                ),
              ),
              const SizedBox(height: 8),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Flexible(
                    child: Text(
                      '${(goalPercent * 100).round()}% tercapai',
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w600,
                        color: HabitFitColors.primaryOrangeDark,
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  const Flexible(
                    child: Text(
                      'berdasarkan progres tercatat',
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        fontSize: 11,
                        color: HabitFitColors.textSecondary,
                      ),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),
        FlatCard(
          color: HabitFitColors.softBlueTint,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(
                    'PROGRESS AI · EVALUASI BERKALA',
                    style: TextStyle(
                      fontSize: 10,
                      fontWeight: FontWeight.w700,
                      color: HabitFitColors.primaryBlue,
                      letterSpacing: 0.6,
                    ),
                  ),
                  Icon(
                    Icons.verified_outlined,
                    size: 18,
                    color: HabitFitColors.primaryBlue,
                  ),
                ],
              ),
              const SizedBox(height: 6),
              Text(
                store.progressAiEvaluation,
                style: const TextStyle(fontSize: 13, height: 1.4),
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),
        FlatCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(
                    'Riwayat',
                    style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
                  ),
                  Text(
                    'Bulan Ini',
                    style: TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.w600,
                      color: HabitFitColors.primaryBlue,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              ...store.weightHistory.reversed
                  .take(4)
                  .map(
                    (entry) => Padding(
                      padding: const EdgeInsets.symmetric(vertical: 8),
                      child: Row(
                        children: [
                          CircleAvatar(
                            radius: 16,
                            backgroundColor: HabitFitColors.softBlueTint,
                            child: const Icon(
                              Icons.history,
                              size: 16,
                              color: HabitFitColors.primaryBlue,
                            ),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  '${entry.weightKg.toStringAsFixed(1).replaceAll('.', ',')} kg',
                                  style: const TextStyle(
                                    fontSize: 14,
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                                Text(
                                  entry.dateLabel,
                                  style: const TextStyle(
                                    fontSize: 12,
                                    color: HabitFitColors.textSecondary,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          Text(
                            '${entry.deltaKg >= 0 ? '+' : ''}${entry.deltaKg.toStringAsFixed(1).replaceAll('.', ',')} kg',
                            style: const TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w600,
                              color: HabitFitColors.primaryOrangeDark,
                            ),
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
