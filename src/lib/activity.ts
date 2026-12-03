import type { Db } from "../types";
import { formatRand } from "./format";
import { userById } from "./social";

export type ActivityKind = "sent" | "received" | "request" | "card" | "transfer";

export interface Activity {
  id: string;
  date: string;
  title: string;
  subtitle: string;
  amount: number;
  signed: boolean;
  href?: string;
  kind: ActivityKind;
  status?: string;
}

export function activityFor(db: Db, userId: string): Activity[] {
  const me = userById(db, userId);
  if (!me) return [];
  const rows: Activity[] = [];

  for (const tx of db.transactions) {
    const involved = tx.senderId === userId || tx.recipientId === userId || tx.requesterId === userId;
    if (!involved) continue;
    if (tx.status === "completed" && tx.senderId && tx.recipientId) {
      const sent = tx.senderId === userId;
      const other = userById(db, sent ? tx.recipientId : tx.senderId);
      const name = other ? `${other.firstName} ${other.lastName}`.trim() : "Someone";
      rows.push({
        id: tx.id,
        date: tx.completedAt ?? tx.createdAt,
        title: sent ? `Paid ${name}` : `${name} paid you`,
        subtitle: tx.note,
        amount: sent ? -tx.amount : tx.amount,
        signed: true,
        href: `/tx/${tx.id}`,
        kind: sent ? "sent" : "received",
        status: "Completed",
      });
    } else if (tx.requesterId) {
      const outgoing = tx.requesterId === userId;
      const otherId = outgoing ? tx.senderId : tx.requesterId;
      const other = userById(db, otherId);
      const name = other ? `${other.firstName} ${other.lastName}`.trim() : "Someone";
      rows.push({
        id: tx.id,
        date: tx.createdAt,
        title: outgoing ? `You requested ${name}` : `${name} requested`,
        subtitle: `${tx.note} · ${tx.status}`,
        amount: outgoing ? tx.amount : -tx.amount,
        signed: false,
        href: `/tx/${tx.id}`,
        kind: "request",
        status: tx.status,
      });
    }
  }

  for (const purchase of db.cardPurchases) {
    if (purchase.userId !== userId) continue;
    rows.push({
      id: purchase.id,
      date: purchase.createdAt,
      title: purchase.merchant,
      subtitle: `${purchase.category} · Zera ${purchase.card}${purchase.cashback ? ` · ${formatRand(purchase.cashback)} back` : ""}`,
      amount: -purchase.amount,
      signed: true,
      href: "/card",
      kind: "card",
      status: "Card",
    });
  }

  for (const transfer of db.transfers) {
    if (transfer.userId !== userId) continue;
    const inbound = transfer.direction === "in";
    const label =
      transfer.kind === "add" ? "Added money" : transfer.kind === "cashout" ? "Cash out" : "Credit card payment";
    rows.push({
      id: transfer.id,
      date: transfer.createdAt,
      title: label,
      subtitle: `${transfer.counterparty} · ${transfer.status === "processing" ? "On the way" : "Done"}${transfer.fee ? ` · fee ${formatRand(transfer.fee)}` : ""}`,
      amount: inbound ? transfer.amount : -(transfer.amount + transfer.fee),
      signed: true,
      href: "/wallet",
      kind: "transfer",
      status: transfer.status,
    });
  }

  return rows.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}
