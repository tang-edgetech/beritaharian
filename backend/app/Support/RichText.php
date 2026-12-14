<?php

namespace App\Support;

/**
 * Article bodies are rich-text documents from the admin editor (Tiptap/ProseMirror JSON), never HTML.
 * clean() keeps only the parts the public site knows how to show, so nothing unexpected (scripts,
 * odd attributes, unsafe links) can be stored. toText() gives plain words for search and reading time.
 */
final class RichText
{
    private const NODES = ['doc', 'paragraph', 'heading', 'text', 'bulletList', 'orderedList', 'listItem', 'blockquote', 'hardBreak', 'horizontalRule', 'image'];

    private const MARKS = ['bold', 'italic', 'strike', 'link'];

    public static function empty(): array
    {
        return ['type' => 'doc', 'content' => []];
    }

    public static function clean(?array $node, string $mediaBaseUrl): array
    {
        if (! $node || ($node['type'] ?? null) !== 'doc') {
            return self::empty();
        }

        return self::cleanNode($node, $mediaBaseUrl) ?? self::empty();
    }

    private static function cleanNode(array $node, string $mediaBaseUrl): ?array
    {
        $type = $node['type'] ?? null;
        if (! in_array($type, self::NODES, true)) {
            return null;
        }

        $clean = ['type' => $type];

        if ($type === 'text') {
            $text = (string) ($node['text'] ?? '');
            if ($text === '') {
                return null;
            }
            $clean['text'] = mb_substr($text, 0, 20000);
            $marks = collect($node['marks'] ?? [])->map(fn ($mark) => self::cleanMark($mark))->filter()->values()->all();
            if ($marks) {
                $clean['marks'] = $marks;
            }

            return $clean;
        }

        if ($type === 'heading') {
            $clean['attrs'] = ['level' => in_array($node['attrs']['level'] ?? 2, [2, 3], true) ? $node['attrs']['level'] : 2];
        }

        if ($type === 'orderedList') {
            $clean['attrs'] = ['start' => max(1, (int) ($node['attrs']['start'] ?? 1))];
        }

        if ($type === 'image') {
            $src = (string) ($node['attrs']['src'] ?? '');
            // only pictures uploaded to our own media library
            if (! str_starts_with($src, $mediaBaseUrl)) {
                return null;
            }
            $clean['attrs'] = [
                'src' => $src,
                'alt' => mb_substr((string) ($node['attrs']['alt'] ?? ''), 0, 200),
                'title' => mb_substr((string) ($node['attrs']['title'] ?? ''), 0, 200) ?: null,
            ];

            return $clean;
        }

        if (isset($node['content']) && is_array($node['content'])) {
            $children = collect($node['content'])->map(fn ($child) => is_array($child) ? self::cleanNode($child, $mediaBaseUrl) : null)->filter()->values()->all();
            if ($children) {
                $clean['content'] = $children;
            }
        }

        return $clean;
    }

    private static function cleanMark(mixed $mark): ?array
    {
        $type = is_array($mark) ? ($mark['type'] ?? null) : null;
        if (! in_array($type, self::MARKS, true)) {
            return null;
        }
        if ($type !== 'link') {
            return ['type' => $type];
        }
        $href = trim((string) ($mark['attrs']['href'] ?? ''));
        if (! preg_match('#^(https?://|mailto:)#i', $href)) {
            return null;
        }

        return ['type' => 'link', 'attrs' => ['href' => mb_substr($href, 0, 500)]];
    }

    public static function toText(?array $node): string
    {
        if (! $node) {
            return '';
        }
        if (($node['type'] ?? null) === 'text') {
            return (string) ($node['text'] ?? '');
        }
        $parts = array_map(fn ($child) => is_array($child) ? self::toText($child) : '', $node['content'] ?? []);
        $joiner = in_array($node['type'] ?? null, ['doc', 'bulletList', 'orderedList', 'blockquote', 'listItem'], true) ? "\n" : '';

        return trim(implode($joiner, $parts));
    }

