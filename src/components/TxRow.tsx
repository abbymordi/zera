import { Heart, MessageCircle } from "lucide-react";
import { Link } from "react-router-dom";
import type { Transaction } from "../types";
import { displayName, formatRand, timeAgo } from "../lib/format";
import { useZera } from "../store/ZeraContext";
import { privacyLabel } from "./ui";
import { Avatar } from "./ui";

export function TxRow({ tx }: { tx: Transaction }) {
  const { me, userById, toggleLike } = useZera();
  const sender = userById(tx.senderId);
  const recipient = userById(tx.recipientId);
  if (!sender || !recipient || !me) return null;
  const mine = tx.senderId === me.id;
  const incoming = tx.recipientId === me.id;
  const liked = tx.likes.includes(me.id);
  return (
    <article className="tx">
      <Link className="tx-open" to={`/tx/${tx.id}`} aria-label={`${displayName(sender)} paid ${displayName(recipient)}`} />
      <Avatar user={sender} />
      <div className="tx-main">
        <div className="tx-top">
          <p>
            <Link to={`/u/${sender.username}`}>{displayName(sender)}</Link>
            {" paid "}
            <Link to={`/u/${recipient.username}`}>{displayName(recipient)}</Link>
          </p>
          <strong className={incoming && !mine ? "in" : ""}>{formatRand(tx.amount)}</strong>
        </div>
        <p className="tx-note">{tx.note}</p>
        <div className="tx-meta">
          <span>
            {timeAgo(tx.createdAt)} · {privacyLabel(tx.privacy)}
          </span>
          <span className="tx-actions">
            <button
              type="button"
              className={liked ? "icon-hit on" : "icon-hit"}
              aria-pressed={liked}
              aria-label={liked ? "Unlike" : "Like"}
              onClick={() => toggleLike(tx.id)}
            >
              <Heart size={16} fill={liked ? "currentColor" : "none"} />
              {tx.likes.length > 0 ? tx.likes.length : ""}
            </button>
            <Link to={`/tx/${tx.id}`} className="icon-hit" aria-label="Comments">
              <MessageCircle size={16} />
              {tx.comments.length > 0 ? tx.comments.length : ""}
            </Link>
          </span>
        </div>
      </div>
    </article>
  );
}
