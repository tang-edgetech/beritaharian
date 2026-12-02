<?php

namespace App\Models;

use App\Models\Push\PushDevice;
use App\Services\SettingService;
use Database\Factories\UserFactory;
use Illuminate\Contracts\Translation\HasLocalePreference;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Str;
use Laravel\Sanctum\HasApiTokens;
use Spatie\Activitylog\LogOptions;
use Spatie\Activitylog\Traits\LogsActivity;
use Spatie\Permission\Traits\HasRoles;

class User extends Authenticatable implements HasLocalePreference
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, HasRoles, LogsActivity, Notifiable, SoftDeletes;

    public const STATUS_ACTIVE = 'active';

    public const STATUS_SUSPENDED = 'suspended';

    public const STATUS_BANNED = 'banned';

    public const STATUSES = [self::STATUS_ACTIVE, self::STATUS_SUSPENDED, self::STATUS_BANNED];

    protected $fillable = ['name', 'username', 'email', 'phone', 'password', 'status'];

    /** Usernames: 3 to 40 lowercase letters, numbers, dots, dashes or underscores, starting with a letter (so they never look like a phone number). */
    public const USERNAME_PATTERN = '/^[a-z][a-z0-9._-]{2,39}$/';

    protected $hidden = ['password', 'remember_token', 'two_factor_secret', 'two_factor_recovery_codes'];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'phone_verified_at' => 'datetime',
            'two_factor_confirmed_at' => 'datetime',
            'last_login_at' => 'datetime',
            'password' => 'hashed',
            'password_change_required' => 'boolean',
            'two_factor_exempt' => 'boolean',
            'two_factor_secret' => 'encrypted',
            'two_factor_recovery_codes' => 'encrypted:array',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (User $user) {
            $user->ulid ??= (string) Str::ulid();
        });
        static::created(function (User $user) {
            $user->profile()->firstOrCreate([]);
        });
    }

    public function getRouteKeyName(): string
    {
        return 'ulid';
    }

    public function profile(): HasOne
    {
        return $this->hasOne(UserProfile::class);
    }

    /** Emails and push messages go out in the language the reader chose on the site or in the app. */
    public function preferredLocale(): string
    {
        $locale = $this->profile?->preferred_locale;

        return in_array($locale, config('app.locales'), true) ? $locale : config('app.fallback_locale', 'en');
    }

    public function pushDevices(): HasMany
    {
        return $this->hasMany(PushDevice::class);
    }

    public function loginHistories(): HasMany
    {
        return $this->hasMany(LoginHistory::class);
    }

    public function otpCodes(): HasMany
    {
        return $this->hasMany(OtpCode::class);
    }

    /** An account counts as verified once either its email or its phone is confirmed. */
    public function isVerified(): bool
    {
        return $this->email_verified_at !== null || $this->phone_verified_at !== null;
    }

    public function hasTwoFactorEnabled(): bool
    {
        return $this->two_factor_confirmed_at !== null && $this->two_factor_secret !== null;
    }

    /**
     * Two-step sign-in is mandatory for the roles listed in Settings › Security, unless an admin
     * has turned it off for this person.
     */
    public function twoFactorRequired(): bool
    {
        if ($this->two_factor_exempt) {
            return false;
        }

        return $this->hasAnyRole(app(SettingService::class)->get('security', 'require_two_factor_roles', []));
    }

    public function isActive(): bool
    {
        return $this->status === self::STATUS_ACTIVE;
    }

    public function getActivitylogOptions(): LogOptions
    {
        return LogOptions::defaults()
            ->useLogName('users')
            ->logOnly(['name', 'email', 'phone', 'status', 'email_verified_at', 'phone_verified_at', 'two_factor_confirmed_at', 'two_factor_exempt', 'password_change_required'])
            ->logOnlyDirty()
            ->dontSubmitEmptyLogs();
    }
}
