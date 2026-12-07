<?php

namespace App\Http\Controllers\Api\Admin\Directory;

use App\Exceptions\FriendlyException;
use App\Http\Controllers\Controller;
use App\Http\Resources\Site\SitePresent;
use App\Models\Site\SiteTemplate;
use App\Support\SiteSections;
use App\Support\Translations;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

/**
 * Website templates: which sections and colours each offers, whether it comes with every website plan (starter),
 * and whether owners can pick it. The look of a template lives in the web app under its key.
 */
class SiteTemplateController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json(['data' => SiteTemplate::ordered()->with('preview')->withCount('sites')->get()->map(fn (SiteTemplate $t) => SitePresent::template($t, admin: true)), 'schema' => SitePresent::schema()]);
    }

    public function show(SiteTemplate $template): JsonResponse
    {
        return response()->json(['data' => SitePresent::template($template->load('preview')->loadCount('sites'), admin: true), 'schema' => SitePresent::schema()]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $this->validated($request);
        $template = new SiteTemplate(['key' => $data['key'], 'position' => (int) SiteTemplate::max('position') + 1]);
        $this->fill($template, $data);

        return response()->json(['message' => 'Template added. Its look needs adding to the web app under the key "'.$template->key.'" before owners see it styled.', 'data' => SitePresent::template($template, admin: true)], 201);
    }

    public function update(Request $request, SiteTemplate $template): JsonResponse
    {
        $this->fill($template, $this->validated($request, $template));

        return response()->json(['message' => 'Template saved.', 'data' => SitePresent::template($template->fresh('preview'), admin: true)]);
    }

    public function destroy(SiteTemplate $template): JsonResponse
    {
        if ($template->sites()->exists()) {
            throw new FriendlyException('Websites use this template. Switch it off instead, so nobody new can pick it.', 'TEMPLATE_IN_USE');
        }
        $template->delete();

        return response()->json(['message' => 'Template deleted.']);
    }

    /** PUT /admin/directory/site-templates/order { keys: [] } */
    public function reorder(Request $request): JsonResponse
    {
        $keys = $request->validate(['keys' => ['required', 'array', 'max:100'], 'keys.*' => ['string']])['keys'];
        DB::transaction(function () use ($keys) {
            foreach (array_values($keys) as $i => $key) {
                SiteTemplate::where('key', $key)->update(['position' => $i + 1]);
            }
        });

        return response()->json(['message' => 'New order saved.']);
    }

    private function validated(Request $request, ?SiteTemplate $template = null): array
    {
        return $request->validate([
            'key' => [$template ? 'prohibited' : 'required', 'string', 'max:40', 'regex:/^[a-z0-9-]+$/', Rule::unique('site_templates', 'key')],
            'name' => ['required', 'string', 'max:60'],
            'description' => ['nullable', 'string', 'max:300'],
            'sections' => ['required', 'array', 'min:1'],
            'sections.*' => ['string', 'distinct', Rule::in(array_keys(SiteSections::SECTIONS))],
            'colors' => ['required', 'array', 'min:1'],
            'colors.*' => ['string', 'distinct', Rule::in(SiteSections::COLORS)],
            'is_starter' => ['sometimes', 'boolean'],
            'is_active' => ['sometimes', 'boolean'],
            ...Translations::rules(['name' => 60, 'description' => 300]),
        ], [
            'key.regex' => 'Use small letters, numbers and dashes only.',
            'key.prohibited' => 'The key can’t change once the template exists.',
            'sections.required' => 'Pick the sections this template offers.',
            'colors.required' => 'Pick at least one colour.',
        ]);
    }

    private function fill(SiteTemplate $template, array $data): void
    {
        $sections = array_values($data['sections']);
        // the welcome banner always opens a site
        if (! in_array('hero', $sections, true)) {
            array_unshift($sections, 'hero');
        }
        $template->setTranslation('name', 'en', $data['name']);
        $template->setTranslation('description', 'en', $data['description'] ?? '');
        $template->fill([
            'sections' => $sections,
            'colors' => array_values($data['colors']),
            'is_starter' => (bool) ($data['is_starter'] ?? $template->is_starter ?? false),
            'is_active' => (bool) ($data['is_active'] ?? $template->is_active ?? true),
        ]);
        Translations::apply($template, $data, ['name', 'description']);
        $template->save();
    }
}
