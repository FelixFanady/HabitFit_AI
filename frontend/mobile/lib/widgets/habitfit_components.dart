import 'dart:math' as math;
import 'package:flutter/material.dart';
import '../models/habitfit_models.dart';
import '../theme/habitfit_theme.dart';

class HabitFitBrandHeader extends StatelessWidget {
  final String? subtitle;
  const HabitFitBrandHeader({super.key, this.subtitle});

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Container(
          width: 36,
          height: 36,
          decoration: BoxDecoration(
            color: HabitFitColors.primaryOrange,
            borderRadius: BorderRadius.circular(10),
          ),
          child: const Icon(
            Icons.monitor_heart_outlined,
            color: Colors.white,
            size: 20,
          ),
        ),
        const SizedBox(width: 8),
        const Text(
          'HabitFit',
          style: TextStyle(
            fontSize: 18,
            fontWeight: FontWeight.w700,
            color: HabitFitColors.textPrimary,
            letterSpacing: -0.3,
          ),
        ),
        if (subtitle != null) ...[
          const SizedBox(width: 6),
          Text(
            '| $subtitle',
            style: const TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.w500,
              color: HabitFitColors.textSecondary,
            ),
          ),
        ],
      ],
    );
  }
}

class FlatCard extends StatelessWidget {
  final Widget child;
  final EdgeInsetsGeometry padding;
  final Color color;
  final Color borderColor;

  const FlatCard({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(16),
    this.color = HabitFitColors.surface,
    this.borderColor = HabitFitColors.border,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: padding,
      decoration: BoxDecoration(
        color: color,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: borderColor, width: 1),
      ),
      child: child,
    );
  }
}

class AgentBadgePill extends StatelessWidget {
  final AgentDomain agent;
  final String? customLabel;

  const AgentBadgePill({
    super.key,
    required this.agent,
    this.customLabel,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
      decoration: BoxDecoration(
        color: agent.tint,
        borderRadius: BorderRadius.circular(9999),
        border: Border.all(color: agent.color, width: 1),
      ),
      child: Text(
        customLabel ?? agent.label,
        style: TextStyle(
          fontSize: 10,
          fontWeight: FontWeight.w600,
          color: agent.color,
        ),
      ),
    );
  }
}

class OnboardingProgressHeader extends StatelessWidget {
  final int step;
  final String rightLabel;
  final String title;
  final String subtitle;

  const OnboardingProgressHeader({
    super.key,
    required this.step,
    required this.rightLabel,
    required this.title,
    required this.subtitle,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: List.generate(4, (index) {
            final active = index < step;
            return Expanded(
              child: Container(
                height: 5,
                margin: EdgeInsets.only(right: index < 3 ? 6 : 0),
                decoration: BoxDecoration(
                  color: active
                      ? HabitFitColors.primaryOrange
                      : HabitFitColors.border,
                  borderRadius: BorderRadius.circular(9999),
                ),
              ),
            );
          }),
        ),
        const SizedBox(height: 10),
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Text(
              'LANGKAH $step DARI 4',
              style: const TextStyle(
                fontSize: 11,
                fontWeight: FontWeight.w700,
                color: HabitFitColors.primaryOrange,
                letterSpacing: 0.6,
              ),
            ),
            Text(
              rightLabel,
              style: const TextStyle(
                fontSize: 11,
                fontWeight: FontWeight.w500,
                color: HabitFitColors.textSecondary,
              ),
            ),
          ],
        ),
        const SizedBox(height: 12),
        Text(
          title,
          style: const TextStyle(
            fontSize: 24,
            fontWeight: FontWeight.w700,
            color: HabitFitColors.textPrimary,
            letterSpacing: -0.4,
          ),
        ),
        const SizedBox(height: 4),
        Text(
          subtitle,
          style: const TextStyle(
            fontSize: 14,
            color: HabitFitColors.textSecondary,
            height: 1.4,
          ),
        ),
      ],
    );
  }
}

class CalorieRingWidget extends StatelessWidget {
  final int consumed;
  final int target;
  final double size;
  final String subLabel;

  const CalorieRingWidget({
    super.key,
    required this.consumed,
    required this.target,
    this.size = 96,
    this.subLabel = 'kkal',
  });

