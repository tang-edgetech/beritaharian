<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class LoginHistory extends Model
{
    public const UPDATED_AT = null;

    /** How staff marked a failed sign-in after looking at it. */
    public const REVIEW_STATUSES = [
        'noted' => 'Noted',
        'fixed' => 'Fixed',
        'no_action' => 'No action needed',
    ];

    protected $fillable = ['user_id', 'identifier', 'ip', 'user_agent', 'succeeded', 'reason'];

    protected function casts(): array
    {
        return ['succeeded' => 'boolean', 'reviewed_at' => 'datetime'];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class)->withTrashed();
    }

    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by')->withTrashed();
    }
}
