"use client";

import { DeploySettings } from "@/components/settings/deploy-settings";
import { PaymentGateways } from "@/components/settings/payment-gateways";
import { SETTINGS_TABS, SettingsFrame, useCanAny } from "@/components/settings/settings-frame";
import { SettingsForm, type SettingSection } from "@/components/settings/settings-form";
import { groupSectors, useSectors } from "@/lib/directory";
import { useRoles } from "@/lib/queries";
import Link from "next/link";
import { notFound, useParams } from "next/navigation";

const DIRECTORY: SettingSection[] = [
  {
    title: "Reviews",
    description: "Every review needs proof of a visit: a receipt photo checked by a moderator, or a check-in at the place.",
    fields: [
      { key: "checkin_radius_m", label: "Check-in distance (metres)", type: "number", hint: "How close a reader must be to the branch for a check-in to count. 150 suits most shops." },
      { key: "reviews_per_day", label: "Reviews one person can write per day", type: "number" },
      {
        key: "blocked_words",
        label: "Blocked words",
        type: "lines",
        placeholder: "One word or phrase per line",
        hint: "Reviews using these are held for a moderator to read, not rejected.",
      },
    ],
  },
];

const REPORTS: SettingSection[] = [
  {
    title: "Sending reports",
    description: "Limits for readers who send incident reports from the site or app.",
    fields: [
      { key: "reports_per_day", label: "Reports one person can send per day", type: "number", hint: "Stops floods of reports from one account. 5 suits most people." },
      { key: "max_files", label: "Files per report", type: "number", hint: "Photos, videos, voice notes or PDFs, counted together. Up to 20." },
      { key: "max_file_mb", label: "Largest file (MB)", type: "number", hint: "Videos are the biggest. Larger files take longer to send on mobile data." },
    ],
  },
  {
    title: "Checking reports",
    fields: [
      { key: "nearby_radius_m", label: "“Nearby reports” distance (metres)", type: "number", hint: "Reports this close, sent within 3 days, are shown together so duplicates are easy to spot." },
      { key: "reference_prefix", label: "Reference prefix", type: "text", placeholder: "MLK", hint: "Capital letters and numbers only, e.g. MLK gives MLK-2026-000123. Only new reports use a new prefix." },
    ],
  },
  {
    title: "Keeping files",
    fields: [
      {
        key: "purge_rejected_days",
        label: "Delete files from rejected reports after (days)",
        type: "number",
        hint: "Original files of rejected reports are deleted after this many days, unless they were handed to the police. Other reports keep theirs. At least 30.",
      },
    ],
  },
  {
    title: "Police handover",
    fields: [
      { key: "default_agency", label: "Usual police station or agency", type: "text", placeholder: "PDRM IPD Melaka Tengah", hint: "Filled in for you on the handover form. You can change it each time." },
    ],
  },
];

const GENERAL: SettingSection[] = [
  {
    title: "Site",
    description: "Shown in the header, browser tab and search results.",
    fields: [
      { key: "site_name", label: "Site name", type: "text" },
      { key: "tagline", label: "Tagline", type: "text" },
      { key: "seo_title", label: "Search result title", type: "text", hint: "Up to 70 characters." },
      { key: "seo_description", label: "Search result description", type: "textarea", hint: "Up to 160 characters." },
    ],
  },
  {
    title: "Language & time",
    fields: [
      {
        key: "default_locale",
        label: "Default language",
        type: "select",
        options: [
          { value: "en", label: "English" },
          { value: "ms", label: "Bahasa Melayu" },
          { value: "zh", label: "中文" },
        ],
      },
      {
        key: "enabled_locales",
        label: "Languages visitors can choose",
        type: "checklist",
        hint: "Turning a language off hides it from the site's language menu and from the translation boxes here. Saved translations are kept. English is always on.",
        options: [
          { value: "en", label: "English (always on)", disabled: true },
          { value: "ms", label: "Bahasa Melayu" },
          { value: "zh", label: "中文" },
        ],
      },
      { key: "timezone", label: "Time zone", type: "select", options: [{ value: "Asia/Kuala_Lumpur", label: "Malaysia (GMT+8)" }] },
    ],
  },
  {
    title: "Contact & social",
    fields: [
      { key: "contact_email", label: "Contact email", type: "email" },
      { key: "contact_phone", label: "Contact phone", type: "text" },
      {
        key: "social_links",
        label: "Social media pages",
        type: "object",
        fields: [
          { key: "facebook", label: "Facebook" },
          { key: "instagram", label: "Instagram" },
          { key: "tiktok", label: "TikTok" },
          { key: "x", label: "X" },
        ],
      },
    ],
  },
  {
    title: "Maintenance",
    fields: [
      { key: "maintenance_mode", label: "Show a maintenance notice on the public site", type: "switch", hint: "Staff can still use the admin panel." },
      { key: "maintenance_message", label: "Maintenance message", type: "textarea" },
    ],
  },
];

