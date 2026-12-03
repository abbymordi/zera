import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Heart, Trash2 } from "lucide-react";
import { FundingPicker } from "../components/FundingPicker";
import { Avatar, ErrorNote, Field, Screen, privacyLabel } from "../components/ui";
import { appUrl, displayName, formatRand, fullDate } from "../lib/format";
import { canOpenTx } from "../lib/social";
import { useZera } from "../store/ZeraContext";
import type { FundingChoice, Privacy } from "../types";

export function TxPage() {
  const { id = "" } = useParams();
  const {
    db, me, userById, toggleLike, comment, deleteComment, setTxPrivacy,
    payRequest, declineRequest, cancelRequest, remind, dispute, toast,
  } = useZera();
  const [text, setText] = useState("");
  const [funding, setFunding] = useState<FundingChoice>({ kind: "balance" });
  const [showPay, setShowPay] = useState(false);
  const [reason, setReason] = useState("I didn't authorise this");
  const [details, setDetails] = useState("");
  const [reporting, setReporting] = useState(false);
  const [error, setError] = useState("");
  if (!me) return null;
  const tx = db.transactions.find((item) => item.id === id);
  if (!tx || !canOpenTx(db, tx, me.id)) {
    return <Screen title="Payment" backTo="/home"><p className="muted">This payment is private, or it isn't in your world.</p></Screen>;
  }
  const sender = userById(tx.senderId);
  const recipient = userById(tx.recipientId);
  const requester = userById(tx.requesterId);
  const liked = tx.likes.includes(me.id);
  const iPay = tx.status === "pending" && tx.senderId === me.id;
  const iAsked = tx.status === "pending" && tx.requesterId === me.id;

  const share = async () => {
    const url = appUrl(`/tx/${tx.id}`);
    const line = tx.status === "completed" && sender && recipient
      ? `${displayName(sender)} paid ${displayName(recipient)} ${formatRand(tx.amount)} for ${tx.note}`
      : tx.note;
    try {
      await navigator.clipboard.writeText(`${line} ${url}`);
      toast("Copied.");
    } catch {
      toast(line);
    }
  };

  return (
    <Screen title="Payment" backTo="/home" action={<button className="btn btn-ghost btn-small" type="button" onClick={share}>Copy</button>}>
      <div className="stack">
        <p className="fine" style={{ textAlign: "center" }}>{tx.status === "completed" ? "Paid" : tx.status}</p>
        <p className="amount-lg" style={{ textAlign: "center" }}>{formatRand(tx.amount)}</p>
        <p style={{ textAlign: "center", fontSize: 18 }}>{tx.note}</p>
        {sender && recipient ? (
          <div className="spread card">
            <Link className="row" to={`/u/${tx.status === "pending" && requester ? requester.username : sender.username}`}>
              <Avatar user={tx.status === "pending" && requester ? requester : sender} size={36} />
              {displayName(tx.status === "pending" && requester ? requester : sender)}
            </Link>
            <span className="fine">{tx.status === "pending" ? "requested from" : "paid"}</span>
            <Link className="row" to={`/u/${tx.status === "pending" ? sender.username : recipient.username}`}>
              {displayName(tx.status === "pending" ? sender : recipient)}
              <Avatar user={tx.status === "pending" ? sender : recipient} size={36} />
            </Link>
          </div>
        ) : null}
        <p className="fine" style={{ textAlign: "center" }}>
          {fullDate(tx.completedAt ?? tx.createdAt)}
          {tx.fundingLabel ? ` · ${tx.fundingLabel}` : ""}
          {tx.fee ? ` · fee ${formatRand(tx.fee)}` : ""}
        </p>
        {iPay ? (
          <div className="stack">
            <p className="muted">{requester ? displayName(requester) : "Someone"} is waiting on this.</p>
            {showPay ? (
              <>
                <FundingPicker user={me} value={funding} onChange={setFunding} amount={tx.amount} />
                <ErrorNote>{error}</ErrorNote>
                <button className="btn btn-primary btn-full" type="button" onClick={() => {
                  const result = payRequest(tx.id, funding);
                  if (!result.ok) setError(result.error);
                }}>Pay {formatRand(tx.amount)}</button>
              </>
            ) : (
              <div className="row">
                <button className="btn btn-ghost" type="button" onClick={() => declineRequest(tx.id)}>Decline</button>
                <button className="btn btn-primary" type="button" onClick={() => setShowPay(true)}>Pay</button>
              </div>
            )}
          </div>
        ) : null}
        {iAsked ? (
          <div className="row">
            <button className="btn btn-soft" type="button" onClick={() => remind(tx.id)}>Remind</button>
            <button className="btn btn-danger" type="button" onClick={() => cancelRequest(tx.id)}>Cancel request</button>
          </div>
        ) : null}
        {tx.status === "completed" ? (
          <>
            <div className="row">
              <button className={liked ? "icon-hit on" : "icon-hit"} type="button" onClick={() => toggleLike(tx.id)}>
                <Heart size={18} fill={liked ? "currentColor" : "none"} /> {tx.likes.length} {tx.likes.length === 1 ? "like" : "likes"}
              </button>
            </div>
            {tx.audienceOwnerId === me.id ? (
              <div>
                <p className="fine">Who can see this</p>
                <div className="chips" style={{ marginTop: 8 }}>
                  {(["public", "friends", "private"] as Privacy[]).map((item) => (
                    <button key={item} className={tx.privacy === item ? "chip on" : "chip"} type="button" onClick={() => setTxPrivacy(tx.id, item)}>
                      {privacyLabel(item)}
                    </button>
                  ))}
                </div>
              </div>
            ) : <p className="fine">{privacyLabel(tx.privacy)}</p>}
            <div>
              {tx.comments.map((entry) => {
                const author = userById(entry.userId);
                if (!author) return null;
                return (
                  <div className="comment" key={entry.id}>
                    <Avatar user={author} size={32} />
                    <div style={{ flex: 1 }}>
                      <strong>{displayName(author)}</strong>
                      <p>{entry.text}</p>
                    </div>
                    {entry.userId === me.id ? (
                      <button className="icon-hit" type="button" aria-label="Delete comment" onClick={() => deleteComment(tx.id, entry.id)}>
                        <Trash2 size={16} />
                      </button>
                    ) : null}
                  </div>
                );
              })}
              <form className="row" style={{ marginTop: 8 }} onSubmit={(event) => {
                event.preventDefault();
                const result = comment(tx.id, text);
                if (result.ok) setText("");
              }}>
                <input className="plain-input" placeholder="Add a comment" value={text} onChange={(event) => setText(event.target.value)} aria-label="Comment" />
                <button className="btn btn-primary" type="submit">Send</button>
              </form>
            </div>
          </>
        ) : null}
        <button className="btn btn-ghost" type="button" onClick={() => setReporting((value) => !value)}>Report a problem</button>
        {reporting ? (
          <form className="stack" onSubmit={(event) => {
            event.preventDefault();
            const result = dispute({ txId: tx.id, reason, details });
            if (result.ok) {
              setReporting(false);
              setDetails("");
            }
          }}>
            <Field label="Reason">
              <select value={reason} onChange={(event) => setReason(event.target.value)}>
                <option>I didn't authorise this</option>
                <option>Wrong amount</option>
                <option>I didn't get what I paid for</option>
                <option>Other</option>
              </select>
            </Field>
            <Field label="What happened">
              <textarea value={details} onChange={(event) => setDetails(event.target.value)} />
            </Field>
            <button className="btn btn-danger" type="submit">Submit report</button>
          </form>
        ) : null}
      </div>
    </Screen>
  );
}
