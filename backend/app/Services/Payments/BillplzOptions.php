<?php

namespace App\Services\Payments;

/**
 * Turns Billplz's list of active payment gateways (codes only, no names) into the choices readers see:
 * FPX banks by name, one card option, DuitNow QR, and one option per e-wallet. Names and codes are from
 * Billplz's "Payment Gateway Abbreviations" table. A method with no matching active code still works:
 * the payer simply picks on Billplz's own page instead of being sent straight there.
 */
class BillplzOptions
{
    /** FPX online banking (personal accounts). Codes marked sandbox-only by Billplz are listed too. */
    public const BANKS = [
        'ABMB0212' => 'Alliance Bank (allianceonline)',
        'ABB0233' => 'Affin Bank (affinOnline)',
        'ABB0234' => 'Affin Bank',
        'AMBB0209' => 'AmBank (AmOnline)',
        'AGRO01' => 'Agrobank (AGRONet)',
        'BCBB0235' => 'CIMB Clicks',
        'BIMB0340' => 'Bank Islam',
        'BKRM0602' => 'Bank Rakyat (i-Rakyat)',
        'BMMB0341' => 'Bank Muamalat (i-Muamalat)',
        'BSN0601' => 'BSN (myBSN)',
        'CIT0219' => 'Citibank',
        'HLB0224' => 'Hong Leong Bank (HLB Connect)',
        'HSBC0223' => 'HSBC',
        'KFH0346' => 'Kuwait Finance House',
        'MB2U0227' => 'Maybank2u',
        'MBB0227' => 'Maybank2E',
        'OCBC0229' => 'OCBC',
        'PBB0233' => 'Public Bank (PBe)',
        'RHB0218' => 'RHB Now',
        'SCB0216' => 'Standard Chartered',
        'UOB0226' => 'UOB',
        'UOB0229' => 'UOB',
        'TEST0001' => 'Test bank 1 (sandbox)',
        'TEST0002' => 'Test bank 2 (sandbox)',
        'TEST0003' => 'Test bank 3 (sandbox)',
        'TEST0004' => 'Test bank 4 (sandbox)',
        'BP-FKR01' => 'Billplz simulator (sandbox)',
    ];

    /** Visa / Mastercard, in order of preference when more than one is active. */
    public const CARDS = ['BP-2C2PC', 'BP-OCBC1', 'BP-BILM1', 'BP-MPGS1', 'BP-CYBS1'];

    /** E-wallets: each wallet can be offered by more than one processor; the first active code is used. */
    public const WALLETS = [
        'tng' => ['label' => "Touch 'n Go eWallet", 'codes' => ['BP-RZRTNG', 'BP-2C2PTNG']],
        'grabpay' => ['label' => 'GrabPay', 'codes' => ['BP-RZRGRB', 'BP-2C2PGRB']],
        'shopeepay' => ['label' => 'ShopeePay', 'codes' => ['BP-RZRSHPE']],
        'boost' => ['label' => 'Boost', 'codes' => ['BP-RZRBST', 'BP-2C2PBST', 'BP-BST01']],
    ];

    /** DuitNow QR has no published code; any active code that looks like one is used, otherwise the Billplz page. */
    private const DUITNOW_HINTS = ['DUITNOW', 'DNQR'];

    public function __construct(private BillplzClient $client) {}

    /** @return array<int, array{value: string, label: string}> */
    public function banks(): array
    {
        return collect($this->client->gateways())
            ->filter(fn ($g) => $g['category'] === 'fpx' || isset(self::BANKS[$g['code']]))
            ->reject(fn ($g) => str_starts_with($g['code'], 'B2B'))
            ->reject(fn ($g) => in_array($g['code'], self::CARDS, true) || $this->isWallet($g['code']))
            ->map(fn ($g) => ['value' => $g['code'], 'label' => self::BANKS[$g['code']] ?? $g['code']])
            ->unique('value')
            ->sortBy('label', SORT_NATURAL | SORT_FLAG_CASE)
            ->values()
            ->all();
    }

    /** @return array<int, array{value: string, label: string}> every wallet; ones without an active code go through the Billplz page */
    public function wallets(): array
    {
        return collect(self::WALLETS)->map(fn ($w, $key) => ['value' => $key, 'label' => $w['label']])->values()->all();
    }

    /**
     * The gateway code to send the payer straight to, or null for the Billplz page.
     */
    public function codeFor(string $method, ?string $choice): ?string
    {
        $active = collect($this->client->gateways())->pluck('code');

        return match ($method) {
            'fpx' => $choice && $active->contains($choice) ? $choice : null,
            'card' => collect(self::CARDS)->first(fn ($c) => $active->contains($c)),
            'ewallet' => collect(self::WALLETS[$choice]['codes'] ?? [])->first(fn ($c) => $active->contains($c)),
            'duitnow_qr' => $active->first(fn ($c) => collect(self::DUITNOW_HINTS)->contains(fn ($hint) => str_contains(strtoupper($c), $hint))),
            default => null,
        };
    }

    private function isWallet(string $code): bool
    {
        return collect(self::WALLETS)->pluck('codes')->flatten()->contains($code);
    }
}
