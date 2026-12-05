import 'package:flutter/material.dart';
import '../models/habitfit_models.dart';
import '../state/habitfit_store.dart';
import '../theme/habitfit_theme.dart';

class DeliberationScreen extends StatefulWidget {
  final HabitFitStore store;
  final VoidCallback onViewSummary;

  const DeliberationScreen({
    super.key,
    required this.store,
    required this.onViewSummary,
  });

  @override
  State<DeliberationScreen> createState() => _DeliberationScreenState();
}

class _DeliberationScreenState extends State<DeliberationScreen> {
  bool _showFullDetails = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      widget.store.runMultiAgentDeliberation();
    });
  }

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: widget.store,
      builder: (context, _) {
        final messages = widget.store.deliberationMessages;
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
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Row(
                            children: [
                              Container(
                                width: 8,
                                height: 8,
                                decoration: const BoxDecoration(
                                  color: HabitFitColors.primaryOrange,
                                  shape: BoxShape.circle,
                                ),
                              ),
                              const SizedBox(width: 6),
                              Text(
                                widget.store.isDeliberating
                                    ? 'DISKUSI AKTIF'
                                    : 'DELIBERASI SELESAI',
                                style: const TextStyle(
                                  fontSize: 10,
                                  fontWeight: FontWeight.w700,
                                  color: HabitFitColors.primaryOrange,
                                  letterSpacing: 0.7,
                                ),
                              ),
                            ],
                          ),
                          const Flexible(
                            child: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Icon(
                                  Icons.sync,
                                  size: 15,
                                  color: HabitFitColors.textSecondary,
                                ),
                                SizedBox(width: 4),
                                Flexible(
                                  child: Text(
                                    'Sinkronisasi multi-agen',
                                    overflow: TextOverflow.ellipsis,
                                    style: TextStyle(
                                      fontSize: 11,
                                      color: HabitFitColors.textSecondary,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 12),
                      const Text(
                        'DISKUSI AGEN',
                        style: TextStyle(
                          fontSize: 10,
                          fontWeight: FontWeight.w700,
                          color: HabitFitColors.primaryOrange,
                          letterSpacing: 1.0,
                        ),
                      ),
                      const SizedBox(height: 4),
                      const Text(
                        'Lima pendamping AI sedang menyusun rencanamu',
                        style: TextStyle(
                          fontSize: 22,
                          fontWeight: FontWeight.w700,
                          color: HabitFitColors.textPrimary,
                          height: 1.25,
                        ),
                      ),
                      const SizedBox(height: 6),
                      const Text(
                        'Setiap agen memberi usulan, lalu saling mengoreksi. Coordinator merangkum hasilnya.',
                        style: TextStyle(
                          fontSize: 13,
                          color: HabitFitColors.textSecondary,
                          height: 1.4,
                        ),
                      ),
                      const SizedBox(height: 12),
                      SingleChildScrollView(
                        scrollDirection: Axis.horizontal,
                        child: Row(
                          children: [
                            AgentDomain.nutrition,
                            AgentDomain.medical,
                            AgentDomain.fitness,
                            AgentDomain.behavioral,
                            AgentDomain.progress,
                          ]
                              .map(
                                (domain) => Container(
                                  margin: const EdgeInsets.only(right: 6),
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 12,
                                    vertical: 6,
                                  ),
                                  decoration: BoxDecoration(
                                    color: Colors.white,
                                    borderRadius: BorderRadius.circular(9999),
                                    border: Border.all(
                                      color: HabitFitColors.border,
                                    ),
                                  ),
                                  child: Row(
                                    mainAxisSize: MainAxisSize.min,
                                    children: [
                                      Container(
                                        width: 8,
                                        height: 8,
                                        decoration: BoxDecoration(
                                          color: domain.color,
                                          shape: BoxShape.circle,
                                        ),
                                      ),
                                      const SizedBox(width: 6),
                                      Text(
                                        domain.fullName,
                                        style: const TextStyle(
                                          fontSize: 11,
                                          fontWeight: FontWeight.w600,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              )
                              .toList(),
                        ),
                      ),
                      const SizedBox(height: 16),
                      ...messages.map((msg) {
                        final isMedicalCorrection =
                            msg.agent == AgentDomain.medical;
                        final isCoordinator =
                            msg.agent == AgentDomain.coordinator;
                        return Padding(
                          padding: const EdgeInsets.only(bottom: 12),
                          child: Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Container(
                                width: 38,
                                height: 38,
                                decoration: BoxDecoration(
                                  color: msg.agent.color,
                                  borderRadius: BorderRadius.circular(10),
                                ),
                                child: Icon(
                                  _iconForAgent(msg.agent),
                                  color: Colors.white,
                                  size: 20,
                                ),
                              ),
                              const SizedBox(width: 10),
                              Expanded(
                                child: Container(
                                  padding: const EdgeInsets.all(14),
                                  decoration: BoxDecoration(
                                    color: isMedicalCorrection
                                        ? HabitFitColors.medicalTint
                                        : isCoordinator
                                            ? HabitFitColors.softBlueTint
                                            : Colors.white,
                                    borderRadius: BorderRadius.circular(14),
                                    border: Border.all(
                                      color: HabitFitColors.border,
                                    ),
                                  ),
                                  child: Column(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      Row(
                                        mainAxisAlignment:
                                            MainAxisAlignment.spaceBetween,
                                        children: [
                                          Expanded(
                                            child: Text(
                                              msg.agent.fullName,
                                              overflow: TextOverflow.ellipsis,
                                              style: TextStyle(
                                                fontSize: 14,
                                                fontWeight: FontWeight.w700,
                                                color: msg.agent.color,
                                              ),
                                            ),
                                          ),
                                          const SizedBox(width: 6),
                                          if (isMedicalCorrection)
                                            Container(
                                              padding:
                                                  const EdgeInsets.symmetric(
                                                horizontal: 8,
                                                vertical: 2,
                                              ),
                                              decoration: BoxDecoration(
                                                color: HabitFitColors
                                                    .medicalTint,
                                                borderRadius:
                                                    BorderRadius.circular(9999),
                                                border: Border.all(
                                                  color: HabitFitColors.medical,
                                                ),
                                              ),
                                              child: Text(
                                                msg.tag,
                                                style: const TextStyle(
                                                  fontSize: 10,
                                                  fontWeight: FontWeight.w600,
                                                  color: HabitFitColors.medical,
                                                ),
                                              ),
                                            )
                                          else
                                            Text(
                                              msg.tag,
                                              style: const TextStyle(
                                                fontSize: 11,
                                                color:
                                                    HabitFitColors.textSecondary,
                                              ),
                                            ),
                                        ],
                                      ),
                                      const SizedBox(height: 6),
                                      Text(
                                        msg.message,
                                        style: const TextStyle(
                                          fontSize: 13,
                                          color: HabitFitColors.textPrimary,
                                          height: 1.4,
                                        ),
                                      ),
                                      if (_showFullDetails &&
                                          msg.fullRationale != null &&
                                          msg.fullRationale!.isNotEmpty) ...[
                                        const SizedBox(height: 8),
                                        Container(
                                          padding: const EdgeInsets.all(10),
                                          decoration: BoxDecoration(
                                            color: HabitFitColors.canvas,
                                            borderRadius:
                                                BorderRadius.circular(8),
                                          ),
                                          child: Text(
                                            msg.fullRationale!,
                                            style: const TextStyle(
                                              fontSize: 11,
                                              color:
                                                  HabitFitColors.textSecondary,
                                              height: 1.4,
                                            ),
                                          ),
                                        ),
                                      ],
                                    ],
                                  ),
                                ),
                              ),
                            ],
                          ),
                        );
                      }),
                      if (widget.store.isDeliberating)
                        const Padding(
                          padding: EdgeInsets.symmetric(vertical: 8),
                          child: Row(
                            children: [
                              SizedBox(
                                width: 14,
                                height: 14,
                                child: CircularProgressIndicator(
                                  strokeWidth: 2,
                                  color: HabitFitColors.textSecondary,
                                ),
                              ),
                              SizedBox(width: 8),
                              Text(
                                'Progress AI sedang menanggapi…',
                                style: TextStyle(
                                  fontSize: 12,
                                  fontStyle: FontStyle.italic,
                                  color: HabitFitColors.textSecondary,
                                ),
                              ),
                            ],
                          ),
                        )
                      else if (widget.store.lastProviderSummary != null)
                        Padding(
                          padding: const EdgeInsets.only(bottom: 8),
                          child: Text(
                            'Status orkestrasi: ${widget.store.lastProviderSummary}',
                            style: const TextStyle(
                              fontSize: 11,
                              color: HabitFitColors.textSecondary,
                            ),
                          ),
                        ),
                      const SizedBox(height: 12),
                      OutlinedButton(
                        onPressed: () => setState(
                          () => _showFullDetails = !_showFullDetails,
                        ),
                        child: Text(
                          _showFullDetails
                              ? 'Sembunyikan rincian'
                              : 'Tampilkan semua',
                        ),
                      ),
                      const SizedBox(height: 10),
                      ElevatedButton(
                        onPressed: widget.onViewSummary,
                        child: const Text('Lihat kesimpulan'),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        );
      },
    );
  }

  IconData _iconForAgent(AgentDomain domain) {
    switch (domain) {
      case AgentDomain.coordinator:
        return Icons.hub_outlined;
      case AgentDomain.nutrition:
        return Icons.eco_outlined;
      case AgentDomain.medical:
        return Icons.shield_outlined;
      case AgentDomain.fitness:
        return Icons.fitness_center;
      case AgentDomain.behavioral:
        return Icons.repeat;
      case AgentDomain.progress:
        return Icons.trending_up;
    }
  }
}
