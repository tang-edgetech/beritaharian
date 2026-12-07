<?php

namespace App\Services\Payments;

use App\Exceptions\FriendlyException;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * PayPal Checkout through the Orders v2 REST API: create an order, send the payer to PayPal to approve it,
 * then capture it from the server when they come back. Written here rather than pulled in as a package:
 * three calls, and the payment path stays free of third-party code.
 */
class PayPalClient
{
    public function __construct(private GatewayKeys $keys) {}

    public function configured(): bool
    {
        return filled($this->keys->get('paypal', 'client_id')) && filled($this->keys->get('paypal', 'client_secret'));
    }

    public function sandbox(): bool
    {
        return (bool) $this->keys->sandbox('paypal');
    }

    public function baseUrl(): string
    {
        return $this->sandbox() ? 'https://api-m.sandbox.paypal.com' : 'https://api-m.paypal.com';
    }

    /**
     * POST /v2/checkout/orders.
     *
     * @return array{id: string, approve_url: string}
     */
    public function createOrder(array $order): array
    {
        $response = $this->call(fn (PendingRequest $http) => $http
            ->withHeaders(['PayPal-Request-Id' => $order['request_id']]) // the same attempt never opens two orders
            ->post('/v2/checkout/orders', [
                'intent' => 'CAPTURE',
                'purchase_units' => [[
                    'reference_id' => $order['request_id'],
                    'invoice_id' => mb_substr($order['reference'], 0, 127),
                    'description' => mb_substr($order['description'], 0, 127),
                    'amount' => ['currency_code' => config('payments.paypal.currency'), 'value' => number_format($order['amount_sen'] / 100, 2, '.', '')],
                ]],
                'payment_source' => ['paypal' => ['experience_context' => [
                    'brand_name' => mb_substr($order['brand'], 0, 127),
                    'shipping_preference' => 'NO_SHIPPING',
                    'user_action' => 'PAY_NOW',
                    'return_url' => $order['return_url'],
                    'cancel_url' => $order['cancel_url'],
                ]]],
            ]));

        $approve = collect($response?->json('links') ?? [])->first(fn ($l) => in_array($l['rel'] ?? '', ['payer-action', 'approve'], true));
        if (! $response?->successful() || ! $response->json('id') || ! $approve) {
            Log::warning('PayPal create order failed', ['status' => $response?->status(), 'body' => mb_substr((string) $response?->body(), 0, 500)]);
            throw new FriendlyException('We could not start the PayPal payment just now. Please try again in a moment, or choose another way to pay.', 'PAYMENT_GATEWAY_ERROR', 502);
        }

        return ['id' => (string) $response->json('id'), 'approve_url' => (string) $approve['href']];
    }

    /**
     * POST /v2/checkout/orders/{id}/capture. Returns the capture when the money moved, null when it didn't.
     * An order that was already captured (a second return, a refresh) is read back instead.
     *
     * @return array{id: string, amount_sen: int, currency: string, status: string}|null
     */
    public function capture(string $orderId): ?array
    {
        $response = $this->call(fn (PendingRequest $http) => $http
            ->withHeaders(['PayPal-Request-Id' => 'capture-'.$orderId])
            ->withBody('{}', 'application/json')
            ->post('/v2/checkout/orders/'.rawurlencode($orderId).'/capture'));

        if ($response?->status() === 422 && str_contains((string) $response->body(), 'ORDER_ALREADY_CAPTURED')) {
            $response = $this->call(fn (PendingRequest $http) => $http->get('/v2/checkout/orders/'.rawurlencode($orderId)));
        }

        $capture = $response?->successful() ? ($response->json('purchase_units.0.payments.captures.0') ?? null) : null;
        if (! $capture || ($capture['status'] ?? null) !== 'COMPLETED') {
            if ($response && ! $response->successful()) {
                Log::warning('PayPal capture failed', ['order' => $orderId, 'status' => $response->status(), 'body' => mb_substr($response->body(), 0, 500)]);
            }

            return null;
        }

        return [
            'id' => (string) $capture['id'],
            'amount_sen' => (int) round(((float) ($capture['amount']['value'] ?? 0)) * 100),
            'currency' => (string) ($capture['amount']['currency_code'] ?? ''),
            'status' => (string) $capture['status'],
        ];
    }

    /** Settings › Payments "Test Keys": can we sign in to PayPal with the saved keys? Returns a problem, or null when they work. */
    public function checkKeys(): ?string
    {
        if (! $this->configured()) {
            return 'Add the Client ID and Client Secret first.';
        }
        try {
            $response = Http::baseUrl($this->baseUrl())
                ->withBasicAuth((string) $this->keys->get('paypal', 'client_id'), (string) $this->keys->get('paypal', 'client_secret'))
                ->asForm()->acceptJson()->timeout(15)
                ->post('/v1/oauth2/token', ['grant_type' => 'client_credentials']);
        } catch (Throwable) {
            return 'We could not reach PayPal. Please try again in a minute.';
        }

        return $response->successful()
            ? null
            : ($this->sandbox() ? 'PayPal did not accept these keys. Sandbox mode needs the keys from the Sandbox tab of your PayPal app.' : 'PayPal did not accept these keys. Live mode needs the keys from the Live tab of your PayPal app.');
    }

    private function token(): string
    {
        $key = 'paypal:token:'.($this->sandbox() ? 'sandbox' : 'live').':'.hash('sha256', $this->keys->get('paypal', 'client_id').':'.$this->keys->get('paypal', 'client_secret'));

        return Cache::remember($key, now()->addMinutes(30), function () {
            $response = Http::baseUrl($this->baseUrl())
                ->withBasicAuth((string) $this->keys->get('paypal', 'client_id'), (string) $this->keys->get('paypal', 'client_secret'))
                ->asForm()->acceptJson()->timeout(20)
                ->post('/v1/oauth2/token', ['grant_type' => 'client_credentials']);
            if (! $response->successful() || ! $response->json('access_token')) {
                Log::warning('PayPal sign-in failed', ['status' => $response->status()]);
                throw new FriendlyException('PayPal is not available just now. Please choose another way to pay.', 'PAYMENT_GATEWAY_ERROR', 502);
            }

            return (string) $response->json('access_token');
        });
    }

    private function call(callable $send): ?Response
    {
        try {
            return $send(Http::baseUrl($this->baseUrl())->withToken($this->token())->acceptJson()->asJson()->timeout(25));
        } catch (FriendlyException $e) {
            throw $e;
        } catch (Throwable $e) {
            Log::warning('PayPal unreachable', ['error' => $e->getMessage()]);

            return null;
        }
    }
}
