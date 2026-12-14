<?php

namespace App\Services\Partners;

use App\Exceptions\FriendlyException;
use App\Models\Partners\ApiPartner;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use SimpleXMLElement;
use Throwable;

/**
 * Reads a partner's RSS 2.0, Atom or JSON Feed every hour and hands each new or changed story to PartnerNews,
 * so it lands in the review queue like a story sent through the API.
 */
class FeedReader
{
    public function __construct(private SafeHttp $http, private PartnerNews $news) {}

    /** Every partner with a feed switched on. */
    public function fetchAll(): array
    {
        $results = [];
        ApiPartner::where('status', ApiPartner::ACTIVE)->where('feed_enabled', true)->whereNotNull('feed_url')->get()
            ->each(function (ApiPartner $partner) use (&$results) {
                $results[$partner->slug] = $this->fetch($partner);
            });

        return $results;
    }

    /** @return array{read: int, new: int, updated: int, skipped: int, error: ?string} */
    public function fetch(ApiPartner $partner): array
    {
        $result = ['read' => 0, 'new' => 0, 'updated' => 0, 'skipped' => 0, 'error' => null];
        try {
            if (! $partner->can('news:write')) {
                throw new FriendlyException('This partner is not allowed to send stories (news:write).', 'SCOPE_MISSING');
            }
            $response = $this->http->get((string) $partner->feed_url, (int) config('partners.max_feed_bytes'), ['Accept' => 'application/rss+xml, application/atom+xml, application/feed+json, application/json, text/xml;q=0.9']);
            if (! $response->successful()) {
                throw new FriendlyException('The feed answered with HTTP '.$response->status().'.', 'FEED_UNAVAILABLE');
            }
            $items = array_slice($this->parse($response->body()), 0, (int) config('partners.feed_items'));
            foreach ($items as $item) {
                $result['read']++;
                if (Validator::make($item, PartnerNews::rules())->fails()) {
                    $result['skipped']++;

                    continue;
                }
                [, $isNew, $changed] = $this->news->receive($partner, $item, 'feed');
                if ($isNew) {
                    $result['new']++;
                } elseif ($changed) {
                    $result['updated']++;
                }
            }
        } catch (Throwable $e) {
            $result['error'] = $e instanceof FriendlyException ? $e->getMessage() : 'The feed could not be read: '.Str::limit($e->getMessage(), 200);
        }
        $partner->forceFill(['feed_checked_at' => now(), 'feed_error' => $result['error']])->save();

        return $result;
    }

    /** Stories in the feed, newest first, in the same shape the API takes. */
    public function parse(string $body): array
    {
        $body = ltrim($body, "\xEF\xBB\xBF \t\r\n");
        if (str_starts_with($body, '{')) {
            return $this->jsonFeed(json_decode($body, true) ?: []);
        }
        $previous = libxml_use_internal_errors(true);
        $xml = simplexml_load_string($body, SimpleXMLElement::class, LIBXML_NONET | LIBXML_NOCDATA);
        libxml_clear_errors();
        libxml_use_internal_errors($previous);
        if (! $xml) {
            throw new FriendlyException('The feed is not valid RSS, Atom or JSON Feed.', 'FEED_INVALID');
        }

        return $xml->getName() === 'feed' ? $this->atom($xml) : $this->rss($xml);
    }

    private function rss(SimpleXMLElement $xml): array
    {
        $channel = $xml->channel;
        $language = self::language((string) ($channel->language ?? ''));
        $items = [];
        foreach ($channel->item ?? [] as $item) {
            $content = $item->children('http://purl.org/rss/1.0/modules/content/');
            $dc = $item->children('http://purl.org/dc/elements/1.1/');
            $media = $item->children('http://search.yahoo.com/mrss/');
            $image = null;
            foreach ($item->enclosure ?? [] as $enclosure) {
                if (str_starts_with((string) $enclosure['type'], 'image/')) {
                    $image = (string) $enclosure['url'];
                }
            }
            $image ??= isset($media->content) ? (string) $media->content->attributes()['url'] : (isset($media->thumbnail) ? (string) $media->thumbnail->attributes()['url'] : null);
            $link = trim((string) $item->link);
            $items[] = $this->item([
                'external_id' => trim((string) ($item->guid ?: $link)),
                'title' => (string) $item->title,
                'summary' => strip_tags((string) $item->description),
                'body' => (string) ($content->encoded ?? '') ?: (string) $item->description,
                'canonical_url' => $link,
                'author_name' => (string) ($dc->creator ?? '') ?: (string) $item->author,
                'published_at' => (string) $item->pubDate,
                'image_url' => $image,
                'language' => $language,
            ]);
        }

        return $items;
    }

    private function atom(SimpleXMLElement $xml): array
    {
        $language = self::language((string) ($xml->attributes('xml', true)['lang'] ?? ''));
        $items = [];
        foreach ($xml->entry ?? [] as $entry) {
            $link = '';
            foreach ($entry->link ?? [] as $l) {
                if (in_array((string) ($l['rel'] ?? 'alternate'), ['', 'alternate'], true)) {
                    $link = (string) $l['href'];
                }
            }
            $items[] = $this->item([
                'external_id' => trim((string) $entry->id ?: $link),
                'title' => (string) $entry->title,
                'summary' => strip_tags((string) $entry->summary),
                'body' => (string) ($entry->content ?: $entry->summary),
                'canonical_url' => $link,
                'author_name' => (string) ($entry->author->name ?? ''),
                'published_at' => (string) ($entry->published ?: $entry->updated),
                'language' => $language,
            ]);
        }

        return $items;
    }

    private function jsonFeed(array $feed): array
    {
        $language = self::language((string) ($feed['language'] ?? ''));

        return array_map(fn (array $i) => $this->item([
            'external_id' => (string) ($i['id'] ?? $i['url'] ?? ''),
            'title' => (string) ($i['title'] ?? ''),
            'summary' => (string) ($i['summary'] ?? ''),
            'body' => (string) ($i['content_html'] ?? $i['content_text'] ?? ''),
            'canonical_url' => (string) ($i['url'] ?? $i['external_url'] ?? ''),
            'author_name' => (string) ($i['authors'][0]['name'] ?? $i['author']['name'] ?? ''),
            'published_at' => (string) ($i['date_published'] ?? ''),
            'image_url' => $i['image'] ?? $i['banner_image'] ?? null,
            'tags' => array_slice(array_map('strval', (array) ($i['tags'] ?? [])), 0, 10),
            'language' => self::language((string) ($i['language'] ?? '')) ?? $language,
        ]), array_values(array_filter((array) ($feed['items'] ?? []), 'is_array')));
    }

    /** Trims empty fields and makes the date ISO 8601. */
    private function item(array $item): array
    {
        $item = array_map(fn ($v) => is_string($v) ? trim($v) : $v, $item);
        if (! empty($item['published_at']) && ($time = strtotime($item['published_at']))) {
            $item['published_at'] = date(DATE_ATOM, $time);
        } else {
            unset($item['published_at']);
        }
        $item['summary'] = Str::limit(html_entity_decode((string) ($item['summary'] ?? '')), 480, '…');

        return array_filter($item, fn ($v) => $v !== null && $v !== '' && $v !== []);
    }

    private static function language(string $code): ?string
    {
        $code = strtolower(substr(trim($code), 0, 2));

        return in_array($code, PartnerNews::LANGUAGES, true) ? $code : null;
    }
}
