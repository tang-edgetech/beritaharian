<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Push\PushDevice;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * The app registers its push token here, signed in or not. Sent with a reader's token, report updates
 * reach that reader's phone; sent without one (after signing out), the phone is no longer linked to anyone.
 */
class PushDeviceController extends Controller
{
    /** POST /devices { token, platform, breaking_news?, report_updates? } */
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'token' => ['required', 'string', 'max:191', 'regex:/^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]+\]$/'],
            'platform' => ['required', Rule::in(PushDevice::PLATFORMS)],
            'breaking_news' => ['sometimes', 'boolean'],
            'report_updates' => ['sometimes', 'boolean'],
        ], ['token.regex' => __("This phone's notification code isn't valid. Please restart the app.")]);

        // optional sign-in: only a fully signed-in token links the phone to the reader
        $user = $request->user('sanctum');
        $userId = $user && $user->tokenCan('*') && $user->isActive() ? $user->id : null;

        $device = PushDevice::updateOrCreate(['token' => $data['token']], [
            'user_id' => $userId,
            'platform' => $data['platform'],
            'last_seen_at' => now(),
        ] + array_intersect_key($data, array_flip(['breaking_news', 'report_updates'])));

        return response()->json(['message' => __('Notification settings saved.'), 'data' => self::present($device->refresh())]);
    }

    /** DELETE /devices/{token}: turn every notification off for this phone. */
    public function destroy(string $token): JsonResponse
    {
        PushDevice::where('token', $token)->delete();

        return response()->json(['message' => __('Notifications are off on this phone.')]);
    }

    private static function present(PushDevice $device): array
    {
        return [
            'token' => $device->token,
            'platform' => $device->platform,
            'breaking_news' => $device->breaking_news,
            'report_updates' => $device->report_updates,
            'signed_in' => $device->user_id !== null,
        ];
    }
}
