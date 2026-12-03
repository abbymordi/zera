import { OFFERS, SUPPORT_REPLIES } from "../data/catalog";
import type {
  BankAccount,
  Coin,
  Db,
  FundingChoice,
  FundingKind,
  NotifKind,
  Notification,
  Privacy,
  Transaction,
  User,
} from "../types";
import {
  CRYPTO_FEE,
  CRYPTO_MIN,
  CREDIT_APR,
  CREDIT_LIMIT,
  MAX_ADD,
  MAX_PAYMENT,
  MAX_TRANSFER,
  MIN_INSTANT,
  MIN_PAYMENT,
  MIN_TRANSFER,
  addDays,
  coinName,
  creditCardFee,
  displayName,
  expiryOk,
  formatRand,
  instantFee,
  livePrice,
  makeCardNumber,
  validEmail,
  validSaId,
  validUsername,
} from "../lib/format";
import { isBlocked, userById, weeklyLimit, weeklySpent } from "../lib/social";

export type Result<T> = { ok: true; data: T } | { ok: false; error: string };

export function ok<T>(data: T): Result<T> {
  return { ok: true, data };
}

export function err<T>(error: string): Result<T> {
  return { ok: false, error };
}

function uid(): string {
  return crypto.randomUUID();
}

function wants(user: User, kind: NotifKind): boolean {
  if (kind === "payment" || kind === "request_paid" || kind === "cashout" || kind === "cashback") {
    return user.notifPrefs.payments;
  }
  if (kind === "request" || kind === "request_declined") return user.notifPrefs.requests;
  if (kind === "like" || kind === "comment") return user.notifPrefs.social;
  if (kind === "friend_request" || kind === "friend_accepted") return user.notifPrefs.friends;
  return true;
}

function pushNotif(
  list: Notification[],
  user: User | null | undefined,
  draft: Omit<Notification, "id" | "read" | "userId">,
): Notification[] {
  if (!user || !wants(user, draft.kind)) return list;
  return [{ ...draft, id: uid(), userId: user.id, read: false }, ...list];
}

function withUser(db: Db, user: User): Db {
  return { ...db, users: db.users.map((item) => (item.id === user.id ? user : item)) };
}

function takeFunds(
  user: User,
  amount: number,
  funding: FundingChoice,
): { user: User; fee: number; label: string; kind: FundingKind } | { error: string } {
  if (funding.kind === "balance") {
    if (user.balance < amount) {
      return { error: "Not enough in your Zera balance. Add money or pick a bank or card." };
    }
    return { user: { ...user, balance: user.balance - amount }, fee: 0, label: "Zera balance", kind: "balance" };
  }
  if (funding.kind === "bank") {
    const bank = user.banks.find((item) => item.id === funding.id);
    if (!bank) return { error: "Choose a bank account." };
    if (!bank.verified) return { error: "Verify that bank account before you can pay from it." };
    return { user, fee: 0, label: `${bank.bank} ••${bank.last4}`, kind: "bank" };
  }
  const card = user.linkedCards.find((item) => item.id === funding.id);
  if (!card) return { error: "Choose a card." };
  const brand = card.brand === "visa" ? "Visa" : "Mastercard";
  if (card.isCredit) {
    return { user, fee: creditCardFee(amount), label: `${brand} credit ••${card.last4}`, kind: "credit" };
  }
  return { user, fee: 0, label: `${brand} debit ••${card.last4}`, kind: "debit" };
}

function limitError(user: User, db: Db, extra: number, now: string): string | null {
  const limit = weeklyLimit(user);
  const spent = weeklySpent(db, user.id, now);
  if (spent + extra <= limit) return null;
  return user.verified
    ? `That goes over your weekly send limit of ${formatRand(limit)}.`
    : `That goes over your weekly send limit of ${formatRand(limit)}. Verify your identity to raise it.`;
}

function cleanNote(note: string): string | null {
  const trimmed = note.trim();
  if (!trimmed) return null;
  if (trimmed.length > 200) return null;
  return trimmed;
}

export function applyLogin(db: Db, identRaw: string, password: string): { db: Db; result: Result<string> } {
  const ident = identRaw.trim();
  const handle = ident.toLowerCase().replace(/^@/, "");
  const phoneDigits = ident.replace(/\D/g, "");
  const user = db.users.find((item) => {
    if (item.password !== password) return false;
    if (item.email.toLowerCase() === ident.toLowerCase()) return true;
    if (item.username === handle) return true;
    const stored = item.phone.replace(/\D/g, "");
    return phoneDigits.length >= 10 && (stored === phoneDigits || `27${stored.slice(1)}` === phoneDigits);
  });
  if (!user) return { db, result: err("Those details don't match an account.") };
  return { db: { ...db, sessionUserId: user.id }, result: ok(user.id) };
}

export interface SignupInput {
  firstName: string;
  lastName: string;
  username: string;
  email: string;
  phone: string;
  city: string;
  password: string;
  color: string;
  now: string;
}

export function applySignup(db: Db, input: SignupInput): { db: Db; result: Result<string> } {
  const firstName = input.firstName.trim();
  const lastName = input.lastName.trim();
  const username = input.username.trim().toLowerCase().replace(/^@/, "");
  const email = input.email.trim().toLowerCase();
  const city = input.city.trim();
  if (firstName.length < 2 || lastName.length < 2) {
    return { db, result: err("Enter your first and last name.") };
  }
  if (!validUsername(username)) {
    return { db, result: err("Usernames are 3–18 letters, numbers, or underscores.") };
  }
  if (!validEmail(email)) return { db, result: err("Enter a valid email.") };
  if (!input.phone) return { db, result: err("Enter a South African mobile number.") };
  if (input.password.length < 8) return { db, result: err("Use at least 8 characters for your password.") };
  if (db.users.some((user) => user.username === username)) {
    return { db, result: err("That username is taken.") };
  }
  if (db.users.some((user) => user.email.toLowerCase() === email)) {
    return { db, result: err("That email is already registered.") };
  }
  if (db.users.some((user) => user.phone === input.phone)) {
    return { db, result: err("That mobile number is already registered.") };
  }
  const id = `usr_${uid()}`;
  const user: User = {
    id,
    firstName,
    lastName,
    username,
    email,
    phone: input.phone,
    password: input.password,
    bio: "",
    city: city || "South Africa",
    color: input.color,
    createdAt: input.now,
    verified: false,
    defaultPrivacy: "public",
    appLock: false,
    balance: 0,
    notifPrefs: { payments: true, requests: true, social: true, friends: true },
    blocked: [],
    banks: [],
    linkedCards: [],
    debit: null,
    credit: null,
    crypto: { btc: 0, eth: 0, sol: 0 },
    offers: [],
    usedOffers: [],
    isBusiness: false,
  };
  const notifications = pushNotif(db.notifications, user, {
    kind: "support",
    title: "Welcome to Zera",
    body: "Add a bank, find friends, and send your first rand.",
    href: "/wallet/methods",
    createdAt: input.now,
  });
  return {
    db: { ...db, users: [...db.users, user], notifications, sessionUserId: id },
    result: ok(id),
  };
}

