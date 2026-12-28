/* Places directory (Peta Melaka): sectors, places, branches, reviews, claims. */

import type { AdminTranslations, CategoryColor, MediaItem, PlaceStory, PublicBanner, TranslatedLocale, TranslationsInput } from "./types";
import type { EventCard } from "./events";

export type SectorFieldType = "boolean" | "text" | "number" | "select" | "multiselect";
export type BusinessStatus = "pending" | "active" | "suspended";
export type ReviewStatus = "pending" | "held" | "returned" | "visible" | "removed";
export type ProofKind = "receipt" | "checkin";
export type ClaimStatus = "pending" | "approved" | "rejected";
export type ReviewReportReason = "fake" | "offensive" | "personal" | "unrelated" | "other";
export type ContactKey = "phone" | "whatsapp" | "email" | "website" | "facebook" | "instagram" | "tiktok";
export type SubRatingKey = "service" | "value" | "cleanliness";
export type DetailValue = boolean | number | string | string[];

/** Lighter pages used by the directory endpoints. */
export interface SimplePage<T> {
  data: T[];
  meta: { current_page: number; last_page: number; per_page: number; total: number; from?: number | null; to?: number | null };
}

/** Staff-written Bahasa Melayu or Chinese for one detail field. `options` maps an option value (English) to its text. */
export interface SectorFieldTranslation {
  label?: string;
  unit?: string;
  options?: Record<string, string>;
}

export interface SectorField {
  key: string;
  /** in the reader's language on public and owner responses; English in the admin */
  label: string;
  type: SectorFieldType;
  /** option values: English, saved on places and used in filter addresses */
  options?: string[];
  /** public and owner responses: option value → text in the reader's language (English when not translated) */
  option_labels?: Record<string, string>;
  unit?: string;
  filterable?: boolean;
  /** admin only: the translations as saved */
  translations?: Partial<Record<TranslatedLocale, SectorFieldTranslation>>;
}

/** The text to show for an option value: its translation when the API sent one, otherwise the value. */
export function optionLabel(field: Pick<SectorField, "option_labels">, value: string): string {
  return field.option_labels?.[value] ?? value;
}

export interface SectorRef {
  slug: string;
  name: string;
  color: CategoryColor;
  /** lucide icon name, e.g. "utensils" */
  icon: string;
  /** for a sub-category (Bakery), its main category (Food & drink); null for a main category */
  parent?: { slug: string; name: string } | null;
  /** a museum, park or landmark: the website lists it under Map › Sights instead of Businesses */
  is_sight?: boolean;
}

/** A category of places. "Sector" in code; shown as "Category" everywhere people read it. */
export interface Sector extends Omit<SectorRef, "parent"> {
  /** the main category's slug for a sub-category, null for a main category */
  parent: string | null;
  description: string | null;
  fields: SectorField[];
  is_active: boolean;
  position: number;
  /** public: a main category's count includes its sub-categories */
  places_count: number | null;
}

/** GET /public/sectors meta: the quick-pick buttons under the Places search, in order. */
export interface SectorsMeta {
  quick_picks: string[];
}

/** GET /public/places/suggest: what to show under the search box as someone types. */
export interface PlaceSuggestions {
  categories: SectorRef[];
  places: { slug: string; name: string; sector: SectorRef | null; area: string | null }[];
}

/** A category as the admin edits it, with its translated names and descriptions. */
export interface AdminSector extends Sector {
  /** a sub-category's form shows its main category's details read-only: places fill those in too */
  inherited_fields: SectorField[];
  children_count: number | null;
  translations: AdminTranslations<"name" | "description">;
}

export interface AreaPoint {
  slug: string;
  name: string;
  latitude: number | null;
  longitude: number | null;
}

export interface AreaPointGroup extends AreaPoint {
  children: AreaPoint[];
}

/** One branch in a list: a chain shows once per shop. `id` is the branch id. */
export interface PlaceCard {
  id: string;
  business_id: string;
  slug: string;
  name: string;
  summary: string | null;
  sector: SectorRef | null;
  area: { slug: string; name: string } | null;
  branch_label: string | null;
  branch_count: number | null;
  address: string;
  latitude: number;
  longitude: number;
  rating_avg: number;
  rating_count: number;
  is_claimed: boolean;
  /** "Supporting business" badge from a paid plan; never affects order */
  is_supporter: boolean;
  logo: MediaItem | null;
  photo: MediaItem | null;
  /** null when the place hasn't given opening hours */
  open_now: boolean | null;
  hours_today: string | null;
  distance_m: number | null;
}

export interface PlacePin {
  id: string;
  slug: string;
  name: string;
  sector: string | null;
  color: CategoryColor;
  latitude: number;
  longitude: number;
  rating_avg: number;
}

export interface HoursRow {
  /** 0 Sunday ... 6 Saturday */
  day: number;
  /** "HH:MM" */
  opens: string;
  /** "HH:MM" or "24:00"; a time not after `opens` means past midnight */
  closes: string;
}

export interface WeekDay {
  day: number;
  name: string;
  periods: { opens: string; closes: string; label: string }[];
}

