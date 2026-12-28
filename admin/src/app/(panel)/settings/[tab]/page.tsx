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
      { key: "checkin_radius_m", label: "Check-In Distance (Metres)", type: "number", hint: "How close a reader must be to the branch for a check-in to count. 150 suits most shops." },
      { key: "reviews_per_day", label: "Reviews One Person Can Write per Day", type: "number" },
      {
        key: "blocked_words",
        label: "Blocked Words",
        type: "lines",
        placeholder: "One word or phrase per line",
        hint: "Reviews using these are held for a moderator to read, not rejected.",
      },
    ],
  },
];

const REPORTS: SettingSection[] = [
  {
    title: "Sending Reports",
    description: "Limits for readers who send incident reports from the site or app.",
    fields: [
      { key: "reports_per_day", label: "Reports One Person Can Send per Day", type: "number", hint: "Stops floods of reports from one account. 5 suits most people." },
      { key: "max_files", label: "Files per Report", type: "number", hint: "Photos, videos, voice notes or PDFs, counted together. Up to 20." },
      { key: "max_file_mb", label: "Largest File (MB)", type: "number", hint: "Videos are the biggest. Larger files take longer to send on mobile data." },
    ],
  },
  {
    title: "Checking Reports",
    fields: [
      { key: "nearby_radius_m", label: "“Nearby Reports” Distance (Metres)", type: "number", hint: "Reports this close, sent within 3 days, are shown together so duplicates are easy to spot." },
      { key: "reference_prefix", label: "Reference Prefix", type: "text", placeholder: "MLK", hint: "Capital letters and numbers only, e.g. MLK gives MLK-2026-000123. Only new reports use a new prefix." },
    ],
  },
  {
    title: "Public Alerts",
    description: "What readers can do on a published alert.",
    fields: [
      {
        key: "reactions_enabled",
        label: "Let Readers React to Alerts",
        type: "switch",
        hint: "Signed-in readers can tap Still There, Getting Worse or No Longer There, and Agree. Counts show on the alert and on its Alert tab here.",
      },
      { key: "checkin_radius_km", label: "Ask Readers Within (Kilometres)", type: "number", hint: "Readers this close to an active alert are asked “Is this still happening?”. How long alerts last is set for each type, in Reports › Types." },
    ],
  },
  {
    title: "Keeping Files",
    fields: [
      {
        key: "purge_rejected_days",
        label: "Delete Files From Rejected Reports After (Days)",
        type: "number",
        hint: "Original files of rejected reports are deleted after this many days, unless they were handed to the police. Other reports keep theirs. At least 30.",
      },
    ],
  },
  {
    title: "Police Handover",
    fields: [
      { key: "default_agency", label: "Usual Police Station or Agency", type: "text", placeholder: "PDRM IPD Melaka Tengah", hint: "Filled in for you on the handover form. You can change it each time." },
    ],
  },
];

