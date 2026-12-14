<?php

use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/*
| The partner API: other platforms that send us news or take our news, alerts and places.
| - api_partners: one row per partner, with the IP addresses they may call from and what they may do.
| - api_keys: secret keys per partner (only a hash is kept; the key is shown once).
| - api_request_logs: every call, for the partner's activity tab (kept 60 days).
| - partner_webhooks / webhook_deliveries: we call the partner's URL when news or alerts change, signed.
| - partner_submissions: stories a partner pushed or we read from their feed; each becomes a story in review.
*/
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('api_partners', function (Blueprint $table) {
            $table->id();
            $table->ulid()->unique();
            $table->string('name', 120);
            $table->string('slug', 120)->unique();
            $table->string('website', 255)->nullable();
            $table->string('contact_name', 120)->nullable();
            $table->string('contact_email', 190)->nullable();
            $table->string('status', 20)->default('active')->index(); // active | suspended
            $table->json('allowed_ips');                              // IPs or CIDR ranges; empty means no access
            $table->json('scopes');                                   // news:read, alerts:read, places:read, news:write
            $table->string('credit', 190)->nullable();                // how their stories are credited, e.g. "Berita Selatan"
            $table->foreignId('default_category_id')->nullable()->constrained('categories')->nullOnDelete();
            $table->string('feed_url', 500)->nullable();              // RSS, Atom or JSON Feed we read every hour
            $table->boolean('feed_enabled')->default(false);
            $table->timestamp('feed_checked_at')->nullable();
            $table->text('feed_error')->nullable();
            $table->text('notes')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('api_keys', function (Blueprint $table) {
            $table->id();
            $table->ulid()->unique();
            $table->foreignId('api_partner_id')->constrained()->cascadeOnDelete();
            $table->string('name', 120);
            $table->string('prefix', 16)->unique();                   // the visible start of the key, to find it
            $table->string('secret_hash', 64);                        // sha256 of the whole key
            $table->timestamp('last_used_at')->nullable();
            $table->string('last_used_ip', 45)->nullable();
            $table->timestamp('expires_at')->nullable();
            $table->timestamp('revoked_at')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('api_request_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('api_partner_id')->nullable()->constrained()->cascadeOnDelete();
            $table->foreignId('api_key_id')->nullable()->constrained()->nullOnDelete();
            $table->string('method', 10);
            $table->string('path', 255);
            $table->unsignedSmallInteger('status');
            $table->string('code', 40)->nullable();                   // our error code when refused
            $table->string('ip', 45)->nullable();
            $table->unsignedInteger('duration_ms')->default(0);
            $table->timestamp('created_at')->useCurrent()->index();
            $table->index(['api_partner_id', 'created_at']);
        });

        Schema::create('partner_webhooks', function (Blueprint $table) {
            $table->id();
            $table->ulid()->unique();
            $table->foreignId('api_partner_id')->constrained()->cascadeOnDelete();
            $table->string('url', 500);
            $table->json('events');
            $table->text('secret');                                   // encrypted; signs every delivery
            $table->boolean('is_active')->default(true);
            $table->unsignedSmallInteger('failure_count')->default(0); // in a row; switched off after too many
            $table->timestamp('last_success_at')->nullable();
            $table->timestamp('last_failure_at')->nullable();
            $table->timestamps();
        });

        Schema::create('webhook_deliveries', function (Blueprint $table) {
            $table->id();
            $table->ulid()->unique();
            $table->foreignId('partner_webhook_id')->constrained()->cascadeOnDelete();
            $table->string('event', 40);
            $table->json('payload');
            $table->string('status', 20)->default('pending')->index(); // pending | delivered | failed
            $table->unsignedSmallInteger('attempts')->default(0);
            $table->unsignedSmallInteger('response_status')->nullable();
            $table->text('error')->nullable();
            $table->timestamp('delivered_at')->nullable();
            $table->timestamps();
        });

        Schema::create('partner_submissions', function (Blueprint $table) {
            $table->id();
            $table->ulid()->unique();
            $table->foreignId('api_partner_id')->constrained()->cascadeOnDelete();
            $table->string('external_id', 190);                       // the partner's own id for the story
            $table->string('via', 10);                                // api | feed
            $table->string('status', 20)->index();                    // accepted | failed
            $table->foreignId('article_id')->nullable()->constrained()->nullOnDelete();
            $table->string('title', 255);
            $table->string('canonical_url', 500)->nullable();
            $table->json('payload');
            $table->text('error')->nullable();
            $table->unsignedSmallInteger('versions')->default(1);    // how many times the partner sent it
            $table->timestamps();
            $table->unique(['api_partner_id', 'external_id']);
        });

        Schema::table('articles', function (Blueprint $table) {
            // a story that came from a partner: credited to them, and never sent on to other partners
            $table->foreignId('api_partner_id')->nullable()->after('area_id')->constrained()->nullOnDelete();
            $table->string('canonical_url', 500)->nullable()->after('api_partner_id');
            // when partners were last told the story is live (webhooks); cleared when it is taken down
            $table->timestamp('announced_at')->nullable()->after('published_at');
        });
        Schema::table('incidents', function (Blueprint $table) {
            $table->timestamp('alert_announced_at')->nullable()->after('alert_published_at');
        });

        // what is already live counts as announced, so partners don't receive the whole archive as "new"
        DB::table('articles')->whereIn('status', ['published', 'scheduled'])->where('published_at', '<=', now())->update(['announced_at' => now()]);
        DB::table('incidents')->whereNotNull('alert_published_at')->update(['alert_announced_at' => now()]);

        (new RolesAndPermissionsSeeder)->run();
    }

    public function down(): void
    {
        Schema::table('incidents', fn (Blueprint $table) => $table->dropColumn('alert_announced_at'));
        Schema::table('articles', function (Blueprint $table) {
            $table->dropConstrainedForeignId('api_partner_id');
            $table->dropColumn(['canonical_url', 'announced_at']);
        });
        Schema::dropIfExists('partner_submissions');
        Schema::dropIfExists('webhook_deliveries');
        Schema::dropIfExists('partner_webhooks');
        Schema::dropIfExists('api_request_logs');
        Schema::dropIfExists('api_keys');
        Schema::dropIfExists('api_partners');
    }
};
