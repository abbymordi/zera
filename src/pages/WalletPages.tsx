import { useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import { SA_BANKS } from "../data/catalog";
import { activityFor } from "../lib/activity";
import { formatRand, fullDate, instantFee, parseRandToCents, zeraAccountNumber } from "../lib/format";
import { weeklyLimit, weeklySpent } from "../lib/social";
import { useZera } from "../store/ZeraContext";
import { ErrorNote, Field, Pill, Screen } from "../components/ui";

export function WalletPage() {
  const { db, me } = useZera();
  if (!me) return null;
  const pending = db.transfers.filter((item) => item.userId === me.id && item.status === "processing");
  const recent = activityFor(db, me.id).slice(0, 5);
  const spent = weeklySpent(db, me.id, new Date().toISOString());
  const limit = weeklyLimit(me);
  return (
    <Screen title="Wallet">
      <div className="stack">
        <article className="card balance-hero">
          <p className="fine">Available</p>
          <strong>{formatRand(me.balance)}</strong>
          <div className="row" style={{ marginTop: 12 }}>
            <Link className="btn btn-primary" to="/wallet/add">Add money</Link>
            <Link className="btn btn-soft" to="/wallet/cashout">Cash out</Link>
          </div>
        </article>
        {pending.map((item) => (
          <article className="banner" key={item.id}>
            <strong>{formatRand(item.amount)} is on the way</strong>
            <p className="fine">{item.counterparty} · standard EFT. In this demo it completes about 30 seconds after you send it.</p>
          </article>
        ))}
        <div className="grid-2">
          <Link className="card" to="/wallet/methods"><strong>Banks & cards</strong><p className="fine">{me.banks.length} banks · {me.linkedCards.length} cards</p></Link>
          <Link className="card" to="/wallet/history"><strong>History</strong><p className="fine">Payments, card, transfers</p></Link>
          <Link className="card" to="/crypto"><strong>Crypto</strong><p className="fine">Buy and sell with your balance</p></Link>
          <Link className="card" to="/verify"><strong>Limits</strong><p className="fine">{formatRand(spent)} of {formatRand(limit)} this week</p></Link>
        </div>
        <article className="card">
          <p className="eyebrow">Get paid into Zera</p>
          <p className="fine" style={{ margin: "6px 0 10px" }}>Share these demo details for a salary or EFT. They are not a real bank account.</p>
          <div className="kvs">
            <div><dt>Bank</dt><dd>Zera Payments</dd></div>
            <div><dt>Branch</dt><dd>679000</dd></div>
            <div><dt>Account</dt><dd>{zeraAccountNumber(me.id)}</dd></div>
            <div><dt>Reference</dt><dd>{me.username}</dd></div>
          </div>
        </article>
        <div>
          <div className="spread"><p className="eyebrow">Recent</p><Link className="fine" to="/wallet/history">See all</Link></div>
          {recent.map((item) => (
            <Link key={item.id} to={item.href ?? "/wallet"} className="menu-row">
              <span>
                {item.title}
                <small style={{ display: "block" }}>{item.subtitle}</small>
              </span>
              <strong>{item.signed ? formatRand(item.amount) : formatRand(Math.abs(item.amount))}</strong>
            </Link>
          ))}
        </div>
      </div>
    </Screen>
  );
}

export function AddMoneyPage() {
  const { me, addMoney } = useZera();
  const [bankId, setBankId] = useState(me?.banks.find((bank) => bank.verified)?.id ?? "");
  const [amount, setAmount] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  if (!me) return null;
  const cents = parseRandToCents(amount);
  if (done && cents) {
    return (
      <Screen title="Added" backTo="/wallet">
        <div className="success-mark">✓</div>
        <p className="amount-lg" style={{ textAlign: "center" }}>{formatRand(cents)}</p>
        <p style={{ textAlign: "center" }} className="muted">is in your Zera balance.</p>
        <Link className="btn btn-primary btn-full" to="/wallet" style={{ marginTop: 16 }}>Back to wallet</Link>
      </Screen>
    );
  }
  return (
    <Screen title="Add money" backTo="/wallet">
      <form
        className="stack"
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          if (!cents) return setError("Enter an amount.");
          const result = addMoney(bankId, cents);
          if (!result.ok) return setError(result.error);
          setDone(true);
        }}
      >
        <Field label="From">
          <select value={bankId} onChange={(event) => setBankId(event.target.value)} required>
            <option value="">Choose a verified bank</option>
            {me.banks.filter((bank) => bank.verified).map((bank) => (
              <option key={bank.id} value={bank.id}>{bank.bank} ••{bank.last4}</option>
            ))}
          </select>
        </Field>
        {me.banks.every((bank) => !bank.verified) ? <p className="fine">Verify a bank under Banks & cards before you can add money.</p> : null}
        <Field label="Amount">
          <input inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="R100,00" />
        </Field>
        <ErrorNote>{error}</ErrorNote>
        <button className="btn btn-primary btn-full" type="submit">Add to balance</button>
      </form>
    </Screen>
  );
}

