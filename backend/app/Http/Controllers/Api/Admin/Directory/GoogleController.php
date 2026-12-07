<?php

namespace App\Http\Controllers\Api\Admin\Directory;

use App\Http\Controllers\Controller;
use App\Models\Directory\Business;
use App\Services\Directory\GooglePlaces;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Links a place to its Google Maps listing, so the place page can show Google's rating and photos. */
class GoogleController extends Controller
{
    public function __construct(private GooglePlaces $google) {}

    /** GET /admin/directory/google/search?q= */
    public function search(Request $request): JsonResponse
    {
        $data = $request->validate(['q' => ['required', 'string', 'max:200']], ['q.required' => 'Type the place name and area.']);

        return response()->json(['data' => $this->google->search($data['q'])]);
    }

    /** GET /admin/directory/businesses/{business}/google — the linked listing and what readers will see. */
    public function show(Business $business): JsonResponse
    {
        return response()->json(['data' => $this->state($business)]);
    }

    /** PUT /admin/directory/businesses/{business}/google { place_id: string|null } */
    public function update(Request $request, Business $business): JsonResponse
    {
        $data = $request->validate([
            'place_id' => ['nullable', 'string', 'max:255', 'regex:/^[A-Za-z0-9_-]{10,255}$/'],
        ], ['place_id.regex' => 'That doesn’t look like a Google place ID. Pick the place from the search instead.']);

        if ($business->google_place_id) {
            $this->google->forget($business->google_place_id);
        }
        $business->forceFill(['google_place_id' => $data['place_id'] ?: null])->save();
        $business->touch(); // refreshes the place page

        return response()->json([
            'message' => $business->google_place_id ? 'Linked. Google’s rating and photos now show on the place page.' : 'Unlinked. The Google box is gone from the place page.',
            'data' => $this->state($business),
        ]);
    }

    private function state(Business $business): array
    {
        return [
            'enabled' => $this->google->enabled(),
            'place_id' => $business->google_place_id,
            'summary' => $business->google_place_id ? $this->google->summary($business->google_place_id) : null,
        ];
    }
}
