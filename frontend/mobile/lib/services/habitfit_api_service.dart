import 'dart:convert';
import 'dart:typed_data';

import 'package:http/http.dart' as http;

import '../config/app_config.dart';
import '../models/habitfit_models.dart';

class HabitFitApiService {
  final http.Client _client;
  String? lastError;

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
    lastError = null;
    try {
      final body = profile.toBackendPayload();
      final dailyContext = body['daily_context'] as Map<String, dynamic>;
      dailyContext['date'] = DateTime.now().toIso8601String().split('T').first;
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
      lastError =
          'Backend mengembalikan HTTP ${resp.statusCode}: ${_errorBody(resp.body)}';
    } on http.ClientException catch (error) {
      lastError = 'Backend tidak dapat dihubungi: ${error.message}';
    } on FormatException catch (error) {
      lastError = 'Respons backend tidak valid: ${error.message}';
    } catch (error) {
      lastError = 'Request AI gagal: $error';
    }
    return null;
  }

  String _errorBody(String body) {
    try {
      final decoded = jsonDecode(body);
      if (decoded is Map && decoded['detail'] != null) {
        return decoded['detail'].toString();
      }
    } catch (_) {}
    return body.isEmpty ? 'tanpa detail' : body;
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
