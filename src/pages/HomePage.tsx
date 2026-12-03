import { Bell, QrCode, Search } from "lucide-react";
import { Link } from "react-router-dom";
import { TxRow } from "../components/TxRow";
import { Avatar, PersonRow, useTitle } from "../components/ui";
import { formatRand } from "../lib/format";
import { homeFeed, incomingRequests, suggestions, weeklyLimit, weeklySpent } from "../lib/social";
import { useZera } from "../store/ZeraContext";

export function HomePage() {
  const { db, me, declineRequest } = useZera();
  useTitle("Home");
  if (!me) return null;
  const feed = homeFeed(db, me.id);
  const incoming = incomingRequests(db, me.id);
  const people = suggestions(db, me.id);
  const spent = weeklySpent(db, me.id, new Date().toISOString());
  const limit = weeklyLimit(me);
  const pct = Math.min(100, Math.round((spent / limit) * 100));
  const unread = db.notifications.filter((item) => item.userId === me.id && !item.read).length;

  return (
    <section className="panel">
      <header className="home-head">
        <h1>zera</h1>
        <div className="page-action">
          <Link className="icon-btn" to="/search" aria-label="Search">
            <Search size={18} />
          </Link>
          <Link className="icon-btn" to="/qr" aria-label="Your QR code">
            <QrCode size={18} />
          </Link>
          <Link className="icon-btn" to="/notifications" aria-label="Notifications">
            <Bell size={18} />
            {unread > 0 ? <span className="badge">{unread > 9 ? "9+" : unread}</span> : null}
          </Link>
        </div>
      </header>
      <div className="page-body">
        <div className="home-grid">
          <div>
            <article className="card balance-hero mobile-only" style={{ marginBottom: 14 }}>
              <p className="fine">Zera balance</p>
              <strong>{formatRand(me.balance)}</strong>
              <div className="row" style={{ marginTop: 10 }}>
                <Link className="btn btn-primary btn-small" to="/wallet/add">Add money</Link>
                <Link className="btn btn-soft btn-small" to="/wallet/cashout">Cash out</Link>
              </div>
            </article>
            {incoming.map((tx) => {
              const who = db.users.find((user) => user.id === tx.requesterId);
              if (!who) return null;
              return (
                <article className="banner" key={tx.id}>
                  <div className="spread">
                    <div className="row">
                      <Avatar user={who} size={40} />
                      <div>
                        <strong>{who.firstName} requested {formatRand(tx.amount)}</strong>
                        <p className="fine">{tx.note}</p>
                      </div>
                    </div>
                  </div>
                  <div className="row">
                    <button className="btn btn-ghost btn-small" type="button" onClick={() => declineRequest(tx.id)}>
                      Decline
                    </button>
                    <Link className="btn btn-primary btn-small" to={`/tx/${tx.id}`}>Pay</Link>
                  </div>
                </article>
              );
            })}
            {feed.length === 0 ? (
              <div className="empty">
                <div className="empty-orb" />
                <h2>Your feed is quiet</h2>
                <p>Payments between you and your friends show up here. Private ones stay between the two of you.</p>
                <Link className="btn btn-primary" to="/pay">Pay someone</Link>
              </div>
            ) : (
              <div>
                {feed.map((tx) => <TxRow key={tx.id} tx={tx} />)}
              </div>
            )}
            {people.length > 0 ? (
              <div style={{ marginTop: 18 }}>
                <p className="eyebrow">People you may know</p>
                {people.slice(0, 3).map((user) => (
                  <PersonRow key={user.id} user={user} to={`/u/${user.username}`} />
                ))}
              </div>
            ) : null}
          </div>
          <aside className="rail">
            <article className="card balance-hero">
              <p className="fine">Zera balance</p>
              <strong>{formatRand(me.balance)}</strong>
              <div className="row" style={{ marginTop: 12 }}>
                <Link className="btn btn-primary btn-small" to="/wallet/add">Add money</Link>
                <Link className="btn btn-soft btn-small" to="/wallet/cashout">Cash out</Link>
              </div>
            </article>
            <article className="card">
              <div className="spread">
                <p className="fine">Sent this week</p>
                <p className="fine">{formatRand(spent)} / {formatRand(limit)}</p>
              </div>
              <div className="bar" style={{ marginTop: 8 }}><span style={{ width: `${pct}%` }} /></div>
              {!me.verified ? <Link className="fine" to="/verify">Verify to raise your limit</Link> : null}
            </article>
            <article className="card">
              <p className="eyebrow">Shortcuts</p>
              <div className="stack" style={{ marginTop: 8 }}>
                <Link className="btn btn-soft btn-full" to="/requests">Requests</Link>
                <Link className="btn btn-soft btn-full" to="/scan">Scan a code</Link>
                <Link className="btn btn-soft btn-full" to="/friends">Friends</Link>
              </div>
            </article>
          </aside>
        </div>
      </div>
    </section>
  );
}
