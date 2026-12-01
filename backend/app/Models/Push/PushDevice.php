<?php

namespace App\Models\Push;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** A phone that can receive push notifications (Expo push token). */
class PushDevice extends Model
{
    public const PLATFORMS = ['ios', 'android', 'web'];

    protected $fillable = ['user_id', 'token', 'platform', 'breaking_news', 'report_updates', 'last_seen_at'];

    protected function casts(): array
    {
        return ['breaking_news' => 'boolean', 'report_updates' => 'boolean', 'last_seen_at' => 'datetime'];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
