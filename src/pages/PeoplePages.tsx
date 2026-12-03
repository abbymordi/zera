import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { AVATAR_COLORS } from "../data/catalog";
import { TxRow } from "../components/TxRow";
import { Avatar, Empty, ErrorNote, Field, PersonRow, Screen } from "../components/ui";
import { appUrl, displayName } from "../lib/format";
import {
  between,
  canOpenTx,
  friendUsers,
  friendshipBetween,
  profileFeed,
  relationship,
  searchUsers,
  suggestions,
} from "../lib/social";
import { useZera } from "../store/ZeraContext";
import type { Transaction } from "../types";

export function MePage() {
  const { db, me, toast } = useZera();
  if (!me) return null;
  const friends = friendUsers(db, me.id);
  const activity = profileFeed(db, me.id, me.id);
  const share = async () => {
    const url = appUrl(`/u/${me.username}`);
    const text = `Pay ${displayName(me)} on Zera`;
    if (navigator.share) {
      try {
        await navigator.share({ title: "Zera", text, url });
        return;
      } catch {
        /* fall through to copy */
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      toast("Profile link copied.");
    } catch {
      toast(url);
    }
  };
  return (
    <Screen title="You" action={<Link className="btn btn-ghost btn-small" to="/settings">Settings</Link>}>
      <div className="stack">
        <div className="row">
          <Avatar user={me} size={72} />
          <div>
            <h2>{displayName(me)}</h2>
            <p className="fine">@{me.username} · {me.city}</p>
            {me.bio ? <p>{me.bio}</p> : null}
          </div>
        </div>
        <p className="amount-lg">{new Intl.NumberFormat("en-ZA", { style: "currency", currency: "ZAR" }).format(me.balance / 100)}</p>
        <div className="row">
          <Link className="btn btn-soft btn-small" to="/you/edit">Edit</Link>
          <Link className="btn btn-soft btn-small" to="/qr">QR code</Link>
          <button className="btn btn-soft btn-small" type="button" onClick={share}>Share</button>
          <Link className="btn btn-soft btn-small" to="/friends">{friends.length} friends</Link>
        </div>
        <p className="eyebrow">Your activity</p>
        {activity.length === 0 ? <p className="muted">Payments you send and receive show up here, including private ones.</p> : activity.map((tx) => <TxRow key={tx.id} tx={tx} />)}
      </div>
    </Screen>
  );
}

export function EditProfilePage() {
  const { me, updateProfile } = useZera();
  const [error, setError] = useState("");
  if (!me) return null;
  const [form, setForm] = useState({
    firstName: me.firstName,
    lastName: me.lastName,
    username: me.username,
    bio: me.bio,
    city: me.city,
    color: me.color,
  });
  return (
    <Screen title="Edit profile" backTo="/you">
      <form
        className="stack"
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          const result = updateProfile(form);
          if (!result.ok) setError(result.error);
        }}
      >
        <div className="row">
          {AVATAR_COLORS.map((color) => (
            <button
              key={color}
              type="button"
              aria-label={`Use colour ${color}`}
              onClick={() => setForm((current) => ({ ...current, color }))}
              style={{
                width: 36,
                height: 36,
                borderRadius: "50%",
                background: color,
                border: form.color === color ? "3px solid #102027" : "3px solid transparent",
              }}
            />
          ))}
        </div>
        <Field label="First name"><input value={form.firstName} onChange={(event) => setForm({ ...form, firstName: event.target.value })} /></Field>
        <Field label="Last name"><input value={form.lastName} onChange={(event) => setForm({ ...form, lastName: event.target.value })} /></Field>
        <Field label="Username"><input value={form.username} onChange={(event) => setForm({ ...form, username: event.target.value })} /></Field>
        <Field label="City"><input value={form.city} onChange={(event) => setForm({ ...form, city: event.target.value })} /></Field>
        <Field label="Bio" hint={`${form.bio.length}/140`}>
          <textarea maxLength={140} value={form.bio} onChange={(event) => setForm({ ...form, bio: event.target.value })} />
        </Field>
        <ErrorNote>{error}</ErrorNote>
        <button className="btn btn-primary" type="submit">Save</button>
      </form>
    </Screen>
  );
}

