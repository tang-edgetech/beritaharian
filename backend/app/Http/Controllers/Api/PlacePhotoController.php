<?php

namespace App\Http\Controllers\Api;

use App\Exceptions\FriendlyException;
use App\Http\Controllers\Controller;
use App\Models\Directory\Business;
use App\Models\Directory\PhotoSubmission;
use App\Services\Directory\PhotoSubmissionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Signed-in readers send photos of a place; staff check each one before it shows. */
class PlacePhotoController extends Controller
{
    public function __construct(private PhotoSubmissionService $photos) {}

    /** POST /me/places/{slug}/photos (multipart: photo, caption?) — one photo per request. */
    public function store(Request $request, string $slug): JsonResponse
    {
        $data = $request->validate([
            'photo' => ['required', 'file', 'mimes:jpg,jpeg,png,webp', 'mimetypes:image/jpeg,image/png,image/webp', 'max:10240'],
            'caption' => ['nullable', 'string', 'max:200'],
        ], [
            'photo.required' => 'Please choose a photo.',
            'photo.mimes' => 'Please send a JPG, PNG or WebP photo.',
            'photo.mimetypes' => 'Please send a JPG, PNG or WebP photo.',
            'photo.max' => 'This photo is over 10 MB. Please send a smaller one.',
            'caption.max' => 'Keep the caption under 200 characters.',
        ]);
        $submission = $this->photos->submit($this->place($slug), $request->file('photo'), $data['caption'] ?? null, $request->user());

        return response()->json([
            'message' => __('Thanks! Our team will check your photo before it shows on the page.'),
            'data' => $this->mine($submission->load('media')),
        ], 201);
    }

    /** GET /me/places/{slug}/photos — the photos I sent for this place and what happened to them. */
    public function index(Request $request, string $slug): JsonResponse
    {
        $business = $this->place($slug);
        $list = PhotoSubmission::where('business_id', $business->id)->where('user_id', $request->user()->id)
            ->with('media')->latest()->limit(50)->get();

        return response()->json(['data' => $list->map(fn (PhotoSubmission $s) => $this->mine($s))->all()]);
    }

    private function place(string $slug): Business
    {
        return Business::active()->where('slug', $slug)->first()
            ?? throw new FriendlyException(__('We couldn’t find that place.'), 'NOT_FOUND', 404);
    }

    private function mine(PhotoSubmission $s): array
    {
        return [
            'id' => $s->ulid,
            'status' => $s->status,
            'caption' => $s->caption,
            'thumb' => $s->media?->url('thumb'),
            'reason' => $s->status === PhotoSubmission::REJECTED ? $s->reject_reason : null,
            'created_at' => $s->created_at?->toIso8601String(),
        ];
    }
}
