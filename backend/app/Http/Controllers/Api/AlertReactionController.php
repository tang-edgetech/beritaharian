<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Civic\IncidentReaction;
use App\Services\Civic\AlertReactions;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/** Readers' reactions to a public alert: counts for everyone, answers and agree marks for signed-in readers. */
class AlertReactionController extends Controller
{
    public function __construct(private AlertReactions $reactions) {}

    /** GET /public/alerts/{ref}/reactions */
    public function summary(string $ref): JsonResponse
    {
        return response()->json(['data' => $this->reactions->summary($this->reactions->find($ref))]);
    }

    /** GET /me/alerts/{ref}/reactions: the counts plus what I answered. */
    public function mine(Request $request, string $ref): JsonResponse
    {
        return response()->json(['data' => $this->reactions->forReader($this->reactions->find($ref), $request->user())]);
    }

    /** PUT /me/alerts/{ref}/reactions/status { status: still_there|getting_worse|cleared|null } */
    public function status(Request $request, string $ref): JsonResponse
    {
        $data = $request->validate(['status' => ['present', 'nullable', Rule::in(IncidentReaction::STATUSES)]]);
        $incident = $this->reactions->find($ref);
        $this->reactions->setStatus($incident, $request->user(), $data['status']);

        return response()->json([
            'message' => $data['status'] ? __('Thanks. Others can see what you saw.') : __('Your answer was removed.'),
            'data' => $this->reactions->forReader($incident, $request->user()),
        ]);
    }

    /** POST /me/alerts/{ref}/reactions/agree: agree, or take it back. */
    public function agree(Request $request, string $ref): JsonResponse
    {
        $incident = $this->reactions->find($ref);
        $agreed = $this->reactions->toggleAgree($incident, $request->user());

        return response()->json([
            'message' => $agreed ? __('Thanks for confirming this alert.') : __('Removed your agree mark.'),
            'data' => $this->reactions->forReader($incident, $request->user()),
        ]);
    }
}
