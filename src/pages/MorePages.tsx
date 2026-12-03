import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { FAQS, OFFERS, SUPPORT_REPLIES } from "../data/catalog";
import { DEMO_PASSWORD } from "../data/seed";
import {
  coinCode,
  coinName,
  dayLabel,
  formatCoins,
  appUrl,
  formatRand,
  livePrice,
  parseRandToCents,
  usernameFromScan,
} from "../lib/format";
import { friendUsers, userByUsername, weeklyLimit, weeklySpent } from "../lib/social";
import { useZera } from "../store/ZeraContext";
import { ErrorNote, Field, Screen } from "../components/ui";
import type { Coin } from "../types";

export function QrPage() {
  const { me, toast } = useZera();
  if (!me) return null;
  const url = appUrl(`/pay?to=${me.username}&mode=pay`);
  return (
    <Screen title="Your code" backTo="/you" action={<Link className="btn btn-ghost btn-small" to="/scan">Scan</Link>}>
      <div className="stack" style={{ alignItems: "center" }}>
        <div className="card flat" style={{ padding: 18 }}>
          <QRCodeSVG value={url} size={220} bgColor="#ffffff" fgColor="#102027" level="M" />
        </div>
        <h2>@{me.username}</h2>
        <p className="fine" style={{ textAlign: "center" }}>Friends can scan this to pay you in rand.</p>
        <button
          className="btn btn-primary"
          type="button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(url);
              toast("Link copied.");
            } catch {
              toast(url);
            }
          }}
        >
          Copy link
        </button>
      </div>
    </Screen>
  );
}

export function ScanPage() {
  const navigate = useNavigate();
  const { db, me } = useZera();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [manual, setManual] = useState("");
  const [camError, setCamError] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const Detector = (window as unknown as {
      BarcodeDetector?: new (options: { formats: string[] }) => {
        detect: (source: HTMLVideoElement) => Promise<{ rawValue: string }[]>;
      };
    }).BarcodeDetector;
    if (!Detector || !navigator.mediaDevices) {
      setCamError("This browser can't scan a camera. Enter a @username, or tap someone below.");
      return;
    }
    let stop = false;
    let stream: MediaStream | null = null;
    const video = videoRef.current;
    const run = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        if (!video || stop) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        video.srcObject = stream;
        await video.play();
        const detector = new Detector({ formats: ["qr_code"] });
        const tick = async () => {
          if (stop || !video) return;
          try {
            const codes = await detector.detect(video);
            const username = codes[0] ? usernameFromScan(codes[0].rawValue) : null;
            if (username) {
              stop = true;
              stream?.getTracks().forEach((track) => track.stop());
              navigate(`/pay?to=${username}&mode=pay`);
              return;
            }
          } catch {
            /* frame not ready */
          }
          requestAnimationFrame(() => void tick());
        };
        void tick();
      } catch {
        setCamError("Camera permission was blocked. Enter a @username instead.");
      }
    };
    void run();
    return () => {
      stop = true;
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [navigate]);

  if (!me) return null;
  const friends = friendUsers(db, me.id).slice(0, 6);

  const go = (value: string) => {
    const username = usernameFromScan(value);
    if (!username || !userByUsername(db, username)) {
      setError("No Zera profile matches that code.");
      return;
    }
    navigate(`/pay?to=${username}&mode=pay`);
  };

  return (
    <Screen title="Scan" backTo="/qr">
      <div className="stack">
        <video ref={videoRef} muted playsInline style={{ width: "100%", borderRadius: 18, background: "#102027", minHeight: 180 }} />
        {camError ? <p className="fine">{camError}</p> : null}
        <form className="row" onSubmit={(event) => { event.preventDefault(); go(manual); }}>
          <input className="plain-input" placeholder="@username" value={manual} onChange={(event) => setManual(event.target.value)} aria-label="Username" />
          <button className="btn btn-primary" type="submit">Go</button>
        </form>
        <ErrorNote>{error}</ErrorNote>
        <p className="eyebrow">Or pay a friend</p>
        <div className="chips">
          {friends.map((user) => (
            <button key={user.id} className="chip" type="button" onClick={() => navigate(`/pay?to=${user.username}&mode=pay`)}>
              {user.firstName}
            </button>
          ))}
        </div>
      </div>
    </Screen>
  );
}

