<?php

use App\Http\Controllers\Api\AccountController;
use App\Http\Controllers\Api\Admin\BannerController as AdminBannerController;
use App\Http\Controllers\Api\Admin\Billing\CreditNoteController;
use App\Http\Controllers\Api\Admin\Billing\CustomerController;
use App\Http\Controllers\Api\Admin\Billing\ExpenseController;
use App\Http\Controllers\Api\Admin\Billing\InvoiceController;
use App\Http\Controllers\Api\Admin\Billing\OnlinePaymentController;
use App\Http\Controllers\Api\Admin\Billing\PaymentController;
use App\Http\Controllers\Api\Admin\Billing\PlanController;
use App\Http\Controllers\Api\Admin\Billing\ReportController;
use App\Http\Controllers\Api\Admin\Billing\SalesController;
use App\Http\Controllers\Api\Admin\Civic\HandoverController;
use App\Http\Controllers\Api\Admin\Civic\IncidentController;
use App\Http\Controllers\Api\Admin\Civic\IncidentTypeController;
use App\Http\Controllers\Api\Admin\Directory\BusinessController;
use App\Http\Controllers\Api\Admin\Directory\ClaimController;
use App\Http\Controllers\Api\Admin\Directory\GoogleController;
use App\Http\Controllers\Api\Admin\Directory\PhotoController as PhotoModerationController;
use App\Http\Controllers\Api\Admin\Directory\ReviewController as ReviewModerationController;
use App\Http\Controllers\Api\Admin\Directory\SectorController;
use App\Http\Controllers\Api\Admin\Directory\SiteController as AdminSiteController;
use App\Http\Controllers\Api\Admin\Directory\SiteLayoutRequestController;
use App\Http\Controllers\Api\Admin\Directory\SiteTemplateController;
use App\Http\Controllers\Api\Admin\EventController as AdminEventController;
use App\Http\Controllers\Api\Admin\LogController;
use App\Http\Controllers\Api\Admin\MarqueeController as AdminMarqueeController;
use App\Http\Controllers\Api\Admin\News\ArticleController;
use App\Http\Controllers\Api\Admin\News\CategoryController;
use App\Http\Controllers\Api\Admin\Partners\PartnerController as AdminPartnerController;
use App\Http\Controllers\Api\Admin\PaymentGatewayController as AdminPaymentGatewayController;
use App\Http\Controllers\Api\Admin\PopupController as AdminPopupController;
use App\Http\Controllers\Api\Admin\RoleController;
use App\Http\Controllers\Api\Admin\SettingController;
use App\Http\Controllers\Api\Admin\UserController;
use App\Http\Controllers\Api\AlertReactionController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\BusinessSalesController;
use App\Http\Controllers\Api\BusinessSiteController;
use App\Http\Controllers\Api\ClientErrorController;
use App\Http\Controllers\Api\HealthController;
use App\Http\Controllers\Api\OwnerEventController;
use App\Http\Controllers\Api\Partner\PartnerApiController;
use App\Http\Controllers\Api\PaymentGatewayController;
use App\Http\Controllers\Api\PlaceAccountController;
use App\Http\Controllers\Api\PlacePhotoController;
use App\Http\Controllers\Api\Public\AlertController;
use App\Http\Controllers\Api\Public\BannerController as PublicBannerController;
use App\Http\Controllers\Api\Public\BusinessController as PublicBusinessController;
use App\Http\Controllers\Api\Public\EventController as PublicEventController;
use App\Http\Controllers\Api\Public\MarqueeController as PublicMarqueeController;
use App\Http\Controllers\Api\Public\NewsController;
use App\Http\Controllers\Api\Public\PlaceController;
use App\Http\Controllers\Api\Public\PopupController as PublicPopupController;
use App\Http\Controllers\Api\Public\SiteController as PublicSiteController;
use App\Http\Controllers\Api\Public\SitemapController;
use App\Http\Controllers\Api\Public\SponsoredController;
use App\Http\Controllers\Api\PushDeviceController;
use App\Http\Controllers\Api\ReportAccountController;
use App\Http\Controllers\Api\SocialAuthController;
use App\Models\SocialAccount;
use App\Services\AuthService;
use Illuminate\Support\Facades\Route;

/*
| All routes here are served under /api/v1 (see bootstrap/app.php).
| Full-access tokens carry the "*" ability; half-finished sign-ins carry only
| account:verify or auth:two-factor and can reach only their own step.
*/

Route::get('settings/public', [SettingController::class, 'public']);
Route::get('health', HealthController::class)->middleware('throttle:30,1,health');
Route::post('client-errors', ClientErrorController::class)->middleware('throttle:20,1,client-errors');

// Payment gateways coming back: no sign-in; each request is checked (Billplz signature, PayPal captured with our own keys).
Route::prefix('payments')->name('payments.')->middleware('throttle:60,1,payment-gateways')->group(function () {
    Route::post('billplz/callback', [PaymentGatewayController::class, 'billplzCallback'])->name('billplz.callback');
    Route::get('billplz/return/{checkout}', [PaymentGatewayController::class, 'billplzReturn'])->name('billplz.return');
    Route::get('paypal/return/{checkout}', [PaymentGatewayController::class, 'paypalReturn'])->name('paypal.return');
    Route::get('paypal/cancel/{checkout}', [PaymentGatewayController::class, 'paypalCancel'])->name('paypal.cancel');
});

