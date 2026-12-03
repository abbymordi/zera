import { useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import { MERCHANTS } from "../data/catalog";
import { dayLabel, formatRand, parseRandToCents } from "../lib/format";
import { useZera } from "../store/ZeraContext";
import { ErrorNote, Field, Screen } from "../components/ui";
import type { FundingChoice } from "../types";
import { FundingPicker } from "../components/FundingPicker";

export function CardPage() {
  const {
    db, me, issueDebit, freezeDebit, setDebitPin, orderPhysical, replaceDebit,
    applyCredit, freezeCredit, setCreditPin: saveCreditPin, payStatement, toast,
  } = useZera();
  const [showDebit, setShowDebit] = useState(false);
  const [showCredit, setShowCredit] = useState(false);
  const [pin, setPin] = useState("");
  const [creditPin, setCreditPin] = useState("");
  const [pay, setPay] = useState("");
  const [funding, setFunding] = useState<FundingChoice>({ kind: "balance" });
  const [issuedPin, setIssuedPin] = useState("");
  if (!me) return null;
  const purchases = db.cardPurchases.filter((item) => item.userId === me.id);

  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value.replace(/\s/g, ""));
      toast("Card number copied.");
    } catch {
      toast("Couldn't copy from this browser.");
    }
  };

  return (
    <Screen title="Card" action={<Link className="btn btn-ghost btn-small" to="/offers">Offers</Link>}>
      <div className="stack">
        {issuedPin ? <p className="banner">Your new PIN is {issuedPin}. You can reveal card details any time.</p> : null}
        {me.debit ? (
          <>
            <article className={me.debit.frozen ? "plastic frozen" : "plastic"}>
              <div className="spread">
                <strong>zera debit</strong>
                <span className="chip-gold" aria-hidden="true" />
              </div>
              <p className="pan">{showDebit ? me.debit.number : `•••• •••• •••• ${me.debit.last4}`}</p>
              <div className="spread">
                <span>{me.firstName} {me.lastName}</span>
                <span>{me.debit.expiry}</span>
              </div>
            </article>
            <p className="fine">Spends your Zera balance · {formatRand(me.balance)} available</p>
            <div className="grid-2">
              <button className="btn btn-soft" type="button" onClick={() => setShowDebit((value) => !value)}>{showDebit ? "Hide details" : "Show details"}</button>
              <button className="btn btn-soft" type="button" onClick={() => freezeDebit(!me.debit?.frozen)}>{me.debit.frozen ? "Unfreeze" : "Freeze"}</button>
              <Link className="btn btn-primary" to="/card/pay">Pay a merchant</Link>
              <button className="btn btn-soft" type="button" onClick={() => orderPhysical()}>
                {me.debit.physical === "ordered" ? "Card ordered" : "Order physical"}
              </button>
            </div>
            {showDebit ? (
              <dl className="kvs card">
                <div><dt>Number</dt><dd>{me.debit.number}</dd></div>
                <div><dt>Expiry</dt><dd>{me.debit.expiry}</dd></div>
                <div><dt>CVV</dt><dd>{me.debit.cvv}</dd></div>
                <div><dt>PIN</dt><dd>{me.debit.pin}</dd></div>
              </dl>
            ) : null}
            {showDebit ? <button className="btn btn-ghost" type="button" onClick={() => copy(me.debit!.number)}>Copy number</button> : null}
            {me.debit.physical === "ordered" ? <p className="fine">Physical card is printing. Allow 5–7 business days. Ordered {me.debit.orderedAt ? dayLabel(me.debit.orderedAt) : "recently"}.</p> : null}
            <form className="row" onSubmit={(event) => { event.preventDefault(); setDebitPin(pin); setPin(""); }}>
              <input className="plain-input" inputMode="numeric" maxLength={4} placeholder="New PIN" value={pin} onChange={(event) => setPin(event.target.value)} aria-label="New debit PIN" />
              <button className="btn btn-soft" type="submit">Set PIN</button>
            </form>
            <button
              className="btn btn-danger"
              type="button"
              onClick={() => {
                const result = replaceDebit();
                if (result.ok) setIssuedPin(result.data.pin);
              }}
            >
              Replace card
            </button>
          </>
        ) : (
          <article className="card stack">
            <h2>Get the Zera debit card</h2>
            <p className="muted">A virtual card in a few seconds. It spends the rand already in your balance. Freeze it whenever you want.</p>
            <button
              className="btn btn-primary"
              type="button"
              onClick={() => {
                const result = issueDebit();
                if (result.ok) setIssuedPin(result.data.pin);
              }}
            >
              Issue virtual card
            </button>
          </article>
        )}

        <hr className="hr" />
        {me.credit ? (
          <div className="stack">
            <article className={me.credit.frozen ? "plastic credit frozen" : "plastic credit"}>
              <div className="spread"><strong>zera credit</strong><span className="chip-gold" /></div>
              <p className="pan">{showCredit ? me.credit.number : `•••• •••• •••• ${me.credit.last4}`}</p>
              <div className="spread"><span>{formatRand(me.credit.limit - me.credit.statement)} left</span><span>{me.credit.expiry}</span></div>
            </article>
            <div className="spread">
              <span>Statement</span>
              <strong>{formatRand(me.credit.statement)}</strong>
            </div>
            <p className="fine">Limit {formatRand(me.credit.limit)} · {me.credit.apr}% APR · due {dayLabel(me.credit.dueDate)}. Demo statements don't accrue interest.</p>
            <div className="row">
              <button className="btn btn-soft btn-small" type="button" onClick={() => setShowCredit((value) => !value)}>{showCredit ? "Hide" : "Details"}</button>
              <button className="btn btn-soft btn-small" type="button" onClick={() => freezeCredit(!me.credit?.frozen)}>{me.credit.frozen ? "Unfreeze" : "Freeze"}</button>
            </div>
            {showCredit ? (
              <dl className="kvs card">
                <div><dt>Number</dt><dd>{me.credit.number}</dd></div>
                <div><dt>CVV</dt><dd>{me.credit.cvv}</dd></div>
                <div><dt>PIN</dt><dd>{me.credit.pin}</dd></div>
              </dl>
            ) : null}
            <form className="stack" onSubmit={(event) => {
              event.preventDefault();
              const cents = parseRandToCents(pay);
              if (!cents) return;
              const result = payStatement(cents, funding);
              if (result.ok) setPay("");
            }}>
              <Field label="Pay statement">
                <input inputMode="decimal" value={pay} onChange={(event) => setPay(event.target.value)} placeholder={formatRand(me.credit.statement)} />
              </Field>
              <FundingPicker user={me} value={funding} onChange={setFunding} />
              <button className="btn btn-primary" type="submit" disabled={me.credit.statement === 0}>Pay statement</button>
            </form>
            <form className="row" onSubmit={(event) => { event.preventDefault(); saveCreditPin(creditPin); setCreditPin(""); }}>
              <input className="plain-input" inputMode="numeric" maxLength={4} placeholder="New credit PIN" value={creditPin} onChange={(event) => setCreditPin(event.target.value)} aria-label="New credit PIN" />
              <button className="btn btn-soft" type="submit">Set PIN</button>
            </form>
          </div>
        ) : (
          <article className="card stack">
            <h2>Zera Credit</h2>
            <p className="muted">R15,000 limit. Pay the statement from your balance or bank. You need to be verified.</p>
            <button className="btn btn-soft" type="button" onClick={() => {
              const result = applyCredit();
              if (result.ok) setIssuedPin(result.data.pin);
            }}>Apply</button>
            {!me.verified ? <Link className="fine" to="/verify">Verify your ID first</Link> : null}
          </article>
        )}

        <p className="eyebrow">Card activity</p>
        {purchases.length === 0 ? <p className="muted">No card purchases yet.</p> : purchases.map((item) => (
          <div className="menu-row" key={item.id}>
            <span>{item.merchant}<small style={{ display: "block" }}>{item.category} · {item.card}{item.cashback ? ` · ${formatRand(item.cashback)} back` : ""}</small></span>
            <strong>{formatRand(item.amount)}</strong>
          </div>
        ))}
      </div>
    </Screen>
  );
}