export function CryptoPage() {
  const { db, me, buyCrypto, sellCrypto } = useZera();
  const [now, setNow] = useState(() => new Date().toISOString());
  const [coin, setCoin] = useState<Coin>("btc");
  const [amount, setAmount] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date().toISOString()), 15000);
    return () => window.clearInterval(id);
  }, []);
  if (!me) return null;
  const salts: Record<Coin, number> = { btc: 1, eth: 2, sol: 3 };
  const price = livePrice(db.prices[coin], now, salts[coin]);
  const holding = me.crypto[coin];
  const cents = parseRandToCents(amount);
  return (
    <Screen title="Crypto" backTo="/wallet">
      <div className="stack">
        <p className="fine">Demo prices, not a live market. A 0.5% fee applies. Nothing here is a real investment.</p>
        {(["btc", "eth", "sol"] as const).map((item) => {
          const itemPrice = livePrice(db.prices[item], now, salts[item]);
          const value = Math.round(me.crypto[item] * itemPrice * 100);
          return (
            <button key={item} type="button" className={coin === item ? "choice on" : "choice"} onClick={() => setCoin(item)}>
              <span>
                <strong>{coinName(item)}</strong>
                <small>{formatCoins(me.crypto[item])} {coinCode(item)} · {formatRand(value)}</small>
              </span>
              <strong>{formatRand(Math.round(itemPrice * 100))}</strong>
            </button>
          );
        })}
        <Field label={`Rand amount of ${coinName(coin)}`} hint={`Price ${formatRand(Math.round(price * 100))} · you hold ${formatCoins(holding)}`}>
          <input inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} />
        </Field>
        <ErrorNote>{error}</ErrorNote>
        <div className="row">
          <button className="btn btn-primary" type="button" onClick={() => {
            if (!cents) return setError("Enter an amount.");
            const result = buyCrypto(coin, cents);
            if (!result.ok) return setError(result.error);
            setError("");
            setAmount("");
          }}>Buy</button>
          <button className="btn btn-soft" type="button" onClick={() => {
            if (!cents) return setError("Enter an amount.");
            const result = sellCrypto(coin, cents);
            if (!result.ok) return setError(result.error);
            setError("");
            setAmount("");
          }}>Sell</button>
        </div>
      </div>
    </Screen>
  );
}

export function OffersPage() {
  const { me, toggleOffer } = useZera();
  if (!me) return null;
  return (
    <Screen title="Offers" backTo="/card">
      <div className="stack">
        <p className="muted">Activate an offer, then pay that merchant with your Zera card. Cash back lands in your balance. Each offer works once.</p>
        {OFFERS.map((offer) => {
          const used = me.usedOffers.includes(offer.id);
          const on = me.offers.includes(offer.id);
          return (
            <article className="card spread" key={offer.id}>
              <div>
                <strong>{offer.emoji} {offer.merchant}</strong>
                <p className="fine">{offer.blurb}</p>
              </div>
              {used ? <span className="pill">Used</span> : (
                <button className={on ? "btn btn-soft btn-small" : "btn btn-primary btn-small"} type="button" onClick={() => toggleOffer(offer.id)}>
                  {on ? "Activated" : "Activate"}
                </button>
              )}
            </article>
          );
        })}
      </div>
    </Screen>
  );
}