export function CashOutPage() {
  const { me, cashOut } = useZera();
  const [bankId, setBankId] = useState(me?.banks.find((bank) => bank.verified)?.id ?? "");
  const [amount, setAmount] = useState("");
  const [speed, setSpeed] = useState<"instant" | "standard">("standard");
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  if (!me) return null;
  const cents = parseRandToCents(amount);
  const fee = speed === "instant" && cents ? instantFee(cents) : 0;
  if (done && cents) {
    return (
      <Screen title="Cash out" backTo="/wallet">
        <div className="success-mark">✓</div>
        <p className="amount-lg" style={{ textAlign: "center" }}>{formatRand(cents)}</p>
        <p className="muted" style={{ textAlign: "center" }}>
          {speed === "instant" ? "Sent instantly with PayShap." : "Standard EFT is processing. In this demo it lands in about 30 seconds."}
        </p>
        {fee ? <p className="fine" style={{ textAlign: "center" }}>Fee {formatRand(fee)}</p> : null}
        <Link className="btn btn-primary btn-full" to="/wallet" style={{ marginTop: 16 }}>Back to wallet</Link>
      </Screen>
    );
  }
  return (
    <Screen title="Cash out" backTo="/wallet">
      <form
        className="stack"
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          if (!cents) return setError("Enter an amount.");
          const result = cashOut(bankId, cents, speed);
          if (!result.ok) return setError(result.error);
          setDone(true);
        }}
      >
        <Field label="To">
          <select value={bankId} onChange={(event) => setBankId(event.target.value)}>
            <option value="">Choose a verified bank</option>
            {me.banks.filter((bank) => bank.verified).map((bank) => (
              <option key={bank.id} value={bank.id}>{bank.bank} ••{bank.last4}</option>
            ))}
          </select>
        </Field>
        <Field label="Amount" hint={`Available ${formatRand(me.balance)}`}>
          <input inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} />
        </Field>
        <div className="stack">
          <button type="button" className={speed === "standard" ? "choice on" : "choice"} onClick={() => setSpeed("standard")}>
            <span><strong>Standard EFT</strong><small>Free · 1–2 business days</small></span>
          </button>
          <button type="button" className={speed === "instant" ? "choice on" : "choice"} onClick={() => setSpeed("instant")}>
            <span><strong>Instant · PayShap</strong><small>{cents ? `Fee ${formatRand(fee)} · minimum R50` : "1.5% fee, min R8, max R150"}</small></span>
          </button>
        </div>
        {cents ? <p className="fine">Leaves your balance: {formatRand(cents + fee)}</p> : null}
        <ErrorNote>{error}</ErrorNote>
        <button className="btn btn-primary btn-full" type="submit">Cash out</button>
      </form>
    </Screen>
  );
}

