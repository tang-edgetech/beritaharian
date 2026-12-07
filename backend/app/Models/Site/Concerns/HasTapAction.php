<?php

namespace App\Models\Site\Concerns;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Validation\Rule;

/**
 * What a tap on a banner or marquee item does: open a page here or another site, start a WhatsApp chat or write an e-mail.
 * Also the shared "live" window (switched on and inside its dates) and the admin state label.
 */
trait HasTapAction
{
    public const ACTIONS = ['link', 'new_tab', 'whatsapp', 'email', 'none'];

    public function scopeLive(Builder $query): Builder
    {
        return $query->where('is_active', true)
            ->where(fn (Builder $q) => $q->whereNull('starts_at')->orWhere('starts_at', '<=', now()))
            ->where(fn (Builder $q) => $q->whereNull('ends_at')->orWhere('ends_at', '>', now()));
    }

    /** live | scheduled | ended | off — for the admin list. */
    public function state(): string
    {
        return match (true) {
            ! $this->is_active => 'off',
            $this->ends_at && $this->ends_at->isPast() => 'ended',
            $this->starts_at && $this->starts_at->isFuture() => 'scheduled',
            default => 'live',
        };
    }

    /** Where a tap goes, worked out here so every front end agrees. Null when there is nothing to open. */
    public function href(): ?string
    {
        $value = trim((string) $this->action_value);
        if ($value === '' || $this->action_type === 'none') {
            return null;
        }

        return match ($this->action_type) {
            'whatsapp' => 'https://wa.me/'.self::whatsappNumber($value).($this->action_message ? '?text='.rawurlencode($this->action_message) : ''),
            'email' => 'mailto:'.$value.($this->action_message ? '?subject='.rawurlencode($this->action_message) : ''),
            default => $value,
        };
    }

    /** "012-345 6789" or "+60 12…" → "60123456789", as wa.me wants. */
    public static function whatsappNumber(string $phone): string
    {
        $digits = preg_replace('/\D+/', '', $phone) ?? '';

        return str_starts_with($digits, '0') ? '6'.$digits : $digits;
    }

    /** Validation rules and friendly messages for action_type / action_value / action_message. */
    public static function actionRules(?string $type): array
    {
        $valueRules = match ($type) {
            'link' => ['required', 'string', 'max:500', 'regex:#^(/[^\s]*|https?://[^\s]+)$#i'],
            'new_tab' => ['required', 'string', 'max:500', 'regex:#^https?://[^\s]+$#i'],
            'whatsapp' => ['required', 'string', 'max:30', 'regex:/^\+?[0-9][0-9 \-]{7,20}$/'],
            'email' => ['required', 'email', 'max:200'],
            default => ['nullable', 'string', 'max:500'],
        };

        return [
            [
                'action_type' => ['required', Rule::in(self::ACTIONS)],
                'action_value' => $valueRules,
                'action_message' => ['nullable', 'string', 'max:300'],
            ],
            [
                'action_value.required' => match ($type) {
                    'whatsapp' => 'Add the WhatsApp number to chat with.',
                    'email' => 'Add the e-mail address to write to.',
                    default => 'Add where a tap should go.',
                },
                'action_value.regex' => match ($type) {
                    'whatsapp' => 'That doesn’t look like a phone number. Use digits, e.g. 012-345 6789.',
                    'new_tab' => 'Use a full web address starting with https://',
                    default => 'Use a page on this site (starting with /) or a full web address starting with https://',
                },
                'action_value.email' => 'That doesn’t look like an e-mail address.',
            ],
        ];
    }

    /** The action fields to store, clearing the ones that don't apply to the chosen type. */
    public static function actionFields(array $data): array
    {
        $type = $data['action_type'];

        return [
            'action_type' => $type,
            'action_value' => $type === 'none' ? null : ($data['action_value'] ?? null),
            'action_message' => in_array($type, ['whatsapp', 'email'], true) ? ($data['action_message'] ?? null) : null,
        ];
    }
}
