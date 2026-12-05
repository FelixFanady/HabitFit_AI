import 'dart:convert';
import 'dart:typed_data';
import 'package:http/http.dart' as http;

import '../config/app_config.dart';
import '../models/habitfit_models.dart';

class HabitFitApiService {
  final http.Client _client;

  HabitFitApiService({http.Client? client}) : _client = client ?? http.Client();

  Uri _uri(String path) => Uri.parse('${AppConfig.backendUrl}$path');

  Future<Map<String, dynamic>?> checkConfigStatus() async {
    try {
      final resp = await _client
          .get(_uri('/api/v1/config/status'))
          .timeout(const Duration(seconds: 5));
      if (resp.statusCode == 200) {
        return jsonDecode(resp.body) as Map<String, dynamic>;
      }
    } catch (_) {
      // Backend offline or not started; app runs gracefully in local fallback mode.
    }
    return null;
  }

  Future<Map<String, dynamic>?> runMultiAgentConsultation(
    UserProfile profile, {
    String? userId,
  }) async {
    try {
      final body = profile.toBackendPayload();
      if (userId != null) {
        body['user_id'] = userId;
      }
      final resp = await _client
          .post(
            _uri('/api/v1/ai/consult'),
            headers: {'Content-Type': 'application/json'},
            body: jsonEncode(body),
          )
          .timeout(const Duration(seconds: 60));
      if (resp.statusCode == 200) {
        return jsonDecode(resp.body) as Map<String, dynamic>;
      }
    } catch (_) {
      return null;
    }
    return null;
  }

  Future<Map<String, dynamic>?> analyzeFoodPhoto({
    required Uint8List imageBytes,
    required String mimeType,
    required UserProfile profile,
    String? userId,
  }) async {
    try {
      final resp = await _client
          .post(
            _uri('/api/v1/ai/food-vision-base64'),
            headers: {'Content-Type': 'application/json'},
            body: jsonEncode({
              'user_id': userId,
              'image_base64': base64Encode(imageBytes),
              'mime_type': mimeType,
              'profile': profile.toBackendPayload()['profile'],
            }),
          )
          .timeout(const Duration(seconds: 45));
      if (resp.statusCode == 200) {
        return jsonDecode(resp.body) as Map<String, dynamic>;
      }
    } catch (_) {
      return null;
    }
    return null;
  }
}