export function MethodsPage() {
  const { me, addBank, verifyBank, removeBank, addCard, removeCard } = useZera();
  const [bank, setBank] = useState<string>(SA_BANKS[0]);
  const [accountType, setAccountType] = useState<"cheque" | "savings">("cheque");
  const [last4, setLast4] = useState("");
  const [holder, setHolder] = useState("");
  const [brand, setBrand] = useState<"visa" | "mastercard">("visa");
  const [cardLast4, setCardLast4] = useState("");
  const [expiry, setExpiry] = useState("");
  const [isCredit, setIsCredit] = useState(false);
  const [amounts, setAmounts] = useState<Record<string, { a: string; b: string }>>({});
  if (!me) return null;

  return (
    <Screen title="Banks & cards" backTo="/wallet">
      <div className="stack">
        <p className="eyebrow">Bank accounts</p>
        {me.banks.map((item) => (
          <article className="card" key={item.id}>
            <div className="spread">
              <strong>{item.bank} ••{item.last4}</strong>
              <Pill tone={item.verified ? "good" : "warn"}>{item.verified ? "Verified" : "Unverified"}</Pill>
            </div>
            <p className="fine">{item.accountType} · {item.holder}</p>
            {!item.verified ? (
              <form
                className="stack"
                style={{ marginTop: 10 }}
                onSubmit={(event) => {
                  event.preventDefault();
                  const a = parseRandToCents(amounts[item.id]?.a ?? "");
                  const b = parseRandToCents(amounts[item.id]?.b ?? "");
                  if (!a || !b) return;
                  verifyBank(item.id, a, b);
                }}
              >
                <div className="grid-2">
                  <Field label="Deposit 1">
                    <input inputMode="decimal" placeholder="0,13" value={amounts[item.id]?.a ?? ""} onChange={(event) => setAmounts((current) => ({ ...current, [item.id]: { a: event.target.value, b: current[item.id]?.b ?? "" } }))} />
                  </Field>
                  <Field label="Deposit 2">
                    <input inputMode="decimal" placeholder="0,47" value={amounts[item.id]?.b ?? ""} onChange={(event) => setAmounts((current) => ({ ...current, [item.id]: { b: event.target.value, a: current[item.id]?.a ?? "" } }))} />
                  </Field>
                </div>
                <details>
                  <summary>Demo bank SMS</summary>
                  <p className="fine">We sent {formatRand(item.microA)} and {formatRand(item.microB)}. A real bank would show these on your statement. Enter them in either order.</p>
                </details>
                <div className="row">
                  <button className="btn btn-primary btn-small" type="submit">Verify</button>
                  <button className="btn btn-danger btn-small" type="button" onClick={() => removeBank(item.id)}>Remove</button>
                </div>
              </form>
            ) : (
              <button className="btn btn-ghost btn-small" type="button" style={{ marginTop: 8 }} onClick={() => removeBank(item.id)}>Remove</button>
            )}
          </article>
        ))}
        <form
          className="stack card flat"
          onSubmit={(event) => {
            event.preventDefault();
            const result = addBank({ bank, accountType, last4, holder });
            if (result.ok) {
              setLast4("");
              setHolder("");
            }
          }}
        >
          <strong>Link a bank</strong>
          <Field label="Bank">
            <select value={bank} onChange={(event) => setBank(event.target.value)}>
              {SA_BANKS.map((name) => <option key={name}>{name}</option>)}
            </select>
          </Field>
          <Field label="Type">
            <select value={accountType} onChange={(event) => setAccountType(event.target.value as "cheque" | "savings")}>
              <option value="cheque">Cheque</option>
              <option value="savings">Savings</option>
            </select>
          </Field>
          <Field label="Last 4 digits">
            <input value={last4} maxLength={4} inputMode="numeric" onChange={(event) => setLast4(event.target.value)} />
          </Field>
          <Field label="Account holder">
            <input value={holder} onChange={(event) => setHolder(event.target.value)} />
          </Field>
          <button className="btn btn-primary" type="submit">Add bank</button>
        </form>

        <p className="eyebrow">Linked cards</p>
        <p className="fine">These are cards you pay friends from. The Zera card itself lives on the Card tab.</p>
        {me.linkedCards.map((card) => (
          <div className="spread menu-row" key={card.id}>
            <span>{card.brand === "visa" ? "Visa" : "Mastercard"} ••{card.last4}<small style={{ display: "block" }}>{card.isCredit ? "Credit" : "Debit"} · {card.expiry}</small></span>
            <button className="btn btn-danger btn-small" type="button" onClick={() => removeCard(card.id)}>Remove</button>
          </div>
        ))}
        <form
          className="stack card flat"
          onSubmit={(event) => {
            event.preventDefault();
            const result = addCard({ brand, last4: cardLast4, expiry, isCredit });
            if (result.ok) {
              setCardLast4("");
              setExpiry("");
            }
          }}
        >
          <strong>Link a card</strong>
          <div className="grid-2">
            <Field label="Brand">
              <select value={brand} onChange={(event) => setBrand(event.target.value as "visa" | "mastercard")}>
                <option value="visa">Visa</option>
                <option value="mastercard">Mastercard</option>
              </select>
            </Field>
            <Field label="Kind">
              <select value={isCredit ? "credit" : "debit"} onChange={(event) => setIsCredit(event.target.value === "credit")}>
                <option value="debit">Debit</option>
                <option value="credit">Credit</option>
              </select>
            </Field>
          </div>
          <Field label="Last 4">
            <input value={cardLast4} maxLength={4} inputMode="numeric" onChange={(event) => setCardLast4(event.target.value)} />
          </Field>
          <Field label="Expiry" hint="MM/YY">
            <input value={expiry} placeholder="09/28" onChange={(event) => setExpiry(event.target.value)} />
          </Field>
          <button className="btn btn-primary" type="submit">Add card</button>
        </form>
      </div>
    </Screen>
  );
}