// Public news for the website and the mobile app: no sign-in, read-only.
Route::prefix('public')->middleware('throttle:public')->group(function () {
    Route::get('home', [NewsController::class, 'home']);
    Route::get('articles', [NewsController::class, 'index']);
    Route::get('articles/{slug}', [NewsController::class, 'show']);
    Route::post('articles/{slug}/view', [NewsController::class, 'view'])->middleware('throttle:views');
    Route::get('categories', [NewsController::class, 'categories']);
    Route::get('areas', [NewsController::class, 'areas']);
    Route::get('tags/{slug}', [NewsController::class, 'tag']);

    // Peta Melaka: places, branches and reviews
    Route::get('sectors', [PlaceController::class, 'sectors']);
    Route::get('places', [PlaceController::class, 'index']);
    Route::get('places/pins', [PlaceController::class, 'pins']);
    Route::get('places/featured', [PlaceController::class, 'featured']);
    Route::get('places/suggest', [PlaceController::class, 'suggest'])->middleware('throttle:120,1');
    Route::get('places/{slug}', [PlaceController::class, 'show']);
    // Businesses as businesses (one per business, every branch inside)
    Route::get('businesses', [PublicBusinessController::class, 'index']);
    Route::get('businesses/{slug}', [PublicBusinessController::class, 'show']);
    Route::get('places/{slug}/reviews', [PlaceController::class, 'reviews']);
    Route::get('places/{slug}/google', [PlaceController::class, 'google'])->middleware('throttle:120,1');

    // Home page banner slider
    Route::get('banners', [PublicBannerController::class, 'index']);
    Route::post('banners/{banner}/click', [PublicBannerController::class, 'click'])->middleware('throttle:30,1');
    Route::post('banners/views', [PublicBannerController::class, 'views'])->middleware('throttle:60,1');
    // Running marquee under the header
    Route::get('marquee', [PublicMarqueeController::class, 'index']);
    Route::post('marquee/{item}/click', [PublicMarqueeController::class, 'click'])->middleware('throttle:30,1');
    // Events: what's on
    Route::get('events', [PublicEventController::class, 'index']);
    Route::get('events/front', [PublicEventController::class, 'front']);
    Route::get('events/pins', [PublicEventController::class, 'pins']);
    Route::get('events/{slug}', [PublicEventController::class, 'show']);
    Route::post('events/{event}/{what}', [PublicEventController::class, 'track'])->whereIn('what', ['view', 'click'])->middleware('throttle:60,1');

    // Landing popups
    Route::get('popups', [PublicPopupController::class, 'index']);
    Route::post('popups/{popup}/{event}', [PublicPopupController::class, 'track'])->whereIn('event', ['view', 'click', 'close'])->middleware('throttle:60,1');
    // Business websites hosted here (/site/{slug})
    Route::get('sites', [PublicSiteController::class, 'index']);
    Route::get('sites/{slug}', [PublicSiteController::class, 'show']);
    Route::post('sites/{slug}/view', [PublicSiteController::class, 'view'])->middleware('throttle:30,1');
    Route::post('sites/{slug}/tap', [PublicSiteController::class, 'tap'])->middleware('throttle:30,1,site-tap');
    Route::post('sites/{slug}/sections', [PublicSiteController::class, 'sections'])->middleware('throttle:30,1,site-sections');

    // Verified civic alerts (staff-written) and the kinds of incident readers can report
    Route::get('alert-types', [AlertController::class, 'types']);
    Route::get('alerts', [AlertController::class, 'index']);
    Route::get('alerts/pins', [AlertController::class, 'pins']);
    Route::get('alerts/summary', [AlertController::class, 'summary']);
    Route::get('alerts/nearby', [AlertController::class, 'nearby']);
    Route::get('alerts/{ref}', [AlertController::class, 'show']);
    Route::get('alerts/{ref}/reactions', [AlertReactionController::class, 'summary']);

    // Paid promotions (always labelled Sponsored) and counters for owners' stats
    Route::get('sitemap', [SitemapController::class, 'index']);
    Route::get('sitemap/news', [SitemapController::class, 'news']);

    Route::get('sponsored', [SponsoredController::class, 'index']);
    Route::post('sponsored/{placement}/click', [SponsoredController::class, 'click'])->middleware('throttle:views');
    Route::post('places/{slug}/view', [SponsoredController::class, 'view'])->middleware('throttle:views');
    Route::post('places/{slug}/contact', [SponsoredController::class, 'contact'])->middleware('throttle:views');
});

// ---- Partner API (docs/api/partner-api.md): other platforms, with a key, from allowed IPs only ----
Route::prefix('partner')->middleware('throttle:partner')->group(function () {
    Route::get('openapi.json', [PartnerApiController::class, 'openapi']);
    Route::get('me', [PartnerApiController::class, 'me'])->middleware('partner.api');
    Route::middleware('partner.api:news:read')->group(function () {
        Route::get('news', [PartnerApiController::class, 'news']);
        Route::get('news/{article}', [PartnerApiController::class, 'newsShow']);
        Route::get('categories', [PartnerApiController::class, 'categories']);
        Route::get('areas', [PartnerApiController::class, 'areas']);
    });
    Route::middleware('partner.api:alerts:read')->group(function () {
        Route::get('alerts', [PartnerApiController::class, 'alerts']);
        Route::get('alerts/{ref}', [PartnerApiController::class, 'alertShow']);
    });
    Route::middleware('partner.api:places:read')->group(function () {
        Route::get('places', [PartnerApiController::class, 'places']);
        Route::get('places/{place}', [PartnerApiController::class, 'placeShow']);
    });
    Route::middleware('partner.api:news:write')->group(function () {
        Route::post('submissions', [PartnerApiController::class, 'submit'])->middleware('throttle:partner-write');
        Route::get('submissions', [PartnerApiController::class, 'submissions']);
        Route::get('submissions/{submission}', [PartnerApiController::class, 'submissionShow']);
    });
});

