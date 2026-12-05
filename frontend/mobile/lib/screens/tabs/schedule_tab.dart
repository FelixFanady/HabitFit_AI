import 'package:flutter/material.dart';
import '../../models/habitfit_models.dart';
import '../../state/habitfit_store.dart';
import '../../theme/habitfit_theme.dart';
import '../../widgets/habitfit_components.dart';

class ScheduleTab extends StatefulWidget {
  final HabitFitStore store;
  const ScheduleTab({super.key, required this.store});

  @override
  State<ScheduleTab> createState() => _ScheduleTabState();
}

class _ScheduleTabState extends State<ScheduleTab> {
  int _monthIndex = 9; // Oktober (0-indexed)
  int _year = 2026;
  int _selectedDay = 18;

  static const _months = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ];

  void _prevMonth() {
    setState(() {
      _monthIndex--;
      if (_monthIndex < 0) {
        _monthIndex = 11;
        _year--;
      }
    });
  }

  void _nextMonth() {
    setState(() {
      _monthIndex++;
      if (_monthIndex > 11) {
        _monthIndex = 0;
        _year++;
      }
    });
  }

  Future<void> _showAddScheduleDialog() async {
    final titleCtrl = TextEditingController();
    final timeCtrl = TextEditingController(text: '07.00');
    AgentDomain selectedAgent = AgentDomain.fitness;

    await showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) => AlertDialog(
          title: const Text('Tambah jadwal'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(
                controller: titleCtrl,
                decoration:
                    const InputDecoration(hintText: 'Contoh: Jalan santai sore'),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: timeCtrl,
                decoration: const InputDecoration(hintText: 'Jam (07.00)'),
              ),
              const SizedBox(height: 10),
              DropdownButtonFormField<AgentDomain>(
                initialValue: selectedAgent,
                items: [
                  AgentDomain.fitness,
                  AgentDomain.nutrition,
                  AgentDomain.medical,
                  AgentDomain.behavioral,
                ]
                    .map(
                      (a) => DropdownMenuItem(value: a, child: Text(a.fullName)),
                    )
                    .toList(),
                onChanged: (val) {
                  if (val != null) setModalState(() => selectedAgent = val);
                },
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
                if (titleCtrl.text.trim().isNotEmpty) {
                  widget.store.addAgenda(
                    timeLabel: timeCtrl.text.trim(),
                    title: titleCtrl.text.trim(),
                    subtitle: 'Jadwal tanggal $_selectedDay ${_months[_monthIndex]}',
                    agent: selectedAgent,
                  );
                }
                Navigator.pop(ctx);
              },
              child: const Text('Simpan'),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final daysInMonth = DateTime(_year, _monthIndex + 2, 0).day;
    final firstWeekday = DateTime(_year, _monthIndex + 1, 1).weekday; // 1=Mon
    final leadingBlanks = firstWeekday - 1;

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Jadwal',
                    style: TextStyle(fontSize: 24, fontWeight: FontWeight.w700),
                  ),
                  SizedBox(height: 2),
                  Text(
                    'Pilih tanggal untuk melihat rincian jadwal hari itu.',
                    style: TextStyle(
                      fontSize: 12,
                      color: HabitFitColors.textSecondary,
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 8),
            ElevatedButton.icon(
              onPressed: _showAddScheduleDialog,
              style: ElevatedButton.styleFrom(
                minimumSize: const Size(0, 38),
                padding: const EdgeInsets.symmetric(horizontal: 12),
              ),
              icon: const Icon(Icons.add, size: 16),
              label: const Text('Tambah jadwal', style: TextStyle(fontSize: 12)),
            ),
          ],
        ),
        const SizedBox(height: 16),
        FlatCard(
          child: Column(
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  IconButton(
                    onPressed: _prevMonth,
                    icon: const Icon(Icons.chevron_left),
                  ),
                  Text(
                    '${_months[_monthIndex]} $_year',
                    style: const TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  IconButton(
                    onPressed: _nextMonth,
                    icon: const Icon(Icons.chevron_right),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              Row(
                children: const ['SEN', 'SEL', 'RAB', 'KAM', 'JUM', 'SAB', 'MIN']
                    .map(
                      (d) => Expanded(
                        child: Center(
                          child: Text(
                            d,
                            style: const TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.w600,
                              color: HabitFitColors.textSecondary,
                            ),
                          ),
                        ),
                      ),
                    )
                    .toList(),
              ),
              const SizedBox(height: 8),
              GridView.builder(
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                itemCount: leadingBlanks + daysInMonth,
                gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                  crossAxisCount: 7,
                  mainAxisSpacing: 4,
                  crossAxisSpacing: 4,
                  childAspectRatio: 1.05,
                ),
                itemBuilder: (context, index) {
                  if (index < leadingBlanks) {
                    return const SizedBox.shrink();
                  }
                  final day = index - leadingBlanks + 1;
                  final isSelected = day == _selectedDay;
                  final hasWorkout = day % 2 == 1 && day <= 29;
                  final allDone = day < 18 && day % 3 == 2;
                  return InkWell(
                    borderRadius: BorderRadius.circular(8),
                    onTap: () => setState(() => _selectedDay = day),
                    child: Container(
                      decoration: BoxDecoration(
                        color: isSelected
                            ? HabitFitColors.softOrangeTint
                            : Colors.white,
                        borderRadius: BorderRadius.circular(8),
                        border: isSelected
                            ? Border.all(color: HabitFitColors.primaryOrange)
                            : null,
                      ),
                      child: Column(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Text(
                            '$day',
                            style: TextStyle(
                              fontSize: 11,
                              fontWeight: isSelected
                                  ? FontWeight.w700
                                  : FontWeight.w500,
                              color: isSelected
                                  ? HabitFitColors.primaryOrange
                                  : HabitFitColors.textPrimary,
                            ),
                          ),
                          const SizedBox(height: 2),
                          if (allDone)
                            const _Dot(color: HabitFitColors.nutrition)
                          else if (hasWorkout)
                            const _Dot(color: HabitFitColors.primaryBlue),
                        ],
                      ),
                    ),
                  );
                },
              ),
              const SizedBox(height: 12),
              const Wrap(
                spacing: 14,
                runSpacing: 6,
                children: [
                  _LegendItem(
                    color: HabitFitColors.primaryBlue,
                    label: 'Ada latihan',
                  ),
                  _LegendItem(
                    color: HabitFitColors.nutrition,
                    label: 'Semua selesai',
                  ),
                  _LegendItem(
                    color: HabitFitColors.primaryOrange,
                    label: 'Dipilih / sebagian',
                  ),
                ],
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        FlatCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Text(
                    'Latihan rutin tiap minggu',
                    style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700),
                  ),
                  Text(
                    '${widget.store.weeklyRoutines.length} Jadwal',
                    style: const TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.w600,
                      color: HabitFitColors.primaryOrange,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              ...widget.store.weeklyRoutines.map(
                (r) => Container(
                  margin: const EdgeInsets.only(bottom: 8),
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(
                    color: HabitFitColors.softBlueTint,
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: Row(
                    children: [
                      Container(
                        width: 36,
                        height: 36,
                        decoration: BoxDecoration(
                          color: Colors.white,
                          borderRadius: BorderRadius.circular(8),
                        ),
                        child: Icon(
                          r.icon,
                          color: HabitFitColors.primaryBlue,
                          size: 20,
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              r.title,
                              style: const TextStyle(
                                fontSize: 14,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                            Text(
                              '${r.dayOfWeek} · ${r.timeLabel} · ${r.durationMinutes} menit',
                              style: const TextStyle(
                                fontSize: 12,
                                color: HabitFitColors.textSecondary,
                              ),
                            ),
                          ],
                        ),
                      ),
                      const Icon(
                        Icons.chevron_right,
                        color: HabitFitColors.textSecondary,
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

class _Dot extends StatelessWidget {
  final Color color;
  const _Dot({required this.color});

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 5,
      height: 5,
      decoration: BoxDecoration(color: color, shape: BoxShape.circle),
    );
  }
}

class _LegendItem extends StatelessWidget {
  final Color color;
  final String label;
  const _LegendItem({required this.color, required this.label});

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        _Dot(color: color),
        const SizedBox(width: 5),
        Text(
          label,
          style: const TextStyle(
            fontSize: 10,
            color: HabitFitColors.textSecondary,
          ),
        ),
      ],
    );
  }
}