export function applyResetPassword(
  db: Db,
  email: string,
  password: string,
): { db: Db; result: Result<null> } {
  if (password.length < 8) return { db, result: err("Use at least 8 characters.") };
  const user = db.users.find((item) => item.email.toLowerCase() === email.trim().toLowerCase());
  if (!user) return { db, result: err("No account uses that email.") };
  return { db: withUser(db, { ...user, password }), result: ok(null) };
}

export interface ProfilePatch {
  firstName: string;
  lastName: string;
  username: string;
  bio: string;
  city: string;
  color: string;
}

export function applyProfile(db: Db, userId: string, patch: ProfilePatch): { db: Db; result: Result<null> } {
  const me = userById(db, userId);
  if (!me) return { db, result: err("Log in first.") };
  const firstName = patch.firstName.trim();
  const lastName = patch.lastName.trim();
  const username = patch.username.trim().toLowerCase().replace(/^@/, "");
  const bio = patch.bio.trim();
  const city = patch.city.trim();
  if (firstName.length < 2 || (!me.isBusiness && lastName.length < 2)) {
    return { db, result: err("Enter your name.") };
  }
  if (!validUsername(username)) return { db, result: err("That username won't work.") };
  if (db.users.some((user) => user.username === username && user.id !== me.id)) {
    return { db, result: err("That username is taken.") };
  }
  if (bio.length > 140) return { db, result: err("Keep your bio under 140 characters.") };
  return {
    db: withUser(db, { ...me, firstName, lastName, username, bio, city, color: patch.color }),
    result: ok(null),
  };
}

export function applyPrivacy(db: Db, userId: string, privacy: Privacy): { db: Db; result: Result<null> } {
  const me = userById(db, userId);
  if (!me) return { db, result: err("Log in first.") };
  return { db: withUser(db, { ...me, defaultPrivacy: privacy }), result: ok(null) };
}

export function applyNotifPrefs(
  db: Db,
  userId: string,
  prefs: User["notifPrefs"],
): { db: Db; result: Result<null> } {
  const me = userById(db, userId);
  if (!me) return { db, result: err("Log in first.") };
  return { db: withUser(db, { ...me, notifPrefs: prefs }), result: ok(null) };
}

export function applyPassword(
  db: Db,
  userId: string,
  current: string,
  next: string,
): { db: Db; result: Result<null> } {
  const me = userById(db, userId);
  if (!me) return { db, result: err("Log in first.") };
  if (me.password !== current) return { db, result: err("Current password is wrong.") };
  if (next.length < 8) return { db, result: err("Use at least 8 characters.") };
  return { db: withUser(db, { ...me, password: next }), result: ok(null) };
}

export function applyAppPin(db: Db, userId: string, pin: string | null): { db: Db; result: Result<null> } {
  const me = userById(db, userId);
  if (!me) return { db, result: err("Log in first.") };
  if (pin !== null && !/^\d{4}$/.test(pin)) return { db, result: err("PIN must be 4 digits.") };
  return {
    db: withUser(db, { ...me, appPin: pin ?? undefined, appLock: pin ? me.appLock : false }),
    result: ok(null),
  };
}

export function applyAppLock(db: Db, userId: string, on: boolean): { db: Db; result: Result<null> } {
  const me = userById(db, userId);
  if (!me) return { db, result: err("Log in first.") };
  if (on && !me.appPin) return { db, result: err("Set a 4-digit PIN first.") };
  return { db: withUser(db, { ...me, appLock: on }), result: ok(null) };
}

export interface SendInput {
  toIds: string[];
  amount: number;
  note: string;
  privacy: Privacy;
  funding: FundingChoice;
  now: string;
}

export function applySend(db: Db, userId: string, input: SendInput): { db: Db; result: Result<{ ids: string[] }> } {
  const me = userById(db, userId);
  if (!me) return { db, result: err("Log in first.") };
  const note = input.note.trim();
  if (!note) return { db, result: err("Add a note. What's it for?") };
  if (note.length > 200) return { db, result: err("Keep the note under 200 characters.") };
  const toIds = [...new Set(input.toIds)];
  if (toIds.length === 0) return { db, result: err("Choose someone to pay.") };
  if (toIds.length > 10) return { db, result: err("You can pay up to 10 people at a time.") };
  if (input.amount < MIN_PAYMENT) return { db, result: err(`The minimum is ${formatRand(MIN_PAYMENT)}.`) };
  if (input.amount > MAX_PAYMENT) return { db, result: err(`The maximum per payment is ${formatRand(MAX_PAYMENT)}.`) };
  const total = input.amount * toIds.length;
  const over = limitError(me, db, total, input.now);
  if (over) return { db, result: err(over) };
  for (const id of toIds) {
    if (id === me.id) return { db, result: err("You can't pay yourself.") };
    const who = userById(db, id);
    if (!who) return { db, result: err("We couldn't find that person.") };
    if (isBlocked(db, me.id, id)) return { db, result: err(`You can't pay ${displayName(who)}.`) };
  }
  const preview = takeFunds(me, input.amount, input.funding);
  if ("error" in preview) return { db, result: err(preview.error) };
  if (input.funding.kind === "balance" && me.balance < total) {
    return { db, result: err("Not enough in your Zera balance for everyone. Add money or pick a bank or card.") };
  }

  let users = db.users;
  let payer = me;
  let notifications = db.notifications;
  const created: Transaction[] = [];
  const ids: string[] = [];
  for (const id of toIds) {
    const charged = takeFunds(payer, input.amount, input.funding);
    if ("error" in charged) return { db, result: err(charged.error) };
    payer = charged.user;
    const txId = uid();
    ids.push(txId);
    const recipient = users.find((user) => user.id === id)!;
    users = users.map((user) => {
      if (user.id === payer.id) return payer;
      if (user.id === id) return { ...user, balance: user.balance + input.amount };
      return user;
    });
    created.push({
      id: txId,
      senderId: me.id,
      recipientId: id,
      requesterId: null,
      audienceOwnerId: me.id,
      amount: input.amount,
      note,
      privacy: input.privacy,
      status: "completed",
      fundingKind: charged.kind,
      fundingLabel: charged.label,
      fee: charged.fee,
      createdAt: input.now,
      completedAt: input.now,
      likes: [],
      comments: [],
    });
    notifications = pushNotif(notifications, recipient, {
      kind: "payment",
      title: `${displayName(me)} paid you`,
      body: `${formatRand(input.amount)} · ${note}`,
      actorId: me.id,
      txId,
      href: `/tx/${txId}`,
      createdAt: input.now,
    });
  }
  return {
    db: { ...db, users, notifications, transactions: [...created, ...db.transactions] },
    result: ok({ ids }),
  };
}

