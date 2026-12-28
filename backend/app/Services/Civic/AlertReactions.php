<?php

namespace App\Services\Civic;

use App\Exceptions\FriendlyException;
use App\Models\Civic\Incident;
use App\Models\Civic\IncidentReaction;
use App\Models\User;
use App\Services\SettingService;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;

/**
 * Readers telling each other what they see at an alert ("Still There", "Getting Worse", "No Longer There")
 * and agreeing with it. Only signed-in readers, one answer each, so counts can't be stuffed.
 * "What I see" answers are only taken while the alert is active; agreeing works on resolved ones too.
 * An answer from close by that it's still there starts the alert's time again (IncidentService::keepUp).
 */
class AlertReactions
{
    /** Readers whose last answer is older than this don't count towards "what people see now". */
    public const FRESH_HOURS = 24;

    public function __construct(private SettingService $settings, private IncidentService $incidents) {}

    /** How close counts as "nearby", in metres. */
    public function radius(): int
    {
        return (int) round((float) $this->settings->get('reports', 'checkin_radius_km', 3) * 1000);
    }

    /**
     * Active alerts around a reader, nearest first, for "Is this still happening?".
     *
     * @return Collection<int, Incident>
     */
    public function near(float $lat, float $lng): Collection
    {
        if (! $this->enabled()) {
            return collect();
        }
        $radius = $this->radius();
        $dLat = $radius / 111_320;
        $dLng = $dLat / max(cos(deg2rad($lat)), 0.1);

        return Incident::activeAlerts()->with(['type', 'area', 'publicPhotos'])
            ->whereBetween('latitude', [$lat - $dLat, $lat + $dLat])->whereBetween('longitude', [$lng - $dLng, $lng + $dLng])->get()
            ->sortBy(fn (Incident $i) => IncidentService::distance($lat, $lng, $i->latitude, $i->longitude))
            ->filter(fn (Incident $i) => IncidentService::distance($lat, $lng, $i->latitude, $i->longitude) <= $radius)
            ->take(3)->values();
    }

    public function enabled(): bool
    {
        return (bool) $this->settings->get('reports', 'reactions_enabled', true);
    }

    public function find(string $ref): Incident
    {
        $incident = Incident::alerts()->where('reference_no', $ref)->first();
        if (! $incident) {
            throw new FriendlyException('We couldn’t find that alert. It may have been taken down.', 'NOT_FOUND', 404);
        }

        return $incident;
    }

    /** @param  array{0: float, 1: float}|null  $at  where the reader is: only used to see if they are nearby, never kept */
    public function setStatus(Incident $incident, User $user, ?string $status, ?array $at = null): bool
    {
        $this->guard();
        if ($status !== null && ! $incident->isActiveAlert()) {
            throw new FriendlyException('This alert has already ended, so it no longer takes updates.', 'ALERT_RESOLVED', 422);
        }

        $reaction = IncidentReaction::firstOrNew(['incident_id' => $incident->id, 'user_id' => $user->id]);
        $nearby = $status !== null && $at !== null && IncidentService::distance($at[0], $at[1], $incident->latitude, $incident->longitude) <= $this->radius();
        $reaction->fill(['status' => $status, 'status_at' => $status ? now() : null, 'nearby' => $nearby])->save();
        if ($nearby && $status !== IncidentReaction::CLEARED) {
            $this->incidents->keepUp($incident);
        }

        return $nearby;
    }

    public function toggleAgree(Incident $incident, User $user): bool
    {
        $this->guard();
        $reaction = IncidentReaction::firstOrNew(['incident_id' => $incident->id, 'user_id' => $user->id]);
        $reaction->agreed = ! $reaction->agreed;
        $reaction->save();

        return $reaction->agreed;
    }

    /** Counts for everyone. Status counts only include answers from the last FRESH_HOURS, so an old "still there" fades. */
    public function summary(Incident $incident): array
    {
        $rows = IncidentReaction::where('incident_id', $incident->id);
        $fresh = (clone $rows)->whereNotNull('status')->where('status_at', '>=', now()->subHours(self::FRESH_HOURS))
            ->selectRaw('status, count(*) as n, sum(nearby) as near, max(status_at) as last_at')->groupBy('status')->get()->keyBy('status');

        return [
            'enabled' => $this->enabled(),
            'open' => $incident->isActiveAlert(),
            // ends by itself then, unless someone nearby says it's still there
            'expires_at' => $incident->isActiveAlert() ? $incident->expires_at?->toIso8601String() : null,
            'agree' => (clone $rows)->where('agreed', true)->count(),
            'statuses' => array_map(fn (string $s) => [
                'key' => $s,
                'count' => (int) ($fresh[$s]->n ?? 0),
                'nearby' => (int) ($fresh[$s]->near ?? 0),
                'last_at' => isset($fresh[$s]) ? Carbon::parse($fresh[$s]->last_at)->toIso8601String() : null,
            ], IncidentReaction::STATUSES),
            'fresh_hours' => self::FRESH_HOURS,
        ];
    }

    /** The summary plus what this reader answered. */
    public function forReader(Incident $incident, ?User $user): array
    {
        $mine = $user ? IncidentReaction::where('incident_id', $incident->id)->where('user_id', $user->id)->first() : null;
        $freshMine = $mine?->status && $mine->status_at?->gte(now()->subHours(self::FRESH_HOURS));

        return $this->summary($incident) + ['mine' => ['status' => $freshMine ? $mine->status : null, 'agreed' => (bool) $mine?->agreed]];
    }

    private function guard(): void
    {
        if (! $this->enabled()) {
            throw new FriendlyException('Reactions are turned off for now.', 'REACTIONS_OFF', 403);
        }
    }
}