export function UserPage() {
  const { username = "" } = useParams();
  const { db, me, addFriend, removeFriend, block, unblock, acceptFriend, declineFriend } = useZera();
  const [confirm, setConfirm] = useState<"remove" | "block" | null>(null);
  if (!me) return null;
  const user = db.users.find((item) => item.username === username.toLowerCase());
  if (!user) {
    return <Screen title="Profile" backTo="/home"><Empty title="No one here" body="That username isn't on Zera in this browser." /></Screen>;
  }
  if (user.id === me.id) return <MePage />;
  const rel = relationship(db, me.id, user.id);
  const link = friendshipBetween(db, me.id, user.id);
  const activity = profileFeed(db, user.id, me.id);
  const shared = between(db, me.id, user.id);
  const blockedByThem = user.blocked.includes(me.id) && !me.blocked.includes(user.id);
  return (
    <Screen title={displayName(user)} backTo="/home">
      <div className="stack">
        {blockedByThem ? <p className="muted">This profile isn't available.</p> : (
          <>
            <div className="row">
              <Avatar user={user} size={72} />
              <div>
                <h2>{displayName(user)} {user.isBusiness ? <span className="pill">Business</span> : null}</h2>
                <p className="fine">@{user.username}{user.city ? ` · ${user.city}` : ""}</p>
                {user.bio ? <p>{user.bio}</p> : null}
              </div>
            </div>
            {rel === "blocked" ? (
              <button className="btn btn-soft" type="button" onClick={() => unblock(user.id)}>Unblock</button>
            ) : (
              <div className="row">
                <Link className="btn btn-primary btn-small" to={`/pay?to=${user.username}&mode=pay`}>Pay</Link>
                {!user.isBusiness ? <Link className="btn btn-soft btn-small" to={`/pay?to=${user.username}&mode=request`}>Request</Link> : null}
                {rel === "none" ? <button className="btn btn-soft btn-small" type="button" onClick={() => addFriend(user.id)}>Add friend</button> : null}
                {rel === "outgoing" ? <span className="pill">Requested</span> : null}
                {rel === "friends" ? <button className="btn btn-ghost btn-small" type="button" onClick={() => setConfirm("remove")}>Friends</button> : null}
                {rel === "incoming" && link ? (
                  <>
                    <button className="btn btn-primary btn-small" type="button" onClick={() => acceptFriend(link.id)}>Accept</button>
                    <button className="btn btn-ghost btn-small" type="button" onClick={() => declineFriend(link.id)}>Decline</button>
                  </>
                ) : null}
                <button className="btn btn-danger btn-small" type="button" onClick={() => setConfirm("block")}>Block</button>
              </div>
            )}
            {confirm === "remove" ? (
              <div className="card">
                <p>Remove {user.firstName} from your friends?</p>
                <div className="row" style={{ marginTop: 8 }}>
                  <button className="btn btn-ghost btn-small" type="button" onClick={() => setConfirm(null)}>Keep</button>
                  <button className="btn btn-danger btn-small" type="button" onClick={() => { removeFriend(user.id); setConfirm(null); }}>Remove</button>
                </div>
              </div>
            ) : null}
            {confirm === "block" ? (
              <div className="card">
                <p>Block {displayName(user)}? Requests between you will be cancelled.</p>
                <div className="row" style={{ marginTop: 8 }}>
                  <button className="btn btn-ghost btn-small" type="button" onClick={() => setConfirm(null)}>Cancel</button>
                  <button className="btn btn-danger btn-small" type="button" onClick={() => { block(user.id); setConfirm(null); }}>Block</button>
                </div>
              </div>
            ) : null}
            {shared.length > 0 ? (
              <div>
                <p className="eyebrow">Between you</p>
                {shared.map((tx) => <SmallTx key={tx.id} tx={tx} />)}
              </div>
            ) : null}
            <div>
              <p className="eyebrow">Activity</p>
              {activity.length === 0 ? <p className="muted">Nothing you can see yet.</p> : activity.map((tx) => <TxRow key={tx.id} tx={tx} />)}
            </div>
          </>
        )}
      </div>
    </Screen>
  );
}