  @override
  Widget build(BuildContext context) {
    final progress = target > 0 ? (consumed / target).clamp(0.0, 1.0) : 0.0;
    return SizedBox(
      width: size,
      height: size,
      child: CustomPaint(
        painter: _RingPainter(progress: progress),
        child: Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                '$consumed',
                style: const TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.w700,
                  color: HabitFitColors.textPrimary,
                  fontFeatures: [FontFeature.tabularFigures()],
                ),
              ),
              Text(
                subLabel,
                textAlign: TextAlign.center,
                style: const TextStyle(
                  fontSize: 10,
                  color: HabitFitColors.textSecondary,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _RingPainter extends CustomPainter {
  final double progress;
  _RingPainter({required this.progress});

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height / 2);
    final radius = (size.width / 2) - 6;
    const strokeWidth = 7.5;

    final trackPaint = Paint()
      ..color = HabitFitColors.border
      ..style = PaintingStyle.stroke
      ..strokeWidth = strokeWidth;
    canvas.drawCircle(center, radius, trackPaint);

    final activePaint = Paint()
      ..color = HabitFitColors.primaryOrange
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round
      ..strokeWidth = strokeWidth;

    canvas.drawArc(
      Rect.fromCircle(center: center, radius: radius),
      -math.pi / 2,
      2 * math.pi * progress,
      false,
      activePaint,
    );
  }

  @override
  bool shouldRepaint(covariant _RingPainter oldDelegate) =>
      oldDelegate.progress != progress;
}

class WeightTrendChart extends StatelessWidget {
  final List<WeightEntry> entries;
  final double targetWeight;

  const WeightTrendChart({
    super.key,
    required this.entries,
    required this.targetWeight,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        SizedBox(
          height: 150,
          width: double.infinity,
          child: CustomPaint(
            painter: _WeightChartPainter(
              entries: entries,
              targetWeight: targetWeight,
            ),
          ),
        ),
        const SizedBox(height: 6),
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: entries
              .take(5)
              .map(
                (e) => Text(
                  e.dateLabel,
                  style: const TextStyle(
                    fontSize: 10,
                    color: HabitFitColors.textSecondary,
                    fontWeight: FontWeight.w500,
                  ),
                ),
              )
              .toList(),
        ),
      ],
    );
  }
}

class _WeightChartPainter extends CustomPainter {
  final List<WeightEntry> entries;
  final double targetWeight;

  _WeightChartPainter({required this.entries, required this.targetWeight});

  @override
  void paint(Canvas canvas, Size size) {
    if (entries.isEmpty) return;

    const leftPad = 34.0;
    const topPad = 14.0;
    const bottomPad = 14.0;
    final chartW = size.width - leftPad - 10;
    final chartH = size.height - topPad - bottomPad;

    final weights = [...entries.map((e) => e.weightKg), targetWeight];
    final minW = (weights.reduce(math.min) - 1).floorToDouble();
    final maxW = (weights.reduce(math.max) + 1).ceilToDouble();
    final span = (maxW - minW).clamp(2.0, 100.0);

    double yFor(double w) {
      return topPad + ((maxW - w) / span) * chartH;
    }

    // Horizontal grid lines + Y labels
    final gridPaint = Paint()
      ..color = HabitFitColors.softBlueTint
      ..strokeWidth = 1;
    for (int i = 0; i <= 3; i++) {
      final wVal = maxW - (span * i / 3);
      final y = topPad + (chartH * i / 3);
      canvas.drawLine(Offset(leftPad, y), Offset(size.width, y), gridPaint);
      final tp = TextPainter(
        text: TextSpan(
          text: wVal.toStringAsFixed(0),
          style: const TextStyle(fontSize: 10, color: HabitFitColors.textSecondary),
        ),
        textDirection: TextDirection.ltr,
      )..layout();
      tp.paint(canvas, Offset(2, y - 6));
    }

    // Target dashed line
    final targetY = yFor(targetWeight);
    final targetPaint = Paint()
      ..color = HabitFitColors.primaryOrange
      ..strokeWidth = 1.5;
    for (double x = leftPad; x < size.width; x += 8) {
      canvas.drawLine(
        Offset(x, targetY),
        Offset(math.min(x + 4, size.width), targetY),
        targetPaint,
      );
    }

    // Data line & nodes
    final path = Path();
    final points = <Offset>[];
    for (int i = 0; i < entries.length; i++) {
      final dx = entries.length == 1
          ? leftPad + chartW / 2
          : leftPad + (chartW * i / (entries.length - 1));
      final dy = yFor(entries[i].weightKg);
      points.add(Offset(dx, dy));
      if (i == 0) {
        path.moveTo(dx, dy);
      } else {
        path.lineTo(dx, dy);
      }
    }

    final linePaint = Paint()
      ..color = HabitFitColors.primaryBlue
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2.5
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;
    canvas.drawPath(path, linePaint);

    final fillPaint = Paint()..color = Colors.white;
    final strokeNodePaint = Paint()
      ..color = HabitFitColors.primaryBlue
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2.2;
    for (final pt in points) {
      canvas.drawCircle(pt, 4.5, fillPaint);
      canvas.drawCircle(pt, 4.5, strokeNodePaint);
    }
  }

  @override
  bool shouldRepaint(covariant _WeightChartPainter oldDelegate) =>
      oldDelegate.entries != entries || oldDelegate.targetWeight != targetWeight;
}