    /** The document as simple, safe HTML (for partners who take our stories). Text is escaped; links get rel="noopener". */
    public static function toHtml(?array $node): string
    {
        if (! $node) {
            return '';
        }
        $type = $node['type'] ?? null;
        if ($type === 'text') {
            $html = e((string) ($node['text'] ?? ''));
            foreach ($node['marks'] ?? [] as $mark) {
                $html = match ($mark['type'] ?? null) {
                    'bold' => "<strong>{$html}</strong>",
                    'italic' => "<em>{$html}</em>",
                    'strike' => "<s>{$html}</s>",
                    'link' => '<a href="'.e((string) ($mark['attrs']['href'] ?? '')).'" rel="noopener">'.$html.'</a>',
                    default => $html,
                };
            }

            return $html;
        }
        $inner = implode('', array_map(fn ($child) => is_array($child) ? self::toHtml($child) : '', $node['content'] ?? []));

        return match ($type) {
            'doc' => $inner,
            'paragraph' => "<p>{$inner}</p>",
            'heading' => '<h'.(int) ($node['attrs']['level'] ?? 2).">{$inner}</h".(int) ($node['attrs']['level'] ?? 2).'>',
            'bulletList' => "<ul>{$inner}</ul>",
            'orderedList' => (($start = (int) ($node['attrs']['start'] ?? 1)) > 1 ? "<ol start=\"{$start}\">" : '<ol>')."{$inner}</ol>",
            'listItem' => "<li>{$inner}</li>",
            'blockquote' => "<blockquote>{$inner}</blockquote>",
            'hardBreak' => '<br>',
            'horizontalRule' => '<hr>',
            'image' => '<img src="'.e((string) ($node['attrs']['src'] ?? '')).'" alt="'.e((string) ($node['attrs']['alt'] ?? '')).'">',
            default => $inner,
        };
    }

    /**
     * Turns HTML (or plain text) a partner sent into a document. Only what our editor knows survives: paragraphs,
     * headings, lists, quotes, line breaks, bold, italic, strike and http(s) links. Scripts, styles, pictures and
     * embeds are dropped; pass the result through clean() before saving.
     */
    public static function fromHtml(?string $html): array
    {
        $html = trim((string) $html);
        if ($html === '') {
            return self::empty();
        }
        if ($html === strip_tags($html)) {
            // plain text: blank lines start a new paragraph, single line breaks stay
            $paragraphs = preg_split('/\R{2,}/u', $html) ?: [];

            return ['type' => 'doc', 'content' => array_values(array_filter(array_map(function ($p) {
                $lines = preg_split('/\R/u', trim($p)) ?: [];
                $content = [];
                foreach ($lines as $i => $line) {
                    if ($i > 0) {
                        $content[] = ['type' => 'hardBreak'];
                    }
                    if (trim($line) !== '') {
                        $content[] = ['type' => 'text', 'text' => trim($line)];
                    }
                }

                return $content ? ['type' => 'paragraph', 'content' => $content] : null;
            }, $paragraphs)))];
        }

        $dom = new \DOMDocument;
        $previous = libxml_use_internal_errors(true);
        $dom->loadHTML('<?xml encoding="UTF-8"><body>'.$html.'</body>', LIBXML_NONET | LIBXML_NOERROR | LIBXML_NOWARNING);
        libxml_clear_errors();
        libxml_use_internal_errors($previous);
        $body = $dom->getElementsByTagName('body')->item(0);

        return ['type' => 'doc', 'content' => $body ? self::blocks($body) : []];
    }

    private const SKIP = ['script', 'style', 'iframe', 'object', 'embed', 'noscript', 'template', 'svg', 'video', 'audio', 'form', 'button', 'input', 'select', 'textarea', 'head', 'title', 'meta', 'link', 'img', 'picture', 'figcaption'];

