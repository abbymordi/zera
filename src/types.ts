export type Privacy = "public" | "friends" | "private";

export type TxStatus = "completed" | "pending" | "declined" | "cancelled";

export type FundingKind = "balance" | "bank" | "debit" | "credit";

export type FundingChoice =
  | { kind: "balance" }
  | { kind: "bank"; id: string }
  | { kind: "card"; id: string };

export type Coin = "btc" | "eth" | "sol";

export interface BankAccount {
  id: string;
  bank: string;
  accountType: "cheque" | "savings";
  last4: string;
  holder: string;
  verified: boolean;
  microA: number;
  microB: number;
  verifyAttempts: number;
}

export interface LinkedCard {
  id: string;
  brand: "visa" | "mastercard";
  last4: string;
  expiry: string;
  isCredit: boolean;
}

export interface ZeraDebit {
  number: string;
  last4: string;
  expiry: string;
  cvv: string;
  pin: string;
  frozen: boolean;
  physical: "none" | "ordered";
  orderedAt?: string;
}

export interface ZeraCredit {
  number: string;
  last4: string;
  expiry: string;
  cvv: string;
  pin: string;
  frozen: boolean;
  limit: number;
  statement: number;
  apr: number;
  dueDate: string;
  openedAt: string;
}

export interface CryptoHoldings {
  btc: number;
  eth: number;
  sol: number;
}

export interface NotifPrefs {
  payments: boolean;
  requests: boolean;
  social: boolean;
  friends: boolean;
}

export interface User {
  id: string;
  firstName: string;
  lastName: string;
  username: string;
  email: string;
  phone: string;
  password: string;
  bio: string;
  city: string;
  color: string;
  createdAt: string;
  verified: boolean;
  idNumber?: string;
  defaultPrivacy: Privacy;
  appPin?: string;
  appLock: boolean;
  balance: number;
  notifPrefs: NotifPrefs;
  blocked: string[];
  banks: BankAccount[];
  linkedCards: LinkedCard[];
  debit: ZeraDebit | null;
  credit: ZeraCredit | null;
  crypto: CryptoHoldings;
  offers: string[];
  usedOffers: string[];
  isBusiness: boolean;
}

export interface Comment {
  id: string;
  userId: string;
  text: string;
  createdAt: string;
}

export interface Transaction {
  id: string;
  senderId: string | null;
  recipientId: string;
  requesterId: string | null;
  audienceOwnerId: string;
  amount: number;
  note: string;
  privacy: Privacy;
  status: TxStatus;
  fundingKind?: FundingKind;
  fundingLabel?: string;
  fee: number;
  createdAt: string;
  completedAt?: string;
  likes: string[];
  comments: Comment[];
  remindedAt?: string;
}

export interface CardPurchase {
  id: string;
  userId: string;
  merchant: string;
  category: string;
  amount: number;
  cashback: number;
  card: "debit" | "credit";
  createdAt: string;
}

export interface Friendship {
  id: string;
  fromId: string;
  toId: string;
  status: "pending" | "accepted";
  createdAt: string;
}

export type NotifKind =
  | "payment"
  | "request"
  | "request_paid"
  | "request_declined"
  | "like"
  | "comment"
  | "friend_request"
  | "friend_accepted"
  | "cashout"
  | "cashback"
  | "support";

export interface Notification {
  id: string;
  userId: string;
  kind: NotifKind;
  title: string;
  body: string;
  actorId?: string;
  txId?: string;
  href: string;
  read: boolean;
  createdAt: string;
}

export interface Transfer {
  id: string;
  userId: string;
  direction: "in" | "out";
  amount: number;
  fee: number;
  counterparty: string;
  status: "processing" | "completed";
  createdAt: string;
  availableAt: string;
  kind: "add" | "cashout" | "credit-payment";
}

export interface Dispute {
  id: string;
  userId: string;
  txId?: string;
  reason: string;
  details: string;
  status: "open" | "resolved";
  createdAt: string;
}

export interface SupportTicket {
  id: string;
  userId: string;
  topic: string;
  message: string;
  status: "open" | "replied";
  reply?: string;
  createdAt: string;
}

export interface Db {
  version: 1;
  users: User[];
  transactions: Transaction[];
  friendships: Friendship[];
  notifications: Notification[];
  transfers: Transfer[];
  cardPurchases: CardPurchase[];
  disputes: Dispute[];
  tickets: SupportTicket[];
  prices: { btc: number; eth: number; sol: number };
  sessionUserId: string | null;
}