const COMPANY: SettingSection[] = [
  {
    title: "Business details",
    description: "Printed at the top of every invoice, receipt, credit note and report. Issued documents keep the details they were issued with.",
    fields: [
      { key: "business_name", label: "Registered business name", type: "text", hint: "Exactly as registered with SSM, once you register." },
      { key: "registration_no", label: "SSM registration number", type: "text", placeholder: "e.g. 202601234567 (1612345-X)" },
      { key: "tax_id", label: "Tax number (TIN)", type: "text", hint: "From LHDN. Needed for e-invoicing later." },
      { key: "sst_no", label: "SST registration number", type: "text", hint: "Only once you are registered for Sales and Service Tax." },
      { key: "address", label: "Business address", type: "textarea", hint: "One line per row, as it should print." },
    ],
  },
  {
    title: "Contact",
    fields: [
      { key: "email", label: "Billing email", type: "email" },
      { key: "phone", label: "Phone", type: "text" },
      { key: "website", label: "Website", type: "text" },
    ],
  },
  {
    title: "Bank account for payments",
    description: "Shown under \"How to pay\" on every invoice that still has money owing.",
    fields: [
      { key: "bank_name", label: "Bank", type: "text", placeholder: "e.g. Maybank" },
      { key: "bank_account_name", label: "Account name", type: "text" },
      { key: "bank_account_no", label: "Account number", type: "text" },
    ],
  },
];

const BILLING: SettingSection[] = [
  {
    title: "Document numbers",
    description: "Numbers run in order each year, e.g. CS-INV-2026-000001. Changing a prefix only affects new documents.",
    fields: [
      { key: "invoice_prefix", label: "Invoice prefix", type: "text" },
      { key: "receipt_prefix", label: "Receipt prefix", type: "text" },
      { key: "refund_prefix", label: "Refund voucher prefix", type: "text" },
      { key: "credit_note_prefix", label: "Credit note prefix", type: "text" },
      { key: "expense_prefix", label: "Expense prefix", type: "text" },
    ],
  },
  {
    title: "Payment terms & tax",
    fields: [
      { key: "payment_terms_days", label: "Days to pay", type: "number", hint: "Used for the due date when an invoice has none." },
      {
        key: "tax_enabled",
        label: "Charge tax on invoices",
        type: "switch",
        hint: "Leave off until you are registered for SST. When on, each invoice line gets a tax rate.",
      },
      { key: "tax_label", label: "Tax name on documents", type: "text" },
      { key: "default_tax_rate", label: "Default tax rate (%)", type: "number" },
    ],
  },
  {
    title: "Emails, reminders & renewals",
    description: "For invoices sent to business owners, including plan renewals and promotion bookings.",
    fields: [
      { key: "email_invoices", label: "Email invoices to customers when issued", type: "switch", hint: "The PDF goes to the customer's billing email. You can always send one again from the invoice page." },
      { key: "send_reminders", label: "Remind customers about overdue invoices", type: "switch", hint: "One friendly email per overdue invoice." },
      { key: "reminder_days", label: "Send the reminder this many days after the due date", type: "number", hint: "Between 1 and 60." },
      { key: "renewal_notice_days", label: "Send renewal invoices this many days before a plan ends", type: "number", hint: "Gives owners time to pay before the plan runs out. Between 1 and 30." },
      { key: "grace_days", label: "Keep plan perks this many days after an unpaid renewal", type: "number", hint: "After this, the listing goes back to the free plan until the owner pays." },
    ],
  },
  {
    title: "Wording on invoices",
    fields: [
      { key: "invoice_notes", label: "Standard note to customers", type: "textarea" },
      { key: "invoice_terms", label: "Standard terms", type: "textarea" },
    ],
  },
  {
    title: "Expense categories",
    fields: [
      {
        key: "expense_categories",
        label: "Categories",
        type: "lines",
        placeholder: "One category per line",
        hint: "Used to group expenses in reports. Renaming one doesn't change expenses already recorded.",
      },
    ],
  },
];

const PAYMENTS: SettingSection[] = [
  {
    title: "Paying invoices online",
    description: "Places and advertisers see a Pay online box on their invoices, beside bank transfer. A payment is recorded and receipted automatically once the gateway confirms it.",
    fields: [
      { key: "online_enabled", label: "Offer online payment", type: "switch", hint: "Only methods whose gateway has its keys set are shown." },
      {
        key: "methods",
        label: "Ways to pay",
        type: "checklist",
        options: [
          { value: "fpx", label: "FPX online banking" },
          { value: "card", label: "Credit or debit card" },
          { value: "duitnow_qr", label: "DuitNow QR" },
          { value: "ewallet", label: "E-wallets (Touch 'n Go, GrabPay, ShopeePay, Boost)" },
          { value: "paypal", label: "PayPal" },
        ],
      },
    ],
  },
];

