<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/*
| Payment gateway keys entered in Admin › Settings › Payments. Values are encrypted with APP_KEY and are
| never sent back to the browser; when a key is not saved here, config/payments.php (.env) is used.
*/
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('payment_credentials', function (Blueprint $table) {
            $table->id();
            $table->string('gateway', 20);
            $table->string('key', 40);
            $table->text('value');
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->unique(['gateway', 'key']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('payment_credentials');
    }
};