export interface RequestInput {
  payerIds: string[];
  amount: number;
  note: string;
  privacy: Privacy;
  now: string;
}

export function applyRequest(
  db: Db,
  userId: string,
  input: RequestInput,
): { db: Db; result: Result<{ ids: string[] }> } {
  const me = userById(db, userId);
  if (!me) return { db, result: err("Log in first.") };
  const note = cleanNote(input.note);
  if (!note) return { db, result: err(input.note.trim().length > 200 ? "Keep the note under 200 characters." : "Add a note. What's it for?") };
  const payerIds = [...new Set(input.payerIds)];
  if (payerIds.length === 0) return { db, result: err("Choose someone to request from.") };
  if (payerIds.length > 10) return { db, result: err("You can request from up to 10 people at a time.") };
  if (input.amount < MIN_PAYMENT) return { db, result: err(`The minimum is ${formatRand(MIN_PAYMENT)}.`) };
  if (input.amount > MAX_PAYMENT) return { db, result: err(`The maximum is ${formatRand(MAX_PAYMENT)}.`) };
  for (const id of payerIds) {
    if (id === me.id) return { db, result: err("You can't request money from yourself.") };
    const who = userById(db, id);
    if (!who) return { db, result: err("We couldn't find that person.") };
    if (who.isBusiness) return { db, result: err(`Request people, not ${displayName(who)}. You can still pay them.`) };
    if (isBlocked(db, me.id, id)) return { db, result: err(`You can't request ${displayName(who)}.`) };
  }
  const created: Transaction[] = [];
  const ids: string[] = [];
  let notifications = db.notifications;
  for (const id of payerIds) {
    const txId = uid();
    ids.push(txId);
    const payer = userById(db, id)!;
    created.push({
      id: txId,
      senderId: id,
      recipientId: me.id,
      requesterId: me.id,
      audienceOwnerId: me.id,
      amount: input.amount,
      note,
      privacy: input.privacy,
      status: "pending",
      fee: 0,
      createdAt: input.now,
      likes: [],
      comments: [],
    });
    notifications = pushNotif(notifications, payer, {
      kind: "request",
      title: `${displayName(me)} requested ${formatRand(input.amount)}`,
      body: note,
      actorId: me.id,
      txId,
      href: `/tx/${txId}`,
      createdAt: input.now,
    });
  }
  return {
    db: { ...db, notifications, transactions: [...created, ...db.transactions] },
    result: ok({ ids }),
  };
}

export function applySplit(
  db: Db,
  userId: string,
  input: { shares: { userId: string; amount: number }[]; note: string; privacy: Privacy; now: string },
): { db: Db; result: Result<{ ids: string[] }> } {
  const me = userById(db, userId);
  if (!me) return { db, result: err("Log in first.") };
  const note = cleanNote(input.note);
  if (!note) return { db, result: err("Add a note so people know what the split is for.") };
  if (input.shares.length === 0) return { db, result: err("Add at least one person.") };
  if (input.shares.length > 10) return { db, result: err("Split with up to 10 people.") };
  const seen = new Set<string>();
  for (const share of input.shares) {
    if (share.userId === me.id) return { db, result: err("Leave yourself off the split. Your share stays with you.") };
    if (seen.has(share.userId)) return { db, result: err("Each person should only be on the split once.") };
    seen.add(share.userId);
    if (share.amount < MIN_PAYMENT) return { db, result: err(`Each share must be at least ${formatRand(MIN_PAYMENT)}.`) };
    const who = userById(db, share.userId);
    if (!who) return { db, result: err("We couldn't find someone on this split.") };
    if (who.isBusiness) return { db, result: err("Splits are for people, not businesses.") };
    if (isBlocked(db, me.id, who.id)) return { db, result: err(`You can't request ${displayName(who)}.`) };
  }
  const created: Transaction[] = [];
  const ids: string[] = [];
  let notifications = db.notifications;
  for (const share of input.shares) {
    const txId = uid();
    ids.push(txId);
    const payer = userById(db, share.userId)!;
    created.push({
      id: txId,
      senderId: share.userId,
      recipientId: me.id,
      requesterId: me.id,
      audienceOwnerId: me.id,
      amount: share.amount,
      note,
      privacy: input.privacy,
      status: "pending",
      fee: 0,
      createdAt: input.now,
      likes: [],
      comments: [],
    });
    notifications = pushNotif(notifications, payer, {
      kind: "request",
      title: `${displayName(me)} requested ${formatRand(share.amount)}`,
      body: note,
      actorId: me.id,
      txId,
      href: `/tx/${txId}`,
      createdAt: input.now,
    });
  }
  return {
    db: { ...db, notifications, transactions: [...created, ...db.transactions] },
    result: ok({ ids }),
  };
}

export function applyPayRequest(
  db: Db,
  userId: string,
  txId: string,
  funding: FundingChoice,
  now: string,
): { db: Db; result: Result<null> } {
  const me = userById(db, userId);
  const tx = db.transactions.find((item) => item.id === txId);
  if (!me || !tx) return { db, result: err("That request isn't here anymore.") };
  if (tx.status !== "pending" || tx.senderId !== me.id) return { db, result: err("This request isn't waiting on you.") };
  const over = limitError(me, db, tx.amount, now);
  if (over) return { db, result: err(over) };
  const charged = takeFunds(me, tx.amount, funding);
  if ("error" in charged) return { db, result: err(charged.error) };
  const requester = userById(db, tx.recipientId);
  if (!requester) return { db, result: err("That person isn't on Zera anymore.") };
  const users = db.users.map((user) => {
    if (user.id === me.id) return charged.user;
    if (user.id === requester.id) return { ...user, balance: user.balance + tx.amount };
    return user;
  });
  const transactions = db.transactions.map((item) =>
    item.id === tx.id
      ? {
          ...item,
          status: "completed" as const,
          completedAt: now,
          audienceOwnerId: me.id,
          fundingKind: charged.kind,
          fundingLabel: charged.label,
          fee: charged.fee,
        }
      : item,
  );
  const notifications = pushNotif(db.notifications, requester, {
    kind: "request_paid",
    title: `${displayName(me)} paid your request`,
    body: `${formatRand(tx.amount)} · ${tx.note}`,
    actorId: me.id,
    txId: tx.id,
    href: `/tx/${tx.id}`,
    createdAt: now,
  });
  return { db: { ...db, users, transactions, notifications }, result: ok(null) };
}

