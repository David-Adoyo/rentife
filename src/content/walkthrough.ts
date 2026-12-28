/** The phone walkthrough video on the homepage: a recording of the guided tour in the Arwign Homes demo account. */
export const WALKTHROUGH = {
  src: "/video/rentife-phone-tour-music.mp4",
  poster: "/video/rentife-phone-tour-poster.webp",
  duration: 122, // seconds
  recorded: "2026-12-28",
};

/** Where each section starts (seconds), for the chapter list beside the video. */
export const CHAPTERS: { t: number; label: string }[] = [
  { t: 3.2, label: "The guided tour" },
  { t: 8.9, label: "Home" },
  { t: 15.3, label: "Properties" },
  { t: 21.7, label: "Tenants" },
  { t: 28.1, label: "Billing" },
  { t: 34.5, label: "Utilities: water and electricity" },
  { t: 40.9, label: "M-Pesa payments" },
  { t: 47.3, label: "Reminders and the itemised bill SMS" },
  { t: 53.7, label: "Maintenance" },
  { t: 60.1, label: "Listings" },
  { t: 66.5, label: "Owners and statements" },
  { t: 72.9, label: "Reports" },
  { t: 79.3, label: "Tax centre" },
  { t: 85.7, label: "Team" },
  { t: 92.1, label: "Plan" },
  { t: 98.5, label: "Activity" },
  { t: 104.9, label: "How a monthly bill is made" },
  { t: 112.7, label: "What the tenant sees" },
];
