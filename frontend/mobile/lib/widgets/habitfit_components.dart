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

  const AgentBadgePill({super.key, required this.agent, this.customLabel});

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

class WeightTrendChart extends StatefulWidget {
  final List<WeightEntry> entries;
  final double targetWeight;

  const WeightTrendChart({
    super.key,
    required this.entries,
    required this.targetWeight,
  });

  @override
  State<WeightTrendChart> createState() => _WeightTrendChartState();
}

class _WeightTrendChartState extends State<WeightTrendChart> {
  int? _selectedIndex;

  static const double _leftPad = 38.0;
  static const double _rightPad = 14.0;

  void _selectAt(Offset position, double width) {
    if (widget.entries.isEmpty) return;
    if (widget.entries.length == 1) {
      if (_selectedIndex != 0) setState(() => _selectedIndex = 0);
      return;
    }
    final chartW = width - _leftPad - _rightPad;
    if (chartW <= 0) return;
    final ratio = ((position.dx - _leftPad) / chartW).clamp(0.0, 1.0);
    final raw = (ratio * (widget.entries.length - 1)).round();
    final clamped = raw.clamp(0, widget.entries.length - 1);
    if (_selectedIndex != clamped) {
      setState(() => _selectedIndex = clamped);
    }
  }

  List<int> _labelIndexes(int length) {
    if (length <= 4) return List.generate(length, (index) => index);
    return [0, (length - 1) ~/ 3, (2 * (length - 1)) ~/ 3, length - 1];
  }

  String _shortDate(WeightEntry entry) {
    final parts = entry.dateLabel.split(' ');
    return parts.length >= 2 ? '${parts[0]} ${parts[1]}' : entry.dateLabel;
  }

  @override
  void didUpdateWidget(covariant WeightTrendChart oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (_selectedIndex != null && _selectedIndex! >= widget.entries.length) {
      _selectedIndex = null;
    }
  }

  @override
  Widget build(BuildContext context) {
    if (widget.entries.isEmpty) {
      return Container(
        height: 120,
        alignment: Alignment.center,
        child: const Text(
          'Belum ada catatan berat badan.',
          style: TextStyle(
            fontSize: 12,
            color: HabitFitColors.textSecondary,
          ),
        ),
      );
    }

    final labelIndexes = _labelIndexes(widget.entries.length);

    return Column(
      children: [
        LayoutBuilder(
          builder: (context, constraints) => MouseRegion(
            cursor: SystemMouseCursors.click,
            onHover: (event) =>
                _selectAt(event.localPosition, constraints.maxWidth),
            onExit: (_) => setState(() => _selectedIndex = null),
            child: GestureDetector(
              onTapDown: (details) =>
                  _selectAt(details.localPosition, constraints.maxWidth),
              onPanUpdate: (details) =>
                  _selectAt(details.localPosition, constraints.maxWidth),
              child: SizedBox(
                height: 150,
                width: double.infinity,
                child: Stack(
                  clipBehavior: Clip.none,
                  children: [
                    Positioned.fill(
                      child: CustomPaint(
                        painter: _WeightChartPainter(
                          entries: widget.entries,
                          targetWeight: widget.targetWeight,
                          selectedIndex: _selectedIndex,
                        ),
                      ),
                    ),
                    if (_selectedIndex != null &&
                        _selectedIndex! < widget.entries.length)
                      Positioned(
                        top: 4,
                        right: 4,
                        child: _WeightTooltip(
                          entry: widget.entries[_selectedIndex!],
                        ),
                      ),
                  ],
                ),
              ),
            ),
          ),
        ),
        const SizedBox(height: 8),
        Padding(
          padding: const EdgeInsets.only(left: _leftPad, right: _rightPad),
          child: Row(
            mainAxisAlignment: widget.entries.length == 1
                ? MainAxisAlignment.center
                : MainAxisAlignment.spaceBetween,
            children: labelIndexes
                .map(
                  (index) => Text(
                    _shortDate(widget.entries[index]),
                    style: const TextStyle(
                      fontSize: 10,
                      color: HabitFitColors.textSecondary,
                    ),
                  ),
                )
                .toList(),
          ),
        ),
      ],
    );
  }
}

class _WeightTooltip extends StatelessWidget {
  final WeightEntry entry;
  const _WeightTooltip({required this.entry});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
      decoration: BoxDecoration(
        color: HabitFitColors.textPrimary,
        borderRadius: BorderRadius.circular(8),
        boxShadow: const [
          BoxShadow(
            color: Color(0x33000000),
            blurRadius: 6,
            offset: Offset(0, 2),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(
            entry.dateLabel,
            style: const TextStyle(
              color: Colors.white70,
              fontSize: 10,
              fontWeight: FontWeight.w500,
            ),
          ),
          const SizedBox(height: 2),
          Text(
            '${entry.weightKg.toStringAsFixed(1).replaceAll('.', ',')} kg',
            style: const TextStyle(
              color: Colors.white,
              fontSize: 12,
              fontWeight: FontWeight.w700,
            ),
          ),
        ],
      ),
    );
  }
}