export function applyDeclineRequest(db: Db, userId: string, txId: string, now: string): { db: Db; result: Result<null> } {
  const me = userById(db, userId);
  const tx = db.transactions.find((item) => item.id === txId);
  if (!me || !tx || tx.status !== "pending" || tx.senderId !== me.id) {
    return { db, result: err("You can't decline that.") };
  }
  const requester = userById(db, tx.requesterId);
  const transactions = db.transactions.map((item) =>
    item.id === tx.id ? { ...item, status: "declined" as const } : item,
  );
  const notifications = pushNotif(db.notifications, requester, {
    kind: "request_declined",
    title: `${displayName(me)} declined your request`,
    body: tx.note,
    actorId: me.id,
    txId: tx.id,
    href: `/tx/${tx.id}`,
    createdAt: now,
  });
  return { db: { ...db, transactions, notifications }, result: ok(null) };
}

export function applyCancelRequest(db: Db, userId: string, txId: string, now: string): { db: Db; result: Result<null> } {
  const me = userById(db, userId);
  const tx = db.transactions.find((item) => item.id === txId);
  if (!me || !tx || tx.status !== "pending" || tx.requesterId !== me.id) {
    return { db, result: err("You can't cancel that.") };
  }
  const payer = userById(db, tx.senderId);
  const transactions = db.transactions.map((item) =>
    item.id === tx.id ? { ...item, status: "cancelled" as const } : item,
  );
  const notifications = pushNotif(db.notifications, payer, {
    kind: "request",
    title: `${displayName(me)} cancelled a request`,
    body: tx.note,
    actorId: me.id,
    txId: tx.id,
    href: `/tx/${tx.id}`,
    createdAt: now,
  });
  return { db: { ...db, transactions, notifications }, result: ok(null) };
}

export function applyRemind(db: Db, userId: string, txId: string, now: string): { db: Db; result: Result<null> } {
  const me = userById(db, userId);
  const tx = db.transactions.find((item) => item.id === txId);
  if (!me || !tx || tx.status !== "pending" || tx.requesterId !== me.id) {
    return { db, result: err("You can't remind them about that.") };
  }
  if (tx.remindedAt && new Date(now).getTime() - new Date(tx.remindedAt).getTime() < 3600_000) {
    return { db, result: err("You already sent a reminder in the last hour.") };
  }
  const payer = userById(db, tx.senderId);
  const transactions = db.transactions.map((item) =>
    item.id === tx.id ? { ...item, remindedAt: now } : item,
  );
  const notifications = pushNotif(db.notifications, payer, {
    kind: "request",
    title: `${displayName(me)} reminded you`,
    body: `${formatRand(tx.amount)} · ${tx.note}`,
    actorId: me.id,
    txId: tx.id,
    href: `/tx/${tx.id}`,
    createdAt: now,
  });
  return { db: { ...db, transactions, notifications }, result: ok(null) };
}

export function applyLike(db: Db, userId: string, txId: string, now: string): { db: Db; result: Result<null> } {
  const me = userById(db, userId);
  const tx = db.transactions.find((item) => item.id === txId);
  if (!me || !tx || tx.status !== "completed") return { db, result: err("You can't like that.") };
  const liked = tx.likes.includes(me.id);
  const likes = liked ? tx.likes.filter((id) => id !== me.id) : [...tx.likes, me.id];
  const transactions = db.transactions.map((item) => (item.id === tx.id ? { ...item, likes } : item));
  let notifications = db.notifications;
  if (!liked) {
    const targets = [tx.senderId, tx.recipientId].filter((id): id is string => Boolean(id) && id !== me.id);
    for (const id of targets) {
      notifications = pushNotif(notifications, userById(db, id), {
        kind: "like",
        title: `${displayName(me)} liked a payment`,
        body: tx.note,
        actorId: me.id,
        txId: tx.id,
        href: `/tx/${tx.id}`,
        createdAt: now,
      });
    }
  }
  return { db: { ...db, transactions, notifications }, result: ok(null) };
}

export function applyComment(
  db: Db,
  userId: string,
  txId: string,
  text: string,
  now: string,
): { db: Db; result: Result<null> } {
  const me = userById(db, userId);
  const tx = db.transactions.find((item) => item.id === txId);
  if (!me || !tx || tx.status !== "completed") return { db, result: err("You can't comment on that.") };
  const body = text.trim();
  if (!body) return { db, result: err("Write a comment first.") };
  if (body.length > 200) return { db, result: err("Keep comments under 200 characters.") };
  const comment = { id: uid(), userId: me.id, text: body, createdAt: now };
  const transactions = db.transactions.map((item) =>
    item.id === tx.id ? { ...item, comments: [...item.comments, comment] } : item,
  );
  let notifications = db.notifications;
  const targets = [tx.senderId, tx.recipientId].filter((id): id is string => Boolean(id) && id !== me.id);
  for (const id of new Set(targets)) {
    notifications = pushNotif(notifications, userById(db, id), {
      kind: "comment",
      title: `${displayName(me)} commented`,
      body,
      actorId: me.id,
      txId: tx.id,
      href: `/tx/${tx.id}`,
      createdAt: now,
    });
  }
  return { db: { ...db, transactions, notifications }, result: ok(null) };
}

export function applyDeleteComment(
  db: Db,
  userId: string,
  txId: string,
  commentId: string,
): { db: Db; result: Result<null> } {
  const tx = db.transactions.find((item) => item.id === txId);
  const comment = tx?.comments.find((item) => item.id === commentId);
  if (!tx || !comment || comment.userId !== userId) return { db, result: err("You can't delete that comment.") };
  const transactions = db.transactions.map((item) =>
    item.id === tx.id ? { ...item, comments: item.comments.filter((entry) => entry.id !== commentId) } : item,
  );
  return { db: { ...db, transactions }, result: ok(null) };
}

