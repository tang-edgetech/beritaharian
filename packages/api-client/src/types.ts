import type { SectorRef } from "./directory";
/* Shapes returned by the Laravel API. Keep in sync with app/Http/Resources and controllers. */

/** Languages readers can choose: English (source), Bahasa Melayu, Simplified Chinese. */
export type Locale = "en" | "ms" | "zh";

/** Languages staff translate content into. English is the source and is saved separately. */
export type TranslatedLocale = Exclude<Locale, "en">;

export interface ApiErrorBody {
  message: string;
  code: string;
  errors?: Record<string, string[]>;
}

export interface MessageResponse {
  message: string;
}

/** "closed": the reader closed their own account (their details are wiped and the account is soft-deleted). */
export type UserStatus = "active" | "suspended" | "banned" | "closed";

export interface RoleSummary {
  name: string;
  label: string;
}

export interface UserProfile {
  display_name: string | null;
  avatar_path: string | null;
  user_type: "local" | "tourist" | null;
  preferred_locale: string | null;
  bio: string | null;
}

export interface User {
  id: string;
  name: string;
  /** Staff can sign in with it instead of an email or phone, e.g. "super-admin". */
  username?: string | null;
  email: string | null;
  phone: string | null;
  status: UserStatus;
  is_verified: boolean;
  email_verified_at: string | null;
  phone_verified_at: string | null;
  two_factor_enabled: boolean;
  /** mandatory for staff roles unless an admin turned it off for this person */
  two_factor_required?: boolean;
  two_factor_exempt?: boolean;
  /** still on a password an admin set; must choose their own at the next sign-in */
  password_change_required?: boolean;
  roles?: RoleSummary[];
  permissions?: string[];
  profile?: UserProfile;
  last_login_at: string | null;
  created_at: string;
  deleted_at: string | null;
}

export type AuthResult =
  | { status: "verification_required"; message: string; token: string; destination: string | null }
  | { status: "two_factor_required"; message: string; token: string }
  | { status: "authenticated"; message: string; token: string; two_factor_setup_required: boolean; password_change_required?: boolean; user: User };

export interface MeResponse {
  user: User;
  two_factor_setup_required: boolean;
  /** Signed in with a password that must be replaced first (e.g. the primary account's default). */
  password_change_required?: boolean;
}

/** Laravel resource-collection pagination */
export interface Paginated<T> {
  data: T[];
  links?: { first: string | null; last: string | null; prev: string | null; next: string | null };
  meta: { current_page: number; from: number | null; last_page: number; per_page: number; to: number | null; total: number };
}

/** Plain Laravel paginator (used by the log endpoints) */
export interface PlainPaginated<T> {
  data: T[];
  current_page: number;
  from: number | null;
  last_page: number;
  per_page: number;
  to: number | null;
  total: number;
}

export interface Role {
  name: string;
  label: string;
  description: string | null;
  is_system: boolean;
  is_locked: boolean;
  position: number;
  users_count: number | null;
  permissions: string[];
}

export interface PermissionGroup {
  group: string;
  label: string;
  permissions: { name: string; label: string }[];
}

export interface AuditEntry {
  id: number;
  area: string;
  event: string | null;
  description: string;
  by: { id: string | null; name: string };
  subject: { type: string; label: string } | null;
  old: Record<string, unknown> | null;
  new: Record<string, unknown> | null;
  created_at: string;
}

export type LoginReviewStatus = "noted" | "fixed" | "no_action";

export interface LoginEntry {
  id: number;
  identifier: string;
  user: { id: string; name: string } | null;
  succeeded: boolean;
  reason: string | null;
  ip: string | null;
  user_agent: string | null;
  /** set when staff looked at a failed sign-in */
  review: { status: LoginReviewStatus; label: string; note: string | null; by: string | null; at: string | null } | null;
  created_at: string;
}

export interface Session {
  id: number;
  device: string;
  is_current: boolean;
  last_used_at: string | null;
  created_at: string;
  expires_at: string | null;
}

export interface TwoFactorSetup {
  secret: string;
  qr_svg: string;
  otpauth_url: string;
}

export type SettingsGroup = "general" | "security" | "company" | "billing" | "directory" | "reports" | "payments" | "deploy" | "extra";
export type SettingsValues = Record<string, unknown>;

/** The "are you a person" check (Cloudflare Turnstile). Null in public settings when it is switched off. */
export interface CaptchaConfig {
  provider: "turnstile";
  site_key: string;
}