const GENERAL: SettingSection[] = [
  {
    title: "Site",
    description: "Shown in the header, browser tab and search results.",
    fields: [
      { key: "site_name", label: "Site Name", type: "text" },
      { key: "tagline", label: "Tagline", type: "text" },
      { key: "seo_title", label: "Search Result Title", type: "text", hint: "Up to 70 characters." },
      { key: "seo_description", label: "Search Result Description", type: "textarea", hint: "Up to 160 characters." },
    ],
  },
  {
    title: "Language & Time",
    fields: [
      {
        key: "default_locale",
        label: "Default Language",
        type: "select",
        options: [
          { value: "en", label: "English" },
          { value: "ms", label: "Bahasa Melayu" },
          { value: "zh", label: "中文" },
        ],
      },
      {
        key: "enabled_locales",
        label: "Languages Visitors Can Choose",
        type: "checklist",
        hint: "Turning a language off hides it from the site's language menu and from the translation boxes here. Saved translations are kept. English is always on.",
        options: [
          { value: "en", label: "English (Always On)", disabled: true },
          { value: "ms", label: "Bahasa Melayu" },
          { value: "zh", label: "中文" },
        ],
      },
      { key: "timezone", label: "Time Zone", type: "select", options: [{ value: "Asia/Kuala_Lumpur", label: "Malaysia (GMT+8)" }] },
    ],
  },
  {
    title: "Contact & Social",
    fields: [
      { key: "contact_email", label: "Contact Email", type: "email" },
      { key: "contact_phone", label: "Contact Phone", type: "text" },
      {
        key: "social_links",
        label: "Social Media Pages",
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
      { key: "maintenance_mode", label: "Show a Maintenance Notice on the Public Site", type: "switch", hint: "Staff can still use the admin panel." },
      { key: "maintenance_message", label: "Maintenance Message", type: "textarea" },
    ],
  },
];

const COMPANY: SettingSection[] = [
  {
    title: "Business Details",
    description: "Printed at the top of every invoice, receipt, credit note and report. Issued documents keep the details they were issued with.",
    fields: [
      { key: "business_name", label: "Registered Business Name", type: "text", hint: "Exactly as registered with SSM, once you register." },
      { key: "registration_no", label: "SSM Registration Number", type: "text", placeholder: "e.g. 202601234567 (1612345-X)" },
      { key: "tax_id", label: "Tax Number (TIN)", type: "text", hint: "From LHDN. Needed for e-invoicing later." },
      { key: "sst_no", label: "SST Registration Number", type: "text", hint: "Only once you are registered for Sales and Service Tax." },
      { key: "address", label: "Business Address", type: "textarea", hint: "One line per row, as it should print." },
    ],
  },
  {
    title: "Contact",
    fields: [
      { key: "email", label: "Billing Email", type: "email" },
      { key: "phone", label: "Phone", type: "text" },
      { key: "website", label: "Website", type: "text" },
    ],
  },
  {
    title: "Bank Account for Payments",
    description: "Shown under \"How to pay\" on every invoice that still has money owing.",
    fields: [
      { key: "bank_name", label: "Bank", type: "text", placeholder: "e.g. Maybank" },
      { key: "bank_account_name", label: "Account Name", type: "text" },
      { key: "bank_account_no", label: "Account Number", type: "text" },
    ],
  },
];

const BILLING: SettingSection[] = [
  {
    title: "Document Numbers",
    description: "Numbers run in order each year, e.g. CS-INV-2026-000001. Changing a prefix only affects new documents.",
    fields: [
      { key: "invoice_prefix", label: "Invoice Prefix", type: "text" },
      { key: "receipt_prefix", label: "Receipt Prefix", type: "text" },
      { key: "refund_prefix", label: "Refund Voucher Prefix", type: "text" },
      { key: "credit_note_prefix", label: "Credit Note Prefix", type: "text" },
      { key: "expense_prefix", label: "Expense Prefix", type: "text" },
    ],
  },
  {
    title: "Payment Terms & Tax",
    fields: [
      { key: "payment_terms_days", label: "Days to Pay", type: "number", hint: "Used for the due date when an invoice has none." },
      {
        key: "tax_enabled",
        label: "Charge Tax on Invoices",
        type: "switch",
        hint: "Leave off until you are registered for SST. When on, each invoice line gets a tax rate.",
      },
      { key: "tax_label", label: "Tax Name on Documents", type: "text" },
      { key: "default_tax_rate", label: "Default Tax Rate (%)", type: "number" },
    ],
  },
  {
    title: "Emails, Reminders & Renewals",
    description: "For invoices sent to business owners, including plan renewals and promotion bookings.",
    fields: [
      { key: "email_invoices", label: "Email Invoices to Customers When Issued", type: "switch", hint: "The PDF goes to the customer's billing email. You can always send one again from the invoice page." },
      { key: "send_reminders", label: "Remind Customers About Overdue Invoices", type: "switch", hint: "One friendly email per overdue invoice." },
      { key: "reminder_days", label: "Send the Reminder This Many Days After the Due Date", type: "number", hint: "Between 1 and 60." },
      { key: "renewal_notice_days", label: "Send Renewal Invoices This Many Days Before a Plan Ends", type: "number", hint: "Gives owners time to pay before the plan runs out. Between 1 and 30." },
      { key: "grace_days", label: "Keep Plan Perks This Many Days After an Unpaid Renewal", type: "number", hint: "After this, the listing goes back to the free plan until the owner pays." },
    ],
  },
  {
    title: "Business Websites",
    description: "Website perks and prices per plan are set on each plan under Billing > Plans.",
    fields: [
      { key: "site_custom_layout_price", label: "Custom Layout Starts From (RM)", type: "number", hint: "Shown to owners who want a layout beyond the templates. You quote the final price and send an invoice." },
    ],
  },
  {
    title: "Wording on Invoices",
    fields: [
      { key: "invoice_notes", label: "Standard Note to Customers", type: "textarea" },
      { key: "invoice_terms", label: "Standard Terms", type: "textarea" },
    ],
  },
  {
    title: "Expense Categories",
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
    title: "Paying Invoices Online",
    description: "Places and advertisers see a Pay online box on their invoices, beside bank transfer. A payment is recorded and receipted automatically once the gateway confirms it.",
    fields: [
      { key: "online_enabled", label: "Offer Online Payment", type: "switch", hint: "Only methods whose gateway has its keys set are shown." },
      {
        key: "methods",
        label: "Ways to Pay",
        type: "checklist",
        options: [
          { value: "fpx", label: "FPX Online Banking" },
          { value: "card", label: "Credit or Debit Card" },
          { value: "duitnow_qr", label: "DuitNow QR" },
          { value: "ewallet", label: "E-Wallets (Touch 'n Go, GrabPay, ShopeePay, Boost)" },
          { value: "paypal", label: "PayPal" },
        ],
      },
    ],
  },
];

const EXTRA: SettingSection[] = [
  {
    title: "Admin Panel",
    fields: [
      {
        key: "items_per_page_default",
        label: "Rows per Page in Lists",
        type: "select",
        options: ["10", "25", "50", "100"].map((v) => ({ value: v, label: v })),
      },
    ],
  },
  {
    title: "Search Engine Verification",
    description: "Proves to Google and Bing that you own the site, so you can use Search Console and Bing Webmaster Tools. Choose the \"HTML tag\" method there and paste only the code inside content=\"…\".",
    fields: [
      { key: "google_site_verification", label: "Google Search Console Code", type: "text", placeholder: "aBcD1234_efGh5678" },
      { key: "bing_site_verification", label: "Bing Webmaster Code", type: "text", placeholder: "1A2B3C4D5E6F7A8B9C0D" },
    ],
  },
  {
    title: "Analytics and Pixels",
    description: "Leave a box empty to switch that tool off. They only load on the live site (not on previews), and only IDs are kept here; secret keys stay in the server's .env file. Payment gateways are under Settings › Payments.",
    fields: [
      { key: "google_analytics_id", label: "Google Analytics 4 ID", type: "text", placeholder: "G-XXXXXXXXXX" },
      { key: "google_tag_manager_id", label: "Google Tag Manager ID", hint: "Only if you manage tags in Tag Manager. Don't also add the same Analytics ID there and above, or visits count twice.", type: "text", placeholder: "GTM-XXXXXXX" },
      { key: "meta_pixel_id", label: "Meta (Facebook) Pixel ID", type: "text", placeholder: "123456789012345" },
      { key: "tiktok_pixel_id", label: "TikTok Pixel ID", type: "text", placeholder: "C4ABCDEF1234567890" },
      { key: "clarity_project_id", label: "Microsoft Clarity Project ID", hint: "Free heatmaps and session recordings.", type: "text", placeholder: "abcd1234ef" },
    ],
  },
];

function SecuritySettings() {
  const roles = useRoles();
  const sections: SettingSection[] = [
    {
      title: "Two-Step Sign-In",
      fields: [
        {
          key: "require_two_factor_roles",
          label: "Roles That Must Use Two-Step Sign-In",
          type: "checklist",
          hint: "Every staff role is ticked by default. People with a ticked role are asked to set it up before they can use the admin panel.",
          options: (roles.data ?? []).map((r) => ({ value: r.name, label: r.label })),
        },
      ],
    },
    {
      title: "Passwords & Sign-In",
      fields: [
        { key: "password_min_length", label: "Shortest Password Allowed", type: "number", hint: "Characters. 10 or more is recommended." },
        { key: "max_login_attempts", label: "Wrong Passwords Before a Pause", type: "number" },
        { key: "lockout_minutes", label: "Pause Length (Minutes)", type: "number" },
        { key: "token_lifetime_hours", label: "Sign Out After (Hours)", type: "number", hint: "When \"Stay signed in\" is not ticked on the sign-in page." },
        { key: "remember_days", label: "\"Stay Signed In\" Lasts (Days)", type: "number", hint: "Up to 90. Only on the device where it was ticked." },
      ],
    },
    {
      title: "Account Confirmation Codes",
      fields: [
        {
          key: "otp_channels",
          label: "Ways to Receive Codes",
          type: "checklist",
          hint: "WhatsApp and SMS are added later; each sends codes through a paid provider.",
          options: [
            { value: "email", label: "Email" },
            { value: "whatsapp", label: "WhatsApp (Coming Later)", disabled: true },
            { value: "sms", label: "SMS (Coming Later)", disabled: true },
          ],
        },
      ],
    },
    {
      title: "Admin Access",
      fields: [
        {
          key: "admin_ip_allowlist",
          label: "Only Allow the Admin Panel From These IP Addresses",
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
            Password &amp; Security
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
      title: "Search Page",
      description: "The buttons under “What are you looking for?” on the Places page, like a yellow-pages index. 4 or 5 to a row on a computer, 2 on a phone.",
      fields: [
        {
          key: "quick_picks",
          label: "Quick Picks",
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
