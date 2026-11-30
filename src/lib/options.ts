export const BUSINESS_TYPES = [
  { value: "restaurant", label: "Restaurant", emoji: "🍽️" },
  { value: "cafe", label: "Café", emoji: "☕" },
  { value: "hotel", label: "Hotel", emoji: "🏨" },
  { value: "resort", label: "Resort", emoji: "🌴" },
  { value: "bar", label: "Bar & lounge", emoji: "🍸" },
  { value: "bakery", label: "Bakery", emoji: "🥐" },
  { value: "cloud_kitchen", label: "Cloud kitchen", emoji: "🛵" },
  { value: "homestay", label: "Homestay / B&B", emoji: "🏡" },
  { value: "other", label: "Other hospitality", emoji: "✨" },
] as const;
export type BusinessType = (typeof BUSINESS_TYPES)[number]["value"];
export const businessTypeLabel = (v: string) => BUSINESS_TYPES.find((t) => t.value === v)?.label ?? v;

export const LANGUAGES = [
  "English", "Hindi", "Spanish", "French", "German", "Italian", "Portuguese",
  "Arabic", "Bengali", "Tamil", "Marathi", "Gujarati", "Japanese", "Indonesian", "Thai",
] as const;

export const TARGET_CUSTOMERS = [
  "Families", "Couples", "Young professionals", "Students", "Tourists", "Business travellers",
  "Food lovers", "Local residents", "Luxury travellers", "Groups & events",
] as const;

export const PERSONALITIES = [
  "Luxurious", "Friendly", "Fun", "Elegant", "Cosy", "Modern", "Traditional",
  "Adventurous", "Eco-conscious", "Family-friendly",
] as const;

export const GOALS = [
  "More walk-in customers", "More table bookings", "More room bookings", "More online orders",
  "Grow social media following", "Promote a new menu or rooms", "Build brand awareness",
  "Fill quiet days", "More event & party bookings",
] as const;

export const COLOUR_PRESETS = [
  { name: "Royal plum", primary: "#5C3DC9", secondary: "#E07A29" },
  { name: "Emerald & gold", primary: "#0F6B4F", secondary: "#C9A227" },
  { name: "Midnight & coral", primary: "#1F2A44", secondary: "#E8694A" },
  { name: "Terracotta", primary: "#B4532A", secondary: "#2F4858" },
  { name: "Ocean", primary: "#0E6BA8", secondary: "#F2A541" },
  { name: "Rosé", primary: "#9C2C54", secondary: "#E9B44C" },
] as const;

export const LOGO_TYPES = ["image/png", "image/jpeg", "image/webp"];
export const PHOTO_TYPES = ["image/png", "image/jpeg", "image/webp"];
export const MAX_LOGO_BYTES = 2 * 1024 * 1024;
export const MAX_PHOTO_BYTES = 8 * 1024 * 1024;
export const MAX_PHOTOS = 10;