export function VerifyPage() {
  const { db, me, verifyId } = useZera();
  const [idNumber, setIdNumber] = useState("");
  const [error, setError] = useState("");
  if (!me) return null;
  const spent = weeklySpent(db, me.id, new Date().toISOString());
  const limit = weeklyLimit(me);
  return (
    <Screen title="Verification" backTo="/settings">
      <div className="stack">
        {me.verified ? (
          <article className="card">
            <h2>You're verified</h2>
            <p className="muted">ID on file {me.idNumber}. Weekly send limit is {formatRand(limit)}.</p>
          </article>
        ) : (
          <form
            className="stack"
            onSubmit={(event: FormEvent) => {
              event.preventDefault();
              const result = verifyId(idNumber.replace(/\s/g, ""));
              if (!result.ok) setError(result.error);
            }}
          >
            <p className="muted">A verified South African ID raises your weekly send limit from R5,000 to R50,000. This demo checks the number format and checksum only.</p>
            <Field label="ID number" hint="Try 9803211284086 if you need a sample.">
              <input inputMode="numeric" value={idNumber} onChange={(event) => setIdNumber(event.target.value)} />
            </Field>
            <ErrorNote>{error}</ErrorNote>
            <button className="btn btn-primary" type="submit">Verify</button>
          </form>
        )}
        <article className="card">
          <div className="spread"><span>Sent this week</span><strong>{formatRand(spent)}</strong></div>
          <div className="bar" style={{ marginTop: 8 }}><span style={{ width: `${Math.min(100, (spent / limit) * 100)}%` }} /></div>
          <p className="fine">Limit {formatRand(limit)}. Card purchases don't count toward this.</p>
        </article>
      </div>
    </Screen>
  );
}

export function NotificationsPage() {
  const { db, me, markRead, markAllRead, userById } = useZera();
  const navigate = useNavigate();
  if (!me) return null;
  const items = db.notifications.filter((item) => item.userId === me.id);
  return (
    <Screen title="Notifications" backTo="/home" action={items.some((item) => !item.read) ? <button className="btn btn-ghost btn-small" type="button" onClick={markAllRead}>Mark read</button> : undefined}>
      {items.length === 0 ? <p className="muted">You're all caught up.</p> : items.map((item) => {
        const actor = userById(item.actorId);
        return (
          <button
            key={item.id}
            className="menu-row"
            type="button"
            onClick={() => {
              markRead(item.id);
              navigate(item.href);
            }}
          >
            <span>
              <strong style={{ fontWeight: item.read ? 650 : 800 }}>{item.title}</strong>
              <small style={{ display: "block" }}>{item.body}{actor ? "" : ""}</small>
            </span>
            {!item.read ? <span className="dot on" /> : null}
          </button>
        );
      })}
    </Screen>
  );
}

export function RequestsPage() {
  const { db, me, declineRequest } = useZera();
  if (!me) return null;
  const incoming = db.transactions.filter((tx) => tx.status === "pending" && tx.senderId === me.id);
  const outgoing = db.transactions.filter((tx) => tx.status === "pending" && tx.requesterId === me.id);
  return (
    <Screen title="Requests" backTo="/home">
      <div className="stack">
        <p className="eyebrow">To pay</p>
        {incoming.length === 0 ? <p className="muted">No one is waiting on you.</p> : incoming.map((tx) => {
          const who = db.users.find((user) => user.id === tx.requesterId);
          return (
            <article className="card" key={tx.id}>
              <strong>{who ? `${who.firstName} requested` : "Request"} {formatRand(tx.amount)}</strong>
              <p>{tx.note}</p>
              <div className="row" style={{ marginTop: 8 }}>
                <button className="btn btn-ghost btn-small" type="button" onClick={() => declineRequest(tx.id)}>Decline</button>
                <Link className="btn btn-primary btn-small" to={`/tx/${tx.id}`}>Pay</Link>
              </div>
            </article>
          );
        })}
        <p className="eyebrow">You asked</p>
        {outgoing.length === 0 ? <p className="muted">You don't have open requests.</p> : outgoing.map((tx) => {
          const who = db.users.find((user) => user.id === tx.senderId);
          return (
            <Link className="menu-row" key={tx.id} to={`/tx/${tx.id}`}>
              <span>{who?.firstName}<small style={{ display: "block" }}>{tx.note}</small></span>
              <strong>{formatRand(tx.amount)}</strong>
            </Link>
          );
        })}
      </div>
    </Screen>
  );
}

