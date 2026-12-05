import 'package:flutter/material.dart';

import '../models/habitfit_models.dart';
import '../state/habitfit_store.dart';
import '../theme/habitfit_theme.dart';
import '../widgets/habitfit_components.dart';

class PlanSummaryScreen extends StatelessWidget {
  final HabitFitStore store;
  final VoidCallback onEditData;
  final VoidCallback onStartJourney;

  const PlanSummaryScreen({
    super.key,
    required this.store,
    required this.onEditData,
    required this.onStartJourney,
  });

  @override
  Widget build(BuildContext context) {
    final p = store.profile;
    final allergiesLabel = p.foodAllergies.isEmpty
        ? 'Tidak ada alergi tercatat'
        : 'Bebas ${p.foodAllergies.join(' dan ').toLowerCase()}';
    String compactConclusion(String text) {
      final words = text
          .replaceAll(RegExp(r'^[\s\-•\d.)]+'), '')
          .trim()
          .split(RegExp(r'\s+'))
          .where((word) => word.isNotEmpty)
          .take(5)
          .toList();
      return words.join(' ');
    }

    String aiMessage(AgentDomain domain, String fallback) {
      final messages = store.deliberationMessages.where(
        (message) => message.agent == domain,
      );
      return compactConclusion(
        messages.isEmpty ? fallback : messages.last.message,
      );
    }

    final coordinatorSummary = store.latestDeliberationSummary?.trim();
    final summary = compactConclusion(
      coordinatorSummary == null || coordinatorSummary.isEmpty
          ? aiMessage(
              AgentDomain.coordinator,
              'Lima AI menyusun rencana personal untukmu.',
            )
          : coordinatorSummary,
    );
    final nutritionSummary = aiMessage(
      AgentDomain.nutrition,
      'Target nutrisi sesuai kebutuhan harianmu.',
    );
    final medicalSummary = aiMessage(AgentDomain.medical, allergiesLabel);
    final fitnessSummary = aiMessage(
      AgentDomain.fitness,
      'Latihan sesuai kemampuan dan waktumu.',
    );
    final behavioralSummary = aiMessage(
      AgentDomain.behavioral,
      'Kebiasaan mengikuti rutinitas harianmu.',
    );
    final progressSummary = aiMessage(
      AgentDomain.progress,
      'Progres dievaluasi secara berkala.',
    );

    return Scaffold(
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(16),
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 460),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'KESIMPULAN',
                    style: TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.w700,
                      color: HabitFitColors.primaryOrange,
                      letterSpacing: 0.8,
                    ),
                  ),
                  const SizedBox(height: 4),
                  const Text(
                    'Rencanamu sudah siap',
                    style: TextStyle(
                      fontSize: 24,
                      fontWeight: FontWeight.w700,
                      color: HabitFitColors.textPrimary,
                    ),
                  ),
                  const SizedBox(height: 16),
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
                              'TARGET HARIAN',
                              style: TextStyle(
                                fontSize: 11,
                                fontWeight: FontWeight.w700,
                                color: Color(0xFFADC7FF),
                                letterSpacing: 0.8,
                              ),
                            ),
                            Icon(
                              Icons.verified_outlined,
                              color: Color(0xFFADC7FF),
                              size: 20,
                            ),
                          ],
                        ),
                        const SizedBox(height: 6),
                        Row(
                          crossAxisAlignment: CrossAxisAlignment.baseline,
                          textBaseline: TextBaseline.alphabetic,
                          children: [
                            Text(
                              '${store.targetCalories}',
                              style: const TextStyle(
                                fontSize: 34,
                                fontWeight: FontWeight.w700,
                                color: Colors.white,
                                fontFeatures: [FontFeature.tabularFigures()],
                              ),
                            ),
                            const SizedBox(width: 6),
                            const Text(
                              'kkal',
                              style: TextStyle(
                                fontSize: 20,
                                fontWeight: FontWeight.w600,
                                color: Color(0xFFDFE9FC),
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 6),
                        Text(
                          summary,
                          style: const TextStyle(
                            fontSize: 13,
                            color: Color(0xFFEAF0F8),
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 14),
                  FlatCard(
                    child: Column(
                      children: [
                        _ConsensusRow(
                          domain: AgentDomain.nutrition,
                          icon: Icons.restaurant,
                          title: '${store.targetCalories} kkal per hari',
                          subtitle: nutritionSummary,
                        ),
                        const Divider(color: HabitFitColors.border, height: 20),
                        _ConsensusRow(
                          domain: AgentDomain.medical,
                          icon: Icons.health_and_safety_outlined,
                          title: allergiesLabel,
                          subtitle: medicalSummary,
                        ),
                        const Divider(color: HabitFitColors.border, height: 20),
                        _ConsensusRow(
                          domain: AgentDomain.fitness,
                          icon: Icons.fitness_center,
                          title: 'Rencana Fitness AI',
                          subtitle: fitnessSummary,
                        ),
                        const Divider(color: HabitFitColors.border, height: 20),
                        _ConsensusRow(
                          domain: AgentDomain.behavioral,
                          icon: Icons.schedule,
                          title: 'Rencana Behavioral AI',
                          subtitle: behavioralSummary,
                        ),
                        const Divider(color: HabitFitColors.border, height: 20),
                        _ConsensusRow(
                          domain: AgentDomain.progress,
                          icon: Icons.track_changes,
                          title: 'Target ${p.targetWeightKg.round()} kg',
                          subtitle: progressSummary,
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
                              child: Row(
                                children: [
                                  Icon(
                                    Icons.verified_user_outlined,
                                    size: 18,
                                    color: HabitFitColors.textSecondary,
                                  ),
                                  SizedBox(width: 6),
                                  Expanded(
                                    child: Text(
                                      'Disesuaikan demi keamanan',
                                      overflow: TextOverflow.ellipsis,
                                      style: TextStyle(
                                        fontSize: 13,
                                        fontWeight: FontWeight.w600,
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            const SizedBox(width: 8),
                            AgentBadgePill(
                              agent: AgentDomain.medical,
                              customLabel: 'MEDICAL AI',
                            ),
                          ],
                        ),
                        const SizedBox(height: 10),
                        Container(
                          padding: const EdgeInsets.all(12),
                          decoration: BoxDecoration(
                            color: HabitFitColors.softBlueTint,
                            borderRadius: BorderRadius.circular(10),
                          ),
                          child: Row(
                            children: [
                              Container(
                                width: 32,
                                height: 32,
                                decoration: BoxDecoration(
                                  color: HabitFitColors.medicalTint,
                                  borderRadius: BorderRadius.circular(8),
                                ),
                                child: const Icon(
                                  Icons.shield_outlined,
                                  color: HabitFitColors.medical,
                                  size: 18,
                                ),
                              ),
                              const SizedBox(width: 10),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      store.medicalAdjustmentNote,
                                      style: const TextStyle(
                                        fontSize: 12,
                                        fontWeight: FontWeight.w600,
                                      ),
                                    ),
                                    const SizedBox(height: 2),
                                    Text(
                                      store.medicalAdjustmentDetail,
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
                      ],
                    ),
                  ),
                  const SizedBox(height: 14),
                  const Center(
                    child: Text(
                      'HabitFit adalah pendamping gaya hidup, bukan pengganti saran dokter atau ahli gizi.',
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        fontSize: 12,
                        color: HabitFitColors.textSecondary,
                      ),
                    ),
                  ),
                  const SizedBox(height: 16),
                  Row(
                    children: [
                      Expanded(
                        child: OutlinedButton(
                          onPressed: onEditData,
                          child: const Text('Ubah data'),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: ElevatedButton(
                          onPressed: onStartJourney,
                          child: const Text('Mulai perjalanan'),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _ConsensusRow extends StatelessWidget {
  final AgentDomain domain;
  final IconData icon;
  final String title;
  final String subtitle;

  const _ConsensusRow({
    required this.domain,
    required this.icon,
    required this.title,
    required this.subtitle,
  });

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Container(
          width: 40,
          height: 40,
          decoration: BoxDecoration(
            color: domain.tint,
            borderRadius: BorderRadius.circular(10),
          ),
          child: Icon(icon, color: domain.color, size: 20),
        ),
        const SizedBox(width: 10),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                domain.fullName.toUpperCase(),
                style: const TextStyle(
                  fontSize: 10,
                  fontWeight: FontWeight.w600,
                  color: HabitFitColors.textSecondary,
                  letterSpacing: 0.6,
                ),
              ),
              Text(
                title,
                style: const TextStyle(
                  fontSize: 14,
                  fontWeight: FontWeight.w600,
                ),
              ),
              Text(
                subtitle,
                style: const TextStyle(
                  fontSize: 12,
                  color: HabitFitColors.textSecondary,
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}