/**
 * GET settings/public: the public values of each settings group, plus the captcha set-up.
 * Forms protected by the captcha (sign-up, forgotten password, reports, new places) send the
 * passed token as `captcha_token`; a missing or failed one comes back as 422 CAPTCHA_FAILED.
 */
export type PublicSettings = { captcha?: CaptchaConfig | null } & Partial<Record<SettingsGroup, SettingsValues>>;

/** GET public/sitemap: every page readers can see, for the site's sitemap.xml. Links are built by the site. */
export interface SitemapData {
  articles: { slug: string; category: string | null; updated_at: string | null }[];
  places: { slug: string; sector: string | null; updated_at: string | null }[];
  alerts: { ref: string; updated_at: string | null }[];
  /** published events; older APIs leave it out */
  events?: { slug: string; updated_at: string | null }[];
  categories: string[];
  sectors: string[];
  areas: string[];
  tags: string[];
}

/** GET public/sitemap/news: stories from the last two days, for the Google News sitemap. */
export interface NewsSitemapItem {
  slug: string;
  category: string | null;
  title: string;
  published_at: string;
}

/** POST client-errors: a crash in the website, admin or app. Never include personal details. */
export interface ClientErrorInput {
  source: "web" | "admin" | "mobile";
  message: string;
  stack?: string | null;
  path?: string | null;
  digest?: string | null;
  release?: string | null;
}

/** DELETE account: closes the reader's own account for good. The sign-in token stops working afterwards. */
export interface CloseAccountInput {
  password: string;
}

/** GET account/export: a copy of everything held about the reader (downloaded as a JSON file). */
export interface AccountExport {
  exported_at: string;
  account: Record<string, unknown>;
  profile: Record<string, unknown> | null;
  reviews: Record<string, unknown>[];
  reports: Record<string, unknown>[];
  place_claims: Record<string, unknown>[];
  places_managed: string[];
  sign_ins: Record<string, unknown>[];
  devices: Record<string, unknown>[];
  notification_phones: Record<string, unknown>[];
}

/* ------------------------------------------------------------------ billing
   Money is always whole sen (RM 12.50 = 1250). */

export type InvoiceStatus = "draft" | "issued" | "partially_paid" | "paid" | "credited" | "void";
export type PaymentStatus = "pending" | "confirmed" | "rejected";
export type PaymentKind = "payment" | "refund";
export type PaymentMethod = "bank_transfer" | "duitnow" | "cash" | "cheque" | "card" | "ewallet" | "fpx" | "paypal" | "other";

export interface Address {
  line1: string | null;
  line2: string | null;
  postcode: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
}

export interface BillingCustomer {
  id: string;
  name: string;
  registration_no: string | null;
  tax_id: string | null;
  sst_no: string | null;
  contact_person: string | null;
  email: string | null;
  phone: string | null;
  address: Address;
  address_lines: string[];
  notes: string | null;
  invoices_count?: number;
  balance_sen?: number;
  created_at: string;
  deleted_at: string | null;
}

export interface CustomerOption {
  id: string;
  name: string;
  email: string | null;
  registration_no: string | null;
}

/** Party details frozen on an issued document. */
export interface DocumentParty {
  name: string;
  registration_no?: string | null;
  tax_id?: string | null;
  sst_no?: string | null;
  contact_person?: string | null;
  email?: string | null;
  phone?: string | null;
  website?: string | null;
  address?: string[];
  bank?: { name: string | null; account_name: string | null; account_no: string | null };
  tax_label?: string;
}

export interface InvoiceLine {
  id: number;
  description: string;
  quantity: number;
  unit: string | null;
  unit_price_sen: number;
  discount_sen: number;
  tax_rate: number;
  tax_sen: number;
  amount_sen: number;
}

export interface Payment {
  id: string;
  receipt_number: string | null;
  kind: PaymentKind;
  method: PaymentMethod;
  method_label: string;
  reference: string | null;
  amount_sen: number;
  paid_on: string;
  status: PaymentStatus;
  has_slip: boolean;
  notes: string | null;
  rejected_reason: string | null;
  invoice?: { id: string; number: string | null };
  customer?: { id: string; name: string };
  recorded_by?: string | null;
  confirmed_by?: string | null;
  confirmed_at: string | null;
  created_at: string;
}

export interface CreditNote {
  id: string;
  number: string;
  issue_date: string;
  reason: string;
  description: string;
  subtotal_sen: number;
  tax_rate: number;
  tax_sen: number;
  total_sen: number;
  invoice?: { id: string; number: string | null };
  customer?: { id: string; name: string };
  issued_by?: string | null;
  created_at: string;
}

