// The lineup an admin can load into an empty ballot from /admin.
// Ids double as Appwrite row IDs: 1-36 characters of a-z, 0-9, "." "-" "_".
import type { Accent } from "@/lib/awards";

export type StarterCategory = {
  id: string;
  title: string;
  blurb: string;
  accent: Accent;
  nominees: { id: string; name: string; tagline: string; accent: Accent }[];
};

export const STARTER_AWARDS: StarterCategory[] = [
  {
    id: "best-gospel-group",
    title: "Best Gospel Group",
    blurb: "The group whose music lifted the community this year.",
    accent: "coral",
    nominees: [
      {
        id: "voices-of-hope",
        name: "Voices of Hope",
        tagline: "Choir that fills every church hall",
        accent: "coral",
      },
      {
        id: "grace-harmony",
        name: "Grace Harmony",
        tagline: "Sweet blend, deep faith",
        accent: "mustard",
      },
      {
        id: "redeemed-singers",
        name: "The Redeemed Singers",
        tagline: "Songs that stay with you",
        accent: "cobalt",
      },
      {
        id: "ndirande-praise",
        name: "Ndirande Praise Team",
        tagline: "Our own sound of worship",
        accent: "leaf",
      },
    ],
  },
  {
    id: "best-upcoming-artist",
    title: "Best Upcoming Artist",
    blurb: "A fresh name everyone is talking about.",
    accent: "mustard",
    nominees: [
      {
        id: "chikondi-moyo",
        name: "Chikondi Moyo",
        tagline: "Rising voice with big stage energy",
        accent: "pink",
      },
      {
        id: "tadala-b",
        name: "Tadala B",
        tagline: "Beats and rhymes from the streets",
        accent: "mustard",
      },
      {
        id: "mercy-k",
        name: "Mercy K",
        tagline: "Soulful and ready for the spotlight",
        accent: "coral",
      },
      {
        id: "young-gift",
        name: "Young Gift",
        tagline: "The youngest talent on the ballot",
        accent: "leaf",
      },
    ],
  },
];
