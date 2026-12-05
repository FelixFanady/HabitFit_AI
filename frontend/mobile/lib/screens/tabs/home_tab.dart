import 'package:flutter/material.dart';

import '../../state/habitfit_store.dart';
import '../../theme/habitfit_theme.dart';
import '../../widgets/habitfit_components.dart';

class HomeTab extends StatelessWidget {
  final HabitFitStore store;
  final ValueChanged<int> onSwitchTab;

  const HomeTab({super.key, required this.store, required this.onSwitchTab});

  @override
  Widget build(BuildContext context) {
    final p = store.profile;
    final completedCount = store.agendas.where((a) => a.isCompleted).length;
    final proteinProgress = store.targetProteinG > 0
        ? (store.consumedProtein / store.targetProteinG).clamp(0.0, 1.0)
        : 0.0;
    final remainingKg = (store.latestWeight - p.targetWeightKg)
        .abs()
        .toStringAsFixed(1);

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Selamat pagi,',
                  style: TextStyle(
                    fontSize: 12,
                    color: HabitFitColors.textSecondary,
                  ),
                ),
                Text(
                  p.displayName,
                  style: const TextStyle(
                    fontSize: 24,
                    fontWeight: FontWeight.w700,
                    color: HabitFitColors.textPrimary,
                  ),
                ),
              ],
            ),
            CircleAvatar(
              radius: 22,
              backgroundColor: HabitFitColors.softBlueTint,
              child: Text(
                p.displayName.isNotEmpty ? p.displayName[0].toUpperCase() : 'H',
                style: const TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.w700,
                  color: HabitFitColors.primaryBlue,
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: 16),
        // Hero Card (Solid Blue Coordinator)
        Container(
          width: double.infinity,
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: HabitFitColors.primaryBlue,
            borderRadius: BorderRadius.circular(14),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(
                    'COORDINATOR',
                    style: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                      color: HabitFitColors.softBlueTint,
                      letterSpacing: 0.8,
                    ),
                  ),
                  Icon(
                    Icons.verified_outlined,
                    size: 18,
                    color: HabitFitColors.softBlueTint,
                  ),
                ],
              ),
              const SizedBox(height: 8),
              Text(
                store.coordinatorBanner,
                style: const TextStyle(
                  fontSize: 14,
                  fontWeight: FontWeight.w600,
                  color: Colors.white,
                  height: 1.4,
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        // Card: Asupan hari ini
        FlatCard(
          child: Column(
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Expanded(
                    child: Text(
                      'Asupan hari ini',
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  InkWell(
                    onTap: () => onSwitchTab(2),
                    child: const Row(
                      children: [
                        Text(
                          'Catat makanan',
                          style: TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w600,
                            color: HabitFitColors.primaryOrangeDark,
                          ),
                        ),
                        Icon(
                          Icons.chevron_right,
                          size: 16,
                          color: HabitFitColors.primaryOrangeDark,
                        ),
                      ],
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
                  ),
                  const SizedBox(width: 18),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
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
                                fontWeight: FontWeight.w700,
                                color: HabitFitColors.primaryBlue,
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 6),
                        ClipRRect(
                          borderRadius: BorderRadius.circular(9999),
                          child: LinearProgressIndicator(
                            value: proteinProgress,
                            minHeight: 8,
                            backgroundColor: HabitFitColors.border,
                            valueColor: const AlwaysStoppedAnimation(
                              HabitFitColors.primaryBlue,
                            ),
                          ),
                        ),
                        const SizedBox(height: 12),
                        const Divider(color: HabitFitColors.border, height: 1),
                        const SizedBox(height: 8),
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Flexible(
                              child: Text(
                                'Target ${store.targetCalories} kkal',
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  fontSize: 11,
                                  color: HabitFitColors.textSecondary,
                                ),
                              ),
                            ),
                            const SizedBox(width: 6),
                            Flexible(
                              child: Text(
                                'Sisa ${store.remainingCalories} kkal',
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  fontSize: 11,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        // Card: Agenda hari ini
        FlatCard(
          child: Column(
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Text(
                    'Agenda hari ini',
                    style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700),
                  ),
                  Text(
                    '$completedCount/${store.agendas.length} selesai',
                    style: const TextStyle(
                      fontSize: 12,
                      color: HabitFitColors.textSecondary,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              SizedBox(
                height: 210,
                child: ListView.separated(
                  itemCount: store.agendas.length,
                  padding: EdgeInsets.zero,
                  physics: const ClampingScrollPhysics(),
                  separatorBuilder: (_, __) =>
                      const Divider(color: HabitFitColors.border, height: 1),
                  itemBuilder: (context, idx) {
                    final item = store.agendas[idx];
                    return InkWell(
                      onTap: () => store.toggleAgenda(item.id),
                      child: Padding(
                        padding: const EdgeInsets.symmetric(vertical: 11),
                        child: Row(
                          children: [
                            Container(
                              width: 20,
                              height: 20,
                              decoration: BoxDecoration(
                                color: item.isCompleted
                                    ? HabitFitColors.primaryBlue
                                    : Colors.white,
                                borderRadius: BorderRadius.circular(5),
                                border: Border.all(
                                  color: item.isCompleted
                                      ? HabitFitColors.primaryBlue
                                      : HabitFitColors.border,
                                  width: 1.5,
                                ),
                              ),
                              child: item.isCompleted
                                  ? const Icon(
                                      Icons.check,
                                      size: 14,
                                      color: Colors.white,
                                    )
                                  : null,
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    children: [
                                      Text(
                                        item.timeLabel,
                                        style: TextStyle(
                                          fontSize: 12,
                                          fontWeight: FontWeight.w700,
                                          color: item.isCompleted
                                              ? HabitFitColors.textSecondary
                                              : HabitFitColors.textPrimary,
                                        ),
                                      ),
                                      const SizedBox(width: 6),
                                      Expanded(
                                        child: Text(
                                          item.title,
                                          overflow: TextOverflow.ellipsis,
                                          style: TextStyle(
                                            fontSize: 14,
                                            fontWeight: FontWeight.w600,
                                            decoration: item.isCompleted
                                                ? TextDecoration.lineThrough
                                                : null,
                                            color: item.isCompleted
                                                ? HabitFitColors.textSecondary
                                                : HabitFitColors.textPrimary,
                                          ),
                                        ),
                                      ),
                                    ],
                                  ),
                                  Text(
                                    item.subtitle,
                                    style: const TextStyle(
                                      fontSize: 12,
                                      color: HabitFitColors.textSecondary,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            const SizedBox(width: 8),
                            AgentBadgePill(agent: item.agent),
                          ],
                        ),
                      ),
                    );
                  },
                ),
              ),
              const Divider(color: HabitFitColors.border, height: 1),
              InkWell(
                onTap: () => onSwitchTab(1),
                child: const Padding(
                  padding: EdgeInsets.only(top: 12),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Text(
                        'Lihat jadwal lengkap',
                        style: TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w600,
                          color: HabitFitColors.primaryOrangeDark,
                        ),
                      ),
                      SizedBox(width: 4),
                      Icon(
                        Icons.chevron_right,
                        size: 18,
                        color: HabitFitColors.primaryOrangeDark,
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        // 3 Stat Cards
        Row(
          children: [
            Expanded(
              child: _MiniStatCard(
                label: 'Sekarang',
                value: store.latestWeight
                    .toStringAsFixed(1)
                    .replaceAll('.', ','),
                unit: 'kg',
                valueColor: HabitFitColors.textPrimary,
                footnote:
                    'BMI ${p.bmi.toStringAsFixed(1).replaceAll('.', ',')}',
              ),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: _MiniStatCard(
                label: 'Target',
                value: p.targetWeightKg.round().toString(),
                unit: 'kg',
                valueColor: HabitFitColors.primaryOrangeDark,
                footnote: 'Kurang $remainingKg kg',
              ),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: _MiniStatCard(
                label: 'Runtun',
                value: '${store.consistencyDays}',
                unit: 'hari',
                valueColor: HabitFitColors.primaryBlue,
                footnote: 'Aktif beruntun',
              ),
            ),
          ],
        ),
      ],
    );
  }
}

class _MiniStatCard extends StatelessWidget {
  final String label;
  final String value;
  final String unit;
  final Color valueColor;
  final String footnote;

  const _MiniStatCard({
    required this.label,
    required this.value,
    required this.unit,
    required this.valueColor,
    required this.footnote,
  });

  @override
  Widget build(BuildContext context) {
    return FlatCard(
      padding: const EdgeInsets.all(12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label,
            style: const TextStyle(
              fontSize: 11,
              color: HabitFitColors.textSecondary,
            ),
          ),
          const SizedBox(height: 4),
          Row(
            crossAxisAlignment: CrossAxisAlignment.baseline,
            textBaseline: TextBaseline.alphabetic,
            children: [
              Text(
                value,
                style: TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.w700,
                  color: valueColor,
                  fontFeatures: const [FontFeature.tabularFigures()],
                ),
              ),
              const SizedBox(width: 2),
              Text(
                unit,
                style: TextStyle(
                  fontSize: 10,
                  fontWeight: FontWeight.w600,
                  color: valueColor == HabitFitColors.textPrimary
                      ? HabitFitColors.textSecondary
                      : valueColor,
                ),
              ),
            ],
          ),
          const SizedBox(height: 4),
          Text(
            footnote,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(
              fontSize: 10,
              color: HabitFitColors.textSecondary,
            ),
          ),
        ],
      ),
    );
  }
}
