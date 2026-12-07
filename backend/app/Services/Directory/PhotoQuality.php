<?php

namespace App\Services\Directory;

use App\Exceptions\FriendlyException;
use Illuminate\Http\UploadedFile;
use Intervention\Image\Drivers\Gd\Driver;
use Intervention\Image\ImageManager;
use Intervention\Image\Interfaces\ImageInterface;

/**
 * Checks a photo a reader sends for a place before staff ever see it, and says plainly what to fix:
 * - big enough: at least 800 × 600 (either way round), and not a thin strip (no wider than 3:1)
 * - in focus: a blur score from the edges in the picture (variance of the Laplacian)
 * - lit: not almost black or almost white
 * - new: not the same picture as one already sent for this place (a 64-bit "difference hash")
 * File type and size (JPEG, PNG or WebP up to 10 MB) are checked by the request rules.
 */
class PhotoQuality
{
    public const MIN_LONG = 800;

    public const MIN_SHORT = 600;

    public const MAX_RATIO = 3.0;

    /** Below this the photo is too blurry. Phone photos in focus score in the hundreds. */
    public const MIN_SHARPNESS = 40.0;

    public const MIN_BRIGHTNESS = 30;

    public const MAX_BRIGHTNESS = 230;

    /** Hashes this close (out of 64 bits) are the same picture, even resized or re-saved. */
    public const SAME_PICTURE = 5;

    /**
     * @param  string[]  $knownHashes  hashes of photos already sent for this place
     * @return array{width: int, height: int, bytes: int, sharpness: float, brightness: int, dhash: string}
     */
    public function check(UploadedFile $file, array $knownHashes = []): array
    {
        $image = (new ImageManager(new Driver))->read($file->getRealPath())->orient();
        $width = $image->width();
        $height = $image->height();
        $long = max($width, $height);
        $short = min($width, $height);

        if ($long < self::MIN_LONG || $short < self::MIN_SHORT) {
            throw new FriendlyException(__('This photo is too small (:w × :h). Please send one at least 800 × 600 pixels.', ['w' => $width, 'h' => $height]), 'PHOTO_TOO_SMALL');
        }
        if ($long / max($short, 1) > self::MAX_RATIO) {
            throw new FriendlyException(__('This photo is a very thin strip. Please send a normal photo, not a panorama or a screenshot of a page.'), 'PHOTO_BAD_SHAPE');
        }

        // a small grey copy is enough to judge focus and light
        $small = (clone $image)->scale(width: 320)->greyscale();
        [$sharpness, $brightness] = $this->measure($small);

        if ($brightness < self::MIN_BRIGHTNESS) {
            throw new FriendlyException(__('This photo is too dark to see the place. Please try one taken in better light.'), 'PHOTO_TOO_DARK');
        }
        if ($brightness > self::MAX_BRIGHTNESS) {
            throw new FriendlyException(__('This photo is too bright (washed out). Please try another.'), 'PHOTO_TOO_BRIGHT');
        }
        if ($sharpness < self::MIN_SHARPNESS) {
            throw new FriendlyException(__('This photo looks blurry. Please hold the phone still and try again.'), 'PHOTO_BLURRY');
        }

        $hash = $this->differenceHash($image);
        foreach ($knownHashes as $known) {
            if ($known && self::distance($hash, $known) <= self::SAME_PICTURE) {
                throw new FriendlyException(__('This photo has already been sent for this place.'), 'PHOTO_DUPLICATE');
            }
        }

        return [
            'width' => $width,
            'height' => $height,
            'bytes' => (int) $file->getSize(),
            'sharpness' => round($sharpness, 1),
            'brightness' => $brightness,
            'dhash' => $hash,
        ];
    }

    /** @return array{0: float, 1: int} sharpness (variance of the Laplacian) and mean brightness 0–255 */
    private function measure(ImageInterface $grey): array
    {
        $gd = $grey->core()->native();
        $w = imagesx($gd);
        $h = imagesy($gd);
        $luma = [];
        $total = 0;
        for ($y = 0; $y < $h; $y++) {
            for ($x = 0; $x < $w; $x++) {
                $v = imagecolorat($gd, $x, $y) & 0xFF; // grey: red = green = blue
                $luma[$y][$x] = $v;
                $total += $v;
            }
        }

        $sum = 0.0;
        $sumSq = 0.0;
        $n = 0;
        for ($y = 1; $y < $h - 1; $y++) {
            for ($x = 1; $x < $w - 1; $x++) {
                $lap = $luma[$y - 1][$x] + $luma[$y + 1][$x] + $luma[$y][$x - 1] + $luma[$y][$x + 1] - 4 * $luma[$y][$x];
                $sum += $lap;
                $sumSq += $lap * $lap;
                $n++;
            }
        }
        $mean = $n ? $sum / $n : 0;

        return [$n ? $sumSq / $n - $mean * $mean : 0.0, (int) round($total / max($w * $h, 1))];
    }

    /** 64-bit difference hash as 16 hex characters: survives resizing and re-saving, changes when the picture does. */
    public function differenceHash(ImageInterface $image): string
    {
        $gd = (clone $image)->resize(9, 8)->greyscale()->core()->native();
        $bits = '';
        for ($y = 0; $y < 8; $y++) {
            for ($x = 0; $x < 8; $x++) {
                $bits .= (imagecolorat($gd, $x, $y) & 0xFF) > (imagecolorat($gd, $x + 1, $y) & 0xFF) ? '1' : '0';
            }
        }

        return implode('', array_map(fn (string $nibble) => dechex(bindec($nibble)), str_split($bits, 4)));
    }

    /** How many of the 64 bits differ between two hashes. */
    public static function distance(string $a, string $b): int
    {
        $d = 0;
        for ($i = 0; $i < 16; $i++) {
            $d += substr_count(decbin(hexdec($a[$i] ?? '0') ^ hexdec($b[$i] ?? '0')), '1');
        }

        return $d;
    }
}
