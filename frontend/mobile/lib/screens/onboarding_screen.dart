import 'package:flutter/material.dart';

import '../state/habitfit_store.dart';
import '../theme/habitfit_theme.dart';
import '../widgets/habitfit_components.dart';

class OnboardingFlowScreen extends StatefulWidget {
  final HabitFitStore store;
  final VoidCallback onComplete;

  const OnboardingFlowScreen({
    super.key,
    required this.store,
    required this.onComplete,
  });

  @override
  State<OnboardingFlowScreen> createState() => _OnboardingFlowScreenState();
}

class _OnboardingFlowScreenState extends State<OnboardingFlowScreen> {
  int _step = 1;

  late final TextEditingController _ageCtrl;
  late final TextEditingController _heightCtrl;
  late final TextEditingController _weightCtrl;
  late final TextEditingController _targetWeightCtrl;
  late final TextEditingController _customAllergyCtrl;
  late final TextEditingController _customConditionCtrl;

  static const _allergyOptions = [
    'Tidak ada',
    'Kacang',
    'Seafood',
    'Susu',
    'Telur',
    'Gluten',
  ];

  static const _conditionOptions = [
    'Tidak ada',
    'Maag',
    'Hipertensi',
    'Diabetes',
  ];

  @override
  void initState() {
    super.initState();
    final p = widget.store.profile;
    _ageCtrl = TextEditingController(text: p.age.toString());
    _heightCtrl = TextEditingController(text: p.heightCm.round().toString());
    _weightCtrl = TextEditingController(text: p.weightKg.round().toString());
    _targetWeightCtrl = TextEditingController(
      text: p.targetWeightKg.round().toString(),
    );
    _customAllergyCtrl = TextEditingController();
    _customConditionCtrl = TextEditingController();
  }

  @override
  void dispose() {
    _ageCtrl.dispose();
    _heightCtrl.dispose();
    _weightCtrl.dispose();
    _targetWeightCtrl.dispose();
    _customAllergyCtrl.dispose();
    _customConditionCtrl.dispose();
    super.dispose();
  }

  void _syncNumericFields() {
    final p = widget.store.profile;
    p.age = int.tryParse(_ageCtrl.text) ?? p.age;
    p.heightCm = double.tryParse(_heightCtrl.text) ?? p.heightCm;
    p.weightKg = double.tryParse(_weightCtrl.text) ?? p.weightKg;
    p.targetWeightKg =
        double.tryParse(_targetWeightCtrl.text) ?? p.targetWeightKg;
  }

  void _nextStep() {
    _syncNumericFields();
    if (_step < 4) {
      setState(() => _step++);
    } else {
      widget.store.initializeWeightHistoryFromProfile();
      widget.onComplete();
    }
  }

  void _prevStep() {
    if (_step > 1) {
      setState(() => _step--);
    }
  }