export function MerchantPayPage() {
  const { me, merchantPay } = useZera();
  const [merchant, setMerchant] = useState(MERCHANTS[0]);
  const [amount, setAmount] = useState("");
  const [card, setCard] = useState<"debit" | "credit">("debit");
  const [done, setDone] = useState<{ cashback: number } | null>(null);
  const [error, setError] = useState("");
  if (!me) return null;
  const cents = parseRandToCents(amount);
  if (done && cents) {
    return (
      <Screen title="Paid" backTo="/card">
        <div className="success-mark">✓</div>
        <p className="amount-lg" style={{ textAlign: "center" }}>{formatRand(cents)}</p>
        <p style={{ textAlign: "center" }}>at {merchant.name}</p>
        {done.cashback > 0 ? <p className="fine" style={{ textAlign: "center" }}>{formatRand(done.cashback)} cash back is in your balance.</p> : null}
        <Link className="btn btn-primary btn-full" to="/card" style={{ marginTop: 16 }}>Back to card</Link>
      </Screen>
    );
  }
  return (
    <Screen title="Pay a merchant" backTo="/card">
      <form
        className="stack"
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          if (!cents) return setError("Enter an amount.");
          const result = merchantPay({ merchant: merchant.name, category: merchant.category, amount: cents, card });
          if (!result.ok) return setError(result.error);
          setDone(result.data);
        }}
      >
        <div className="chips">
          {MERCHANTS.map((item) => (
            <button key={item.name} type="button" className={merchant.name === item.name ? "chip on" : "chip"} onClick={() => setMerchant(item)}>
              {item.emoji} {item.name}
            </button>
          ))}
        </div>
        <Field label="Amount">
          <input inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} />
        </Field>
        <div className="seg">
          <button type="button" className={card === "debit" ? "on" : ""} onClick={() => setCard("debit")}>Debit</button>
          <button type="button" className={card === "credit" ? "on" : ""} onClick={() => setCard("credit")}>Credit</button>
          <span />
        </div>
        <p className="fine">{card === "debit" ? "Debit spends your Zera balance." : "Credit adds this to your statement."} Activate an offer first if you want cash back.</p>
        <ErrorNote>{error}</ErrorNote>
        <button className="btn btn-primary btn-full" type="submit">Pay {merchant.name}</button>
      </form>
    </Screen>
  );
}