export function applyTxPrivacy(
  db: Db,
  userId: string,
  txId: string,
  privacy: Privacy,
): { db: Db; result: Result<null> } {
  const tx = db.transactions.find((item) => item.id === txId);
  if (!tx || tx.status !== "completed" || tx.audienceOwnerId !== userId) {
    return { db, result: err("You can't change who sees this.") };
  }
  const transactions = db.transactions.map((item) => (item.id === tx.id ? { ...item, privacy } : item));
  return { db: { ...db, transactions }, result: ok(null) };
}

export function applyFriend(db: Db, userId: string, otherId: string, now: string): { db: Db; result: Result<"sent" | "accepted"> } {
  const me = userById(db, userId);
  const other = userById(db, otherId);
  if (!me || !other) return { db, result: err("We couldn't find that person.") };
  if (me.id === other.id) return { db, result: err("That's you.") };
  if (other.isBusiness) return { db, result: err("Businesses don't take friend requests. You can still pay them.") };
  if (isBlocked(db, me.id, other.id)) return { db, result: err("Unblock them first.") };
  const existing = db.friendships.find(
    (row) =>
      (row.fromId === me.id && row.toId === other.id) || (row.fromId === other.id && row.toId === me.id),
  );
  if (existing?.status === "accepted") return { db, result: err("You're already friends.") };
  if (existing?.status === "pending" && existing.fromId === me.id) {
    return { db, result: err("You already sent a request.") };
  }
  if (existing?.status === "pending" && existing.toId === me.id) {
    const friendships = db.friendships.map((row) =>
      row.id === existing.id ? { ...row, status: "accepted" as const } : row,
    );
    const notifications = pushNotif(db.notifications, other, {
      kind: "friend_accepted",
      title: `${displayName(me)} accepted your request`,
      body: "You're connected on Zera.",
      actorId: me.id,
      href: `/u/${me.username}`,
      createdAt: now,
    });
    return { db: { ...db, friendships, notifications }, result: ok("accepted") };
  }
  const friendships = [
    { id: uid(), fromId: me.id, toId: other.id, status: "pending" as const, createdAt: now },
    ...db.friendships,
  ];
  const notifications = pushNotif(db.notifications, other, {
    kind: "friend_request",
    title: `${displayName(me)} wants to connect`,
    body: "Accept to see more of each other's payments.",
    actorId: me.id,
    href: "/friends",
    createdAt: now,
  });
  return { db: { ...db, friendships, notifications }, result: ok("sent") };
}

export function applyAcceptFriend(
  db: Db,
  userId: string,
  friendshipId: string,
  now: string,
): { db: Db; result: Result<null> } {
  const me = userById(db, userId);
  const row = db.friendships.find((item) => item.id === friendshipId);
  if (!me || !row || row.status !== "pending" || row.toId !== me.id) {
    return { db, result: err("That request isn't waiting on you.") };
  }
  const other = userById(db, row.fromId);
  const friendships = db.friendships.map((item) =>
    item.id === row.id ? { ...item, status: "accepted" as const } : item,
  );
  const notifications = pushNotif(db.notifications, other, {
    kind: "friend_accepted",
    title: `${displayName(me)} accepted your request`,
    body: "You're connected on Zera.",
    actorId: me.id,
    href: `/u/${me.username}`,
    createdAt: now,
  });
  return { db: { ...db, friendships, notifications }, result: ok(null) };
}

export function applyDeclineFriend(db: Db, userId: string, friendshipId: string): { db: Db; result: Result<null> } {
  const row = db.friendships.find((item) => item.id === friendshipId);
  if (!row || row.status !== "pending" || row.toId !== userId) {
    return { db, result: err("That request isn't waiting on you.") };
  }
  return { db: { ...db, friendships: db.friendships.filter((item) => item.id !== row.id) }, result: ok(null) };
}

export function applyRemoveFriend(db: Db, userId: string, otherId: string): { db: Db; result: Result<null> } {
  const friendships = db.friendships.filter(
    (row) =>
      !(
        row.status === "accepted" &&
        ((row.fromId === userId && row.toId === otherId) || (row.fromId === otherId && row.toId === userId))
      ),
  );
  if (friendships.length === db.friendships.length) return { db, result: err("You aren't friends.") };
  return { db: { ...db, friendships }, result: ok(null) };
}

export function applyBlock(db: Db, userId: string, otherId: string): { db: Db; result: Result<null> } {
  const me = userById(db, userId);
  const other = userById(db, otherId);
  if (!me || !other || me.id === other.id) return { db, result: err("You can't block that account.") };
  const blocked = me.blocked.includes(other.id) ? me.blocked : [...me.blocked, other.id];
  const users = db.users.map((user) => (user.id === me.id ? { ...user, blocked } : user));
  const friendships = db.friendships.filter(
    (row) =>
      !(
        (row.fromId === me.id && row.toId === other.id) ||
        (row.fromId === other.id && row.toId === me.id)
      ),
  );
  const transactions = db.transactions.map((tx) => {
    if (tx.status !== "pending") return tx;
    const people = [tx.senderId, tx.recipientId, tx.requesterId];
    if (people.includes(me.id) && people.includes(other.id)) return { ...tx, status: "cancelled" as const };
    return tx;
  });
  return { db: { ...db, users, friendships, transactions }, result: ok(null) };
}

export function applyUnblock(db: Db, userId: string, otherId: string): { db: Db; result: Result<null> } {
  const me = userById(db, userId);
  if (!me) return { db, result: err("Log in first.") };
  return { db: withUser(db, { ...me, blocked: me.blocked.filter((id) => id !== otherId) }), result: ok(null) };
}

export function applyAddBank(
  db: Db,
  userId: string,
  input: { bank: string; accountType: "cheque" | "savings"; last4: string; holder: string },
): { db: Db; result: Result<null> } {
  const me = userById(db, userId);
  if (!me) return { db, result: err("Log in first.") };
  if (!input.bank) return { db, result: err("Choose a bank.") };
  if (!/^\d{4}$/.test(input.last4)) return { db, result: err("Enter the last 4 digits.") };
  if (input.holder.trim().length < 2) return { db, result: err("Enter the account holder name.") };
  if (me.banks.length >= 4) return { db, result: err("You can link up to 4 bank accounts.") };
  if (me.banks.some((bank) => bank.bank === input.bank && bank.last4 === input.last4)) {
    return { db, result: err("That account is already linked.") };
  }
  const bank: BankAccount = {
    id: uid(),
    bank: input.bank,
    accountType: input.accountType,
    last4: input.last4,
    holder: input.holder.trim(),
    verified: false,
    microA: 10 + Math.floor(Math.random() * 40),
    microB: 50 + Math.floor(Math.random() * 49),
    verifyAttempts: 0,
  };
  return { db: withUser(db, { ...me, banks: [...me.banks, bank] }), result: ok(null) };
}