export function SettingsPage() {
  const { me, logout, resetDemo, login } = useZera();
  const navigate = useNavigate();
  const [confirm, setConfirm] = useState(false);
  if (!me) return null;
  const demos = [
    ["Thandi", "thandi@zera.demo"],
    ["Liam", "liam@zera.demo"],
    ["Aisha", "aisha@zera.demo"],
    ["Woolworths", "hello@woolies.zera.demo"],
  ];
  return (
    <Screen title="Settings" backTo="/you">
      <div>
        {[
          ["/you/edit", "Edit profile"],
          ["/wallet/methods", "Banks & cards"],
          ["/settings/privacy", "Privacy"],
          ["/settings/security", "Security"],
          ["/settings/notifications", "Notifications"],
          ["/verify", "Verification & limits"],
          ["/help", "Help"],
        ].map(([to, label]) => (
          <Link key={to} className="menu-row" to={to}><span>{label}</span><span>›</span></Link>
        ))}
        <p className="eyebrow" style={{ marginTop: 18 }}>Switch demo profile</p>
        {demos.map(([name, email]) => (
          <button
            key={email}
            className="menu-row"
            type="button"
            onClick={() => {
              const result = login(email, DEMO_PASSWORD);
              if (result.ok) navigate("/home");
            }}
          >
            <span>{name}</span>
            {me.email === email ? <span className="pill good">Current</span> : null}
          </button>
        ))}
        <div className="stack" style={{ marginTop: 18 }}>
          {confirm ? (
            <div className="card">
              <p>Reset wipes every payment, friend, and balance back to the sample world.</p>
              <div className="row" style={{ marginTop: 8 }}>
                <button className="btn btn-ghost" type="button" onClick={() => setConfirm(false)}>Cancel</button>
                <button className="btn btn-danger" type="button" onClick={() => { resetDemo(); navigate("/"); }}>Reset</button>
              </div>
            </div>
          ) : (
            <button className="btn btn-danger" type="button" onClick={() => setConfirm(true)}>Reset demo data</button>
          )}
          <button className="btn btn-ghost" type="button" onClick={() => { logout(); navigate("/"); }}>Log out</button>
          <p className="fine">Zera demo · everything stays in this browser. Passwords are stored locally so the sample accounts can log in.</p>
        </div>
      </div>
    </Screen>
  );
}

export function PrivacyPage() {
  const { db, me, setPrivacy, unblock } = useZera();
  if (!me) return null;
  const blocked = db.users.filter((user) => me.blocked.includes(user.id));
  return (
    <Screen title="Privacy" backTo="/settings">
      <div className="stack">
        <p className="muted">This is the audience for new payments. You can still change it on each one.</p>
        {(["public", "friends", "private"] as const).map((item) => (
          <button key={item} type="button" className={me.defaultPrivacy === item ? "choice on" : "choice"} onClick={() => setPrivacy(item)}>
            <span>
              <strong>{item === "public" ? "Public" : item === "friends" ? "Friends" : "Private"}</strong>
              <small>
                {item === "public" && "Friends of the people involved can see it."}
                {item === "friends" && "Only friends of whoever set this can see it."}
                {item === "private" && "Only the two of you."}
              </small>
            </span>
          </button>
        ))}
        <p className="eyebrow">Blocked</p>
        {blocked.length === 0 ? <p className="muted">You haven't blocked anyone.</p> : blocked.map((user) => (
          <div className="spread" key={user.id}>
            <span>{user.firstName} {user.lastName}</span>
            <button className="btn btn-ghost btn-small" type="button" onClick={() => unblock(user.id)}>Unblock</button>
          </div>
        ))}
      </div>
    </Screen>
  );
}