export function HistoryPage() {
  const { db, me } = useZera();
  const [filter, setFilter] = useState<"all" | "sent" | "received" | "request" | "card" | "transfer">("all");
  const [query, setQuery] = useState("");
  if (!me) return null;
  const rows = activityFor(db, me.id).filter((item) => {
    if (filter !== "all" && item.kind !== filter) return false;
    const hay = `${item.title} ${item.subtitle}`.toLowerCase();
    return hay.includes(query.trim().toLowerCase());
  });
  const download = () => {
    const header = ["Date", "Title", "Detail", "Amount", "Status"];
    const body = rows.map((item) => [fullDate(item.date), item.title, item.subtitle, (item.amount / 100).toFixed(2), item.status ?? ""]);
    const csv = [header, ...body].map((line) => line.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "zera-statement.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  };
  return (
    <Screen title="History" backTo="/wallet" action={<button className="btn btn-ghost btn-small" type="button" onClick={download}>CSV</button>}>
      <div className="stack">
        <input className="plain-input" placeholder="Search" value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Search history" />
        <div className="chips">
          {(["all", "sent", "received", "request", "card", "transfer"] as const).map((item) => (
            <button key={item} className={filter === item ? "chip on" : "chip"} type="button" onClick={() => setFilter(item)}>
              {item}
            </button>
          ))}
        </div>
        {rows.length === 0 ? <p className="muted">Nothing matches.</p> : rows.map((item) => (
          <Link key={`${item.kind}-${item.id}`} to={item.href ?? "/wallet"} className="menu-row">
            <span>
              {item.title}
              <small style={{ display: "block" }}>{fullDate(item.date)} · {item.subtitle}</small>
            </span>
            <strong>{formatRand(item.amount)}</strong>
          </Link>
        ))}
      </div>
    </Screen>
  );
}
