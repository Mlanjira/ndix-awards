export type Accent = 'coral' | 'mustard' | 'cobalt' | 'pink' | 'leaf';
export type Nominee = { id: string; name: string; tagline: string; accent: Accent; votes: number };
export type Category = { id: string; title: string; blurb: string; accent: Accent; nominees: Nominee[] };
export const votingStatus = 'Voting open · 25 days left';
export const categories: Category[] = [
  { id: 'best-gospel-group', title: 'Best Gospel Group', blurb: 'The group whose music lifted the community this year.', accent: 'coral', nominees: [
    { id: 'voices-of-hope', name: 'Voices of Hope', tagline: 'Choir that fills every church hall', accent: 'coral', votes: 120 },
    { id: 'grace-harmony', name: 'Grace Harmony', tagline: 'Sweet blend, deep faith', accent: 'mustard', votes: 95 },
    { id: 'redeemed-singers', name: 'The Redeemed Singers', tagline: 'Songs that stay with you', accent: 'cobalt', votes: 80 },
    { id: 'ndirande-praise', name: 'Ndirande Praise Team', tagline: 'Our own sound of worship', accent: 'leaf', votes: 60 },
  ] },
  { id: 'best-upcoming-artist', title: 'Best Upcoming Artist', blurb: 'A fresh name everyone is talking about.', accent: 'mustard', nominees: [
    { id: 'chikondi-moyo', name: 'Chikondi Moyo', tagline: 'Rising voice with big stage energy', accent: 'pink', votes: 140 },
    { id: 'tadala-b', name: 'Tadala B', tagline: 'Beats and rhymes from the streets', accent: 'mustard', votes: 110 },
    { id: 'mercy-k', name: 'Mercy K', tagline: 'Soulful and ready for the spotlight', accent: 'coral', votes: 75 },
    { id: 'young-gift', name: 'Young Gift', tagline: 'The youngest talent on the ballot', accent: 'leaf', votes: 50 },
  ] },
];
