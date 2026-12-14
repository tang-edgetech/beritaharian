<?php

namespace App\Models\Partners;

use App\Models\News\Article;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A story a partner sent us (through the API) or that we read from their feed. Each one becomes a story in the
 * newsroom's review queue; sending the same external_id again updates that story while it is still in review.
 */
class PartnerSubmission extends Model
{
    use HasUlids;

    public const ACCEPTED = 'accepted';

    public const FAILED = 'failed';

    protected $fillable = ['api_partner_id', 'external_id', 'via', 'status', 'article_id', 'title', 'canonical_url', 'payload', 'error', 'versions'];

    protected function casts(): array
    {
        return ['payload' => 'array'];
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

    public function article(): BelongsTo
    {
        return $this->belongsTo(Article::class)->withTrashed();
    }

    /**
     * Where the story stands for the partner: failed, in_review (with our editors), published, or rejected
     * (archived or deleted by the newsroom).
     */
    public function state(): string
    {
        if ($this->status === self::FAILED || ! $this->article) {
            return $this->status === self::FAILED ? 'failed' : 'rejected';
        }
        $article = $this->article;
        if ($article->trashed() || $article->status === Article::ARCHIVED) {
            return 'rejected';
        }

        return $article->isLive() ? 'published' : 'in_review';
    }
}