class _WeightChartPainter extends CustomPainter {
  final List<WeightEntry> entries;
  final double targetWeight;
  final int? selectedIndex;

  _WeightChartPainter({
    required this.entries,
    required this.targetWeight,
    this.selectedIndex,
  });

  @override
  void paint(Canvas canvas, Size size) {
    if (entries.isEmpty || size.width <= 0 || size.height <= 0) return;

    const leftPad = 38.0;
    const rightPad = 14.0;
    const topPad = 16.0;
    const bottomPad = 16.0;

    final chartW = size.width - leftPad - rightPad;
    final chartH = size.height - topPad - bottomPad;
    if (chartW <= 0 || chartH <= 0) return;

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
      // i=0 is top, i=3 is bottom.
      // Top label should be maxW, bottom label minW.
      final wVal = maxW - (span * i / 3);
      final y = topPad + (chartH * i / 3);
      canvas.drawLine(
          Offset(leftPad, y), Offset(size.width - rightPad, y), gridPaint);

      final tp = TextPainter(
        text: TextSpan(
          text: wVal.toStringAsFixed(1).replaceAll('.', ','),
          style: const TextStyle(
            fontSize: 9.5,
            color: HabitFitColors.textSecondary,
          ),
        ),
        textDirection: TextDirection.ltr,
      )..layout();
      
      // Align text to the right, just to the left of the leftPad
      tp.paint(canvas, Offset(leftPad - tp.width - 4, y - 6));
    }

    // Target dashed line
    final targetY = yFor(targetWeight);
    final targetPaint = Paint()
      ..color = HabitFitColors.primaryOrange
      ..strokeWidth = 1.5;

    for (double x = leftPad; x < size.width - rightPad; x += 8) {
      canvas.drawLine(
        Offset(x, targetY),
        Offset(math.min(x + 4, size.width - rightPad), targetY),
        targetPaint,
      );
    }

    // Target label
    final targetLabelPainter = TextPainter(
      text: TextSpan(
        text: 'Target ${targetWeight.round()} kg',
        style: const TextStyle(
          fontSize: 9,
          fontWeight: FontWeight.w600,
          color: HabitFitColors.primaryOrangeDark,
        ),
      ),
      textDirection: TextDirection.ltr,
    )..layout();
    targetLabelPainter.paint(
      canvas,
      Offset(
        size.width - rightPad - targetLabelPainter.width,
        (targetY - 14).clamp(0.0, size.height - 14),
      ),
    );

    // Data points
    final points = <Offset>[];
    for (int i = 0; i < entries.length; i++) {
      final dx = entries.length == 1
          ? leftPad + chartW / 2
          : leftPad + (chartW * i / (entries.length - 1));
      final dy = yFor(entries[i].weightKg);
      points.add(Offset(dx, dy));
    }

    // Path connecting data points
    if (points.length >= 2) {
      final path = Path();
      for (int i = 0; i < points.length; i++) {
        if (i == 0) {
          path.moveTo(points[i].dx, points[i].dy);
        } else {
          path.lineTo(points[i].dx, points[i].dy);
        }
      }

      final linePaint = Paint()
        ..color = HabitFitColors.primaryBlue
        ..style = PaintingStyle.stroke
        ..strokeWidth = 2.5
        ..strokeCap = StrokeCap.round
        ..strokeJoin = StrokeJoin.round;
      canvas.drawPath(path, linePaint);
    }

    // Draw normal data nodes
    final fillPaint = Paint()..color = Colors.white;
    final strokeNodePaint = Paint()
      ..color = HabitFitColors.primaryBlue
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2.2;

    for (final pt in points) {
      canvas.drawCircle(pt, 4.5, fillPaint);
      canvas.drawCircle(pt, 4.5, strokeNodePaint);
    }

    // Selected / hovered indicator
    if (selectedIndex != null && selectedIndex! < points.length) {
      final selPt = points[selectedIndex!];

      // Vertical guideline
      final guidePaint = Paint()
        ..color = HabitFitColors.primaryBlue.withOpacity(0.3)
        ..strokeWidth = 1.2;
      canvas.drawLine(
        Offset(selPt.dx, topPad),
        Offset(selPt.dx, size.height - bottomPad),
        guidePaint,
      );

      // Outer glow circle
      final haloPaint = Paint()
        ..color = HabitFitColors.primaryBlue.withOpacity(0.2)
        ..style = PaintingStyle.fill;
      canvas.drawCircle(selPt, 9.0, haloPaint);

      // Inner highlighted circle
      final selDotPaint = Paint()
        ..color = HabitFitColors.primaryBlue
        ..style = PaintingStyle.fill;
      canvas.drawCircle(selPt, 5.0, selDotPaint);
    }
  }

  @override
  bool shouldRepaint(covariant _WeightChartPainter oldDelegate) =>
      oldDelegate.entries != entries ||
      oldDelegate.targetWeight != targetWeight ||
      oldDelegate.selectedIndex != selectedIndex;
}