  @override
  Widget build(BuildContext context) {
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
                      const HabitFitBrandHeader(),
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 10,
                          vertical: 5,
                        ),
                        decoration: BoxDecoration(
                          color: HabitFitColors.softBlueTint,
                          borderRadius: BorderRadius.circular(9999),
                        ),
                        child: const Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(
                              Icons.verified_user_outlined,
                              size: 14,
                              color: HabitFitColors.nutrition,
                            ),
                            SizedBox(width: 4),
                            Text(
                              'Klinis & Aman',
                              style: TextStyle(
                                fontSize: 11,
                                fontWeight: FontWeight.w600,
                                color: HabitFitColors.textSecondary,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 16),
                  if (_step == 1) _buildStep1(),
                  if (_step == 2) _buildStep2(),
                  if (_step == 3) _buildStep3(),
                  if (_step == 4) _buildStep4(),
                  const SizedBox(height: 24),
                  Row(
                    children: [
                      if (_step > 1) ...[
                        Expanded(
                          child: OutlinedButton(
                            onPressed: _prevStep,
                            child: const Text('Kembali'),
                          ),
                        ),
                        const SizedBox(width: 10),
                      ],
                      Expanded(
                        flex: 2,
                        child: ElevatedButton(
                          onPressed: _nextStep,
                          child: Row(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              Flexible(
                                child: Text(
                                  _step == 4 ? 'Susun rencanaku' : 'Lanjut',
                                  overflow: TextOverflow.ellipsis,
                                ),
                              ),
                              const SizedBox(width: 6),
                              const Icon(Icons.arrow_forward, size: 18),
                            ],
                          ),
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

  Widget _buildStep1() {
    final p = widget.store.profile;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const OnboardingProgressHeader(
          step: 1,
          rightLabel: '25% Selesai',
          title: 'Profil dasar',
          subtitle: 'Dipakai untuk menghitung kebutuhan energi harianmu.',
        ),
        const SizedBox(height: 20),
        const Text(
          'Jenis kelamin',
          style: TextStyle(fontSize: 14, fontWeight: FontWeight.w600),
        ),
        const SizedBox(height: 8),
        Row(
          children: [
            Expanded(
              child: _PillRadioButton(
                label: 'Laki-laki',
                icon: Icons.male,
                selected: p.sex == 'male',
                onTap: () => setState(() => p.sex = 'male'),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: _PillRadioButton(
                label: 'Perempuan',
                icon: Icons.female,
                selected: p.sex == 'female',
                onTap: () => setState(() => p.sex = 'female'),
              ),
            ),
          ],
        ),
        const SizedBox(height: 18),
        Row(
          children: [
            Expanded(
              child: _MetricInput(
                label: 'USIA',
                unit: 'th',
                controller: _ageCtrl,
                onChanged: (_) => setState(_syncNumericFields),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: _MetricInput(
                label: 'TINGGI',
                unit: 'cm',
                controller: _heightCtrl,
                onChanged: (_) => setState(_syncNumericFields),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: _MetricInput(
                label: 'BERAT',
                unit: 'kg',
                controller: _weightCtrl,
                onChanged: (_) => setState(_syncNumericFields),
              ),
            ),
          ],
        ),
        const SizedBox(height: 18),
        FlatCard(
          color: HabitFitColors.softBlueTint,
          borderColor: HabitFitColors.border,
          child: Row(
            children: [
              Container(
                width: 32,
                height: 32,
                decoration: const BoxDecoration(
                  color: Colors.white,
                  shape: BoxShape.circle,
                ),
                child: const Icon(
                  Icons.calculate_outlined,
                  size: 18,
                  color: HabitFitColors.primaryOrange,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'Indeks Massa Tubuh Awal',
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      'Estimasi BMI kalkulasi adalah ${p.bmi.toStringAsFixed(1)} kg/m² (${p.bmiCategory}).',
                      style: const TextStyle(
                        fontSize: 12,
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
    );
  }

  Widget _buildStep2() {
    final p = widget.store.profile;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const OnboardingProgressHeader(
          step: 2,
          rightLabel: '50% Selesai',
          title: 'Kondisi kesehatan',
          subtitle: 'Pilih semua yang sesuai. Lewati jika tidak ada.',
        ),
        const SizedBox(height: 20),
        _MultiChipSection(
          title: 'Alergi makanan',
          icon: Icons.restaurant_outlined,
          options: {..._allergyOptions, ...p.foodAllergies}.toList(),
          selectedValues: p.foodAllergies,
          onToggle: (val) => setState(() {
            if (val == 'Tidak ada') {
              p.foodAllergies.clear();
            } else if (p.foodAllergies.contains(val)) {
              p.foodAllergies.remove(val);
            } else {
              p.foodAllergies.add(val);
            }
          }),
        ),
        const SizedBox(height: 10),
        TextField(
          controller: _customAllergyCtrl,
          decoration: InputDecoration(
            hintText: 'Tambahkan alergi lain (misal: Berry)',
            hintStyle: const TextStyle(fontSize: 13),
            suffixIcon: IconButton(
              icon: const Icon(Icons.add_circle_outline, size: 20),
              onPressed: () {
                final val = _customAllergyCtrl.text.trim();
                if (val.isNotEmpty) {
                  setState(() {
                    if (!p.foodAllergies.contains(val)) {
                      p.foodAllergies.add(val);
                    }
                    _customAllergyCtrl.clear();
                  });
                }
              },
            ),
          ),
          onSubmitted: (val) {
            final t = val.trim();
            if (t.isNotEmpty) {
              setState(() {
                if (!p.foodAllergies.contains(t)) {
                  p.foodAllergies.add(t);
                }
                _customAllergyCtrl.clear();
              });
            }
          },
        ),
        const SizedBox(height: 24),
        _MultiChipSection(
          title: 'Riwayat kondisi',
          icon: Icons.medical_information_outlined,
          options: {..._conditionOptions, ...p.medicalHistory}.toList(),
          selectedValues: p.medicalHistory,
          onToggle: (val) => setState(() {
            if (val == 'Tidak ada') {
              p.medicalHistory.clear();
            } else if (p.medicalHistory.contains(val)) {
              p.medicalHistory.remove(val);
            } else {
              p.medicalHistory.add(val);
            }
          }),
        ),
        const SizedBox(height: 10),
        TextField(
          controller: _customConditionCtrl,
          decoration: InputDecoration(
            hintText: 'Tambahkan kondisi lain (misal: Asma)',
            hintStyle: const TextStyle(fontSize: 13),
            suffixIcon: IconButton(
              icon: const Icon(Icons.add_circle_outline, size: 20),
              onPressed: () {
                final val = _customConditionCtrl.text.trim();
                if (val.isNotEmpty) {
                  setState(() {
                    if (!p.medicalHistory.contains(val)) {
                      p.medicalHistory.add(val);
                    }
                    _customConditionCtrl.clear();
                  });
                }
              },
            ),
          ),
          onSubmitted: (val) {
            final t = val.trim();
            if (t.isNotEmpty) {
              setState(() {
                if (!p.medicalHistory.contains(t)) {
                  p.medicalHistory.add(t);
                }
                _customConditionCtrl.clear();
              });
            }
          },
        ),
        const SizedBox(height: 24),
        FlatCard(
          color: HabitFitColors.softBlueTint,
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                width: 34,
                height: 34,
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(8),
                ),
                child: const Icon(
                  Icons.verified_user_outlined,
                  color: HabitFitColors.primaryBlue,
                  size: 18,
                ),
              ),
              const SizedBox(width: 12),
              const Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'MEDICAL AI AGENT',
                      style: TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w700,
                        color: HabitFitColors.primaryBlue,
                        letterSpacing: 0.6,
                      ),
                    ),
                    SizedBox(height: 2),
                    Text(
                      'Medical AI memakai data ini untuk menyaring menu dan latihan yang tidak aman untukmu.',
                      style: TextStyle(
                        fontSize: 12,
                        color: HabitFitColors.textPrimary,
                        height: 1.4,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildStep3() {
    final p = widget.store.profile;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const OnboardingProgressHeader(
          step: 3,
          rightLabel: '75% Selesai',
          title: 'Pola makan dan rutinitas',
          subtitle:
              'Menyelaraskan jadwal makan dan olahraga dengan kesibukanmu.',
        ),
        const SizedBox(height: 18),
        const Text(
          'Pola makan',
          style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600),
        ),
        const SizedBox(height: 8),
        Wrap(
          spacing: 8,
          children: ['Bebas', 'Vegetarian'].map((diet) {
            final selected = p.dietPreference == diet;
            return ChoiceChip(
              label: Text(diet),
              selected: selected,
              selectedColor: HabitFitColors.primaryOrange,
              backgroundColor: Colors.white,
              labelStyle: TextStyle(
                color: selected ? Colors.white : HabitFitColors.textSecondary,
                fontWeight: FontWeight.w600,
              ),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(9999),
                side: BorderSide(
                  color: selected
                      ? HabitFitColors.primaryOrange
                      : HabitFitColors.border,
                ),
              ),
              showCheckmark: false,
              onSelected: (_) => setState(() => p.dietPreference = diet),
            );
          }).toList(),
        ),
        const SizedBox(height: 18),
        const Text(
          'Tingkat aktivitas',
          style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600),
        ),
        const SizedBox(height: 8),
        ...[
          ('Rendah', 'Banyak duduk, jarang olahraga'),
          ('Sedang', 'Aktif ringan 1–3 kali seminggu'),
          ('Tinggi', 'Olahraga atau kerja fisik hampir setiap hari'),
        ].map((item) {
          final selected = p.activityLevel == item.$1;
          return Padding(
            padding: const EdgeInsets.only(bottom: 8),
            child: InkWell(
              borderRadius: BorderRadius.circular(14),
              onTap: () => setState(() => p.activityLevel = item.$1),
              child: Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(
                    color: selected
                        ? HabitFitColors.primaryOrange
                        : HabitFitColors.border,
                    width: selected ? 2 : 1,
                  ),
                ),
                child: Row(
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            item.$1,
                            style: const TextStyle(
                              fontSize: 14,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                          Text(
                            item.$2,
                            style: const TextStyle(
                              fontSize: 12,
                              color: HabitFitColors.textSecondary,
                            ),
                          ),
                        ],
                      ),
                    ),
                    Icon(
                      selected
                          ? Icons.radio_button_checked
                          : Icons.radio_button_off,
                      color: selected
                          ? HabitFitColors.primaryOrange
                          : HabitFitColors.border,
                    ),
                  ],
                ),
              ),
            ),
          );
        }),
        const SizedBox(height: 12),
        Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'Jam bangun',
                    style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600),
                  ),
                  const SizedBox(height: 6),
                  InkWell(
                    onTap: () async {
                      final picked = await showTimePicker(
                        context: context,
                        initialTime: const TimeOfDay(hour: 5, minute: 30),
                      );
                      if (picked != null) {
                        setState(() {
                          p.wakeTime =
                              '${picked.hour.toString().padLeft(2, '0')}:${picked.minute.toString().padLeft(2, '0')}';
                        });
                      }
                    },
                    child: Container(
                      height: 46,
                      padding: const EdgeInsets.symmetric(horizontal: 14),
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(color: HabitFitColors.border),
                      ),
                      alignment: Alignment.centerLeft,
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(
                            p.wakeTime,
                            style: const TextStyle(
                              fontWeight: FontWeight.w600,
                              fontSize: 14,
                            ),
                          ),
                          const Icon(
                            Icons.access_time,
                            size: 18,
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
        ),
        const SizedBox(height: 16),
        const Text(
          'Waktu paling sibuk',
          style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600),
        ),
        const SizedBox(height: 8),
        Wrap(
          spacing: 8,
          children: ['Pagi', 'Siang', 'Sore', 'Malam'].map((slot) {
            final selected = p.busiestTime == slot;
            return ChoiceChip(
              label: Text(slot),
              selected: selected,
              selectedColor: HabitFitColors.primaryOrange,
              backgroundColor: Colors.white,
              labelStyle: TextStyle(
                color: selected ? Colors.white : HabitFitColors.textSecondary,
                fontWeight: FontWeight.w600,
              ),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(9999),
                side: BorderSide(
                  color: selected
                      ? HabitFitColors.primaryOrange
                      : HabitFitColors.border,
                ),
              ),
              showCheckmark: false,
              onSelected: (_) => setState(() => p.busiestTime = slot),
            );
          }).toList(),
        ),
      ],
    );
  }

  Widget _buildStep4() {
    final p = widget.store.profile;
    final options = [
      (
        'Turunkan berat badan',
        'Defisit kalori bertahap dan aman',
        Icons.trending_down,
        HabitFitColors.primaryOrange,
        HabitFitColors.softOrangeTint,
      ),
      (
        'Bentuk otot',
        'Latihan beban dengan protein cukup',
        Icons.fitness_center,
        HabitFitColors.primaryBlue,
        HabitFitColors.softBlueTint,
      ),
      (
        'Tetap bugar',
        'Jaga berat dan kebiasaan sehat',
        Icons.favorite_outline,
        HabitFitColors.nutrition,
        HabitFitColors.nutritionTint,
      ),
    ];

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const OnboardingProgressHeader(
          step: 4,
          rightLabel: 'Langkah Terakhir',
          title: 'Tujuan hidup sehat',
          subtitle: 'Pilih fokus utamamu. Rencana bisa diubah kapan saja.',
        ),
        const SizedBox(height: 18),
        ...options.map((opt) {
          final selected = p.goal == opt.$1;
          return Padding(
            padding: const EdgeInsets.only(bottom: 10),
            child: InkWell(
              borderRadius: BorderRadius.circular(14),
              onTap: () => setState(() => p.goal = opt.$1),
              child: Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(
                    color: selected
                        ? HabitFitColors.primaryOrange
                        : HabitFitColors.border,
                    width: selected ? 2 : 1,
                  ),
                ),
                child: Row(
                  children: [
                    Container(
                      width: 40,
                      height: 40,
                      decoration: BoxDecoration(
                        color: opt.$5,
                        shape: BoxShape.circle,
                      ),
                      child: Icon(opt.$3, color: opt.$4, size: 20),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            opt.$1,
                            style: const TextStyle(
                              fontSize: 14,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                          Text(
                            opt.$2,
                            style: const TextStyle(
                              fontSize: 12,
                              color: HabitFitColors.textSecondary,
                            ),
                          ),
                        ],
                      ),
                    ),
                    Icon(
                      selected
                          ? Icons.radio_button_checked
                          : Icons.radio_button_off,
                      color: selected
                          ? HabitFitColors.primaryOrange
                          : HabitFitColors.border,
                    ),
                  ],
                ),
              ),
            ),
          );
        }),
        const SizedBox(height: 12),
        const Text(
          'Target berat badan',
          style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600),
        ),
        const SizedBox(height: 6),
        TextField(
          controller: _targetWeightCtrl,
          keyboardType: TextInputType.number,
          onChanged: (_) => _syncNumericFields(),
          decoration: const InputDecoration(suffixText: 'kg'),
        ),
        const SizedBox(height: 10),
        FlatCard(
          color: HabitFitColors.softBlueTint,
          padding: const EdgeInsets.all(12),
          child: Row(
            children: [
              const Icon(
                Icons.info_outline,
                size: 18,
                color: HabitFitColors.primaryBlue,
              ),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  'Berat sehat untuk tinggimu: 53,5–72 kg. Berat sekarang ${p.weightKg.round()} kg.',
                  style: const TextStyle(
                    fontSize: 12,
                    color: HabitFitColors.textPrimary,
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

class _PillRadioButton extends StatelessWidget {
  final String label;
  final IconData icon;
  final bool selected;
  final VoidCallback onTap;

  const _PillRadioButton({
    required this.label,
    required this.icon,
    required this.selected,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return InkWell(
      borderRadius: BorderRadius.circular(9999),
      onTap: onTap,
      child: Container(
        height: 40,
        decoration: BoxDecoration(
          color: selected ? HabitFitColors.primaryOrange : Colors.white,
          borderRadius: BorderRadius.circular(9999),
          border: Border.all(
            color: selected
                ? HabitFitColors.primaryOrange
                : HabitFitColors.border,
          ),
        ),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(
              icon,
              size: 18,
              color: selected ? Colors.white : HabitFitColors.textSecondary,
            ),
            const SizedBox(width: 6),
            Text(
              label,
              style: TextStyle(
                fontSize: 13,
                fontWeight: FontWeight.w600,
                color: selected ? Colors.white : HabitFitColors.textPrimary,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _MetricInput extends StatelessWidget {
  final String label;
  final String unit;
  final TextEditingController controller;
  final ValueChanged<String> onChanged;

  const _MetricInput({
    required this.label,
    required this.unit,
    required this.controller,
    required this.onChanged,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          label,
          style: const TextStyle(
            fontSize: 10,
            fontWeight: FontWeight.w700,
            color: HabitFitColors.textSecondary,
          ),
        ),
        const SizedBox(height: 6),
        TextField(
          controller: controller,
          keyboardType: TextInputType.number,
          onChanged: onChanged,
          decoration: InputDecoration(
            contentPadding: const EdgeInsets.symmetric(
              horizontal: 10,
              vertical: 12,
            ),
            suffixText: unit,
          ),
        ),
      ],
    );
  }
}

class _MultiChipSection extends StatelessWidget {
  final String title;
  final IconData icon;
  final List<String> options;
  final List<String> selectedValues;
  final ValueChanged<String> onToggle;

  const _MultiChipSection({
    required this.title,
    required this.icon,
    required this.options,
    required this.selectedValues,
    required this.onToggle,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Row(
              children: [
                Icon(icon, size: 18, color: HabitFitColors.primaryOrange),
                const SizedBox(width: 6),
                Text(
                  title,
                  style: const TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ],
            ),
            const Text(
              'Multi-pilih',
              style: TextStyle(
                fontSize: 11,
                color: HabitFitColors.textSecondary,
              ),
            ),
          ],
        ),
        const SizedBox(height: 10),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: options.map((opt) {
            final isNone = opt == 'Tidak ada';
            final selected = isNone
                ? selectedValues.isEmpty
                : selectedValues.contains(opt);
            return InkWell(
              borderRadius: BorderRadius.circular(9999),
              onTap: () => onToggle(opt),
              child: Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 14,
                  vertical: 8,
                ),
                decoration: BoxDecoration(
                  color: selected ? HabitFitColors.primaryOrange : Colors.white,
                  borderRadius: BorderRadius.circular(9999),
                  border: Border.all(
                    color: selected
                        ? HabitFitColors.primaryOrange
                        : HabitFitColors.border,
                  ),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    if (selected) ...[
                      const Icon(Icons.check, size: 15, color: Colors.white),
                      const SizedBox(width: 4),
                    ],
                    Text(
                      opt,
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                        color: selected
                            ? Colors.white
                            : HabitFitColors.textSecondary,
                      ),
                    ),
                  ],
                ),
              ),
            );
          }).toList(),
        ),
      ],
    );
  }
}
