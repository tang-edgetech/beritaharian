<?php

namespace App\Http\Middleware;

use App\Exceptions\FriendlyException;
use App\Services\Security\UploadScanner;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Arr;
use Symfony\Component\HttpFoundation\Response;

/** Checks every uploaded file for viruses before the request reaches the controller (when a scanner is set up). */
class ScanUploads
{
    public function __construct(private UploadScanner $scanner) {}

    public function handle(Request $request, Closure $next): Response
    {
        if (! $this->scanner->enabled() || ! $request->allFiles()) {
            return $next($request);
        }

        foreach (Arr::flatten($request->allFiles()) as $file) {
            if (! $file instanceof UploadedFile) {
                continue;
            }
            $result = $this->scanner->scan($file);
            if ($result === UploadScanner::INFECTED) {
                throw new FriendlyException("One of your files didn't pass our safety check, so it wasn't uploaded. Please try a different file.", 'UPLOAD_BLOCKED', 422);
            }
            if ($result === UploadScanner::UNAVAILABLE && ! config('services.clamav.fail_open')) {
                throw new FriendlyException("We can't check files right now. Please try again in a few minutes.", 'UPLOAD_CHECK_UNAVAILABLE', 503);
            }
        }

        return $next($request);
    }
}