    /** Block-level children; loose inline content is gathered into paragraphs. */
    private static function blocks(\DOMNode $parent): array
    {
        $blocks = [];
        $inline = [];
        $flush = function () use (&$blocks, &$inline) {
            $content = self::trimInline($inline);
            if ($content) {
                $blocks[] = ['type' => 'paragraph', 'content' => $content];
            }
            $inline = [];
        };

        foreach ($parent->childNodes as $child) {
            $tag = $child instanceof \DOMElement ? strtolower($child->tagName) : null;
            if ($tag !== null && in_array($tag, self::SKIP, true)) {
                continue;
            }
            $block = match ($tag) {
                'p' => ($c = self::trimInline(self::inline($child, []))) ? ['type' => 'paragraph', 'content' => $c] : null,
                'h1', 'h2' => ($c = self::trimInline(self::inline($child, []))) ? ['type' => 'heading', 'attrs' => ['level' => 2], 'content' => $c] : null,
                'h3', 'h4', 'h5', 'h6' => ($c = self::trimInline(self::inline($child, []))) ? ['type' => 'heading', 'attrs' => ['level' => 3], 'content' => $c] : null,
                'ul', 'ol' => self::list($child, $tag),
                'blockquote' => ($c = self::blocks($child)) ? ['type' => 'blockquote', 'content' => $c] : null,
                'hr' => ['type' => 'horizontalRule'],
                'div', 'section', 'article', 'main', 'header', 'footer', 'aside', 'figure', 'body' => 'container',
                default => 'inline',
            };
            if ($block === 'inline') {
                array_push($inline, ...self::inline($child, []));

                continue;
            }
            $flush();
            if ($block === 'container') {
                array_push($blocks, ...self::blocks($child));
            } elseif ($block) {
                $blocks[] = $block;
            }
        }
        $flush();

        return $blocks;
    }

    private static function list(\DOMElement $element, string $tag): ?array
    {
        $items = [];
        foreach ($element->childNodes as $child) {
            if ($child instanceof \DOMElement && strtolower($child->tagName) === 'li') {
                $content = self::blocks($child);
                if ($content) {
                    $items[] = ['type' => 'listItem', 'content' => $content];
                }
            }
        }
        if (! $items) {
            return null;
        }
        $list = ['type' => $tag === 'ol' ? 'orderedList' : 'bulletList', 'content' => $items];
        if ($tag === 'ol') {
            $list['attrs'] = ['start' => max(1, (int) ($element->getAttribute('start') ?: 1))];
        }

        return $list;
    }

    /** Text runs with their marks. */
    private static function inline(\DOMNode $node, array $marks): array
    {
        if ($node instanceof \DOMText) {
            $text = preg_replace('/\s+/u', ' ', $node->nodeValue ?? '');

            if ($text === '') {
                return [];
            }

            return [$marks ? ['type' => 'text', 'text' => $text, 'marks' => $marks] : ['type' => 'text', 'text' => $text]];
        }
        if (! $node instanceof \DOMElement) {
            return [];
        }
        $tag = strtolower($node->tagName);
        if (in_array($tag, self::SKIP, true)) {
            return [];
        }
        if ($tag === 'br') {
            return [['type' => 'hardBreak']];
        }
        $mark = match ($tag) {
            'strong', 'b' => ['type' => 'bold'],
            'em', 'i' => ['type' => 'italic'],
            's', 'strike', 'del' => ['type' => 'strike'],
            'a' => preg_match('#^https?://#i', trim($node->getAttribute('href'))) ? ['type' => 'link', 'attrs' => ['href' => trim($node->getAttribute('href'))]] : null,
            default => null,
        };
        if ($mark && ! in_array($mark, $marks, true)) {
            $marks[] = $mark;
        }
        $runs = [];
        foreach ($node->childNodes as $child) {
            array_push($runs, ...self::inline($child, $marks));
        }

        return $runs;
    }

    /** Drops leading/trailing spaces and breaks of a paragraph's runs. */
    private static function trimInline(array $runs): array
    {
        while ($runs && (($runs[0]['type'] === 'hardBreak') || ($runs[0]['type'] === 'text' && ltrim($runs[0]['text']) === ''))) {
            array_shift($runs);
        }
        while ($runs && (($runs[count($runs) - 1]['type'] === 'hardBreak') || ($runs[count($runs) - 1]['type'] === 'text' && rtrim($runs[count($runs) - 1]['text']) === ''))) {
            array_pop($runs);
        }
        if ($runs && $runs[0]['type'] === 'text') {
            $runs[0]['text'] = ltrim($runs[0]['text']);
        }
        if ($runs && $runs[count($runs) - 1]['type'] === 'text') {
            $runs[count($runs) - 1]['text'] = rtrim($runs[count($runs) - 1]['text']);
        }

        return array_values($runs);
    }

    public static function wordCount(string $text): int
    {
        return count(preg_split('/\s+/u', trim($text), -1, PREG_SPLIT_NO_EMPTY));
    }
}