export interface Invoice {
  id: string;
  number: string | null;
  status: InvoiceStatus;
  is_overdue: boolean;
  customer?: { id: string; name: string };
  issue_date: string | null;
  due_date: string | null;
  reference: string | null;
  currency: string;
  subtotal_sen: number;
  discount_sen: number;
  tax_sen: number;
  total_sen: number;
  paid_sen: number;
  refunded_sen: number;
  credited_sen: number;
  balance_sen: number;
  notes: string | null;
  terms: string | null;
  seller: DocumentParty | null;
  buyer: DocumentParty | null;
  lines?: InvoiceLine[];
  payments?: Payment[];
  credit_notes?: CreditNote[];
  issued_at: string | null;
  issued_by?: string | null;
  voided_at: string | null;
  void_reason: string | null;
  created_by?: string | null;
  created_at: string;
}

export interface Expense {
  id: string;
  number: string;
  spent_on: string;
  category: string;
  payee: string;
  description: string;
  reference: string | null;
  method: PaymentMethod;
  method_label: string;
  amount_sen: number;
  tax_sen: number;
  total_sen: number;
  has_attachment: boolean;
  attachment_name: string | null;
  notes: string | null;
  recorded_by?: string | null;
  created_at: string;
  deleted_at: string | null;
}

export interface BillingSummary {
  outstanding_sen: number;
  overdue_sen: number;
  overdue_count: number;
  drafts: number;
  received_this_month_sen: number;
  pending_payments: number;
  online_to_review: number;
}

export type CheckoutStatus = "open" | "paid" | "failed" | "cancelled" | "expired" | "review" | "resolved";

export type CheckoutResolution = "applied" | "refunded" | "other";

/** One "Pay online" attempt (Finance › Online Payments). */
export interface OnlineCheckout {
  id: string;
  status: CheckoutStatus;
  status_label: string;
  gateway: "billplz" | "paypal";
  gateway_label: string;
  method: string;
  method_label: string;
  option_code: string | null;
  amount_sen: number;
  /** what the gateway actually took, once paid */
  paid_sen: number | null;
  gateway_ref: string | null;
  gateway_txn: string | null;
  note: string | null;
  can_recheck: boolean;
  resolution: CheckoutResolution | null;
  resolution_label: string | null;
  resolved_by?: string | null;
  resolved_at: string | null;
  paid_at: string | null;
  checked_at: string | null;
  created_at: string;
  updated_at: string;
  invoice?: { id: string; number: string; status: InvoiceStatus; customer: { id: string; name: string } | null } | null;
  payer?: { name: string; email: string } | null;
  payment?: { id: string; receipt_number: string | null; status: PaymentStatus; invoice_number: string | null } | null;
}

export type ReportValueType = "text" | "date" | "money" | "number";

export interface ReportTable {
  title: string;
  columns: { key: string; label: string; type: ReportValueType }[];
  rows: Record<string, string | number | null>[];
  totals: Record<string, number> | null;
}

export interface FinanceReport {
  key: string;
  title: string;
  period: string;
  from: string;
  to: string;
  generated_at: string;
  note: string | null;
  summary: { label: string; value: number; type: ReportValueType }[];
  tables: ReportTable[];
  customer?: DocumentParty;
}

/* ------------------------------------------------------------------ news */

export type ArticleStatus = "draft" | "in_review" | "verified" | "scheduled" | "published" | "archived";
export type TruthLabel = "verified" | "developing" | "corrected";
export type ArticleAction =
  | "edit" | "submit" | "send_back" | "verify" | "publish" | "publish_breaking"
  | "reject" | "archive" | "feature" | "restore" | "delete";
export type SourceKind = "official" | "witness" | "document" | "media";
export type CategoryColor = "pandan" | "marigold" | "gula" | "satay" | "santan";

/** A rich-text document from the editor (Tiptap / ProseMirror JSON). */
export interface RichTextNode {
  type: string;
  text?: string;
  attrs?: Record<string, unknown>;
  marks?: { type: string; attrs?: Record<string, unknown> }[];
  content?: RichTextNode[];
}

export interface MediaItem {
  id: string;
  thumb: string | null;
  card: string | null;
  large: string | null;
  width: number | null;
  height: number | null;
  alt: string;
  caption: string | null;
  credit: string | null;
}

export interface CategoryRef {
  slug: string;
  name: string;
  color: CategoryColor;
}

