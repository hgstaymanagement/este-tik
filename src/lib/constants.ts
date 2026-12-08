export const ROLES = ["Buyer","Seller","Property owner","Lessor / landlord","Lessee / tenant","Investor","Referral partner","Other agent","Other"] as const;
export const CONTACT_STATUSES = ["New","Contacted","Qualified","Active","Inactive","Converted","Archived"] as const;
export const CATEGORIES = ["Residential","Commercial","Industrial","Agricultural","Vacant Land","Condominium","House and Lot","Townhouse","Apartment","Resort / Beach Property","Other"] as const;
export const TX_TYPES = ["For Sale","For Lease","For Sale or Lease"] as const;
export const LISTING_STATUSES = ["Draft","Available","Reserved","Under Negotiation","Under Contract","Leased","Sold","Withdrawn","Expired"] as const;
export const FURNISHING = ["Unfurnished","Semi-furnished","Fully furnished"] as const;

type Extra = { key: string; label: string };
const land: Extra[] = [
  { key: "frontage_m", label: "Frontage (m)" }, { key: "road_access", label: "Road access" },
  { key: "terrain", label: "Terrain" }, { key: "land_classification", label: "Land classification" },
  { key: "utilities", label: "Utilities available" }, { key: "water_source", label: "Water source" },
];
export const EXTRA_FIELDS: Record<string, Extra[]> = {
  Condominium: [{ key: "building", label: "Building" }, { key: "tower", label: "Tower" }, { key: "floor_level", label: "Floor level" }, { key: "unit_number", label: "Unit number" }],
  "House and Lot": [{ key: "storeys", label: "Number of storeys" }],
  Townhouse: [{ key: "storeys", label: "Number of storeys" }],
  "Vacant Land": land, Agricultural: land,
  "Resort / Beach Property": [{ key: "shoreline_m", label: "Shoreline (m)" }, { key: "beach_access", label: "Beach access" }, { key: "access_method", label: "How to get there" }, ...land.slice(2)],
};
export const hasBuilding = (c: string) => c !== "Vacant Land" && c !== "Agricultural";
export const ALLOWED_FILES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
export const MAX_FILE = 10 * 1024 * 1024;

export const REQ_TYPES = ["Buy", "Lease"] as const;
export const REQ_STATUSES = ["Active", "Paused", "Fulfilled", "Cancelled", "Archived"] as const;
export const TIMELINES = ["Immediate", "Within 30 days", "Within 3 months", "Within 6 months", "Flexible", "Custom"] as const;
export const FEATURE_TAGS = ["Pet-friendly", "Ocean view", "Beachfront / beach access", "Flood-free", "Gated community", "Commercial frontage", "Road accessibility", "Near schools", "Near transport", "Accessible for persons with mobility needs"] as const;
export const MATCH_STATUSES = ["suggested", "accepted", "dismissed", "sent"] as const;

export const ACTIVITY_CHANNELS = ["WhatsApp", "Facebook Messenger", "Viber", "Telegram", "Email", "Phone call", "SMS", "In-person meeting", "Other"] as const;
export const DIRECTIONS = ["incoming", "outgoing"] as const;
export const PRIORITIES = ["Low", "Normal", "High", "Urgent"] as const;

export const PIPELINES = ["sales", "lease"] as const;
export type Pipeline = (typeof PIPELINES)[number];
export const SALES_STAGES = ["New Inquiry", "Initial Contact", "Qualified Buyer", "Property Matching", "Property Viewing", "Offer / Negotiation", "Reservation / Documentation", "Closed Won", "Closed Lost"] as const;
export const LEASE_STAGES = ["New Inquiry", "Initial Contact", "Qualified Lessee", "Property Matching", "Property Viewing", "Application / Requirements", "Lease Negotiation", "Contract Signing", "Move-in / Closed Won", "Closed Lost"] as const;
export const stagesFor = (p: string): readonly string[] => (p === "lease" ? LEASE_STAGES : SALES_STAGES);
export const isWon = (s: string) => s === "Closed Won" || s === "Move-in / Closed Won";
export const isClosed = (s: string) => isWon(s) || s === "Closed Lost";
export const PIPELINE_LABEL: Record<string, string> = { sales: "Sales", lease: "Leasing" };

export const DOC_FOLDERS = { property: "properties", deal: "deals" } as const;