export function applyVerifyBank(
  db: Db,
  userId: string,
  bankId: string,
  a: number,
  b: number,
): { db: Db; result: Result<null> } {
  const me = userById(db, userId);
  const bank = me?.banks.find((item) => item.id === bankId);
  if (!me || !bank) return { db, result: err("We couldn't find that account.") };
  if (bank.verified) return { db, result: err("That account is already verified.") };
  if (bank.verifyAttempts >= 5) {
    return { db, result: err("Too many tries. Remove the account and add it again.") };
  }
  const match = (a === bank.microA && b === bank.microB) || (a === bank.microB && b === bank.microA);
  const banks = me.banks.map((item) =>
    item.id === bank.id
      ? { ...item, verified: match, verifyAttempts: match ? 0 : item.verifyAttempts + 1 }
      : item,
  );
  const next = withUser(db, { ...me, banks });
  if (!match) {
    const left = 5 - (bank.verifyAttempts + 1);
    return { db: next, result: err(left > 0 ? `Those amounts don't match. ${left} tries left.` : "Too many tries. Remove the account and add it again.") };
  }
  return { db: next, result: ok(null) };
}

export function applyRemoveBank(db: Db, userId: string, bankId: string): { db: Db; result: Result<null> } {
  const me = userById(db, userId);
  if (!me) return { db, result: err("Log in first.") };
  return { db: withUser(db, { ...me, banks: me.banks.filter((bank) => bank.id !== bankId) }), result: ok(null) };
}

export function applyAddCard(
  db: Db,
  userId: string,
  input: { brand: "visa" | "mastercard"; last4: string; expiry: string; isCredit: boolean; now: string },
): { db: Db; result: Result<null> } {
  const me = userById(db, userId);
  if (!me) return { db, result: err("Log in first.") };
  if (!/^\d{4}$/.test(input.last4)) return { db, result: err("Enter the last 4 digits.") };
  if (!expiryOk(input.expiry, input.now)) return { db, result: err("Enter a future expiry as MM/YY.") };
  if (me.linkedCards.length >= 4) return { db, result: err("You can link up to 4 cards.") };
  if (me.linkedCards.some((card) => card.last4 === input.last4 && card.brand === input.brand)) {
    return { db, result: err("That card is already linked.") };
  }
  return {
    db: withUser(db, {
      ...me,
      linkedCards: [
        ...me.linkedCards,
        { id: uid(), brand: input.brand, last4: input.last4, expiry: input.expiry, isCredit: input.isCredit },
      ],
    }),
    result: ok(null),
  };
}

export function applyRemoveCard(db: Db, userId: string, cardId: string): { db: Db; result: Result<null> } {
  const me = userById(db, userId);
  if (!me) return { db, result: err("Log in first.") };
  return {
    db: withUser(db, { ...me, linkedCards: me.linkedCards.filter((card) => card.id !== cardId) }),
    result: ok(null),
  };
}

export function applyAddMoney(
  db: Db,
  userId: string,
  bankId: string,
  amount: number,
  now: string,
): { db: Db; result: Result<null> } {
  const me = userById(db, userId);
  const bank = me?.banks.find((item) => item.id === bankId);
  if (!me || !bank) return { db, result: err("Choose a bank account.") };
  if (!bank.verified) return { db, result: err("Verify that account first.") };
  if (amount < MIN_TRANSFER || amount > MAX_ADD) {
    return { db, result: err(`Add between ${formatRand(MIN_TRANSFER)} and ${formatRand(MAX_ADD)}.`) };
  }
  const user = { ...me, balance: me.balance + amount };
  return {
    db: {
      ...withUser(db, user),
      transfers: [
        {
          id: uid(),
          userId: me.id,
          direction: "in",
          amount,
          fee: 0,
          counterparty: `${bank.bank} ••${bank.last4}`,
          status: "completed",
          createdAt: now,
          availableAt: now,
          kind: "add",
        },
        ...db.transfers,
      ],
    },
    result: ok(null),
  };
}

export function applyCashOut(
  db: Db,
  userId: string,
  bankId: string,
  amount: number,
  speed: "standard" | "instant",
  now: string,
): { db: Db; result: Result<null> } {
  const me = userById(db, userId);
  const bank = me?.banks.find((item) => item.id === bankId);
  if (!me || !bank) return { db, result: err("Choose a bank account.") };
  if (!bank.verified) return { db, result: err("Verify that account first.") };
  if (amount < MIN_TRANSFER || amount > MAX_TRANSFER) {
    return { db, result: err(`Cash out between ${formatRand(MIN_TRANSFER)} and ${formatRand(MAX_TRANSFER)}.`) };
  }
  if (speed === "instant" && amount < MIN_INSTANT) {
    return { db, result: err(`Instant transfers start at ${formatRand(MIN_INSTANT)}.`) };
  }
  const fee = speed === "instant" ? instantFee(amount) : 0;
  if (me.balance < amount + fee) return { db, result: err("Not enough in your Zera balance for that transfer.") };
  const available = new Date(now);
  if (speed === "standard") available.setSeconds(available.getSeconds() + 30);
  return {
    db: {
      ...withUser(db, { ...me, balance: me.balance - amount - fee }),
      transfers: [
        {
          id: uid(),
          userId: me.id,
          direction: "out",
          amount,
          fee,
          counterparty: `${bank.bank} ••${bank.last4}`,
          status: speed === "instant" ? "completed" : "processing",
          createdAt: now,
          availableAt: available.toISOString(),
          kind: "cashout",
        },
        ...db.transfers,
      ],
    },
    result: ok(null),
  };
}

export function settleTransfers(db: Db, nowIso: string): Db {
  let changed = false;
  let notifications = db.notifications;
  const transfers = db.transfers.map((transfer) => {
    if (transfer.status === "processing" && new Date(transfer.availableAt).getTime() <= new Date(nowIso).getTime()) {
      changed = true;
      const user = userById(db, transfer.userId);
      notifications = pushNotif(notifications, user, {
        kind: "cashout",
        title: "Your transfer arrived",
        body: `${formatRand(transfer.amount)} is on its way to ${transfer.counterparty}.`,
        href: "/wallet",
        createdAt: nowIso,
      });
      return { ...transfer, status: "completed" as const };
    }
    return transfer;
  });
  if (!changed) return db;
  return { ...db, transfers, notifications };
}

function randomPin(): string {
  return String(1000 + Math.floor(Math.random() * 9000));
}

