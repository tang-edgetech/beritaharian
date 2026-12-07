<?php

namespace App\Services\Payments;

use App\Models\Billing\PaymentCredential;
use App\Models\User;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Schema;
use Throwable;

/**
 * Gateway keys: what an admin saved in Settings › Payments (encrypted), otherwise config/payments.php (.env).
 * Secret keys are never returned to the browser; only whether they are set and their last four characters.
 * The cache holds the encrypted values only, so a cache dump doesn't expose the keys.
 */
class GatewayKeys
{
    private const CACHE_KEY = 'payment-credentials';

    /** Keys an admin can enter, per gateway. "secret" keys are write-only. */
    public const FIELDS = [
        'billplz' => [
            'api_key' => ['label' => 'API Secret Key', 'secret' => true, 'rules' => ['string', 'min:20', 'max:120', 'regex:/^[A-Za-z0-9-]+$/']],
            'collection_id' => ['label' => 'Collection ID', 'secret' => false, 'rules' => ['string', 'min:4', 'max:40', 'regex:/^[A-Za-z0-9_-]+$/']],
            'x_signature_key' => ['label' => 'X Signature Key', 'secret' => true, 'rules' => ['string', 'min:20', 'max:200', 'regex:/^[A-Za-z0-9-]+$/']],
        ],
        'paypal' => [
            'client_id' => ['label' => 'Client ID', 'secret' => false, 'rules' => ['string', 'min:20', 'max:120', 'regex:/^[A-Za-z0-9_-]+$/']],
            'client_secret' => ['label' => 'Client Secret', 'secret' => true, 'rules' => ['string', 'min:20', 'max:120', 'regex:/^[A-Za-z0-9_-]+$/']],
        ],
    ];

    /** @var array<string, array<string, string>>|null encrypted values, per gateway and key */
    private ?array $stored = null;

    public function get(string $gateway, string $key): ?string
    {
        $saved = $this->saved($gateway, $key);
        if ($saved !== null) {
            return $saved;
        }
        $value = config("payments.{$gateway}.{$key}");

        return filled($value) ? (string) $value : null;
    }

    public function sandbox(string $gateway): bool
    {
        $saved = $this->saved($gateway, 'sandbox');

        return $saved !== null ? $saved === '1' : (bool) config("payments.{$gateway}.sandbox", true);
    }

    /** Where a key comes from: "admin" (saved here), "env" (the server's .env) or null (not set). */
    public function source(string $gateway, string $key): ?string
    {
        if ($this->saved($gateway, $key) !== null) {
            return 'admin';
        }

        return filled(config("payments.{$gateway}.{$key}")) ? 'env' : null;
    }

    /** What the admin screen may see: plain values for non-secret keys, the last four characters of secret ones. */
    public function describe(string $gateway): array
    {
        return collect(self::FIELDS[$gateway])->map(function ($field, $key) use ($gateway) {
            $value = $this->get($gateway, $key);

            return [
                'key' => $key,
                'label' => $field['label'],
                'secret' => $field['secret'],
                'set' => $value !== null,
                'source' => $this->source($gateway, $key),
                'value' => $field['secret'] ? null : $value,
                'hint' => $field['secret'] && $value !== null && strlen($value) >= 12 ? '••••'.substr($value, -4) : null,
            ];
        })->values()->all();
    }

    /**
     * Saves the keys that were typed in (empty ones are left as they are), removes the ones in $clear
     * (falling back to .env again) and sets sandbox or live. Returns the names of what changed, never the values.
     *
     * @return list<string>
     */
    public function save(string $gateway, array $values, array $clear, ?bool $sandbox, User $by): array
    {
        $changed = [];
        foreach (self::FIELDS[$gateway] as $key => $field) {
            if (in_array($key, $clear, true)) {
                if (PaymentCredential::where(['gateway' => $gateway, 'key' => $key])->delete()) {
                    $changed[] = "{$key} removed";
                }

                continue;
            }
            $value = trim((string) ($values[$key] ?? ''));
            if ($value !== '' && $value !== $this->saved($gateway, $key)) {
                $this->put($gateway, $key, $value, $by);
                $changed[] = $key;
            }
        }
        if ($sandbox !== null && $sandbox !== $this->sandbox($gateway)) {
            $this->put($gateway, 'sandbox', $sandbox ? '1' : '0', $by);
            $changed[] = $sandbox ? 'sandbox on' : 'live on';
        }
        $this->forget();

        return $changed;
    }

    public function forget(): void
    {
        Cache::forget(self::CACHE_KEY);
        $this->stored = null;
    }

    private function put(string $gateway, string $key, string $value, User $by): void
    {
        PaymentCredential::updateOrCreate(
            ['gateway' => $gateway, 'key' => $key],
            ['value' => Crypt::encryptString($value), 'updated_by' => $by->id],
        );
        $this->stored = null;
    }

    private function saved(string $gateway, string $key): ?string
    {
        $this->stored ??= $this->load();
        $encrypted = $this->stored[$gateway][$key] ?? null;
        if ($encrypted === null) {
            return null;
        }
        try {
            return Crypt::decryptString($encrypted);
        } catch (Throwable) {
            return null; // APP_KEY changed: the saved key can't be read, so fall back to .env
        }
    }

    private function load(): array
    {
        try {
            return Cache::rememberForever(self::CACHE_KEY, function () {
                if (! Schema::hasTable('payment_credentials')) {
                    return [];
                }
                $rows = [];
                foreach (PaymentCredential::query()->get(['gateway', 'key', 'value']) as $row) {
                    $rows[$row->gateway][$row->key] = $row->value;
                }

                return $rows;
            });
        } catch (Throwable) {
            return [];
        }
    }
}
