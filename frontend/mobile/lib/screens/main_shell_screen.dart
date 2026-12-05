import 'package:flutter/material.dart';
import '../../state/habitfit_store.dart';
import '../../theme/habitfit_theme.dart';
import '../../widgets/habitfit_components.dart';
import 'tabs/home_tab.dart';
import 'tabs/nutrition_tab.dart';
import 'tabs/profile_tab.dart';
import 'tabs/progress_tab.dart';
import 'tabs/schedule_tab.dart';

class MainShellScreen extends StatefulWidget {
  final HabitFitStore store;
  final VoidCallback onReplan;
  final VoidCallback onResetAll;

  const MainShellScreen({
    super.key,
    required this.store,
    required this.onReplan,
    required this.onResetAll,
  });

  @override
  State<MainShellScreen> createState() => _MainShellScreenState();
}

class _MainShellScreenState extends State<MainShellScreen> {
  int _currentIndex = 0;

  static const _tabTitles = [
    'Beranda',
    'Jadwal',
    'Nutrisi',
    'Progres',
    'Profil',
  ];

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: widget.store,
      builder: (context, _) {
        final tabs = [
          HomeTab(
            store: widget.store,
            onSwitchTab: (idx) => setState(() => _currentIndex = idx),
          ),
          ScheduleTab(store: widget.store),
          NutritionTab(store: widget.store),
          ProgressTab(store: widget.store),
          ProfileTab(
            store: widget.store,
            onReplan: widget.onReplan,
            onResetAll: widget.onResetAll,
          ),
        ];

        return Scaffold(
          appBar: AppBar(
            backgroundColor: HabitFitColors.canvas,
            titleSpacing: 16,
            title: HabitFitBrandHeader(subtitle: _tabTitles[_currentIndex]),
            actions: [
              IconButton(
                onPressed: () {
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(
                      content: Text(
                        'Medical AI aktif: 5 menu berisiko maag/alergi otomatis disaring.',
                      ),
                    ),
                  );
                },
                icon: const Icon(Icons.notifications_none),
              ),
              Padding(
                padding: const EdgeInsets.only(right: 16),
                child: InkWell(
                  onTap: () => setState(() => _currentIndex = 4),
                  child: const CircleAvatar(
                    radius: 16,
                    backgroundColor: HabitFitColors.primaryOrangeDark,
                    child: Icon(Icons.person, size: 18, color: Colors.white),
                  ),
                ),
              ),
            ],
          ),
          body: IndexedStack(index: _currentIndex, children: tabs),
          bottomNavigationBar: Container(
            decoration: const BoxDecoration(
              color: Colors.white,
              border: Border(
                top: BorderSide(color: HabitFitColors.border, width: 1),
              ),
            ),
            child: BottomNavigationBar(
              currentIndex: _currentIndex,
              onTap: (idx) => setState(() => _currentIndex = idx),
              type: BottomNavigationBarType.fixed,
              backgroundColor: Colors.white,
              elevation: 0,
              selectedItemColor: HabitFitColors.primaryOrange,
              unselectedItemColor: HabitFitColors.textSecondary,
              selectedLabelStyle: const TextStyle(
                fontSize: 11,
                fontWeight: FontWeight.w600,
              ),
              unselectedLabelStyle: const TextStyle(fontSize: 11),
              items: const [
                BottomNavigationBarItem(
                  icon: Icon(Icons.home_outlined),
                  activeIcon: Icon(Icons.home),
                  label: 'Beranda',
                ),
                BottomNavigationBarItem(
                  icon: Icon(Icons.calendar_today_outlined),
                  activeIcon: Icon(Icons.calendar_today),
                  label: 'Jadwal',
                ),
                BottomNavigationBarItem(
                  icon: Icon(Icons.restaurant_outlined),
                  activeIcon: Icon(Icons.restaurant),
                  label: 'Nutrisi',
                ),
                BottomNavigationBarItem(
                  icon: Icon(Icons.trending_up),
                  label: 'Progres',
                ),
                BottomNavigationBarItem(
                  icon: Icon(Icons.person_outline),
                  activeIcon: Icon(Icons.person),
                  label: 'Profil',
                ),
              ],
            ),
          ),
        );
      },
    );
  }
}