const EXTRA: SettingSection[] = [
  {
    title: "Admin panel",
    fields: [
      {
        key: "items_per_page_default",
        label: "Rows per page in lists",
        type: "select",
        options: ["10", "25", "50", "100"].map((v) => ({ value: v, label: v })),
      },
    ],
  },
  {
    title: "Integrations",
    description: "Maps and WhatsApp keys are added in later phases. Payment gateways are under Settings › Payments. Secret keys live in the server's .env file, never here.",
    fields: [{ key: "google_analytics_id", label: "Google Analytics ID", type: "text", placeholder: "G-XXXXXXXXXX" }],
  },
];

function SecuritySettings() {
  const roles = useRoles();
  const sections: SettingSection[] = [
    {
      title: "Two-step sign-in",
      fields: [
        {
          key: "require_two_factor_roles",
          label: "Roles that must use two-step sign-in",
          type: "checklist",
          hint: "Every staff role is ticked by default. People with a ticked role are asked to set it up before they can use the admin panel.",
          options: (roles.data ?? []).map((r) => ({ value: r.name, label: r.label })),
        },
      ],
    },
    {
      title: "Passwords & sign-in",
      fields: [
        { key: "password_min_length", label: "Shortest password allowed", type: "number", hint: "Characters. 10 or more is recommended." },
        { key: "max_login_attempts", label: "Wrong passwords before a pause", type: "number" },
        { key: "lockout_minutes", label: "Pause length (minutes)", type: "number" },
        { key: "token_lifetime_hours", label: "Sign out after (hours)", type: "number", hint: "When \"Stay signed in\" is not ticked on the sign-in page." },
        { key: "remember_days", label: "\"Stay signed in\" lasts (days)", type: "number", hint: "Up to 90. Only on the device where it was ticked." },
      ],
    },
    {
      title: "Account confirmation codes",
      fields: [
        {
          key: "otp_channels",
          label: "Ways to receive codes",
          type: "checklist",
          hint: "WhatsApp and SMS are added later; each sends codes through a paid provider.",
          options: [
            { value: "email", label: "Email" },
            { value: "whatsapp", label: "WhatsApp (coming later)", disabled: true },
            { value: "sms", label: "SMS (coming later)", disabled: true },
          ],
        },
      ],
    },
    {
      title: "Admin access",
      fields: [
        {
          key: "admin_ip_allowlist",
          label: "Only allow the admin panel from these IP addresses",
          type: "lines",
          placeholder: "One address per line, e.g. 203.0.113.7 or 203.0.113.0/24. Leave empty to allow any.",
          hint: "Your own current address must be on the list, so you can't lock yourself out. Staff on other networks will be blocked from the admin panel.",
        },
      ],
    },
  ];

  return (
    <SettingsForm
      group="security"
      sections={sections}
      footer={
        <p className="text-sm text-muted-foreground">
          To turn on two-step sign-in for your own account, go to{" "}
          <Link href="/account/security" className="font-medium text-foreground underline underline-offset-4">
            Password &amp; security
          </Link>
          .
        </p>
      }
    />
  );
}


/** Places settings, with the quick-pick buttons chosen from the live list of categories. */
function DirectorySettings() {
  const sectors = useSectors();
  const options = groupSectors((sectors.data ?? []).filter((s) => s.is_active)).flatMap(({ main, children }) => [
    { value: main.slug, label: main.name },
    ...children.map((c) => ({ value: c.slug, label: `${c.name} (${main.name})` })),
  ]);
  const sections: SettingSection[] = [
    {
      title: "Search page",
      description: "The buttons under “What are you looking for?” on the Places page, like a yellow-pages index. 4 or 5 to a row on a computer, 2 on a phone.",
      fields: [
        {
          key: "quick_picks",
          label: "Quick picks",
          type: "picks",
          max: 10,
          options,
          hint: "Up to 10, in the order shown. 8 or 10 fill the rows evenly. Hidden categories are left out on the site.",
        },
      ],
    },
    ...DIRECTORY,
  ];
  return <SettingsForm group="directory" sections={sections} />;
}

export default function SettingsTabPage() {
  const { tab } = useParams<{ tab: string }>();
  const canAny = useCanAny();
  // Logs has its own routes (/settings/logs/...)
  const current = SETTINGS_TABS.find((t) => t.key === tab && t.key !== "logs");

  if (!current) notFound();

  return (
    <SettingsFrame allowed={canAny(current.permission)}>
      {tab === "general" ? (
        <SettingsForm group="general" sections={GENERAL} />
      ) : tab === "security" ? (
        <SecuritySettings />
      ) : tab === "company" ? (
        <SettingsForm group="company" sections={COMPANY} />
      ) : tab === "billing" ? (
        <SettingsForm group="billing" sections={BILLING} />
      ) : tab === "directory" ? (
        <DirectorySettings />
      ) : tab === "reports" ? (
        <SettingsForm group="reports" sections={REPORTS} />
      ) : tab === "payments" ? (
        <div className="payment-settings flex flex-col gap-6">
          <SettingsForm group="payments" sections={PAYMENTS} />
          <PaymentGateways />
        </div>
      ) : tab === "deploy" ? (
        <DeploySettings />
      ) : (
        <SettingsForm group="extra" sections={EXTRA} />
      )}
    </SettingsFrame>
  );
}