export function SecurityPage() {
  const { me, changePassword, setAppPin, setAppLock } = useZera();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  if (!me) return null;
  return (
    <Screen title="Security" backTo="/settings">
      <div className="stack">
        <form className="stack" onSubmit={(event) => {
          event.preventDefault();
          const result = changePassword(current, next);
          if (!result.ok) setError(result.error);
          else { setCurrent(""); setNext(""); setError(""); }
        }}>
          <p className="eyebrow">Password</p>
          <Field label="Current"><input type="password" value={current} onChange={(event) => setCurrent(event.target.value)} /></Field>
          <Field label="New"><input type="password" value={next} onChange={(event) => setNext(event.target.value)} /></Field>
          <ErrorNote>{error}</ErrorNote>
          <button className="btn btn-primary" type="submit">Change password</button>
        </form>
        <form className="stack" onSubmit={(event) => { event.preventDefault(); setAppPin(pin); setPin(""); }}>
          <p className="eyebrow">App PIN</p>
          <Field label="4-digit PIN" hint={me.appPin ? "A PIN is set. Enter a new one to replace it." : "Used for app lock on this browser."}>
            <input inputMode="numeric" maxLength={4} value={pin} onChange={(event) => setPin(event.target.value)} />
          </Field>
          <div className="row">
            <button className="btn btn-primary" type="submit">Save PIN</button>
            {me.appPin ? <button className="btn btn-ghost" type="button" onClick={() => setAppPin(null)}>Remove PIN</button> : null}
          </div>
        </form>
        <button className={me.appLock ? "choice on" : "choice"} type="button" onClick={() => setAppLock(!me.appLock)}>
          <span>
            <strong>App lock</strong>
            <small>{me.appLock ? "Ask for the PIN when Zera opens." : "Off. Set a PIN before turning this on."}</small>
          </span>
        </button>
        <p className="fine">This session is the only device. Zera doesn't sync to a server.</p>
      </div>
    </Screen>
  );
}

export function NotifSettingsPage() {
  const { me, setNotifPrefs } = useZera();
  if (!me) return null;
  const rows: { key: keyof typeof me.notifPrefs; label: string; sub: string }[] = [
    { key: "payments", label: "Payments", sub: "Money in, cash outs, cash back" },
    { key: "requests", label: "Requests", sub: "Someone asks you, or declines" },
    { key: "social", label: "Likes and comments", sub: "On payments you're part of" },
    { key: "friends", label: "Friends", sub: "Requests and acceptances" },
  ];
  return (
    <Screen title="Notifications" backTo="/settings">
      <div className="stack">
        {rows.map((row) => (
          <button
            key={row.key}
            type="button"
            className={me.notifPrefs[row.key] ? "choice on" : "choice"}
            onClick={() => setNotifPrefs({ ...me.notifPrefs, [row.key]: !me.notifPrefs[row.key] })}
          >
            <span><strong>{row.label}</strong><small>{row.sub}</small></span>
          </button>
        ))}
      </div>
    </Screen>
  );
}

export function HelpPage() {
  const { db, me, ticket } = useZera();
  const [topic, setTopic] = useState("Payments");
  const [message, setMessage] = useState("");
  if (!me) return null;
  const mine = db.tickets.filter((item) => item.userId === me.id);
  const reports = db.disputes.filter((item) => item.userId === me.id);
  return (
    <Screen title="Help" backTo="/settings">
      <div className="stack">
        <div className="faq">
          {FAQS.map((item) => (
            <details key={item.q}>
              <summary>{item.q}</summary>
              <p>{item.a}</p>
            </details>
          ))}
        </div>
        <form className="stack" onSubmit={(event) => {
          event.preventDefault();
          const result = ticket(topic, message);
          if (result.ok) setMessage("");
        }}>
          <p className="eyebrow">Message support</p>
          <Field label="Topic">
            <select value={topic} onChange={(event) => setTopic(event.target.value)}>
              {Object.keys(SUPPORT_REPLIES).map((name) => <option key={name}>{name}</option>)}
            </select>
          </Field>
          <Field label="Message">
            <textarea value={message} onChange={(event) => setMessage(event.target.value)} />
          </Field>
          <button className="btn btn-primary" type="submit">Send</button>
        </form>
        {mine.map((item) => (
          <article className="card" key={item.id}>
            <strong>{item.topic}</strong>
            <p>{item.message}</p>
            {item.reply ? <p className="fine" style={{ marginTop: 8 }}>{item.reply}</p> : null}
            <p className="fine">{dayLabel(item.createdAt)}</p>
          </article>
        ))}
        {reports.length > 0 ? <p className="eyebrow">Your reports</p> : null}
        {reports.map((item) => (
          <article className="card" key={item.id}>
            <div className="spread"><strong>{item.reason}</strong><span className="pill warn">{item.status}</span></div>
            <p className="fine">{item.details}</p>
          </article>
        ))}
      </div>
    </Screen>
  );
}
