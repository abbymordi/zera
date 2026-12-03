import type { Db, Transaction, User } from "../types";
import { WEEKLY_UNVERIFIED, WEEKLY_VERIFIED } from "./format";

export function userById(db: Db, id?: string | null): User | null {
  if (!id) return null;
  return db.users.find((user) => user.id === id) ?? null;
}

export function userByUsername(db: Db, username: string): User | null {
  const handle = username.trim().toLowerCase().replace(/^@/, "");
  return db.users.find((user) => user.username === handle) ?? null;
}

export function areFriends(db: Db, a: string, b: string): boolean {
  return db.friendships.some(
    (row) =>
      row.status === "accepted" &&
      ((row.fromId === a && row.toId === b) || (row.fromId === b && row.toId === a)),
  );
}

export function isBlocked(db: Db, a: string, b: string): boolean {
  const left = userById(db, a);
  const right = userById(db, b);
  return Boolean(left?.blocked.includes(b) || right?.blocked.includes(a));
}

export type Relationship = "self" | "friends" | "incoming" | "outgoing" | "none" | "blocked";

export function relationship(db: Db, meId: string, otherId: string): Relationship {
  if (meId === otherId) return "self";
  if (isBlocked(db, meId, otherId)) return "blocked";
  const row = db.friendships.find(
    (item) =>
      (item.fromId === meId && item.toId === otherId) ||
      (item.fromId === otherId && item.toId === meId),
  );
  if (!row) return "none";
  if (row.status === "accepted") return "friends";
  return row.fromId === meId ? "outgoing" : "incoming";
}

export function friendshipBetween(db: Db, a: string, b: string) {
  return (
    db.friendships.find(
      (item) =>
        (item.fromId === a && item.toId === b) || (item.fromId === b && item.toId === a),
    ) ?? null
  );
}

export function weeklyLimit(user: User): number {
  return user.verified ? WEEKLY_VERIFIED : WEEKLY_UNVERIFIED;
}

export function weeklySpent(db: Db, userId: string, nowIso: string): number {
  const start = new Date(nowIso).getTime() - 7 * 24 * 3600 * 1000;
  return db.transactions.reduce((sum, tx) => {
    if (tx.status !== "completed" || tx.senderId !== userId) return sum;
    const when = new Date(tx.completedAt ?? tx.createdAt).getTime();
    return when >= start ? sum + tx.amount : sum;
  }, 0);
}

function byNewest(a: { createdAt: string }, b: { createdAt: string }): number {
  return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
}

export function homeFeed(db: Db, viewerId: string): Transaction[] {
  return db.transactions
    .filter((tx) => {
      if (tx.status !== "completed" || !tx.senderId) return false;
      if (isBlocked(db, viewerId, tx.senderId) || isBlocked(db, viewerId, tx.recipientId)) return false;
      if (tx.senderId === viewerId || tx.recipientId === viewerId) return true;
      if (tx.privacy === "private") return false;
      if (tx.privacy === "public") {
        return areFriends(db, viewerId, tx.senderId) || areFriends(db, viewerId, tx.recipientId);
      }
      return areFriends(db, viewerId, tx.audienceOwnerId);
    })
    .sort(byNewest);
}

export function profileFeed(db: Db, profileId: string, viewerId: string): Transaction[] {
  return db.transactions
    .filter((tx) => {
      if (tx.status !== "completed") return false;
      if (tx.senderId !== profileId && tx.recipientId !== profileId) return false;
      if (viewerId === profileId || viewerId === tx.senderId || viewerId === tx.recipientId) return true;
      if (isBlocked(db, viewerId, profileId)) return false;
      if (tx.privacy === "private") return false;
      if (tx.privacy === "public") return true;
      return areFriends(db, viewerId, tx.audienceOwnerId);
    })
    .sort(byNewest);
}

export function between(db: Db, a: string, b: string): Transaction[] {
  return db.transactions
    .filter((tx) => {
      const ids = [tx.senderId, tx.recipientId, tx.requesterId];
      return ids.includes(a) && ids.includes(b) && (tx.status === "completed" || tx.status === "pending");
    })
    .sort(byNewest);
}

export function incomingRequests(db: Db, userId: string): Transaction[] {
  return db.transactions.filter((tx) => tx.status === "pending" && tx.senderId === userId).sort(byNewest);
}

export function outgoingRequests(db: Db, userId: string): Transaction[] {
  return db.transactions
    .filter((tx) => tx.status === "pending" && tx.requesterId === userId)
    .sort(byNewest);
}

export function searchUsers(db: Db, viewerId: string, query: string): User[] {
  const needle = query.trim().toLowerCase().replace(/^@/, "");
  if (!needle) return [];
  return db.users
    .filter((user) => {
      if (user.id === viewerId || isBlocked(db, viewerId, user.id)) return false;
      const hay = `${user.firstName} ${user.lastName} ${user.username} ${user.phone} ${user.city}`.toLowerCase();
      return hay.includes(needle);
    })
    .slice(0, 20);
}

export function suggestions(db: Db, viewerId: string): User[] {
  return db.users
    .filter(
      (user) =>
        !user.isBusiness && user.id !== viewerId && relationship(db, viewerId, user.id) === "none",
    )
    .slice(0, 6);
}

export function friendUsers(db: Db, userId: string): User[] {
  const ids = new Set<string>();
  for (const row of db.friendships) {
    if (row.status !== "accepted") continue;
    if (row.fromId === userId) ids.add(row.toId);
    if (row.toId === userId) ids.add(row.fromId);
  }
  return db.users.filter((user) => ids.has(user.id));
}

export function canOpenTx(db: Db, tx: Transaction, viewerId: string): boolean {
  if (tx.senderId === viewerId || tx.recipientId === viewerId || tx.requesterId === viewerId) return true;
  if (tx.status !== "completed" || !tx.senderId) return false;
  if (isBlocked(db, viewerId, tx.senderId) || isBlocked(db, viewerId, tx.recipientId)) return false;
  if (tx.privacy === "private") return false;
  if (tx.privacy === "public") return true;
  return areFriends(db, viewerId, tx.audienceOwnerId);
}