export interface PlaceLocation {
  id: string;
  label: string | null;
  address: string;
  postcode: string | null;
  area: { slug: string; name: string } | null;
  latitude: number;
  longitude: number;
  phone: string | null;
  hours_note: string | null;
  is_primary: boolean;
  open_now: boolean | null;
  hours_today: string | null;
  week: WeekDay[];
  /** only in admin and owner responses */
  hours?: HoursRow[];
}

export interface PlaceDetailValue {
  key: string;
  label: string;
  type: SectorFieldType;
  value: DetailValue;
  display: string;
}

export interface PublicReview {
  id: string;
  rating: number;
  sub_ratings: Partial<Record<SubRatingKey, number>>;
  title: string | null;
  body: string;
  visited_on: string | null;
  author_name: string;
  is_verified_visit: boolean;
  helpful_count: number;
  branch_label: string | null;
  photos: MediaItem[];
  reply: { body: string; created_at: string | null } | null;
  published_at: string | null;
}

/** official: the business's own website; landing: its landing page here */
export type ProfileButton = "official" | "landing";

/** none, waiting (an owner's new link waits for a staff check) or checked */
export type WebsiteStatus = "none" | "waiting" | "checked";

export interface PlaceDetail {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  sector: SectorRef | null;
  details: PlaceDetailValue[];
  contacts: Partial<Record<ContactKey, string>>;
  rating_avg: number;
  rating_count: number;
  rating_breakdown: Record<"1" | "2" | "3" | "4" | "5", number>;
  sub_ratings: Record<SubRatingKey, number | null>;
  is_claimed: boolean;
  is_supporter: boolean;
  /** a live landing page at /site/{slug} */
  has_website?: boolean;
  /** the business's own website, once staff have checked the link */
  official_website?: string | null;
  /** on a paid plan: the link is marked "sponsored" for search engines */
  official_website_sponsored?: boolean;
  /** the button that leads the profile */
  profile_button?: ProfileButton | null;
  logo: MediaItem | null;
  photos: MediaItem[];
  /** approved photos readers sent, credited by first name */
  community_photos?: MediaItem[];
  locations: PlaceLocation[];
  reviews: PublicReview[];
  /** live stories that feature this place, newest first */
  stories?: PlaceStory[];
  updated_at: string | null;
}

/** A reader's own review, with its status. */
export interface MyReview extends PublicReview {
  status: ReviewStatus;
  moderation_note: string | null;
  proof: ProofKind | null;
  place: { slug: string; name: string; sector: string | null };
  created_at: string | null;
}

/** GET /me/places/{slug} */
export interface MyPlaceStatus {
  my_review: MyReview | null;
  my_claim: { status: ClaimStatus; decision_note: string | null; created_at: string | null } | null;
  is_manager: boolean;
  /** review ids I marked helpful */
  voted: string[];
  /** review ids I reported */
  reported: string[];
}

/** Admin and owner view of a listing. */
export interface BusinessListItem {
  id: string;
  slug: string;
  name: string;
  status: BusinessStatus;
  sector: SectorRef | null;
  area: { slug: string; name: string } | null;
  address: string | null;
  branch_count: number;
  is_claimed: boolean;
  rating_avg: number;
  rating_count: number;
  /** the business's own website link, checked or not */
  website: string | null;
  website_status: WebsiteStatus;
  logo: MediaItem | null;
  created_by: { id: number; name: string } | null;
  created_at: string | null;
  updated_at: string | null;
  deleted_at: string | null;
  /** owner list only: visible reviews without a reply */
  open_reviews?: number;
  /** current plan, on the owner's list of places */
  plan?: { slug: string; name: string; is_free: boolean } | null;
}

export interface BusinessFull extends BusinessListItem {
  description: string;
  ssm_number: string | null;
  details: Record<string, DetailValue>;
  contacts: Partial<Record<ContactKey, string>>;
  website_checked_at: string | null;
  /** the owner's choice of lead button when they have both their own website and a landing page */
  profile_button: ProfileButton | null;
  has_landing_page: boolean;
  submitted_note: string | null;
  moderation_note: string | null;
  approved_at: string | null;
  photos: MediaItem[];
  locations: (PlaceLocation & { hours: HoursRow[] })[];
  members: { id: number; name: string; email: string; role: string }[];
  pending_claims: number;
  /** owner endpoint only */
  sector_fields?: SectorField[];
}

/** A place as staff edit it: the owner-editable English plus a staff-written Bahasa Melayu description. */
export interface AdminBusinessFull extends BusinessFull {
  translations: AdminTranslations<"description">;
}

/** What the admin and owner forms send for a branch. */
export interface LocationInput {
  id?: string;
  label?: string | null;
  address: string;
  postcode?: string | null;
  area?: string | null;
  latitude: number;
  longitude: number;
  phone?: string | null;
  hours_note?: string | null;
  is_primary?: boolean;
  hours: HoursRow[];
}