export interface NewsCategory extends CategoryRef {
  description: string | null;
  is_active?: boolean;
  position?: number;
  articles_count?: number | null;
}

/**
 * Staff-written Bahasa Melayu and Chinese versions, as the admin endpoints return them.
 * null means not translated: readers get the English.
 */
export type AdminTranslations<K extends string> = Record<TranslatedLocale, Record<K, string | null>>;

/** What admin forms send. A language or field left out is kept; a blank one removes the translation. */
export type TranslationsInput<K extends string> = Partial<Record<TranslatedLocale, Partial<Record<K, string | null>>>>;

/** A category as the admin edits it, with its Bahasa Melayu name and description. */
export interface AdminNewsCategory extends NewsCategory {
  translations: AdminTranslations<"name" | "description">;
}

export interface NewsCategoryInput {
  name: string;
  slug?: string;
  description?: string | null;
  color: CategoryColor;
  is_active?: boolean;
  translations?: TranslationsInput<"name" | "description">;
}

/** The Bahasa Melayu version of a story. Readers get it once it has a title and a body. */
export interface ArticleTranslation {
  title: string | null;
  excerpt: string | null;
  body: RichTextNode | null;
}

export interface AreaGroup {
  slug: string;
  name: string;
  children: { slug: string; name: string }[];
}

export interface ArticleSourceItem {
  kind: SourceKind;
  kind_label?: string;
  label: string;
  url: string | null;
}

/** A story as staff see it in the admin. */
export interface AdminArticle {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  status: ArticleStatus;
  is_live: boolean;
  truth_label: TruthLabel | null;
  is_breaking: boolean;
  is_featured: boolean;
  /** paid for or arranged with a business; readers see a "Promotion" label */
  is_promotion: boolean;
  reading_minutes: number;
  view_count: number;
  review_note: string | null;
  archived_reason: string | null;
  author?: { id: string; name: string };
  category?: CategoryRef | null;
  area?: { slug: string; name: string } | null;
  cover?: MediaItem | null;
  verified_by?: string | null;
  published_by?: string | null;
  verified_at: string | null;
  published_at: string | null;
  corrected_at: string | null;
  created_at: string;
  updated_at: string;
  /** languages readers can read it in; "ms" / "zh" once that language's title and story are written */
  languages: Locale[];
  body?: RichTextNode | null;
  /** full view only: the Bahasa Melayu and Chinese versions */
  translations?: Record<TranslatedLocale, ArticleTranslation>;
  tags?: string[];
  /** full view only: businesses featured in the story, in order */
  businesses?: { slug: string; name: string }[];
  sources?: ArticleSourceItem[];
  actions?: ArticleAction[];
}

/** GET /admin/news/businesses?q= — a place that can be featured in a story. */
export interface FeaturableBusiness {
  slug: string;
  name: string;
  area: string | null;
  sector: string | null;
}

/**
 * PUT /admin/news/articles/{id} from the Bahasa Melayu or Chinese tab: only that translation (plus the
 * change note for a live story). The English and the other language are kept. Send everything blank to remove it.
 */
export interface ArticleTranslationInput {
  translations: Partial<Record<TranslatedLocale, ArticleTranslation>>;
  change_note?: string | null;
  is_correction?: boolean;
}

export interface ArticleRevision {
  id: number;
  editor: string;
  change_note: string | null;
  is_public_correction: boolean;
  snapshot: {
    title: string;
    excerpt: string | null;
    body: RichTextNode | null;
    category: string | null;
    area: string | null;
    tags: string[];
    /** older versions saved before translations (or before Chinese) were added don't have them */
    translations?: Partial<Record<TranslatedLocale, ArticleTranslation>>;
  };
  created_at: string;
}

export interface NewsSummary {
  to_verify: number;
  to_publish: number;
  my_drafts: number;
  sent_back: number;
  live_today: number;
}

/** A story as readers see it on the public site. */
export interface PublicArticle {
  slug: string;
  /** Language the title, excerpt and body are in: the reader's when translated, otherwise "en". */
  lang: Locale;
  /** Languages the story can be read in (always includes "en"). */
  languages: Locale[];
  title: string;
  excerpt: string | null;
  truth_label: TruthLabel | null;
  is_breaking: boolean;
  /** paid for or arranged with a business: always shown as "Promotion" */
  is_promotion?: boolean;
  reading_minutes: number;
  published_at: string | null;
  corrected_at: string | null;
  author: { name: string };
  category: CategoryRef | null;
  area: { slug: string; name: string } | null;
  cover: MediaItem | null;
  body?: RichTextNode | null;
  tags?: { name: string; slug: string }[];
  /** full view only: places in the story */
  businesses?: FeaturedPlace[];
  sources?: { kind: string; label: string; url: string | null }[];
  corrections?: { note: string | null; at: string | null }[];
  updated_at?: string | null;
  /** full view only: a story from a partner news platform, credited to them with a link to the original */
  origin?: { name: string; url: string | null } | null;
}

