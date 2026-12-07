<?php

/*
| Online payment gateways. Keys can be typed into Admin › Settings › Payments (stored encrypted, write-only);
| a key saved there wins, otherwise the .env value below is used (App\Services\Payments\GatewayKeys).
| Each gateway starts in sandbox mode: test accounts, test money. Switch a gateway to live by setting its
| *_SANDBOX=false together with the live keys from that gateway's production account.
| Which methods readers see is chosen in Admin › Settings › Payments.
*/

return [
    // FPX online banking, cards, DuitNow QR and e-wallets (Touch 'n Go, GrabPay, ShopeePay, Boost).
    // Sandbox: https://www.billplz-sandbox.com (a separate account from production).
    'billplz' => [
        'sandbox' => (bool) env('BILLPLZ_SANDBOX', true),
        'api_key' => env('BILLPLZ_API_KEY'),
        'collection_id' => env('BILLPLZ_COLLECTION_ID'),
        // Settings › Account settings › XSignature Key; every callback and return is checked against it
        'x_signature_key' => env('BILLPLZ_X_SIGNATURE_KEY'),
    ],

    // PayPal Checkout (Orders v2). Sandbox: https://developer.paypal.com › Apps & Credentials › Sandbox.
    'paypal' => [
        'sandbox' => (bool) env('PAYPAL_SANDBOX', true),
        'client_id' => env('PAYPAL_CLIENT_ID'),
        'client_secret' => env('PAYPAL_CLIENT_SECRET'),
        'currency' => env('PAYPAL_CURRENCY', 'MYR'),
    ],

    // How long an unfinished checkout stays open before it is treated as abandoned.
    'checkout_minutes' => (int) env('PAYMENT_CHECKOUT_MINUTES', 60),
];