function issuePlastic() {
  const number = makeCardNumber();
  return {
    number,
    last4: number.slice(-4),
    expiry: "08/30",
    cvv: String(100 + Math.floor(Math.random() * 900)),
    pin: randomPin(),
    frozen: false,
  };
}

export function applyIssueDebit(db: Db, userId: string): { db: Db; result: Result<{ pin: string }> } {
  const me = userById(db, userId);
  if (!me) return { db, result: err("Log in first.") };
  if (me.debit) return { db, result: err("You already have a Zera debit card.") };
  const plastic = issuePlastic();
  return {
    db: withUser(db, {
      ...me,
      debit: { ...plastic, physical: "none" },
    }),
    result: ok({ pin: plastic.pin }),
  };
}

export function applyFreezeDebit(db: Db, userId: string, frozen: boolean): { db: Db; result: Result<null> } {
  const me = userById(db, userId);
  if (!me?.debit) return { db, result: err("Get a Zera debit card first.") };
  return { db: withUser(db, { ...me, debit: { ...me.debit, frozen } }), result: ok(null) };
}

export function applyDebitPin(db: Db, userId: string, pin: string): { db: Db; result: Result<null> } {
  const me = userById(db, userId);
  if (!me?.debit) return { db, result: err("Get a Zera debit card first.") };
  if (!/^\d{4}$/.test(pin)) return { db, result: err("PIN must be 4 digits.") };
  return { db: withUser(db, { ...me, debit: { ...me.debit, pin } }), result: ok(null) };
}

export function applyOrderPhysical(db: Db, userId: string, now: string): { db: Db; result: Result<null> } {
  const me = userById(db, userId);
  if (!me?.debit) return { db, result: err("Get a virtual card first.") };
  if (me.debit.physical === "ordered") return { db, result: err("Your physical card is already on the way.") };
  return {
    db: withUser(db, { ...me, debit: { ...me.debit, physical: "ordered", orderedAt: now } }),
    result: ok(null),
  };
}

export function applyReplaceDebit(db: Db, userId: string): { db: Db; result: Result<{ pin: string }> } {
  const me = userById(db, userId);
  if (!me?.debit) return { db, result: err("Get a Zera debit card first.") };
  const plastic = issuePlastic();
  return {
    db: withUser(db, {
      ...me,
      debit: { ...me.debit, ...plastic, frozen: false, physical: me.debit.physical },
    }),
    result: ok({ pin: plastic.pin }),
  };
}

export function applyCredit(db: Db, userId: string, now: string): { db: Db; result: Result<{ pin: string }> } {
  const me = userById(db, userId);
  if (!me) return { db, result: err("Log in first.") };
  if (!me.verified) return { db, result: err("Verify your identity before you apply for Zera Credit.") };
  if (me.credit) return { db, result: err("You already have Zera Credit.") };
  const plastic = issuePlastic();
  return {
    db: withUser(db, {
      ...me,
      credit: {
        number: plastic.number,
        last4: plastic.last4,
        expiry: plastic.expiry,
        cvv: plastic.cvv,
        pin: plastic.pin,
        frozen: false,
        limit: CREDIT_LIMIT,
        statement: 0,
        apr: CREDIT_APR,
        dueDate: addDays(now, 25),
        openedAt: now,
      },
    }),
    result: ok({ pin: plastic.pin }),
  };
}

export function applyFreezeCredit(db: Db, userId: string, frozen: boolean): { db: Db; result: Result<null> } {
  const me = userById(db, userId);
  if (!me?.credit) return { db, result: err("You don't have Zera Credit yet.") };
  return { db: withUser(db, { ...me, credit: { ...me.credit, frozen } }), result: ok(null) };
}

export function applyCreditPin(db: Db, userId: string, pin: string): { db: Db; result: Result<null> } {
  const me = userById(db, userId);
  if (!me?.credit) return { db, result: err("You don't have Zera Credit yet.") };
  if (!/^\d{4}$/.test(pin)) return { db, result: err("PIN must be 4 digits.") };
  return { db: withUser(db, { ...me, credit: { ...me.credit, pin } }), result: ok(null) };
}

function cashbackFor(user: User, merchant: string, amount: number): { cents: number; offerId?: string } {
  const offer = OFFERS.find((item) => item.merchant === merchant && user.offers.includes(item.id));
  if (!offer) return { cents: 0 };
  const raw = offer.flat ?? Math.round(amount * (offer.rate ?? 0));
  return { cents: Math.min(amount, Math.max(0, raw)), offerId: offer.id };
}

export function applyMerchantPay(
  db: Db,
  userId: string,
  input: { merchant: string; category: string; amount: number; card: "debit" | "credit"; now: string },
): { db: Db; result: Result<{ cashback: number }> } {
  const me = userById(db, userId);
  if (!me) return { db, result: err("Log in first.") };
  if (input.amount < MIN_PAYMENT || input.amount > MAX_PAYMENT) {
    return { db, result: err(`Pay between ${formatRand(MIN_PAYMENT)} and ${formatRand(MAX_PAYMENT)}.`) };
  }
  const reward = cashbackFor(me, input.merchant, input.amount);
  let next = me;
  if (input.card === "debit") {
    if (!me.debit) return { db, result: err("Get a Zera debit card first.") };
    if (me.debit.frozen) return { db, result: err("Your debit card is frozen.") };
    if (me.balance < input.amount) return { db, result: err("Your debit card spends your Zera balance, and it's short.") };
    next = { ...me, balance: me.balance - input.amount + reward.cents };
  } else {
    if (!me.credit) return { db, result: err("Apply for Zera Credit first.") };
    if (me.credit.frozen) return { db, result: err("Your credit card is frozen.") };
    if (me.credit.statement + input.amount > me.credit.limit) {
      return { db, result: err("That would go over your credit limit.") };
    }
    next = {
      ...me,
      balance: me.balance + reward.cents,
      credit: { ...me.credit, statement: me.credit.statement + input.amount },
    };
  }
  if (reward.offerId) {
    next = {
      ...next,
      offers: next.offers.filter((id) => id !== reward.offerId),
      usedOffers: [...next.usedOffers, reward.offerId],
    };
  }
  let notifications = db.notifications;
  if (reward.cents > 0) {
    notifications = pushNotif(notifications, next, {
      kind: "cashback",
      title: `${formatRand(reward.cents)} cash back`,
      body: `From your ${input.merchant} offer.`,
      href: "/offers",
      createdAt: input.now,
    });
  }
  return {
    db: {
      ...withUser(db, next),
      notifications,
      cardPurchases: [
        {
          id: uid(),
          userId: me.id,
          merchant: input.merchant,
          category: input.category,
          amount: input.amount,
          cashback: reward.cents,
          card: input.card,
          createdAt: input.now,
        },
        ...db.cardPurchases,
      ],
    },
    result: ok({ cashback: reward.cents }),
  };
}

