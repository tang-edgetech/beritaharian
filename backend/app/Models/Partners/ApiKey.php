<?php

namespace App\Models\Partners;

use App\Models\User;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Str;

/**
 * A partner's secret key: "cs_" + a 12-character prefix + "_" + a 40-character secret.
 * Only the prefix and a hash of the whole key are kept; staff see the key once when it is made.
 */
class ApiKey extends Model
{
    use HasUlids;

    protected $fillable = ['api_partner_id', 'name', 'prefix', 'secret_hash', 'expires_at', 'created_by'];

    protected $hidden = ['secret_hash'];

    protected function casts(): array
    {
        return ['last_used_at' => 'datetime', 'expires_at' => 'datetime', 'revoked_at' => 'datetime'];
    }

    public function uniqueIds(): array
    {
        return ['ulid'];
    }

    public function getRouteKeyName(): string
    {
        return 'ulid';
    }

    public function partner(): BelongsTo
    {
        return $this->belongsTo(ApiPartner::class, 'api_partner_id');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    /** Makes a new key for the partner and returns it with the plain key, which is never stored. */
    public static function issue(ApiPartner $partner, string $name, ?User $by, ?\DateTimeInterface $expires = null): array
    {
        $prefix = Str::lower(Str::random(12));
        $plain = 'cs_'.$prefix.'_'.Str::random(40);
        $key = self::create([
            'api_partner_id' => $partner->id,
            'name' => $name,
            'prefix' => $prefix,
            'secret_hash' => hash('sha256', $plain),
            'expires_at' => $expires,
            'created_by' => $by?->id,
        ]);

        return [$key, $plain];
    }

    /** Finds the live key that matches the plain text, or null. */
    public static function findLive(string $plain): ?self
    {
        if (! preg_match('/^cs_([a-z0-9]{12})_[A-Za-z0-9]{40}$/', $plain, $m)) {
            return null;
        }
        $key = self::with('partner')->where('prefix', $m[1])->first();
        if (! $key || ! hash_equals($key->secret_hash, hash('sha256', $plain))) {
            return null;
        }

        return $key;
    }

    public function state(): string
    {
        if ($this->revoked_at) {
            return 'revoked';
        }

        return $this->expires_at && $this->expires_at->isPast() ? 'expired' : 'active';
    }

    /** What staff see instead of the key: "cs_ab12cd34ef56_…". */
    public function hint(): string
    {
        return 'cs_'.$this->prefix.'_…';
    }
}