/** A business featured in a story: a small card linking to its page. */
export interface FeaturedPlace {
  slug: string;
  name: string;
  sector: SectorRef | null;
  area: string | null;
  rating_avg: number | null;
  rating_count: number;
  logo: MediaItem | null;
  photo: MediaItem | null;
}

/** GET /public/places/featured: a place in the labelled Featured strip (a plan perk; never changes normal lists). */
export interface FeaturedStripPlace extends FeaturedPlace {
  /** 1-3, higher shown first; shuffled fairly within a tier every hour */
  tier: number;
  /** a live website at /site/{slug} */
  has_website: boolean;
}

/** A story about a place, listed on the place's page. */
export interface PlaceStory {
  slug: string;
  title: string;
  category: CategoryRef | null;
  published_at: string | null;
  is_promotion: boolean;
  cover: MediaItem | null;
}

export interface HomeSection {
  category: CategoryRef;
  articles: PublicArticle[];
}

export interface HomeData {
  lead: PublicArticle | null;
  today: PublicArticle[];
  breaking: PublicArticle[];
  sections: HomeSection[];
  categories: NewsCategory[];
}

/** What a banner does when tapped. */
export type BannerAction = "link" | "new_tab" | "whatsapp" | "email" | "none";

/** Where a banner shows on the home page: premium = top slider, standard = card strip, basic = Promotions tiles. */
export type BannerLevel = "premium" | "standard" | "basic";

/** Per-level limits the admin list sends in meta.levels. */
export interface BannerLevelInfo {
  live: number;
  max: number;
  min_width: number;
  min_height: number;
  hint: string;
}

export type MarqueeKind = "urgent" | "hot_deal" | "limited_offer" | "notice";

/** A line in the running marquee, as readers get it (GET /public/marquee). */
export interface PublicMarqueeItem {
  id: string;
  kind: MarqueeKind;
  text: string;
  action: BannerAction;
  href: string | null;
  is_sponsored: boolean;
  ends_at: string | null;
}

/** A marquee line in the admin (GET /admin/marquee). */
export interface AdminMarqueeItem {
  id: string;
  kind: MarqueeKind;
  text: string;
  action_type: BannerAction;
  action_value: string | null;
  action_message: string | null;
  href: string | null;
  business: { id: number; name: string; slug: string } | null;
  is_sponsored: boolean;
  is_active: boolean;
  state: "live" | "scheduled" | "ended" | "off";
  starts_at: string | null;
  ends_at: string | null;
  position: number;
  clicks: number;
  created_at: string | null;
  /** detail endpoint only */
  translations?: Partial<Record<TranslatedLocale, { text: string | null }>>;
}

/** A home page slider banner, as readers get it (GET /public/banners). `href` is ready to use. */
export interface PublicBanner {
  id: string;
  level: BannerLevel;
  /** news section slug when pinned to a section page (e.g. "events"); null on the home page */
  section: string | null;
  starts_at: string | null;
  title: string;
  subtitle: string | null;
  button_label: string | null;
  image: MediaItem | null;
  action: BannerAction;
  href: string | null;
  is_sponsored: boolean;
  ends_at: string | null;
}

/** A banner in the admin (GET /admin/banners). */
export interface AdminBanner {
  id: string;
  level: BannerLevel;
  /** news section slug when pinned to a section page; null = home page */
  section: string | null;
  /** times it came into view on the site */
  views: number;
  /** the advertiser, when the banner is for a listed business */
  business: { id: number; name: string; slug: string } | null;
  title: string;
  subtitle: string | null;
  button_label: string | null;
  image: MediaItem | null;
  action_type: BannerAction;
  action_value: string | null;
  action_message: string | null;
  href: string | null;
  is_sponsored: boolean;
  is_active: boolean;
  state: "live" | "scheduled" | "ended" | "off";
  starts_at: string | null;
  ends_at: string | null;
  position: number;
  clicks: number;
  created_at: string | null;
  /** detail endpoint only */
  translations?: Partial<Record<TranslatedLocale, { title: string | null; subtitle: string | null; button_label: string | null }>>;
}
