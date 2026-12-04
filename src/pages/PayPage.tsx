import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { X } from "lucide-react";
import { EMOJIS } from "../data/catalog";
import { FundingPicker } from "../components/FundingPicker";
import { Avatar, ErrorNote, Screen, privacyLabel } from "../components/ui";
import { creditCardFee, displayName, formatRand, parseRandToCents } from "../lib/format";
import { searchUsers } from "../lib/social";
import { useZera } from "../store/ZeraContext";
import type { FundingChoice, Privacy, User } from "../types";

type Mode = "pay" | "request" | "split";

export function PayPage() {
  const { db, me, send, request, split } = useZera();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const toParam = params.get("to") ?? "";
  const modeParam = params.get("mode") ?? "";
  const [mode, setMode] = useState<Mode>("pay");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<User[]>([]);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [privacy, setPrivacy] = useState<Privacy>(me?.defaultPrivacy ?? "public");
  const [funding, setFunding] = useState<FundingChoice>({ kind: "balance" });
  const [shares, setShares] = useState<Record<string, string>>({});
  const [customShares, setCustomShares] = useState(false);
  const [step, setStep] = useState<"edit" | "review" | "done">("edit");
  const [error, setError] = useState("");
  const [doneIds, setDoneIds] = useState<string[]>([]);

  useEffect(() => {
    if (!toParam) return;
    const found = toParam
      .split(",")
      .map((name) => db.users.find((user) => user.username === name.trim().toLowerCase().replace(/^@/, "")))
      .filter((user): user is User => Boolean(user));
    if (found.length) setSelected(found);
    if (modeParam === "pay" || modeParam === "request" || modeParam === "split") setMode(modeParam);
    // Resolve the deep link once. Later balance updates should not clear the form.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toParam, modeParam]);

  const cents = parseRandToCents(amount);
  const results = me ? searchUsers(db, me.id, query).filter((user) => !selected.some((item) => item.id === user.id)) : [];

  useEffect(() => {
    if (mode !== "split" || customShares || !cents || selected.length === 0) return;
    const base = Math.floor(cents / selected.length);
    let remainder = cents - base * selected.length;
    const next: Record<string, string> = {};
    for (const user of selected) {
      const share = base + (remainder > 0 ? 1 : 0);
      if (remainder > 0) remainder -= 1;
      next[user.id] = (share / 100).toFixed(2);
    }
    setShares(next);
  }, [mode, customShares, cents, selected]);

  const shareCents = useMemo(() => {
    const map: Record<string, number> = {};
    for (const user of selected) map[user.id] = parseRandToCents(shares[user.id] ?? "") ?? 0;
    return map;
  }, [selected, shares]);
  const shareSum = Object.values(shareCents).reduce((sum, value) => sum + value, 0);

  if (!me) return null;

  const addUser = (user: User) => {
    setSelected((current) => [...current, user]);
    setQuery("");
    setCustomShares(false);
  };

  const fee = funding.kind === "card" && cents
    ? (me.linkedCards.find((card) => card.id === funding.id)?.isCredit ? creditCardFee(cents) : 0)
    : 0;

  const peopleForReview = (): User[] | null => {
    if (selected.length > 0) return selected;
    const typed = query.trim();
    if (!typed) {
      setError("Type a name, then pick them from the list.");
      return null;
    }
    if (results.length === 1) {
      const person = results[0];
      setSelected([person]);
      setQuery("");
      if (mode === "split" && cents) {
        setShares({ [person.id]: (cents / 100).toFixed(2) });
        setCustomShares(false);
      }
      return [person];
    }
    if (results.length > 1) {
      setError("A few people match that. Tap the one you mean.");
      return null;
    }
    setError("Nobody on Zera matches that. They need an account before you can pay them.");
    return null;
  };

  const review = () => {
    const people = peopleForReview();
    if (!people) return;
    if (!cents) return setError("Enter an amount.");
    if (!note.trim()) return setError("Add a note. What's it for?");
    if (mode === "split" && people === selected && shareSum !== cents) {
      return setError(`Shares add up to ${formatRand(shareSum)}. The total is ${formatRand(cents)}.`);
    }
    setError("");
    setStep("review");
  };

  const confirm = () => {
    if (!cents) return;
    if (mode === "pay") {
      const result = send({ toIds: selected.map((user) => user.id), amount: cents, note, privacy, funding });
      if (!result.ok) return setError(result.error);
      setDoneIds(result.data.ids);
    } else if (mode === "request") {
      const result = request({ payerIds: selected.map((user) => user.id), amount: cents, note, privacy });
      if (!result.ok) return setError(result.error);
      setDoneIds(result.data.ids);
    } else {
      const result = split({
        shares: selected.map((user) => ({ userId: user.id, amount: shareCents[user.id] ?? 0 })),
        note,
        privacy,
      });
      if (!result.ok) return setError(result.error);
      setDoneIds(result.data.ids);
    }
    setStep("done");
  };

  if (step === "done") {
    const verb = mode === "pay" ? "Payment sent" : mode === "request" ? "Request sent" : "Split sent";
    return (
      <Screen title="Done" backTo="/home">
        <div className="success-mark" aria-hidden="true">✓</div>
        <h2 style={{ textAlign: "center" }}>{verb}</h2>
        <p className="amount-lg" style={{ textAlign: "center" }}>{formatRand(cents ?? 0)}</p>
        <p style={{ textAlign: "center" }}>{note}</p>
        <p className="fine" style={{ textAlign: "center", margin: "8px 0 18px" }}>
          {selected.map((user) => displayName(user)).join(", ")}
          {mode === "pay" && selected.length > 1 ? " · each" : ""}
        </p>
        <div className="stack">
          {doneIds.length === 1 ? <Link className="btn btn-soft btn-full" to={`/tx/${doneIds[0]}`}>View payment</Link> : null}
          <button className="btn btn-primary btn-full" type="button" onClick={() => navigate("/home")}>Done</button>
        </div>
      </Screen>
    );
  }

  return (
    <Screen title={step === "review" ? "Review" : "Pay or request"} backTo={step === "review" ? undefined : "/home"} action={step === "review" ? (
      <button className="btn btn-ghost btn-small" type="button" onClick={() => setStep("edit")}>Edit</button>
    ) : undefined}>
      {step === "edit" ? (
        <div className="stack">
          <div className="seg" role="tablist">
            {(["pay", "request", "split"] as const).map((item) => (
              <button key={item} type="button" className={mode === item ? "on" : ""} onClick={() => { setMode(item); setCustomShares(false); }}>
                {item === "pay" ? "Pay" : item === "request" ? "Request" : "Split"}
              </button>
            ))}
          </div>
          <label className="field">
            <span>To</span>
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Name, @username, or mobile" />
          </label>
          {query.trim() && results.length === 0 ? (
            <p className="fine">Nobody on Zera matches that. They need an account before you can pay them.</p>
          ) : null}
          {results.length > 0 ? (
            <div className="search-pop">
              {results.slice(0, 6).map((user) => (
                <button key={user.id} className="person" type="button" onClick={() => addUser(user)}>
                  <Avatar user={user} />
                  <span className="person-copy">
                    <strong>{displayName(user)}</strong>
                    <span>@{user.username}</span>
                  </span>
                </button>
              ))}
            </div>
          ) : null}
          {selected.length > 0 ? (
            <div className="chips">
              {selected.map((user) => (
                <button key={user.id} className="chip on" type="button" onClick={() => setSelected((current) => current.filter((item) => item.id !== user.id))}>
                  {user.firstName} <X size={14} />
                </button>
              ))}
            </div>
          ) : null}
          <label className="field">
            <span>{mode === "split" ? "Total" : mode === "pay" && selected.length > 1 ? "Each person gets" : "Amount"}</span>
            <input className="pay-amount" inputMode="decimal" placeholder="R0,00" value={amount} onChange={(event) => { setAmount(event.target.value); setCustomShares(false); }} aria-label="Amount in rand" />
          </label>
          {mode === "pay" && selected.length > 1 ? <p className="fine">Paying more than one person sends each of them this full amount.</p> : null}
          {mode === "split" && selected.length > 0 ? (
            <div className="stack">
              <div className="spread">
                <p className="fine">Assign {formatRand(cents ?? 0)}</p>
                <button className="btn btn-ghost btn-small" type="button" onClick={() => setCustomShares(false)}>Split evenly</button>
              </div>
              {selected.map((user) => (
                <label key={user.id} className="field">
                  <span>{displayName(user)}</span>
                  <input
                    inputMode="decimal"
                    value={shares[user.id] ?? ""}
                    onChange={(event) => {
                      setCustomShares(true);
                      setShares((current) => ({ ...current, [user.id]: event.target.value }));
                    }}
                  />
                </label>
              ))}
              <p className="fine">{cents ? `${formatRand(Math.abs(cents - shareSum))} ${shareSum > cents ? "over" : "left"}` : "Enter a total first."}</p>
            </div>
          ) : null}
          <label className="field">
            <span>What's it for?</span>
            <input value={note} maxLength={200} onChange={(event) => setNote(event.target.value)} placeholder="Dinner, petrol, rent..." />
          </label>
          <div className="emoji-row" aria-label="Add an emoji">
            {EMOJIS.map((emoji) => (
              <button key={emoji} type="button" onClick={() => setNote((value) => `${value}${emoji}`.slice(0, 200))}>{emoji}</button>
            ))}
          </div>
          <div>
            <p className="fine" style={{ marginBottom: 8 }}>Who can see it</p>
            <div className="chips">
              {(["public", "friends", "private"] as const).map((item) => (
                <button key={item} type="button" className={privacy === item ? "chip on" : "chip"} onClick={() => setPrivacy(item)}>
                  {privacyLabel(item)}
                </button>
              ))}
            </div>
          </div>
          {mode === "pay" ? (
            <div className="stack">
              <p className="fine">Pay with</p>
              <FundingPicker user={me} value={funding} onChange={setFunding} amount={cents ?? undefined} />
              <Link className="fine" to="/wallet/methods">Add a bank or card</Link>
            </div>
          ) : null}
          <ErrorNote>{error}</ErrorNote>
          <button className="btn btn-primary btn-full" type="button" onClick={review}>
            {mode === "pay" ? "Review payment" : mode === "request" ? "Review request" : "Review split"}
          </button>
        </div>
      ) : (
        <div className="stack">
          <p className="amount-lg" style={{ textAlign: "center" }}>{formatRand(cents ?? 0)}</p>
          <p style={{ textAlign: "center" }}>{note}</p>
          <div className="card">
            {mode === "split"
              ? selected.map((user) => (
                <div className="spread" key={user.id} style={{ padding: "6px 0" }}>
                  <span>{displayName(user)}</span>
                  <strong>{formatRand(shareCents[user.id] ?? 0)}</strong>
                </div>
              ))
              : selected.map((user) => (
                <div className="spread" key={user.id} style={{ padding: "6px 0" }}>
                  <span>{displayName(user)}</span>
                  <strong>{formatRand(cents ?? 0)}{mode === "pay" && selected.length > 1 ? " each" : ""}</strong>
                </div>
              ))}
            <p className="fine" style={{ marginTop: 8 }}>{privacyLabel(privacy)}{mode === "pay" ? ` · ${funding.kind === "balance" ? "Zera balance" : "Selected source"}` : ""}</p>
            {fee > 0 && cents ? <p className="fine">Card fee {formatRand(fee)}. They still receive {formatRand(cents)}.</p> : null}
          </div>
          <ErrorNote>{error}</ErrorNote>
          <button className="btn btn-primary btn-full" type="button" onClick={confirm}>
            {mode === "pay" ? "Pay" : "Request"}
          </button>
        </div>
      )}
    </Screen>
  );
}