export interface BusinessInput {
  sector: string;
  name: string;
  slug?: string | null;
  description?: string | null;
  ssm_number?: string | null;
  status?: BusinessStatus;
  details: Record<string, DetailValue>;
  contacts: Partial<Record<ContactKey, string>>;
  locations: LocationInput[];
  /** admin only */
  translations?: TranslationsInput<"description">;
}

export interface BusinessClaim {
  id: string;
  status: ClaimStatus;
  role: "owner" | "manager";
  ssm_number: string | null;
  phone: string;
  note: string | null;
  has_document: boolean;
  decision_note: string | null;
  decided_at: string | null;
  decided_by: { id: number; name: string } | null;
  user: { id: number; name: string; email: string } | null;
  place: { id: string; slug: string; name: string; sector: string | null; ssm_number: string | null; is_claimed: boolean } | null;
  created_at: string | null;
  /** detail endpoint only */
  other_claims?: BusinessClaim[];
  managers?: { id: number; name: string; email: string; role: string }[];
}

export interface AdminReview extends PublicReview {
  status: ReviewStatus;
  flags: string[];
  is_anonymous: boolean;
  open_reports: number;
  moderation_note: string | null;
  moderated_at: string | null;
  moderator: { id: number; name: string } | null;
  writer: { id: number; name: string; email: string } | null;
  place: { id: string; slug: string; name: string; sector: string | null } | null;
  proof: { kind: ProofKind; status: "pending" | "confirmed" | "rejected"; distance_m: number | null; has_file: boolean; verified_at: string | null } | null;
  created_at: string | null;
  deleted_at: string | null;
  /** detail endpoint only */
  reports?: {
    id: number;
    reason: ReviewReportReason;
    reason_label: string;
    note: string | null;
    status: "open" | "resolved";
    by: { id: number; name: string } | null;
    is_manager: boolean;
    created_at: string | null;
  }[];
}

export interface DirectorySummary {
  places: number;
  new_places: number;
  claims: number;
  reviews_to_check: number;
  reported_reviews: number;
  photos_to_check?: number;
  /** business websites waiting for review (sites.manage) */
  websites_to_review?: number;
  /** owners' own-website links waiting for a staff check */
  website_links_to_check?: number;
  /** custom layout requests needing a quote or a build (sites.manage) */
  layout_requests?: number;
}

export interface GeocodeResult {
  label: string;
  latitude: number;
  longitude: number;
}

/** GET /me/businesses */
export interface MyBusinesses {
  places: BusinessListItem[];
  claims: BusinessClaim[];
}

export type PhotoSubmissionStatus = "pending" | "approved" | "rejected";

/** What the upload checks measured. */
export interface PhotoChecks {
  width: number;
  height: number;
  bytes: number;
  sharpness: number;
  brightness: number;
  dhash?: string;
}

/** A photo I sent for a place (GET/POST /me/places/{slug}/photos). */
export interface MyPlacePhoto {
  id: string;
  status: PhotoSubmissionStatus;
  caption: string | null;
  thumb: string | null;
  reason: string | null;
  created_at: string | null;
}

/** A reader's photo as staff see it (GET /admin/directory/photos). */
export interface AdminPlacePhoto {
  id: string;
  status: PhotoSubmissionStatus;
  caption: string | null;
  photo: MediaItem | null;
  checks: PhotoChecks | null;
  reason: string | null;
  place: { id: string; slug: string; name: string; sector: SectorRef | null } | null;
  sender: { id: number; name: string; email: string } | null;
  reviewer: string | null;
  reviewed_at: string | null;
  created_at: string | null;
}

/** Google's rating and a few photos for a linked place (GET /public/places/{slug}/google). Show with "Google" and each author's credit. */
export interface GooglePlaceSummary {
  rating: number | null;
  rating_count: number | null;
  maps_url: string | null;
  photos: { url: string; width: number | null; height: number | null; authors: { name: string; url: string | null }[] }[];
}

/** A match from GET /admin/directory/google/search. */
export interface GooglePlaceMatch {
  place_id: string;
  name: string;
  address: string | null;
  rating: number | null;
  rating_count: number | null;
  maps_url: string | null;
}

/** GET|PUT /admin/directory/businesses/{id}/google */
export interface GoogleLink {
  enabled: boolean;
  place_id: string | null;
  summary: GooglePlaceSummary | null;
}

/** One business in the business directory (GET /public/businesses): one entry per business, however many branches. */
export interface BusinessCard {
  id: string;
  slug: string;
  name: string;
  summary: string | null;
  sector: SectorRef | null;
  /** up to three area names its branches are in */
  areas: string[];
  branch_count: number;
  rating_avg: number;
  rating_count: number;
  is_claimed: boolean;
  is_supporter: boolean;
  logo: MediaItem | null;
  photo: MediaItem | null;
}

/** A business's own page (GET /public/businesses/{slug}): the place details plus its promotions and similar businesses. */
export interface BusinessProfile extends PlaceDetail {
  created_at: string | null;
  promotions: PublicBanner[];
  related: BusinessCard[];
  /** its upcoming events */
  events: EventCard[];
}
