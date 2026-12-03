import { useEffect } from "react";
import type { ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { BadgeCheck, ChevronLeft } from "lucide-react";
import type { Privacy, User } from "../types";
import { displayName, initials } from "../lib/format";

export function useTitle(title: string) {
  useEffect(() => {
    document.title = title === "Zera" ? "Zera" : `${title} · Zera`;
  }, [title]);
}

export function Logo({ size = 28 }: { size?: number }) {
  return (
    <span className="logo">
      <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="10" fill="#55B85B" />
        <path d="M9 10h14L9 22h14" fill="none" stroke="#102027" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span>zera</span>
    </span>
  );
}

export function Avatar({ user, size = 44 }: { user: User; size?: number }) {
  return (
    <span
      className={user.isBusiness ? "avatar biz" : "avatar"}
      style={{ width: size, height: size, background: user.color, fontSize: size * 0.36 }}
      aria-hidden="true"
    >
      {initials(user)}
    </span>
  );
}

export function Screen({
  title,
  backTo,
  action,
  children,
}: {
  title: string;
  backTo?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  useTitle(title);
  const navigate = useNavigate();
  return (
    <section className="panel">
      <header className="page-head">
        {backTo ? (
          <button className="icon-btn" type="button" aria-label="Back" onClick={() => navigate(backTo)}>
            <ChevronLeft size={22} />
          </button>
        ) : (
          <span className="icon-btn spacer" />
        )}
        <h1>{title}</h1>
        <div className="page-action">{action ?? <span className="icon-btn spacer" />}</div>
      </header>
      <div className="page-body">{children}</div>
    </section>
  );
}

export function PersonRow({
  user,
  aside,
  to,
}: {
  user: User;
  aside?: ReactNode;
  to?: string;
}) {
  const identity = (
    <>
      <Avatar user={user} />
      <span className="person-copy">
        <strong>
          {displayName(user)}
          {user.verified ? <BadgeCheck size={15} aria-label="Verified" /> : null}
        </strong>
        <span>
          @{user.username}
          {user.isBusiness ? " · Business" : user.city ? ` · ${user.city}` : ""}
        </span>
      </span>
    </>
  );
  return (
    <div className="person">
      {to ? (
        <Link className="person-link" to={to}>
          {identity}
        </Link>
      ) : (
        identity
      )}
      {aside}
    </div>
  );
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint ? <small>{hint}</small> : null}
    </label>
  );
}

export function ErrorNote({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return (
    <p className="error-note" role="alert">
      {children}
    </p>
  );
}

export function Empty({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="empty">
      <div className="empty-orb" aria-hidden="true" />
      <h2>{title}</h2>
      <p>{body}</p>
      {action}
    </div>
  );
}

export function privacyLabel(privacy: Privacy): string {
  if (privacy === "public") return "Public";
  if (privacy === "friends") return "Friends";
  return "Private";
}

export function Pill({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "good" | "warn" }) {
  return <span className={tone === "neutral" ? "pill" : `pill ${tone}`}>{children}</span>;
}
