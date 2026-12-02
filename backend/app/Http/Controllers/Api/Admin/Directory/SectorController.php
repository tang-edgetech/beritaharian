<?php

namespace App\Http\Controllers\Api\Admin\Directory;

use App\Exceptions\FriendlyException;
use App\Http\Controllers\Controller;
use App\Http\Resources\Directory\Present;
use App\Models\Directory\Sector;
use App\Services\Directory\DetailSchema;
use App\Support\Translations;
use Closure;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class SectorController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json(['data' => Sector::ordered()->with('parent')->withCount(['businesses', 'children'])->get()->map(fn (Sector $s) => $this->present($s))]);
    }

    public function show(Sector $sector): JsonResponse
    {
        return response()->json(['data' => $this->present($sector->load('parent')->loadCount(['businesses', 'children']))]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $this->validated($request);
        $sector = new Sector(['position' => (int) Sector::max('position') + 1]);
        $this->fill($sector, $data)->save();

        return response()->json(['message' => "Category “{$data['name']}” added.", 'data' => $this->present($sector->load('parent')->loadCount(['businesses', 'children']))], 201);
    }

    public function update(Request $request, Sector $sector): JsonResponse
    {
        $this->fill($sector, $this->validated($request, $sector))->save();

        return response()->json(['message' => 'Category saved.', 'data' => $this->present($sector->load('parent')->loadCount(['businesses', 'children']))]);
    }

    public function destroy(Sector $sector): JsonResponse
    {
        if ($sector->businesses()->withTrashed()->exists()) {
            throw new FriendlyException('Places still use this category. Move them first, or turn the category off instead.', 'SECTOR_IN_USE');
        }
        if ($sector->children()->exists()) {
            throw new FriendlyException('This category still has sub-categories. Move or delete them first.', 'SECTOR_HAS_CHILDREN');
        }
        $sector->delete();

        return response()->json(['message' => 'Category deleted.']);
    }

    public function reorder(Request $request): JsonResponse
    {
        $data = $request->validate(['slugs' => ['required', 'array'], 'slugs.*' => ['string']]);
        DB::transaction(function () use ($data) {
            foreach ($data['slugs'] as $position => $slug) {
                Sector::where('slug', $slug)->update(['position' => $position]);
            }
        });

        return response()->json(['message' => 'New order saved.']);
    }

    /** The public shape plus the Bahasa Melayu and Chinese names and descriptions, and the fields as saved (with their translations), for the edit form. */
    private function present(Sector $sector): array
    {
        return array_merge(Present::sector($sector), [
            'fields' => $sector->ownFields(),
            // shown read-only on a sub-category's form: it uses these too
            'inherited_fields' => $sector->parent?->ownFields() ?? [],
            'children_count' => $sector->children_count ?? null,
        ])
            + ['translations' => Translations::present($sector, ['name', 'description'])];
    }

    private function fill(Sector $sector, array $data): Sector
    {
        $sector->setTranslation('name', 'en', $data['name']);
        $sector->setTranslation('description', 'en', $data['description'] ?? '');
        Translations::apply($sector, $data, ['name', 'description']);
        $sector->slug = $data['slug'];
        $sector->parent_id = isset($data['parent']) ? Sector::where('slug', $data['parent'])->value('id') : null;
        $sector->icon = $data['icon'] ?? 'store';
        $sector->color = $data['color'];
        $sector->is_active = $data['is_active'] ?? true;
        $sector->attribute_schema = DetailSchema::cleanFields($data['fields'] ?? []);

        return $sector;
    }

    private function validated(Request $request, ?Sector $sector = null): array
    {
        $request->merge(['slug' => Str::slug($request->input('slug') ?: $request->input('name', ''))]);

        return $request->validate([
            'name' => ['required', 'string', 'max:60'],
            'slug' => ['required', 'string', 'max:80', Rule::unique('sectors', 'slug')->ignore($sector?->id)],
            'description' => ['nullable', 'string', 'max:300'],
            'icon' => ['nullable', 'string', 'max:40', 'regex:/^[a-z0-9-]+$/'],
            'color' => ['required', Rule::in(Sector::COLORS)],
            // one level only: the main category must itself be a main category, and a category with sub-categories stays main
            'parent' => ['nullable', 'string', Rule::exists('sectors', 'slug')->whereNull('parent_id'), Rule::notIn(array_filter([$sector?->slug])),
                function (string $attribute, mixed $value, Closure $fail) use ($sector) {
                    if ($value && $sector?->children()->exists()) {
                        $fail('This category has sub-categories, so it has to stay a main category.');
                    }
                }],
            'is_active' => ['boolean'],
            'fields' => ['nullable', 'array', 'max:30'],
            ...Translations::rules(['name' => 60, 'description' => 300]),
        ], [
            'name.required' => 'Please give the category a name.',
            'slug.unique' => 'Another category already uses this web address.',
            'parent.exists' => 'Choose a main category (one that is not itself a sub-category).',
            'parent.not_in' => 'A category cannot sit under itself.',
        ]);
    }
}
