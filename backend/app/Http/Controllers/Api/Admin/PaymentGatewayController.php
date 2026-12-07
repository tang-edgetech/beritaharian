<?php

namespace App\Http\Controllers\Api\Admin;

use App\Exceptions\FriendlyException;
use App\Http\Controllers\Controller;
use App\Services\Payments\BillplzClient;
use App\Services\Payments\GatewayKeys;
use App\Services\Payments\OnlinePayments;
use App\Services\Payments\PayPalClient;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Settings › Payments: gateway keys. Secret keys are write-only: the screen sees whether each is set and its
 * last four characters, never the key. Saving needs the admin's password again, and the activity log records
 * which keys changed, never their values.
 */
class PaymentGatewayController extends Controller
{
    private const GATEWAYS = [
        'billplz' => ['label' => 'Billplz', 'methods' => ['fpx', 'card', 'duitnow_qr', 'ewallet'], 'env' => ['BILLPLZ_SANDBOX', 'BILLPLZ_API_KEY', 'BILLPLZ_COLLECTION_ID', 'BILLPLZ_X_SIGNATURE_KEY']],
        'paypal' => ['label' => 'PayPal', 'methods' => ['paypal'], 'env' => ['PAYPAL_SANDBOX', 'PAYPAL_CLIENT_ID', 'PAYPAL_CLIENT_SECRET']],
    ];

    public function __construct(private GatewayKeys $keys, private OnlinePayments $online) {}

    /** GET /admin/payment-gateways */
    public function index(): JsonResponse
    {
        return response()->json(['data' => array_map(fn ($gateway) => $this->present($gateway), array_keys(self::GATEWAYS))]);
    }

    /** PUT /admin/payment-gateways/{gateway}: { password, sandbox?, values: {key: "..."}, clear: [key] } */
    public function update(Request $request, string $gateway): JsonResponse
    {
        $this->ensureGateway($gateway);
        $fields = GatewayKeys::FIELDS[$gateway];
        $rules = [
            'password' => ['required', 'current_password'],
            'sandbox' => ['sometimes', 'boolean'],
            'values' => ['sometimes', 'array'],
            'clear' => ['sometimes', 'array'],
            'clear.*' => ['string', 'in:'.implode(',', array_keys($fields))],
        ];
        $messages = ['password.required' => 'Type your password to save payment keys.', 'password.current_password' => 'That password is not right.'];
        foreach ($fields as $key => $field) {
            $rules["values.{$key}"] = ['nullable', ...$field['rules']];
            $messages["values.{$key}.*"] = "That doesn't look like a {$this->label($gateway)} {$field['label']}. Copy it again from your {$this->label($gateway)} account, without spaces.";
        }
        $data = $request->validate($rules, $messages);

        $changed = $this->keys->save(
            $gateway,
            (array) ($data['values'] ?? []),
            (array) ($data['clear'] ?? []),
            array_key_exists('sandbox', $data) ? (bool) $data['sandbox'] : null,
            $request->user(),
        );

        if ($changed) {
            // Names of what changed only: key values never go into the log
            activity('settings')->causedBy($request->user())->event('updated')
                ->withProperties(['gateway' => $gateway, 'changed' => $changed])
                ->log("{$this->label($gateway)} payment keys changed");
        }

        return response()->json([
            'message' => $changed ? "{$this->label($gateway)} keys saved." : 'Nothing changed.',
            'data' => $this->present($gateway),
        ]);
    }

    /** POST /admin/payment-gateways/{gateway}/test: signs in to the gateway with the saved keys. */
    public function test(string $gateway, BillplzClient $billplz, PayPalClient $paypal): JsonResponse
    {
        $this->ensureGateway($gateway);
        $problem = $gateway === 'billplz' ? $billplz->checkKeys() : $paypal->checkKeys();
        if ($problem) {
            throw new FriendlyException($problem, 'GATEWAY_KEYS_FAILED', 422);
        }
        $mode = $this->keys->sandbox($gateway) ? 'sandbox (test money)' : 'live (real money)';

        return response()->json(['message' => "{$this->label($gateway)} accepted the keys. It is in {$mode} mode."]);
    }

    private function present(string $gateway): array
    {
        return [
            'key' => $gateway,
            'label' => $this->label($gateway),
            'methods' => self::GATEWAYS[$gateway]['methods'],
            'configured' => $this->online->gatewayReady($gateway),
            'sandbox' => $this->keys->sandbox($gateway),
            'fields' => $this->keys->describe($gateway),
            'env' => self::GATEWAYS[$gateway]['env'],
            'callback_url' => $gateway === 'billplz' ? route('payments.billplz.callback') : null,
        ];
    }

    private function label(string $gateway): string
    {
        return self::GATEWAYS[$gateway]['label'];
    }

    private function ensureGateway(string $gateway): void
    {
        if (! isset(self::GATEWAYS[$gateway])) {
            throw new FriendlyException("We couldn't find that payment gateway.", 'NOT_FOUND', 404);
        }
    }
}