// The mobile app's push token, signed in or not (a sign-in token, when sent, links it to the reader)
Route::post('devices', [PushDeviceController::class, 'store'])->middleware('throttle:20,1,push-device');
Route::delete('devices/{token}', [PushDeviceController::class, 'destroy'])->middleware('throttle:20,1,push-device');

Route::prefix('auth')->middleware('throttle:auth')->group(function () {
    Route::post('register', [AuthController::class, 'register'])->middleware('captcha');
    Route::post('login', [AuthController::class, 'login']);
    Route::post('password/forgot', [AuthController::class, 'forgotPassword'])->middleware('captcha');
    Route::post('password/reset', [AuthController::class, 'resetPassword']);

    // Sign in with Google, Facebook or Apple (see SocialAuthController for the three steps)
    Route::get('social/providers', [SocialAuthController::class, 'providers']);
    Route::get('social/{provider}/redirect', [SocialAuthController::class, 'redirect'])->whereIn('provider', SocialAccount::PROVIDERS);
    Route::match(['get', 'post'], 'social/{provider}/callback', [SocialAuthController::class, 'callback'])->whereIn('provider', SocialAccount::PROVIDERS);
    Route::post('social/exchange', [SocialAuthController::class, 'exchange']);

    Route::middleware(['auth:sanctum', 'abilities:'.AuthService::ABILITY_VERIFY])->group(function () {
        Route::post('verification/send', [AuthController::class, 'sendVerification']);
        Route::post('verification/verify', [AuthController::class, 'verify']);
    });

    Route::post('two-factor/challenge', [AuthController::class, 'twoFactorChallenge'])
        ->middleware(['auth:sanctum', 'abilities:'.AuthService::ABILITY_TWO_FACTOR]);
});

