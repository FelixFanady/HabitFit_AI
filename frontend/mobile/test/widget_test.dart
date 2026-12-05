import 'dart:ui';
import 'package:flutter_test/flutter_test.dart';
import 'package:habitfit_mobile/main.dart';
import 'package:habitfit_mobile/state/habitfit_store.dart';

void main() {
  testWidgets('HabitFit full onboarding and main shell navigation flow', (
    WidgetTester tester,
  ) async {
    tester.view.physicalSize = const Size(430, 932);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    final store = HabitFitStore();
    await tester.pumpWidget(HabitFitApp(store: store));

    Future<void> tapText(String text, {bool last = false}) async {
      final finder = last ? find.text(text).last : find.text(text);
      await tester.ensureVisible(finder);
      await tester.tap(finder);
      await tester.pumpAndSettle();
    }

    // 1. Register screen
    expect(find.text('Mulai hidup lebih sehat'), findsOneWidget);
    await tapText('Buat akun');

    // 2. Onboarding Step 1 -> Step 2 -> Step 3 -> Step 4
    expect(find.text('Profil dasar'), findsOneWidget);
    await tapText('Lanjut');

    expect(find.text('Kondisi kesehatan'), findsOneWidget);
    await tapText('Lanjut');

    expect(find.text('Pola makan dan rutinitas'), findsOneWidget);
    await tapText('Lanjut');

    expect(find.text('Tujuan hidup sehat'), findsOneWidget);
    await tapText('Susun rencanaku');

    // 3. Deliberation screen
    expect(
      find.text('Lima pendamping AI sedang menyusun rencanamu'),
      findsOneWidget,
    );
    await tapText('Lihat kesimpulan');

    // 4. Plan Summary screen
    expect(find.text('Rencanamu sudah siap'), findsOneWidget);
    await tapText('Mulai perjalanan');

    // 5. Main Shell (5 bottom tabs)
    expect(find.text('Asupan hari ini'), findsOneWidget);
    await tapText('Nutrisi', last: true);
    expect(find.text('Disarankan untukmu'), findsOneWidget);

    await tapText('Progres', last: true);
    expect(find.text('Tren berat badan'), findsOneWidget);

    await tapText('Profil', last: true);
    expect(find.text('Data Personal Terpadu'), findsOneWidget);
  });
}
