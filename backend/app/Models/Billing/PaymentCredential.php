<?php

namespace App\Models\Billing;

use Illuminate\Database\Eloquent\Model;

/** One saved gateway key. The value is stored encrypted (Crypt::encryptString); read it through GatewayKeys. */
class PaymentCredential extends Model
{
    protected $fillable = ['gateway', 'key', 'value', 'updated_by'];

    protected $hidden = ['value'];
}
