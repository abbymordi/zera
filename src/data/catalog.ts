export const SA_BANKS = [
  "FNB",
  "Standard Bank",
  "Absa",
  "Nedbank",
  "Capitec",
  "TymeBank",
  "Discovery Bank",
  "African Bank",
  "Investec",
  "Bank Zero",
] as const;

export const CITIES = [
  "Cape Town",
  "Johannesburg",
  "Durban",
  "Pretoria",
  "Gqeberha",
  "Stellenbosch",
  "Bloemfontein",
  "Soweto",
  "Polokwane",
  "Mbombela",
];

export const AVATAR_COLORS = [
  "#1E7A34",
  "#1D6A86",
  "#C46A2F",
  "#3E5C4A",
  "#8C4A6A",
  "#3A4F7A",
  "#A15C38",
  "#102027",
];

export const EMOJIS = [
  "🍕", "🍔", "☕", "🍷", "🍺", "🎂", "🎁", "⛽", "🏠", "💡",
  "🎬", "🎧", "🏉", "🌊", "☀️", "🚕", "✈️", "📚", "🎮", "💊",
  "🛒", "💸", "❤️", "😂", "🙌", "🎉",
];

export type Offer = {
  id: string;
  merchant: string;
  emoji: string;
  blurb: string;
  rate?: number;
  flat?: number;
};

export const OFFERS: Offer[] = [
  { id: "woolies", merchant: "Woolworths", emoji: "🛒", blurb: "5% back at Woolworths", rate: 0.05 },
  { id: "checkers", merchant: "Checkers", emoji: "🛍️", blurb: "4% back at Checkers", rate: 0.04 },
  { id: "takealot", merchant: "Takealot", emoji: "📦", blurb: "3% back on Takealot", rate: 0.03 },
  { id: "engen", merchant: "Engen", emoji: "⛽", blurb: "2% back on fuel at Engen", rate: 0.02 },
  { id: "uber", merchant: "Uber", emoji: "🚗", blurb: "R15 back on your next Uber", flat: 1500 },
  { id: "mrd", merchant: "Mr D Food", emoji: "🍔", blurb: "R20 back on Mr D", flat: 2000 },
  { id: "netflix", merchant: "Netflix", emoji: "🎬", blurb: "R20 back on Netflix", flat: 2000 },
  { id: "spotify", merchant: "Spotify", emoji: "🎧", blurb: "R10 back on Spotify", flat: 1000 },
  { id: "clicks", merchant: "Clicks", emoji: "💊", blurb: "5% back at Clicks", rate: 0.05 },
  { id: "ster", merchant: "Ster-Kinekor", emoji: "🍿", blurb: "R15 back at Ster-Kinekor", flat: 1500 },
];

export const MERCHANTS = [
  { name: "Woolworths", category: "Groceries", emoji: "🛒" },
  { name: "Checkers", category: "Groceries", emoji: "🛍️" },
  { name: "Takealot", category: "Shopping", emoji: "📦" },
  { name: "Engen", category: "Fuel", emoji: "⛽" },
  { name: "Uber", category: "Transport", emoji: "🚗" },
  { name: "Mr D Food", category: "Food", emoji: "🍔" },
  { name: "Netflix", category: "Entertainment", emoji: "🎬" },
  { name: "Spotify", category: "Music", emoji: "🎧" },
  { name: "Clicks", category: "Health", emoji: "💊" },
  { name: "Ster-Kinekor", category: "Movies", emoji: "🍿" },
];

export const FAQS: { q: string; a: string }[] = [
  {
    q: "How do I send money?",
    a: "Tap Pay, choose a person, enter an amount in rand, and add a note. You can pay from your Zera balance, a verified bank account, or a linked card.",
  },
  {
    q: "What does a request do?",
    a: "A request doesn't move money yet. The other person gets a notification and can pay or decline. It shows on the feed only after they pay.",
  },
  {
    q: "How do splits work?",
    a: "Enter the total, choose people, and assign each share. Zera sends each person a request for their part. Your own share stays with you.",
  },
  {
    q: "When does cash out arrive?",
    a: "Instant uses PayShap and arrives straight away, with a 1.5% fee (minimum R8, maximum R150). Standard EFT is free and takes 1–2 business days. In this demo, standard transfers complete in about 30 seconds.",
  },
  {
    q: "What are the send limits?",
    a: "Unverified accounts can send R5,000 a week. After you verify with your South African ID, the limit is R50,000 a week. A single payment can be up to R25,000.",
  },
  {
    q: "Who can see a payment?",
    a: "Public payments show to friends of the people involved. Friends-only payments show to friends of the person who chose that setting. Private payments stay with the two of you.",
  },
  {
    q: "How does the Zera card work?",
    a: "The debit card spends your Zera balance. The credit card has a R15,000 limit and a statement you pay from your balance or bank. Freeze either card any time.",
  },
  {
    q: "Are crypto prices live?",
    a: "No. Bitcoin, Ether, and Solana prices in Zera are simulated so you can try buying and selling. Nothing here is a real investment product.",
  },
];

export const SUPPORT_REPLIES: Record<string, string> = {
  Payments:
    "Payments from a Zera balance land immediately. Instant cash outs use PayShap. Standard EFT is free and takes 1–2 business days. If an amount looks wrong, open the payment and report a problem.",
  "Zera card":
    "Your debit card spends your Zera balance. Freeze it from the Card tab if it goes missing, then replace it. Credit card purchases sit on your statement until you pay them.",
  "Account access":
    "This demo lives in this browser. If you forget the password, use Forgot password on the log in screen — no email is sent. App lock uses a 4-digit PIN on this device.",
  Privacy:
    "You choose Public, Friends, or Private every time you pay. You can change it later on the payment. Blocking someone hides them and cancels requests between you.",
  "Something else":
    "Thanks for the note. A person would pick this up in a real support queue. In this demo the ticket is saved on this device so you can see it under Help.",
};