Route::middleware(['auth:sanctum', 'abilities:*'])->group(function () {
    Route::get('auth/me', [AuthController::class, 'me']);
    Route::post('auth/logout', [AuthController::class, 'logout']);

    Route::prefix('account')->group(function () {
        Route::put('profile', [AccountController::class, 'updateProfile']);
        Route::put('password', [AccountController::class, 'updatePassword']);
        Route::put('language', [AccountController::class, 'updateLanguage']);
        Route::post('two-factor', [AccountController::class, 'twoFactorBegin']);
        Route::post('two-factor/confirm', [AccountController::class, 'twoFactorConfirm']);
        Route::delete('two-factor', [AccountController::class, 'twoFactorDisable']);
        Route::post('two-factor/recovery-codes', [AccountController::class, 'recoveryCodes']);
        Route::get('sessions', [AccountController::class, 'sessions']);
        Route::get('export', [AccountController::class, 'export'])->middleware('throttle:5,60,account-export');
        Route::delete('/', [AccountController::class, 'close'])->middleware('throttle:5,1,account-close');
        Route::delete('sessions/others', [AccountController::class, 'revokeOtherSessions']);
        Route::delete('sessions/{id}', [AccountController::class, 'revokeSession'])->whereNumber('id');
    });

    // Readers and owners: reviews, claims, suggestions and the owner's own listings.
    Route::prefix('me')->middleware(['throttle:60,1', 'scan.uploads'])->group(function () {
        Route::get('places/{slug}', [PlaceAccountController::class, 'status']);
        Route::post('places/{slug}/reviews', [PlaceAccountController::class, 'writeReview'])->middleware('throttle:10,1,write-review');
        Route::post('places/{slug}/claims', [PlaceAccountController::class, 'claim'])->middleware('throttle:5,1,claim-place');
        Route::get('places/{slug}/photos', [PlacePhotoController::class, 'index']);
        Route::post('places/{slug}/photos', [PlacePhotoController::class, 'store'])->middleware('throttle:20,1,place-photo');
        Route::post('places', [PlaceAccountController::class, 'suggest'])->middleware(['throttle:5,1,suggest-place', 'captcha']);
        Route::get('reviews', [PlaceAccountController::class, 'myReviews']);
        Route::delete('reviews/{review}', [PlaceAccountController::class, 'deleteReview']);
        Route::post('reviews/{review}/helpful', [PlaceAccountController::class, 'helpful']);
        Route::post('reviews/{review}/report', [PlaceAccountController::class, 'report']);
        Route::put('reviews/{review}/reply', [PlaceAccountController::class, 'reply']);
        Route::delete('reviews/{review}/reply', [PlaceAccountController::class, 'deleteReply']);
        Route::get('businesses', [PlaceAccountController::class, 'myBusinesses']);
        Route::get('businesses/{business}', [PlaceAccountController::class, 'myBusiness']);
        Route::put('businesses/{business}', [PlaceAccountController::class, 'updateMyBusiness']);
        Route::get('businesses/{business}/reviews', [PlaceAccountController::class, 'businessReviews']);
        Route::post('businesses/{business}/photos', [PlaceAccountController::class, 'addPhoto'])->middleware('throttle:30,1,owner-photos');
        Route::put('businesses/{business}/photos/order', [PlaceAccountController::class, 'reorderPhotos']);
        Route::delete('businesses/{business}/photos/{media}', [PlaceAccountController::class, 'removePhoto']);

        // Owners: events they send in for a check
        Route::get('businesses/{business}/events', [OwnerEventController::class, 'index']);
        Route::post('businesses/{business}/events', [OwnerEventController::class, 'store'])->middleware('throttle:20,1,owner-events');
        Route::get('businesses/{business}/events/{event}', [OwnerEventController::class, 'show']);
        Route::post('businesses/{business}/events/{event}', [OwnerEventController::class, 'update'])->middleware('throttle:20,1,owner-events');
        Route::delete('businesses/{business}/events/{event}', [OwnerEventController::class, 'destroy']);

        // Owners: plan, promotion bookings, invoices with slip upload, page stats
        Route::get('businesses/{business}/plan', [BusinessSalesController::class, 'plan']);
        Route::post('businesses/{business}/plan', [BusinessSalesController::class, 'orderPlan'])->middleware('throttle:10,1,order-plan');
        Route::post('businesses/{business}/plan/{subscription}/cancel', [BusinessSalesController::class, 'cancelPlan']);
        Route::post('businesses/{business}/plan/{subscription}/resume', [BusinessSalesController::class, 'resumePlan']);
        Route::get('businesses/{business}/promotions', [BusinessSalesController::class, 'promotions']);
        Route::post('businesses/{business}/promotions/quote', [BusinessSalesController::class, 'quote']);
        Route::post('businesses/{business}/promotions', [BusinessSalesController::class, 'book'])->middleware('throttle:10,1,book-promotion');
        Route::post('businesses/{business}/promotions/{placement}/cancel', [BusinessSalesController::class, 'cancelBooking']);
        Route::get('businesses/{business}/invoices', [BusinessSalesController::class, 'invoices']);
        Route::get('businesses/{business}/invoices/{number}', [BusinessSalesController::class, 'invoice']);
        Route::get('businesses/{business}/invoices/{number}/pdf', [BusinessSalesController::class, 'invoicePdf']);
        Route::post('businesses/{business}/invoices/{number}/payments', [BusinessSalesController::class, 'pay'])->middleware('throttle:10,1,upload-slip');
        Route::post('businesses/{business}/invoices/{number}/checkout', [BusinessSalesController::class, 'checkout'])->middleware('throttle:10,1,pay-online');
        Route::get('businesses/{business}/receipts/{payment}/pdf', [BusinessSalesController::class, 'receiptPdf']);
        Route::get('businesses/{business}/stats', [BusinessSalesController::class, 'stats']);
        Route::get('businesses/{business}/site', [BusinessSiteController::class, 'show']);
        Route::put('businesses/{business}/site', [BusinessSiteController::class, 'update'])->middleware('throttle:60,1,owner-site');
        Route::post('businesses/{business}/site/submit', [BusinessSiteController::class, 'submit'])->middleware('throttle:10,1,owner-site-submit');
        Route::post('businesses/{business}/site/withdraw', [BusinessSiteController::class, 'withdraw']);
        Route::get('businesses/{business}/site/preview', [BusinessSiteController::class, 'preview']);
        Route::post('businesses/{business}/site/layout-request', [BusinessSiteController::class, 'requestLayout'])->middleware('throttle:5,60,owner-layout-request');

        // Civic reports the reader sent
        Route::get('reports', [ReportAccountController::class, 'index']);
        Route::post('reports', [ReportAccountController::class, 'store'])->middleware(['throttle:5,1,submit-report', 'captcha']);
        Route::get('reports/{ref}', [ReportAccountController::class, 'show']);
        Route::post('reports/{ref}/updates', [ReportAccountController::class, 'update'])->middleware('throttle:20,1,report-reply');
        Route::post('reports/{ref}/withdraw', [ReportAccountController::class, 'withdraw']);
        // reacting to someone else's public alert
        Route::get('alerts/{ref}/reactions', [AlertReactionController::class, 'mine']);
        Route::put('alerts/{ref}/reactions/status', [AlertReactionController::class, 'status'])->middleware('throttle:20,1,alert-react');
        Route::post('alerts/{ref}/reactions/agree', [AlertReactionController::class, 'agree'])->middleware('throttle:20,1,alert-react');
    });

    Route::prefix('admin')->middleware(['admin.ip', 'permission:admin.access', 'password.changed', 'two-factor.enforced'])->group(function () {
        Route::middleware('permission:users.view')->group(function () {
            Route::get('users', [UserController::class, 'index']);
            Route::get('users/{user}', [UserController::class, 'show'])->withTrashed();
        });
        Route::post('users', [UserController::class, 'store'])->middleware('permission:users.create');
        Route::post('users/bulk', [UserController::class, 'bulk'])->middleware('permission:users.update|users.delete');
        Route::middleware('permission:users.update')->group(function () {
            Route::put('users/{user}', [UserController::class, 'update']);
            Route::post('users/{user}/sign-out-everywhere', [UserController::class, 'signOutEverywhere']);
            Route::delete('users/{user}/two-factor', [UserController::class, 'resetTwoFactor']);
            Route::put('users/{user}/two-factor-requirement', [UserController::class, 'twoFactorRequirement']);
        });
        Route::middleware('permission:users.delete')->group(function () {
            Route::delete('users/{user}', [UserController::class, 'destroy']);
            Route::post('users/{user}/restore', [UserController::class, 'restore'])->withTrashed();
        });

        Route::middleware('permission:roles.manage')->group(function () {
            Route::get('permissions', [RoleController::class, 'permissions']);
            Route::get('roles', [RoleController::class, 'index']);
            Route::post('roles', [RoleController::class, 'store']);
            Route::put('roles/order', [RoleController::class, 'reorder']);
            Route::get('roles/{role:name}', [RoleController::class, 'show']);
            Route::put('roles/{role:name}', [RoleController::class, 'update']);
            Route::delete('roles/{role:name}', [RoleController::class, 'destroy']);
        });

        Route::middleware('permission:settings.manage')->group(function () {
            Route::get('payment-gateways', [AdminPaymentGatewayController::class, 'index']);
            Route::put('payment-gateways/{gateway}', [AdminPaymentGatewayController::class, 'update'])->middleware('throttle:10,1');
            Route::post('payment-gateways/{gateway}/test', [AdminPaymentGatewayController::class, 'test'])->middleware('throttle:6,1');
            Route::get('alert-channels', [SettingController::class, 'alertChannels']);
            Route::post('alert-channels/test', [SettingController::class, 'testAlert'])->middleware('throttle:5,1');
            Route::get('settings/{group}', [SettingController::class, 'show']);
            Route::put('settings/{group}', [SettingController::class, 'update']);
        });

        /*
        | Newsroom: news.write (own drafts), news.edit_any, news.verify, news.publish, news.delete, news.categories.
        | Each workflow step is checked again in ArticleService, so the rules can't be skipped from the API.
        */
        Route::prefix('news')->group(function () {
            Route::middleware('permission:news.write|news.edit_any|news.verify|news.publish')->group(function () {
                Route::get('summary', [ArticleController::class, 'summary']);
                Route::get('articles', [ArticleController::class, 'index']);
                Route::get('articles/{article}', [ArticleController::class, 'show'])->withTrashed();
                Route::get('articles/{article}/revisions', [ArticleController::class, 'revisions']);
                Route::post('articles/{article}/workflow', [ArticleController::class, 'workflow']);
                Route::get('categories', [CategoryController::class, 'index']);
                Route::get('areas', [CategoryController::class, 'areas']);
                Route::get('businesses', [ArticleController::class, 'businesses']);
            });
            Route::middleware('permission:news.write|news.edit_any')->group(function () {
                Route::post('articles', [ArticleController::class, 'store']);
                Route::put('articles/{article}', [ArticleController::class, 'update']);
                Route::delete('articles/{article}', [ArticleController::class, 'destroy']);
                Route::post('media', [ArticleController::class, 'upload'])->middleware('throttle:60,1');
            });
            Route::post('articles/bulk', [ArticleController::class, 'bulk'])->middleware('permission:news.publish|news.delete');
            Route::middleware('permission:news.categories')->group(function () {
                Route::post('categories', [CategoryController::class, 'store']);
                Route::put('categories/order', [CategoryController::class, 'reorder']);
                Route::get('categories/{category}', [CategoryController::class, 'show']);
                Route::put('categories/{category}', [CategoryController::class, 'update']);
                Route::delete('categories/{category}', [CategoryController::class, 'destroy']);
            });
        });

        /*
        | Billing: billing.view reads, billing.manage prepares (customers, drafts, recording payments, expenses),
        | billing.approve makes things official that can't be undone (confirm payments, void, credit notes),
        | billing.reports prints reports and statements.
        */
        Route::prefix('billing')->group(function () {
            Route::middleware('permission:billing.view')->group(function () {
                Route::get('summary', [InvoiceController::class, 'summary']);
                Route::get('config', [InvoiceController::class, 'config']);
                Route::get('customers', [CustomerController::class, 'index']);
                Route::get('customers/options', [CustomerController::class, 'options']);
                Route::get('customers/{customer}', [CustomerController::class, 'show'])->withTrashed();
                Route::get('invoices', [InvoiceController::class, 'index']);
                Route::get('invoices/{invoice}', [InvoiceController::class, 'show']);
                Route::get('invoices/{invoice}/pdf', [InvoiceController::class, 'pdf']);
                Route::get('payments', [PaymentController::class, 'index']);
                Route::get('payments/{payment}', [PaymentController::class, 'show']);
                Route::get('payments/{payment}/receipt', [PaymentController::class, 'receipt']);
                Route::get('payments/{payment}/slip', [PaymentController::class, 'slip']);
                Route::get('online-payments', [OnlinePaymentController::class, 'index']);
                Route::get('online-payments/{checkout}', [OnlinePaymentController::class, 'show']);
                Route::get('credit-notes', [CreditNoteController::class, 'index']);
                Route::get('credit-notes/{creditNote}', [CreditNoteController::class, 'show']);
                Route::get('credit-notes/{creditNote}/pdf', [CreditNoteController::class, 'pdf']);
                Route::get('expenses', [ExpenseController::class, 'index']);
                Route::get('expenses/{expense}', [ExpenseController::class, 'show'])->withTrashed();
                Route::get('expenses/{expense}/attachment', [ExpenseController::class, 'attachment'])->withTrashed();
            });

            Route::middleware('permission:billing.manage')->group(function () {
                Route::post('customers', [CustomerController::class, 'store']);
                Route::put('customers/{customer}', [CustomerController::class, 'update']);
                Route::delete('customers/{customer}', [CustomerController::class, 'destroy']);
                Route::post('customers/{customer}/restore', [CustomerController::class, 'restore'])->withTrashed();
                Route::post('invoices', [InvoiceController::class, 'store']);
                Route::post('invoices/bulk', [InvoiceController::class, 'bulk']);
                Route::put('invoices/{invoice}', [InvoiceController::class, 'update']);
                Route::delete('invoices/{invoice}', [InvoiceController::class, 'destroy']);
                Route::post('invoices/{invoice}/issue', [InvoiceController::class, 'issue']);
                Route::post('invoices/{invoice}/duplicate', [InvoiceController::class, 'duplicate']);
                Route::post('invoices/{invoice}/payments', [InvoiceController::class, 'recordPayment']);
                Route::post('expenses', [ExpenseController::class, 'store']);
                Route::post('expenses/{expense}', [ExpenseController::class, 'update']); // multipart, so POST
                Route::delete('expenses/{expense}', [ExpenseController::class, 'destroy']);
                Route::post('expenses/{expense}/restore', [ExpenseController::class, 'restore'])->withTrashed();
                Route::post('online-payments/bulk', [OnlinePaymentController::class, 'bulk'])->middleware('throttle:6,1');
                Route::post('online-payments/{checkout}/recheck', [OnlinePaymentController::class, 'recheck'])->middleware('throttle:20,1');
            });

            Route::middleware('permission:billing.approve')->group(function () {
                Route::post('invoices/{invoice}/void', [InvoiceController::class, 'void']);
                Route::post('invoices/{invoice}/credit-notes', [InvoiceController::class, 'issueCreditNote']);
                Route::post('payments/bulk', [PaymentController::class, 'bulk']);
                Route::post('payments/{payment}/confirm', [PaymentController::class, 'confirm']);
                Route::post('payments/{payment}/reject', [PaymentController::class, 'reject']);
                Route::post('online-payments/{checkout}/resolve', [OnlinePaymentController::class, 'resolve']);
            });

            Route::post('invoices/{invoice}/email', [InvoiceController::class, 'email'])->middleware(['permission:billing.manage', 'throttle:20,1']);

            // Plans and promotion slots for sale (billing.plans); subscriptions; promotion bookings (placements.manage)
            Route::get('sales-summary', [PlanController::class, 'summary'])->middleware('permission:billing.view|billing.plans|placements.manage');
            Route::middleware('permission:billing.view|billing.plans')->group(function () {
                Route::get('plans', [PlanController::class, 'plans']);
                Route::get('plans/{plan}', [PlanController::class, 'showPlan']);
                Route::get('slots', [PlanController::class, 'slots']);
                Route::get('slots/{slot}', [PlanController::class, 'showSlot']);
                Route::get('subscriptions', [SalesController::class, 'subscriptions']);
                Route::get('subscriptions/{subscription}', [SalesController::class, 'subscription']);
            });
            Route::middleware('permission:billing.plans')->group(function () {
                Route::post('plans', [PlanController::class, 'storePlan']);
                Route::put('plans/order', [PlanController::class, 'reorderPlans']);
                Route::put('plans/{plan}', [PlanController::class, 'updatePlan']);
                Route::delete('plans/{plan}', [PlanController::class, 'destroyPlan']);
                Route::post('slots', [PlanController::class, 'storeSlot']);
                Route::put('slots/order', [PlanController::class, 'reorderSlots']);
                Route::put('slots/{slot}', [PlanController::class, 'updateSlot']);
                Route::delete('slots/{slot}', [PlanController::class, 'destroySlot']);
                Route::post('subscriptions/{subscription}/cancel', [SalesController::class, 'cancelSubscription']);
            });
            Route::middleware('permission:billing.view|placements.manage')->group(function () {
                Route::get('placements', [SalesController::class, 'placements']);
                Route::get('placements/{placement}', [SalesController::class, 'placement']);
            });
            Route::middleware('permission:placements.manage')->group(function () {
                Route::post('placements/bulk', [SalesController::class, 'bulk']);
                Route::put('placements/order', [SalesController::class, 'reorder']);
                Route::put('placements/{placement}', [SalesController::class, 'updatePlacement']);
                Route::post('placements/{placement}/decide', [SalesController::class, 'decide']);
            });

            Route::middleware('permission:billing.reports')->group(function () {
                Route::get('reports/{type}', [ReportController::class, 'show']);
                Route::get('customers/{customer}/statement', [CustomerController::class, 'statement'])->withTrashed();
            });
        });

        // Home page banner slider
        // Partners: other platforms on the partner API (keys, allowed IPs, webhooks, stories they sent)
        Route::middleware('permission:partners.manage')->group(function () {
            Route::get('partners/summary', [AdminPartnerController::class, 'summary']);
            Route::get('partner-submissions', [AdminPartnerController::class, 'submissions']);
            Route::get('partners', [AdminPartnerController::class, 'index']);
            Route::post('partners', [AdminPartnerController::class, 'store']);
            Route::get('partners/{partner}', [AdminPartnerController::class, 'show']);
            Route::put('partners/{partner}', [AdminPartnerController::class, 'update']);
            Route::delete('partners/{partner}', [AdminPartnerController::class, 'destroy']);
            Route::post('partners/{partner}/status', [AdminPartnerController::class, 'status']);
            Route::get('partners/{partner}/keys', [AdminPartnerController::class, 'keys']);
            Route::post('partners/{partner}/keys', [AdminPartnerController::class, 'storeKey'])->middleware('throttle:20,1');
            Route::post('partners/{partner}/keys/{key}/revoke', [AdminPartnerController::class, 'revokeKey']);
            Route::get('partners/{partner}/webhooks', [AdminPartnerController::class, 'webhooks']);
            Route::post('partners/{partner}/webhooks', [AdminPartnerController::class, 'storeWebhook']);
            Route::put('partners/{partner}/webhooks/{webhook}', [AdminPartnerController::class, 'updateWebhook']);
            Route::delete('partners/{partner}/webhooks/{webhook}', [AdminPartnerController::class, 'destroyWebhook']);
            Route::post('partners/{partner}/webhooks/{webhook}/secret', [AdminPartnerController::class, 'rotateSecret']);
            Route::post('partners/{partner}/webhooks/{webhook}/test', [AdminPartnerController::class, 'testWebhook'])->middleware('throttle:10,1');
            Route::get('partners/{partner}/deliveries', [AdminPartnerController::class, 'deliveries']);
            Route::post('partners/{partner}/deliveries/{delivery}/retry', [AdminPartnerController::class, 'retryDelivery'])->middleware('throttle:20,1');
            Route::post('partners/{partner}/feed', [AdminPartnerController::class, 'fetchFeed'])->middleware('throttle:10,1');
            Route::get('partners/{partner}/requests', [AdminPartnerController::class, 'requests']);
        });

        Route::middleware('permission:banners.manage')->group(function () {
            Route::get('banners', [AdminBannerController::class, 'index']);
            Route::post('banners', [AdminBannerController::class, 'store'])->middleware('throttle:30,1');
            Route::put('banners/order', [AdminBannerController::class, 'reorder']);
            Route::post('banners/bulk', [AdminBannerController::class, 'bulk']);
            Route::get('banners/{banner}', [AdminBannerController::class, 'show']);
            Route::post('banners/{banner}', [AdminBannerController::class, 'update'])->middleware('throttle:30,1');
            Route::delete('banners/{banner}', [AdminBannerController::class, 'destroy']);
            Route::get('marquee', [AdminMarqueeController::class, 'index']);
            Route::post('marquee', [AdminMarqueeController::class, 'store'])->middleware('throttle:30,1');
            Route::put('marquee/order', [AdminMarqueeController::class, 'reorder']);
            Route::get('marquee/visibility', [AdminMarqueeController::class, 'visibility']);
            Route::put('marquee/visibility', [AdminMarqueeController::class, 'setVisibility']);
            Route::post('marquee/bulk', [AdminMarqueeController::class, 'bulk']);
            Route::get('marquee/{item}', [AdminMarqueeController::class, 'show']);
            Route::put('marquee/{item}', [AdminMarqueeController::class, 'update']);
            Route::delete('marquee/{item}', [AdminMarqueeController::class, 'destroy']);
            Route::get('popups', [AdminPopupController::class, 'index']);
            Route::post('popups', [AdminPopupController::class, 'store'])->middleware('throttle:30,1');
            Route::post('popups/bulk', [AdminPopupController::class, 'bulk']);
            Route::get('popups/{popup}', [AdminPopupController::class, 'show']);
            Route::post('popups/{popup}', [AdminPopupController::class, 'update'])->middleware('throttle:30,1');
            Route::post('popups/{popup}/copy', [AdminPopupController::class, 'copy']);
            Route::delete('popups/{popup}', [AdminPopupController::class, 'destroy']);
        });

        // Events: events.manage writes, checks and publishes them
        Route::middleware('permission:events.manage')->group(function () {
            Route::get('events', [AdminEventController::class, 'index']);
            Route::post('events', [AdminEventController::class, 'store'])->middleware('throttle:30,1');
            Route::post('events/bulk', [AdminEventController::class, 'bulk']);
            Route::post('events/media', [AdminEventController::class, 'upload'])->middleware('throttle:60,1');
            Route::get('events/{event}', [AdminEventController::class, 'show']);
            Route::post('events/{event}', [AdminEventController::class, 'update'])->middleware('throttle:30,1');
            Route::post('events/{event}/review', [AdminEventController::class, 'review']);
            Route::delete('events/{event}', [AdminEventController::class, 'destroy']);
        });

        /*
        | Places directory: directory.manage edits places and sectors, directory.claims approves new places
        | and ownership claims, reviews.moderate checks receipts, flagged and reported reviews.
        */
        Route::prefix('directory')->group(function () {
            // Business websites and their templates
            Route::middleware('permission:sites.manage')->group(function () {
                Route::get('sites', [AdminSiteController::class, 'index']);
                Route::post('sites', [AdminSiteController::class, 'store']);
                Route::post('sites/bulk', [AdminSiteController::class, 'bulk']);
                Route::get('sites/{site}', [AdminSiteController::class, 'show']);
                Route::get('sites/{site}/stats', [AdminSiteController::class, 'stats']);
                Route::put('sites/{site}', [AdminSiteController::class, 'update']);
                Route::delete('sites/{site}', [AdminSiteController::class, 'destroy']);
                Route::post('sites/{site}/approve', [AdminSiteController::class, 'approve']);
                Route::post('sites/{site}/reject', [AdminSiteController::class, 'reject']);
                Route::post('sites/{site}/suspend', [AdminSiteController::class, 'suspend']);
                Route::post('sites/{site}/restore', [AdminSiteController::class, 'restore']);
                Route::get('site-requests', [SiteLayoutRequestController::class, 'index']);
                Route::post('site-requests/bulk', [SiteLayoutRequestController::class, 'bulk']);
                Route::get('site-requests/{layoutRequest}', [SiteLayoutRequestController::class, 'show']);
                Route::post('site-requests/{layoutRequest}/quote', [SiteLayoutRequestController::class, 'quote'])->middleware('throttle:20,1');
                Route::post('site-requests/{layoutRequest}/done', [SiteLayoutRequestController::class, 'done']);
                Route::post('site-requests/{layoutRequest}/decline', [SiteLayoutRequestController::class, 'decline']);
                Route::get('site-templates', [SiteTemplateController::class, 'index']);
                Route::post('site-templates', [SiteTemplateController::class, 'store']);
                Route::put('site-templates/order', [SiteTemplateController::class, 'reorder']);
                Route::get('site-templates/{template}', [SiteTemplateController::class, 'show']);
                Route::put('site-templates/{template}', [SiteTemplateController::class, 'update']);
                Route::delete('site-templates/{template}', [SiteTemplateController::class, 'destroy']);
            });

            Route::middleware('permission:directory.manage|directory.claims|reviews.moderate|directory.photos')->group(function () {
                Route::get('summary', [BusinessController::class, 'summary']);
                Route::get('sectors', [SectorController::class, 'index']);
                Route::get('areas', [BusinessController::class, 'areas']);
                Route::get('businesses', [BusinessController::class, 'index']);
                Route::get('businesses/{business}', [BusinessController::class, 'show'])->withTrashed();
            });
            Route::middleware('permission:directory.manage')->group(function () {
                Route::get('geocode', [BusinessController::class, 'geocode'])->middleware('throttle:30,1');
                Route::post('businesses', [BusinessController::class, 'store']);
                Route::post('businesses/bulk', [BusinessController::class, 'bulk']);
                Route::put('businesses/{business}', [BusinessController::class, 'update']);
                Route::delete('businesses/{business}', [BusinessController::class, 'destroy']);
                Route::post('businesses/{business}/restore', [BusinessController::class, 'restore'])->withTrashed();
                Route::post('businesses/{business}/status', [BusinessController::class, 'status']);
                Route::post('businesses/{business}/website', [BusinessController::class, 'website']);
                Route::post('businesses/{business}/photos', [BusinessController::class, 'addPhoto'])->middleware('throttle:60,1');
                Route::put('businesses/{business}/photos/order', [BusinessController::class, 'reorderPhotos']);
                Route::delete('businesses/{business}/photos/{media}', [BusinessController::class, 'removePhoto']);
                Route::delete('businesses/{business}/members/{user}', [BusinessController::class, 'removeMember']);
                Route::get('google/search', [GoogleController::class, 'search'])->middleware('throttle:30,1');
                Route::get('businesses/{business}/google', [GoogleController::class, 'show']);
                Route::put('businesses/{business}/google', [GoogleController::class, 'update']);
                Route::post('sectors', [SectorController::class, 'store']);
                Route::put('sectors/order', [SectorController::class, 'reorder']);
                Route::get('sectors/{sector}', [SectorController::class, 'show']);
                Route::put('sectors/{sector}', [SectorController::class, 'update']);
                Route::delete('sectors/{sector}', [SectorController::class, 'destroy']);
            });
            Route::middleware('permission:directory.claims')->group(function () {
                Route::get('claims', [ClaimController::class, 'index']);
                Route::get('claims/{claim}', [ClaimController::class, 'show']);
                Route::post('claims/{claim}/decide', [ClaimController::class, 'decide']);
                Route::get('claims/{claim}/document', [ClaimController::class, 'document']);
            });
            Route::middleware('permission:directory.photos')->group(function () {
                Route::get('photos', [PhotoModerationController::class, 'index']);
                Route::post('photos/bulk', [PhotoModerationController::class, 'bulk']);
                Route::post('photos/{submission}/decide', [PhotoModerationController::class, 'decide']);
            });
            Route::middleware('permission:reviews.moderate')->group(function () {
                Route::get('reviews', [ReviewModerationController::class, 'index']);
                Route::post('reviews/bulk', [ReviewModerationController::class, 'bulk']);
                Route::get('reviews/{review}', [ReviewModerationController::class, 'show'])->withTrashed();
                Route::post('reviews/{review}/moderate', [ReviewModerationController::class, 'moderate']);
                Route::get('reviews/{review}/receipt', [ReviewModerationController::class, 'receipt'])->withTrashed();
            });
        });

        /*
        | Civic reports: incidents.view reads the queue, incidents.verify decides and publishes alerts,
        | incidents.export prepares evidence packs for the police, incidents.types edits the report form's types.
        | Opening an original file or downloading a pack is written to the audit log.
        */
        Route::prefix('incidents')->group(function () {
            Route::middleware('permission:incidents.view|incidents.verify|incidents.export')->group(function () {
                Route::get('summary', [IncidentController::class, 'summary']);
                Route::get('verifiers', [IncidentController::class, 'verifiers']);
                Route::get('/', [IncidentController::class, 'index']);
                Route::get('{incident}', [IncidentController::class, 'show']);
                Route::get('{incident}/evidence/{evidence}', [IncidentController::class, 'download']);
                Route::get('{incident}/evidence/{evidence}/check', [IncidentController::class, 'check']);
            });
            Route::middleware('permission:incidents.verify')->group(function () {
                Route::post('bulk', [IncidentController::class, 'bulk']);
                Route::post('{incident}/action', [IncidentController::class, 'action']);
                Route::put('{incident}/alert', [IncidentController::class, 'alert']);
                Route::post('{incident}/notes', [IncidentController::class, 'note']);
                Route::post('{incident}/evidence', [IncidentController::class, 'addEvidence'])->middleware('throttle:30,1');
                Route::post('{incident}/photos', [IncidentController::class, 'addPhoto'])->middleware('throttle:60,1');
                Route::put('{incident}/photos/order', [IncidentController::class, 'reorderPhotos']);
                Route::delete('{incident}/photos/{media}', [IncidentController::class, 'removePhoto']);
            });
            Route::middleware('permission:incidents.export')->group(function () {
                Route::post('{incident}/handovers', [HandoverController::class, 'store'])->middleware('throttle:10,1');
                Route::get('{incident}/handovers/{handover}/download', [HandoverController::class, 'download']);
            });
        });
        Route::prefix('incident-types')->group(function () {
            Route::get('/', [IncidentTypeController::class, 'index'])->middleware('permission:incidents.view|incidents.verify|incidents.types');
            Route::middleware('permission:incidents.types')->group(function () {
                Route::post('/', [IncidentTypeController::class, 'store']);
                Route::put('order', [IncidentTypeController::class, 'reorder']);
                Route::get('{type}', [IncidentTypeController::class, 'show']);
                Route::put('{type}', [IncidentTypeController::class, 'update']);
                Route::delete('{type}', [IncidentTypeController::class, 'destroy']);
            });
        });

        Route::get('audit-logs', [LogController::class, 'audit'])->middleware('permission:audit.view');
        Route::get('audit-logs/export', [LogController::class, 'auditExport'])->middleware('permission:audit.view');
        Route::get('login-history', [LogController::class, 'logins'])->middleware('permission:logs.view');
        Route::get('login-history/export', [LogController::class, 'loginExport'])->middleware('permission:logs.view');
        Route::post('login-history/review', [LogController::class, 'reviewLogins'])->middleware('permission:logs.view');
    });
});
