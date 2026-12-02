<?php

namespace App\Services\Payments;

use App\Exceptions\FriendlyException;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * A small Billplz API client (https://billplz.github.io/api_slate), written here rather than pulled in
 * as a package: it is only four calls, and the payment path stays free of third-party code.
 */
class BillplzClient
{
    public function configured(): bool
    {
        return filled(config('payments.billplz.api_key'))
            && filled(config('payments.billplz.collection_id'))
            && filled(config('payments.billplz.x_signature_key'));
    }

    public function sandbox(): bool
    {
        return (bool) config('payments.billplz.sandbox');
    }

    public function baseUrl(): string
    {
        return $this->sandbox() ? 'https://www.billplz-sandbox.com/api' : 'https://www.billplz.com/api';
    }

    /**
     * POST /v3/bills. With a bank or wallet code, the payer can skip the Billplz page and go straight there
     * (reference_1_label "Bank Code" plus ?auto_submit=true on the bill URL).
     *
     * @return array{id: string, url: string}
     */
    public function createBill(array $bill, ?string $optionCode = null): array
    {
        $payload = [
            'collection_id' => config('payments.billplz.collection_id'),
            // Billplz needs an email or a mobile number
            'email' => $bill['email'] ?: null,
            'mobile' => $bill['email'] ? null : ($bill['mobile'] ?? null),
            'name' => mb_substr($bill['name'], 0, 255),
            'amount' => $bill['amount_sen'],
            'callback_url' => $bill['callback_url'],
            'redirect_url' => $bill['redirect_url'],
            'description' => mb_substr($bill['description'], 0, 200),
            'reference_2_label' => 'Invoice',
            'reference_2' => mb_substr($bill['reference'], 0, 120),
        ];
        $payload = array_filter($payload, fn ($value) => $value !== null);
        if ($optionCode) {
            $payload += ['reference_1_label' => 'Bank Code', 'reference_1' => $optionCode];
        }

        try {
            $response = $this->request()->asForm()->post('/v3/bills', $payload);
        } catch (Throwable $e) {
            Log::warning('Billplz unreachable', ['error' => $e->getMessage()]);
            $response = null;
        }
        if (! $response?->successful() || ! $response->json('id') || ! $response->json('url')) {
            Log::warning('Billplz create bill failed', ['status' => $response?->status(), 'body' => mb_substr((string) $response?->body(), 0, 500)]);
            throw new FriendlyException('We could not start the online payment just now. Please try again in a moment, or pay by bank transfer.', 'PAYMENT_GATEWAY_ERROR', 502);
        }

        $url = (string) $response->json('url');

        return ['id' => (string) $response->json('id'), 'url' => $optionCode ? $url.(str_contains($url, '?') ? '&' : '?').'auto_submit=true' : $url];
    }

    /** GET /v3/bills/{id}: the bill as Billplz has it now. Used only when a signature can't settle it. */
    public function getBill(string $id): ?array
    {
        $response = $this->request()->retry(2, 300, throw: false)->get('/v3/bills/'.rawurlencode($id));

        return $response->successful() ? $response->json() : null;
    }

    /**
     * GET /v4/payment_gateways, kept for an hour as Billplz asks. Only the active ones.
     *
     * @return array<int, array{code: string, category: string}>
     */
    public function gateways(): array
    {
        if (! $this->configured()) {
            return [];
        }

        return Cache::remember('billplz:gateways:'.($this->sandbox() ? 'sandbox' : 'live'), now()->addHour(), function () {
            try {
                $response = $this->request()->retry(2, 300, throw: false)->get('/v4/payment_gateways');
            } catch (Throwable $e) {
                Log::warning('Billplz payment gateways unreachable', ['error' => $e->getMessage()]);

                return [];
            }

            return collect($response->json('payment_gateways') ?? [])
                ->filter(fn ($g) => ($g['active'] ?? false) && isset($g['code']))
                ->map(fn ($g) => ['code' => (string) $g['code'], 'category' => (string) ($g['category'] ?? '')])
                ->values()
                ->all();
        });
    }

    /**
     * Checks Billplz's x_signature on a callback (POST fields) or a return (billplz[...] query, passed as the
     * inner array with $prefix "billplz"). Each key+value pair is joined without a separator, sorted
     * case-insensitively, joined with "|", then HMAC-SHA256 signed with the XSignature key.
     */
    public function validSignature(array $data, string $prefix = ''): bool
    {
        $key = (string) config('payments.billplz.x_signature_key');
        $given = $data['x_signature'] ?? null;
        if ($key === '' || ! is_string($given) || $given === '') {
            return false;
        }

        return hash_equals(hash_hmac('sha256', self::signatureSource($data, $prefix), $key), $given);
    }

    public static function signatureSource(array $data, string $prefix = ''): string
    {
        $parts = [];
        foreach ($data as $field => $value) {
            if ($field === 'x_signature' || is_array($value)) {
                continue;
            }
            $parts[] = $prefix.$field.(is_bool($value) ? ($value ? 'true' : 'false') : (string) $value);
        }
        usort($parts, fn ($a, $b) => strcasecmp($a, $b));

        return implode('|', $parts);
    }

    private function request(): PendingRequest
    {
        return Http::baseUrl($this->baseUrl())
            ->withBasicAuth((string) config('payments.billplz.api_key'), '')
            ->acceptJson()
            ->timeout(20); // no automatic retry: a repeated POST could open a second bill
    }
}
