<?php

namespace App\Services\Partners;

use App\Http\Resources\Partners\PartnerPresent;
use App\Jobs\DeliverWebhook;
use App\Models\Civic\Incident;
use App\Models\News\Article;
use App\Models\Partners\ApiPartner;
use App\Models\Partners\PartnerSubmission;
use App\Models\Partners\PartnerWebhook;
use App\Models\Partners\WebhookDelivery;
use Illuminate\Support\Str;
use Throwable;

/**
 * Tells partners when news or alerts change, by calling their webhook URLs (signed, retried). Each story and alert
 * carries an "announced" time so partners hear about it exactly once: published when it first goes live (including
 * scheduled stories, caught by the minute-by-minute check), updated when it changes while live, removed when it is
 * taken down. Stories that came from a partner are never sent to other partners; their own partner hears
 * submission.published or submission.rejected instead.
 */
class Webhooks
{
    /** Fields whose change is worth a news.updated call. */
    private const NEWS_FIELDS = ['title', 'excerpt', 'body', 'truth_label', 'category_id', 'area_id', 'is_breaking', 'corrected_at'];

    private const ALERT_FIELDS = ['public_title', 'public_summary', 'public_address', 'severity', 'latitude', 'longitude', 'incident_type_id'];

    public function __construct(private SafeHttp $http) {}

    // ---- news -------------------------------------------------------------------------------------

    /** $deleted: called from the "deleted" event (a soft delete doesn't show up as a changed field). */
    public function articleChanged(Article $article, bool $deleted = false): void
    {
        if (! $article->exists) {
            return;
        }
        $live = $article->isLive() && ! $article->trashed();
        $wentLive = (bool) $article->announced_at;
        if ($live && ! $article->announced_at) {
            $this->announce($article, $article->api_partner_id ? 'submission.published' : 'news.published');
            $article->forceFill(['announced_at' => now()])->saveQuietly();
        } elseif (! $live && $article->announced_at) {
            $this->announce($article, $article->api_partner_id ? null : 'news.removed');
            $article->forceFill(['announced_at' => null])->saveQuietly();
        } elseif ($live && $article->wasChanged(self::NEWS_FIELDS)) {
            $this->announce($article, $article->api_partner_id ? null : 'news.updated');
        }

        // a partner's story that the newsroom archived or deleted before it went live
        $justStopped = ($deleted && $article->trashed()) || ($article->status === Article::ARCHIVED && $article->wasChanged('status'));
        if ($article->api_partner_id && ! $live && ! $wentLive && $justStopped) {
            $this->announce($article, 'submission.rejected');
        }
    }

    /** Scheduled stories go live when their time comes, without anyone saving them: announce those every minute. */
    public function announceDue(): int
    {
        $count = 0;
        Article::live()->whereNull('announced_at')->with(['category', 'area', 'author', 'cover'])->limit(100)->get()
            ->each(function (Article $article) use (&$count) {
                $this->articleChanged($article);
                $count++;
            });

        return $count;
    }

    private function announce(Article $article, ?string $event): void
    {
        if (! $event) {
            return;
        }
        $article->loadMissing(['category', 'area', 'author', 'cover']);
        if (str_starts_with($event, 'submission.')) {
            $submission = PartnerSubmission::where('article_id', $article->id)->with('partner')->first();
            if ($submission?->partner) {
                $this->send($event, ['submission' => $this->english(fn () => PartnerPresent::submission($submission))], $submission->partner);
            }

            return;
        }
        $data = $event === 'news.removed'
            ? ['id' => $article->ulid, 'slug' => $article->slug, 'removed_at' => now()->toIso8601String()]
            : $this->english(fn () => PartnerPresent::article($article, 'en'));
        $this->send($event, ['article' => $data]);
    }

    // ---- alerts ------------------------------------------------------------------------------------

    public function incidentChanged(Incident $incident): void
    {
        if (! $incident->exists) {
            return;
        }
        $alert = $incident->isAlert() && ! $incident->trashed();
        if ($alert && ! $incident->alert_announced_at) {
            $this->sendAlert($incident, 'alert.published');
            $incident->forceFill(['alert_announced_at' => now()])->saveQuietly();
        } elseif (! $alert && $incident->alert_announced_at) {
            $this->send('alert.removed', ['alert' => ['ref' => $incident->reference_no, 'removed_at' => now()->toIso8601String()]]);
            $incident->forceFill(['alert_announced_at' => null])->saveQuietly();
        } elseif ($alert && $incident->wasChanged('status') && $incident->status === Incident::CLOSED) {
            $this->sendAlert($incident, 'alert.resolved');
        } elseif ($alert && $incident->wasChanged(self::ALERT_FIELDS)) {
            $this->sendAlert($incident, 'alert.updated');
        }
    }