function SmallTx({ tx }: { tx: Transaction }) {
  const { userById } = useZera();
  const sender = userById(tx.senderId);
  const recipient = userById(tx.recipientId);
  return (
    <Link className="menu-row" to={`/tx/${tx.id}`}>
      <span>{sender?.firstName} → {recipient?.firstName}<small style={{ display: "block" }}>{tx.note} · {tx.status}</small></span>
      <strong>{(tx.amount / 100).toLocaleString("en-ZA", { style: "currency", currency: "ZAR" })}</strong>
    </Link>
  );
}

export function FriendsPage() {
  const { db, me, acceptFriend, declineFriend, addFriend } = useZera();
  if (!me) return null;
  const incoming = db.friendships.filter((row) => row.status === "pending" && row.toId === me.id);
  const outgoing = db.friendships.filter((row) => row.status === "pending" && row.fromId === me.id);
  const friends = friendUsers(db, me.id);
  const ideas = suggestions(db, me.id);
  return (
    <Screen title="Friends" backTo="/you">
      <div className="stack">
        {incoming.length > 0 ? <p className="eyebrow">Requests</p> : null}
        {incoming.map((row) => {
          const user = db.users.find((item) => item.id === row.fromId);
          if (!user) return null;
          return (
            <PersonRow
              key={row.id}
              user={user}
              to={`/u/${user.username}`}
              aside={
                <span className="row">
                  <button className="btn btn-primary btn-small" type="button" onClick={(event) => { event.preventDefault(); acceptFriend(row.id); }}>Accept</button>
                  <button className="btn btn-ghost btn-small" type="button" onClick={(event) => { event.preventDefault(); declineFriend(row.id); }}>Decline</button>
                </span>
              }
            />
          );
        })}
        <p className="eyebrow">Your friends</p>
        {friends.length === 0 ? <p className="muted">When you add people, they land here.</p> : friends.map((user) => (
          <PersonRow key={user.id} user={user} to={`/u/${user.username}`} />
        ))}
        {outgoing.length > 0 ? <p className="eyebrow">Sent</p> : null}
        {outgoing.map((row) => {
          const user = db.users.find((item) => item.id === row.toId);
          if (!user) return null;
          return <PersonRow key={row.id} user={user} to={`/u/${user.username}`} aside={<span className="pill">Sent</span>} />;
        })}
        {ideas.length > 0 ? <p className="eyebrow">Suggested</p> : null}
        {ideas.map((user) => (
          <PersonRow
            key={user.id}
            user={user}
            to={`/u/${user.username}`}
            aside={<button className="btn btn-soft btn-small" type="button" onClick={(event) => { event.preventDefault(); addFriend(user.id); }}>Add</button>}
          />
        ))}
      </div>
    </Screen>
  );
}

export function SearchPage() {
  const { db, me } = useZera();
  const [query, setQuery] = useState("");
  if (!me) return null;
  const people = searchUsers(db, me.id, query);
  const needle = query.trim().toLowerCase();
  const txs = needle.length < 2 ? [] : db.transactions.filter((tx) => {
    if (tx.status !== "completed") return false;
    const sender = db.users.find((user) => user.id === tx.senderId);
    const recipient = db.users.find((user) => user.id === tx.recipientId);
    const hay = `${tx.note} ${sender?.firstName ?? ""} ${sender?.username ?? ""} ${recipient?.firstName ?? ""} ${recipient?.username ?? ""}`.toLowerCase();
    return canOpenTx(db, tx, me.id) && hay.includes(needle);
  }).slice(0, 12);
  return (
    <Screen title="Search" backTo="/home">
      <div className="stack">
        <input className="plain-input" autoFocus placeholder="People or payments" value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Search" />
        {people.map((user) => <PersonRow key={user.id} user={user} to={`/u/${user.username}`} />)}
        {txs.map((tx) => <TxRow key={tx.id} tx={tx} />)}
        {needle && people.length === 0 && txs.length === 0 ? <p className="muted">No matches.</p> : null}
      </div>
    </Screen>
  );
}
