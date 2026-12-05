import 'package:flutter/material.dart';
import '../../models/habitfit_models.dart';
import '../../state/habitfit_store.dart';
import '../../theme/habitfit_theme.dart';
import '../../widgets/habitfit_components.dart';

class ProfileTab extends StatelessWidget {
  final HabitFitStore store;
  final VoidCallback onReplan;
  final VoidCallback onResetAll;

  const ProfileTab({
    super.key,
    required this.store,
    required this.onReplan,
    required this.onResetAll,
  });

  @override
  Widget build(BuildContext context) {
    final p = store.profile;
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        const Text(
          'Profil',
          style: TextStyle(fontSize: 24, fontWeight: FontWeight.w700),
        ),
        const SizedBox(height: 2),
        const Text(
          'Data yang dipakai kelima agen.',
          style: TextStyle(fontSize: 13, color: HabitFitColors.textSecondary),
        ),
        const SizedBox(height: 16),
        FlatCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Expanded(
                    child: Row(
                      children: [
                        Icon(
                          Icons.assignment_turned_in_outlined,
                          size: 18,
                          color: HabitFitColors.primaryOrangeDark,
                        ),
                        SizedBox(width: 6),
                        Expanded(
                          child: Text(
                            'Rencana Aktif',
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              fontSize: 14,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(width: 8),
                  Container(
                    padding:
                        const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                    decoration: BoxDecoration(
                      color: HabitFitColors.nutritionTint,
                      borderRadius: BorderRadius.circular(9999),
                    ),
                    child: const Text(
                      'Sinkron 5 Agen',
                      style: TextStyle(
                        fontSize: 10,
                        fontWeight: FontWeight.w600,
                        color: HabitFitColors.nutrition,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              _AgentPlanTile(
                domain: AgentDomain.nutrition,
                icon: Icons.restaurant,
                value:
                    '${store.targetCalories} kkal · protein ${store.targetProteinG.round()} g',
              ),
              const SizedBox(height: 8),
              const _AgentPlanTile(
                domain: AgentDomain.fitness,
                icon: Icons.fitness_center,
                value: '4 sesi latihan per minggu',
              ),
              const SizedBox(height: 8),
              _AgentPlanTile(
                domain: AgentDomain.medical,
                icon: Icons.health_and_safety_outlined,
                value: p.medicalHistory.isEmpty
                    ? 'Tidak ada pembatasan medis khusus'
                    : 'Penyesuaian keamanan (${p.medicalHistory.join(', ')})',
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        FlatCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Row(
                children: [
                  Icon(
                    Icons.person_outline,
                    size: 18,
                    color: HabitFitColors.primaryOrangeDark,
                  ),
                  SizedBox(width: 6),
                  Text(
                    'Data Personal Terpadu',
                    style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              _ProfileRow('Nama', p.displayName),
              _ProfileRow('Email', p.email),
              _ProfileRow(
                'Jenis kelamin',
                p.sex == 'male' ? 'Laki-laki' : 'Perempuan',
              ),
              _ProfileRow('Usia', '${p.age} tahun'),
              _ProfileRow('Tinggi', '${p.heightCm.round()} cm'),
              _ProfileRow(
                'BMI',
                '${p.bmi.toStringAsFixed(1).replaceAll('.', ',')} (${p.bmiCategory})',
              ),
              _ProfileRow('Aktivitas', p.activityLevel),
              _ProfileRow('Pola makan', p.dietPreference),
              _ProfileRow(
                'Alergi',
                p.foodAllergies.isEmpty ? 'Tidak ada' : p.foodAllergies.join(', '),
              ),
              _ProfileRow(
                'Kondisi',
                p.medicalHistory.isEmpty ? 'Tidak ada' : p.medicalHistory.join(', '),
              ),
              _ProfileRow('Jam bangun', p.wakeTime),
              _ProfileRow('Waktu tersibuk', p.busiestTime),
              _ProfileRow('Tujuan', p.goal, highlight: true, isLast: true),
            ],
          ),
        ),
        const SizedBox(height: 16),
        ElevatedButton.icon(
          onPressed: onReplan,
          icon: const Icon(Icons.tune, size: 18),
          label: const Text('Ubah data dan susun ulang rencana'),
        ),
        const SizedBox(height: 10),
        OutlinedButton.icon(
          onPressed: onResetAll,
          style: OutlinedButton.styleFrom(
            foregroundColor: HabitFitColors.medical,
          ),
          icon: const Icon(Icons.delete_outline, size: 18),
          label: const Text('Hapus semua data'),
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
      ],
    );
  }
}

class _AgentPlanTile extends StatelessWidget {
  final AgentDomain domain;
  final IconData icon;
  final String value;

  const _AgentPlanTile({
    required this.domain,
    required this.icon,
    required this.value,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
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
              color: domain.tint,
              borderRadius: BorderRadius.circular(8),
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
                  style: TextStyle(
                    fontSize: 10,
                    fontWeight: FontWeight.w700,
                    color: domain.color,
                    letterSpacing: 0.6,
                  ),
                ),
                Text(
                  value,
                  style: const TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _ProfileRow extends StatelessWidget {
  final String label;
  final String value;
  final bool highlight;
  final bool isLast;

  const _ProfileRow(
    this.label,
    this.value, {
    this.highlight = false,
    this.isLast = false,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.symmetric(vertical: 9),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                label,
                style: const TextStyle(
                  fontSize: 13,
                  color: HabitFitColors.textSecondary,
                ),
              ),
              const SizedBox(width: 12),
              Flexible(
                child: Text(
                  value,
                  textAlign: TextAlign.right,
                  style: TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w600,
                    color: highlight
                        ? HabitFitColors.primaryOrangeDark
                        : HabitFitColors.textPrimary,
                  ),
                ),
              ),
            ],
          ),
        ),
        if (!isLast) const Divider(color: HabitFitColors.border, height: 1),
      ],
    );
  }
}