    private function sendAlert(Incident $incident, string $event): void
    {
        $incident->loadMissing(['type', 'area', 'publicPhotos']);
        $this->send($event, ['alert' => $this->english(fn () => PartnerPresent::alert($incident))]);
    }

    // ---- sending -----------------------------------------------------------------------------------

    /**
     * Queues one delivery per active webhook that listens to the event, of active partners whose access includes
     * the event's scope. $only limits it to one partner (submission events).
     */
    public function send(string $event, array $data, ?ApiPartner $only = null): int
    {
        // $data was built in English (see announce/sendAlert), whoever made the change
        $scope = PartnerWebhook::EVENTS[$event] ?? null;
        $hooks = PartnerWebhook::where('is_active', true)
            ->whereHas('partner', fn ($q) => $q->where('status', ApiPartner::ACTIVE))
            ->when($only, fn ($q) => $q->where('api_partner_id', $only->id))
            ->with('partner')->get()
            ->filter(fn (PartnerWebhook $h) => $h->listensTo($event) && (! $scope || $h->partner->can($scope)));

        foreach ($hooks as $hook) {
            $delivery = $hook->deliveries()->create([
                'event' => $event,
                'payload' => ['id' => null, 'event' => $event, 'created_at' => now()->toIso8601String(), 'data' => $data],
                'status' => WebhookDelivery::PENDING,
            ]);
            $payload = $delivery->payload;
            $payload['id'] = $delivery->ulid;
            $delivery->forceFill(['payload' => $payload])->save();
            try {
                // sent by the queue worker after the newsroom's change is saved; a partner being down never blocks it
                DeliverWebhook::dispatch($delivery->id)->afterCommit();
            } catch (Throwable $e) {
                report($e);
            }
        }

        return $hooks->count();
    }

    /** One attempt. Returns true when the partner answered 2xx. */
    public function attempt(WebhookDelivery $delivery): bool
    {
        $hook = $delivery->webhook;
        $body = json_encode($delivery->payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
        $timestamp = (string) now()->timestamp;
        $delivery->increment('attempts');

        try {
            $response = $this->http->postJson($hook->url, $body, [
                'User-Agent' => 'CendolSatay-Webhooks/1.0',
                'X-CendolSatay-Event' => $delivery->event,
                'X-CendolSatay-Delivery' => $delivery->ulid,
                'X-CendolSatay-Timestamp' => $timestamp,
                'X-CendolSatay-Signature' => 'sha256='.self::sign($timestamp, $body, $hook->secret),
            ]);
            $ok = $response->successful();
            $delivery->forceFill([
                'response_status' => $response->status(),
                'error' => $ok ? null : Str::limit(trim($response->body()) ?: 'HTTP '.$response->status(), 500),
            ]);
        } catch (Throwable $e) {
            $ok = false;
            $delivery->forceFill(['response_status' => null, 'error' => Str::limit($e->getMessage(), 500)]);
        }

        if ($ok) {
            $delivery->forceFill(['status' => WebhookDelivery::DELIVERED, 'delivered_at' => now()])->save();
            $hook->forceFill(['failure_count' => 0, 'last_success_at' => now()])->save();
        } else {
            $delivery->save();
        }

        return $ok;
    }

    /** After the last retry: mark it failed, and switch the webhook off after too many failures in a row. */
    public function giveUp(WebhookDelivery $delivery): void
    {
        $delivery->forceFill(['status' => WebhookDelivery::FAILED])->save();
        $hook = $delivery->webhook;
        $failures = $hook->failure_count + 1;
        $hook->forceFill([
            'failure_count' => $failures,
            'last_failure_at' => now(),
            'is_active' => $failures < PartnerWebhook::MAX_FAILURES && $hook->is_active,
        ])->save();
    }

    /** Webhook payloads are always in English, whatever language the staff member who made the change uses. */
    private function english(callable $build): array
    {
        $locale = app()->getLocale();
        app()->setLocale('en');
        try {
            return $build();
        } finally {
            app()->setLocale($locale);
        }
    }

    /** The signature partners check: HMAC-SHA256 of "{timestamp}.{raw body}" with the webhook's secret. */
    public static function sign(string $timestamp, string $body, string $secret): string
    {
        return hash_hmac('sha256', $timestamp.'.'.$body, $secret);
    }
}
