<?php

namespace App\Models\Civic;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** One reader's reaction to a public alert: what they see there now, and whether they agree with it. */
class IncidentReaction extends Model
{
    public const STILL_THERE = 'still_there';

    public const GETTING_WORSE = 'getting_worse';

    public const CLEARED = 'cleared';

    /** In the order the buttons show. */
    public const STATUSES = [self::STILL_THERE, self::GETTING_WORSE, self::CLEARED];

    protected $fillable = ['incident_id', 'user_id', 'status', 'status_at', 'nearby', 'agreed'];

    protected function casts(): array
    {
        return ['status_at' => 'datetime', 'nearby' => 'boolean', 'agreed' => 'boolean'];
    }

    public function incident(): BelongsTo
    {
        return $this->belongsTo(Incident::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
