<?php

namespace Tests;

use Illuminate\Foundation\Testing\TestCase as BaseTestCase;

abstract class TestCase extends BaseTestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        // Live sites ask every staff role for two-step sign-in. Most tests act as staff without it,
        // so they keep the original rule (admins only); SecurityTest checks the full rule.
        config(['settings.security.require_two_factor_roles.default' => ['super-admin', 'admin']]);
        // no captcha, virus scan or push service in tests unless a test switches it on
        config(['services.turnstile.site_key' => null, 'services.turnstile.secret_key' => null, 'services.clamav.socket' => null]);
    }
}
