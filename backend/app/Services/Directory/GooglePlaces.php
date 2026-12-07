<?php

namespace App\Services\Directory;

use App\Exceptions\FriendlyException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * A place's Google Maps rating and a few photos, from the Places API (New).
 *
 * Google's terms: only the place ID is stored; ratings and photos are fetched live and kept for a short time
 * (config services.google_places.cache_minutes), always shown with "Google" and each photo's author credit,
 * and linked back to Google Maps. Photo links are Google's own short-lived URLs, so the API key never reaches readers.
 * Everything stays off until GOOGLE_PLACES_KEY is set.
 */
class GooglePlaces
{
    private const BASE = 'https://places.googleapis.com/v1';

    /** Photos shown per place. Each one is a billed request, so keep it small. */
    public const MAX_PHOTOS = 6;

    public function enabled(): bool
    {
        return filled(config('services.google_places.key'));
    }

    /**
     * For the admin: find a place on Google by name and address, near Melaka.
     *
     * @return array<int, array{place_id: string, name: string, address: ?string, rating: ?float, rating_count: ?int, maps_url: ?string}>
     */
    public function search(string $query): array
    {
        $this->ensureEnabled();
        $query = trim($query);
        if (mb_strlen($query) < 3) {
            return [];
        }

        try {
            $response = Http::timeout(8)
                ->withHeaders([
                    'X-Goog-Api-Key' => config('services.google_places.key'),
                    'X-Goog-FieldMask' => 'places.id,places.displayName,places.formattedAddress,places.rating,places.userRatingCount,places.googleMapsUri',
                ])
                ->post(self::BASE.'/places:searchText', [
                    'textQuery' => $query,
                    'regionCode' => 'MY',
                    'maxResultCount' => 8,
                    // Melaka state first
                    'locationBias' => ['circle' => ['center' => ['latitude' => 2.25, 'longitude' => 102.25], 'radius' => 40000.0]],
                ]);
        } catch (Throwable) {
            throw new FriendlyException('Google isn’t answering right now. Please try again in a minute.', 'GOOGLE_DOWN', 503);
        }
        if (! $response->ok()) {
            Log::warning('Google Places search failed', ['status' => $response->status(), 'error' => $response->json('error.message')]);
            throw new FriendlyException('Google didn’t accept the search. Check that the Places API (New) is turned on for the key.', 'GOOGLE_REFUSED', 502);
        }

        return collect($response->json('places', []))->map(fn (array $p) => [
            'place_id' => $p['id'],
            'name' => $p['displayName']['text'] ?? '',
            'address' => $p['formattedAddress'] ?? null,
            'rating' => isset($p['rating']) ? (float) $p['rating'] : null,
            'rating_count' => isset($p['userRatingCount']) ? (int) $p['userRatingCount'] : null,
            'maps_url' => $p['googleMapsUri'] ?? null,
        ])->values()->all();
    }

    /**
     * The rating, review count and a few photos for one Google place, or null when it's off or Google fails
     * (the place page simply leaves the box out).
     *
     * @return array{rating: ?float, rating_count: ?int, maps_url: ?string, photos: array<int, array{url: string, width: ?int, height: ?int, authors: array<int, array{name: string, url: ?string}>}>}|null
     */
    public function summary(string $placeId): ?array
    {
        if (! $this->enabled() || ! preg_match('/^[A-Za-z0-9_-]{10,255}$/', $placeId)) {
            return null;
        }
        $minutes = max(5, (int) config('services.google_places.cache_minutes', 60));

        // failures are remembered for a few minutes only, so a Google hiccup doesn't hide the box for an hour
        $cached = Cache::get($key = "google-place:{$placeId}");
        if ($cached !== null) {
            return $cached ?: null;
        }
        $summary = $this->fetch($placeId);
        Cache::put($key, $summary ?? [], $summary ? now()->addMinutes($minutes) : now()->addMinutes(5));

        return $summary;
    }

    public function forget(string $placeId): void
    {
        Cache::forget("google-place:{$placeId}");
    }

    private function fetch(string $placeId): ?array
    {
        $key = config('services.google_places.key');
        try {
            $response = Http::timeout(6)
                ->withHeaders(['X-Goog-Api-Key' => $key, 'X-Goog-FieldMask' => 'rating,userRatingCount,googleMapsUri,photos'])
                ->get(self::BASE.'/places/'.rawurlencode($placeId));
            if (! $response->ok()) {
                Log::warning('Google Places details failed', ['place' => $placeId, 'status' => $response->status()]);

                return null;
            }

            $photos = [];
            foreach (array_slice($response->json('photos', []), 0, self::MAX_PHOTOS) as $photo) {
                $media = Http::timeout(6)->withHeaders(['X-Goog-Api-Key' => $key])
                    ->get(self::BASE.'/'.$photo['name'].'/media', ['maxWidthPx' => 1200, 'skipHttpRedirect' => 'true']);
                if (! $media->ok() || ! ($url = $media->json('photoUri'))) {
                    continue;
                }
                $photos[] = [
                    'url' => $url,
                    'width' => $photo['widthPx'] ?? null,
                    'height' => $photo['heightPx'] ?? null,
                    'authors' => collect($photo['authorAttributions'] ?? [])->map(fn (array $a) => [
                        'name' => $a['displayName'] ?? 'Google user',
                        'url' => $a['uri'] ?? null,
                    ])->values()->all(),
                ];
            }

            return [
                'rating' => ($r = $response->json('rating')) !== null ? round((float) $r, 1) : null,
                'rating_count' => ($n = $response->json('userRatingCount')) !== null ? (int) $n : null,
                'maps_url' => $response->json('googleMapsUri'),
                'photos' => $photos,
            ];
        } catch (Throwable $e) {
            Log::warning('Google Places details failed', ['place' => $placeId, 'error' => $e->getMessage()]);

            return null;
        }
    }

    private function ensureEnabled(): void
    {
        if (! $this->enabled()) {
            throw new FriendlyException('Google listings are turned off. Add GOOGLE_PLACES_KEY to the server settings (.env) to use them.', 'GOOGLE_OFF', 422);
        }
    }
}