export function applyPayStatement(
  db: Db,
  userId: string,
  amount: number,
  funding: FundingChoice,
  now: string,
): { db: Db; result: Result<null> } {
  const me = userById(db, userId);
  if (!me?.credit) return { db, result: err("You don't have a statement to pay.") };
  if (amount < MIN_PAYMENT) return { db, result: err(`The minimum payment is ${formatRand(MIN_PAYMENT)}.`) };
  if (amount > me.credit.statement) return { db, result: err("That's more than your statement balance.") };
  if (funding.kind === "card") return { db, result: err("Pay a statement from your balance or a bank.") };
  const charged = takeFunds(me, amount, funding);
  if ("error" in charged) return { db, result: err(charged.error) };
  const user: User = {
    ...charged.user,
    credit: {
      ...me.credit,
      statement: me.credit.statement - amount,
      dueDate: me.credit.statement - amount === 0 ? addDays(now, 30) : me.credit.dueDate,
    },
  };
  return {
    db: {
      ...withUser(db, user),
      transfers: [
        {
          id: uid(),
          userId: me.id,
          direction: "out",
          amount,
          fee: 0,
          counterparty: charged.label,
          status: "completed",
          createdAt: now,
          availableAt: now,
          kind: "credit-payment",
        },
        ...db.transfers,
      ],
    },
    result: ok(null),
  };
}

export function applyToggleOffer(db: Db, userId: string, offerId: string): { db: Db; result: Result<null> } {
  const me = userById(db, userId);
  if (!me) return { db, result: err("Log in first.") };
  if (!OFFERS.some((offer) => offer.id === offerId)) return { db, result: err("That offer isn't available.") };
  if (me.usedOffers.includes(offerId)) return { db, result: err("You've already used this offer.") };
  const offers = me.offers.includes(offerId)
    ? me.offers.filter((id) => id !== offerId)
    : [...me.offers, offerId];
  return { db: withUser(db, { ...me, offers }), result: ok(null) };
}

export function applyBuyCrypto(
  db: Db,
  userId: string,
  coin: Coin,
  amount: number,
  now: string,
): { db: Db; result: Result<{ coins: number }> } {
  const me = userById(db, userId);
  if (!me) return { db, result: err("Log in first.") };
  if (amount < CRYPTO_MIN) return { db, result: err(`Buy at least ${formatRand(CRYPTO_MIN)} at a time.`) };
  const fee = Math.round(amount * CRYPTO_FEE);
  if (me.balance < amount + fee) return { db, result: err("Not enough in your Zera balance.") };
  const price = livePrice(db.prices[coin], now, coin === "btc" ? 1 : coin === "eth" ? 2 : 3);
  const coins = amount / 100 / price;
  return {
    db: withUser(db, {
      ...me,
      balance: me.balance - amount - fee,
      crypto: { ...me.crypto, [coin]: me.crypto[coin] + coins },
    }),
    result: ok({ coins }),
  };
}

export function applySellCrypto(
  db: Db,
  userId: string,
  coin: Coin,
  amount: number,
  now: string,
): { db: Db; result: Result<{ coins: number }> } {
  const me = userById(db, userId);
  if (!me) return { db, result: err("Log in first.") };
  if (amount < CRYPTO_MIN) return { db, result: err(`Sell at least ${formatRand(CRYPTO_MIN)} at a time.`) };
  const price = livePrice(db.prices[coin], now, coin === "btc" ? 1 : coin === "eth" ? 2 : 3);
  const coins = amount / 100 / price;
  if (me.crypto[coin] + 1e-12 < coins) {
    return { db, result: err(`You don't hold enough ${coinName(coin)} for that.`) };
  }
  const proceeds = amount - Math.round(amount * CRYPTO_FEE);
  return {
    db: withUser(db, {
      ...me,
      balance: me.balance + proceeds,
      crypto: { ...me.crypto, [coin]: me.crypto[coin] - coins },
    }),
    result: ok({ coins }),
  };
}

export function applyVerifyId(db: Db, userId: string, idNumber: string): { db: Db; result: Result<null> } {
  const me = userById(db, userId);
  if (!me) return { db, result: err("Log in first.") };
  if (me.verified) return { db, result: err("You're already verified.") };
  if (!validSaId(idNumber)) return { db, result: err("That doesn't look like a valid South African ID number.") };
  return {
    db: withUser(db, { ...me, verified: true, idNumber: `•••••••••${idNumber.slice(-4)}` }),
    result: ok(null),
  };
}

export function applyDispute(
  db: Db,
  userId: string,
  input: { txId?: string; reason: string; details: string; now: string },
): { db: Db; result: Result<null> } {
  const reason = input.reason.trim();
  const details = input.details.trim();
  if (!reason) return { db, result: err("Choose a reason.") };
  if (details.length < 8) return { db, result: err("Add a few details so we know what happened.") };
  if (details.length > 500) return { db, result: err("Keep it under 500 characters.") };
  return {
    db: {
      ...db,
      disputes: [
        { id: uid(), userId, txId: input.txId, reason, details, status: "open", createdAt: input.now },
        ...db.disputes,
      ],
    },
    result: ok(null),
  };
}

export function applyTicket(
  db: Db,
  userId: string,
  topic: string,
  message: string,
  now: string,
): { db: Db; result: Result<null> } {
  const body = message.trim();
  if (body.length < 8) return { db, result: err("Tell us a bit more.") };
  const reply = SUPPORT_REPLIES[topic] ?? SUPPORT_REPLIES["Something else"];
  return {
    db: {
      ...db,
      tickets: [
        {
          id: uid(),
          userId,
          topic,
          message: body,
          status: "replied",
          reply: `${reply} This reply is automatic in the demo.`,
          createdAt: now,
        },
        ...db.tickets,
      ],
    },
    result: ok(null),
  };
}

export function applyMarkRead(db: Db, userId: string, id: string): Db {
  return {
    ...db,
    notifications: db.notifications.map((item) =>
      item.id === id && item.userId === userId ? { ...item, read: true } : item,
    ),
  };
}

export function applyMarkAll(db: Db, userId: string): Db {
  return {
    ...db,
    notifications: db.notifications.map((item) =>
      item.userId === userId ? { ...item, read: true } : item,
    ),
  };
}
