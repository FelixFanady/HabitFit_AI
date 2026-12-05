import 'dart:math' as math;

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

class _DeliberationScreenState extends State<DeliberationScreen>
    with TickerProviderStateMixin {
  bool _isOpeningActive = true;
  bool _hasStartedDeliberation = false;

  late final AnimationController _orbitController;
  late final AnimationController _heartbeatController;
  late final AnimationController _mergeController;

  @override
  void initState() {
    super.initState();
    _orbitController = AnimationController(
      vsync: this,
      duration: const Duration(seconds: 8),
    );
    _heartbeatController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1500),
    )..repeat();
    _mergeController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 600),
    );
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _startDeliberation();
    });
  }

  Future<void> _startDeliberation() async {
    if (_hasStartedDeliberation) return;
    _hasStartedDeliberation = true;
    _orbitController.repeat();
    await widget.store.runMultiAgentDeliberation();
    if (!mounted) return;

    _orbitController.stop();
    await _mergeController.forward();
    if (!mounted) return;
    await Future<void>.delayed(const Duration(milliseconds: 500));
    if (!mounted) return;
    setState(() => _isOpeningActive = false);
  }

  @override
  void dispose() {
    _orbitController.dispose();
    _heartbeatController.dispose();
    _mergeController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: widget.store,
      builder: (context, _) {
        final messages = widget.store.deliberationMessages;
        return Scaffold(
          body: AnimatedSwitcher(
            duration: const Duration(milliseconds: 500),
            child: _isOpeningActive
                ? _OpeningView(
                    key: const ValueKey('opening'),
                    orbitController: _orbitController,
                    heartbeatController: _heartbeatController,
                    mergeController: _mergeController,
                  )
                : SafeArea(
                    key: const ValueKey('discussion'),
                    child: SingleChildScrollView(
                      padding: const EdgeInsets.all(16),
                      child: Center(
                        child: ConstrainedBox(
                          constraints: const BoxConstraints(maxWidth: 460),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                mainAxisAlignment:
                                    MainAxisAlignment.spaceBetween,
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
                                              color:
                                                  HabitFitColors.textSecondary,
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
                              
                              const SizedBox(height: 16),
                              ...messages.map((msg) {
                                final isMedicalCorrection =
                                    msg.agent == AgentDomain.medical;
                                final isCoordinator =
                                    msg.agent == AgentDomain.coordinator;
                                return Padding(
                                  padding: const EdgeInsets.only(bottom: 12),
                                  child: Row(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      Container(
                                        width: 38,
                                        height: 38,
                                        decoration: BoxDecoration(
                                          color: msg.agent.color,
                                          borderRadius: BorderRadius.circular(
                                            10,
                                          ),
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
                                            borderRadius: BorderRadius.circular(
                                              14,
                                            ),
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
                                                    MainAxisAlignment
                                                        .spaceBetween,
                                                children: [
                                                  Expanded(
                                                    child: Text(
                                                      msg.agent.fullName,
                                                      overflow:
                                                          TextOverflow.ellipsis,
                                                      style: TextStyle(
                                                        fontSize: 14,
                                                        fontWeight:
                                                            FontWeight.w700,
                                                        color: msg.agent.color,
                                                      ),
                                                    ),
                                                  ),
                                                ],
                                              ),
                                              const SizedBox(height: 6),
                                              Text(
                                                msg.message,
                                                style: const TextStyle(
                                                  fontSize: 13,
                                                  color: HabitFitColors
                                                      .textPrimary,
                                                  height: 1.4,
                                                ),
                                              ),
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
                                        'Progress AI sedang menanggapiΓÇª',
                                        style: TextStyle(
                                          fontSize: 12,
                                          fontStyle: FontStyle.italic,
                                          color: HabitFitColors.textSecondary,
                                        ),
                                      ),
                                    ],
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

class _OpeningView extends StatelessWidget {
  final AnimationController orbitController;
  final AnimationController heartbeatController;
  final AnimationController mergeController;

  const _OpeningView({
    super.key,
    required this.orbitController,
    required this.heartbeatController,
    required this.mergeController,
  });

  static const agents = [
    AgentDomain.nutrition,
    AgentDomain.medical,
    AgentDomain.fitness,
    AgentDomain.behavioral,
    AgentDomain.progress,
  ];

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: Listenable.merge([
        orbitController,
        heartbeatController,
        mergeController,
      ]),
      builder: (context, _) {
        final heartbeat = math.sin(heartbeatController.value * 2 * math.pi);
        final pulse = (heartbeat + 1) / 2;
        final merge = Curves.easeInOutCubic.transform(mergeController.value);
        final orbitRadius = (92 + (pulse * 7)) * (1 - merge);
        final centerScale = 1 + (0.08 * pulse);
        final glowOpacity = 0.12 + (0.18 * pulse);
        final glowBlur = 16 + (18 * pulse);
        final status = mergeController.isCompleted
            ? 'Jawaban siap'
            : 'Lima AI sedang berpikir...';

        return Center(
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              SizedBox(
                width: 280,
                height: 280,
                child: Stack(
                  alignment: Alignment.center,
                  children: [
                    Transform.scale(
                      scale: centerScale,
                      child: Container(
                        width: 112,
                        height: 112,
                        decoration: BoxDecoration(
                          color: Colors.white,
                          shape: BoxShape.circle,
                          border: Border.all(
                            color: HabitFitColors.primaryOrange,
                            width: 3,
                          ),
                          boxShadow: [
                            BoxShadow(
                              color: HabitFitColors.primaryOrange.withOpacity(
                                glowOpacity,
                              ),
                              blurRadius: glowBlur,
                              spreadRadius: 3 + (4 * pulse),
                            ),
                          ],
                        ),
                        child: const Center(
                          child: Icon(
                            Icons.hub_outlined,
                            size: 42,
                            color: HabitFitColors.primaryOrange,
                          ),
                        ),
                      ),
                    ),
                    ...agents.asMap().entries.map((entry) {
                      final angle =
                          (entry.key * 2 * math.pi / agents.length) +
                          (orbitController.value * 2 * math.pi);
                      final agentScale = 1 - (0.28 * merge);
                      return Transform.translate(
                        offset: Offset(
                          orbitRadius * math.cos(angle),
                          orbitRadius * math.sin(angle),
                        ),
                        child: Opacity(
                          opacity: 1 - merge,
                          child: Transform.scale(
                            scale: agentScale,
                            child: _agentCircle(entry.value),
                          ),
                        ),
                      );
                    }),
                  ],
                ),
              ),
              const SizedBox(height: 24),
              Text(
                status,
                style: const TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.w700,
                  color: HabitFitColors.textPrimary,
                ),
              ),
            ],
          ),
        );
      },
    );
  }

  Widget _agentCircle(AgentDomain agent) {
    return Container(
      width: 48,
      height: 48,
      decoration: BoxDecoration(
        color: agent.color,
        shape: BoxShape.circle,
        border: Border.all(color: Colors.white, width: 3),
        boxShadow: const [BoxShadow(color: Color(0x22000000), blurRadius: 6)],
      ),
      child: Icon(_iconForAgent(agent), color: Colors.white, size: 22),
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
