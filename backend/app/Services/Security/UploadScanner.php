<?php

namespace App\Services\Security;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Log;
use RuntimeException;

/**
 * Virus check for files the public uploads (report evidence, bank slips, claim documents, review photos).
 * Uses a ClamAV daemon when CLAMAV_SOCKET is set (e.g. "unix:///var/run/clamav/clamd.ctl" or "tcp://127.0.0.1:3310");
 * with no socket set, files are not scanned.
 */
class UploadScanner
{
    public const CLEAN = 'clean';

    public const INFECTED = 'infected';

    public const UNAVAILABLE = 'unavailable';

    public function enabled(): bool
    {
        return (bool) config('services.clamav.socket');
    }

    /** @return self::CLEAN|self::INFECTED|self::UNAVAILABLE */
    public function scan(UploadedFile $file): string
    {
        if (! $this->enabled()) {
            return self::CLEAN;
        }
        try {
            $reply = $this->instream((string) $file->getRealPath());
        } catch (RuntimeException $e) {
            Log::warning('Upload scan unavailable', ['error' => $e->getMessage()]);

            return self::UNAVAILABLE;
        }
        if (str_ends_with($reply, 'OK')) {
            return self::CLEAN;
        }
        if (str_ends_with($reply, 'FOUND')) {
            Log::warning('Upload blocked by virus scan', ['file' => $file->getClientOriginalName(), 'result' => $reply]);

            return self::INFECTED;
        }
        Log::warning('Upload scan gave an unexpected answer', ['result' => $reply]);

        return self::UNAVAILABLE;
    }

    /** clamd INSTREAM: zINSTREAM\0, then <4-byte length><chunk>..., then a zero length. */
    protected function instream(string $path): string
    {
        $socket = @stream_socket_client((string) config('services.clamav.socket'), $errno, $error, 5);
        if (! $socket) {
            throw new RuntimeException("Cannot reach ClamAV: {$error}");
        }
        stream_set_timeout($socket, 30);
        $handle = fopen($path, 'rb');
        if (! $handle) {
            fclose($socket);
            throw new RuntimeException('Cannot read the upload');
        }
        try {
            fwrite($socket, "zINSTREAM\0");
            while (! feof($handle)) {
                $chunk = (string) fread($handle, 8192);
                if ($chunk === '') {
                    break;
                }
                fwrite($socket, pack('N', strlen($chunk)).$chunk);
            }
            fwrite($socket, pack('N', 0));
            $reply = trim((string) stream_get_contents($socket), "\0\r\n ");
        } finally {
            fclose($handle);
            fclose($socket);
        }
        if ($reply === '') {
            throw new RuntimeException('ClamAV gave no answer');
        }

        return $reply;
    }
}
