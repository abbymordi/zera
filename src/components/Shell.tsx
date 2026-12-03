import { useState } from "react";
import type { ReactNode } from "react";
import { NavLink, Navigate, Outlet, useLocation } from "react-router-dom";
import {
  Bell,
  CreditCard,
  Gift,
  Home,
  LogOut,
  Send,
  Settings,
  User,
  Users,
  Wallet,
  CircleDollarSign,
  Delete,
} from "lucide-react";
import { useZera } from "../store/ZeraContext";
import { Avatar, Logo } from "./ui";

const SIDE = [
  { to: "/home", label: "Home", icon: Home },
  { to: "/wallet", label: "Wallet", icon: Wallet },
  { to: "/pay", label: "Pay or request", icon: Send },
  { to: "/card", label: "Card", icon: CreditCard },
  { to: "/crypto", label: "Crypto", icon: CircleDollarSign },
  { to: "/offers", label: "Offers", icon: Gift },
  { to: "/friends", label: "Friends", icon: Users },
  { to: "/notifications", label: "Notifications", icon: Bell },
  { to: "/you", label: "You", icon: User },
  { to: "/settings", label: "Settings", icon: Settings },
];

const TABS = [
  { to: "/home", label: "Home", icon: Home },
  { to: "/wallet", label: "Wallet", icon: Wallet },
  { to: "/pay", label: "Pay", icon: Send, fab: true },
  { to: "/card", label: "Card", icon: CreditCard },
  { to: "/you", label: "You", icon: User },
];

export function Shell() {
  const { me, locked } = useZera();
  if (!me) return <Navigate to="/login" replace />;
  if (locked) return <LockScreen />;
  return (
    <div className="app-bg">
      <div className="shell">
        <aside className="side">
          <div className="side-brand">
            <Logo />
          </div>
          <nav className="side-nav" aria-label="Primary">
            {SIDE.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) => (isActive ? "side-link active" : "side-link")}
              >
                <item.icon size={18} />
                {item.label}
                {item.to === "/notifications" ? <Unread /> : null}
              </NavLink>
            ))}
          </nav>
          <NavLink to="/you" className="side-user">
            <Avatar user={me} size={36} />
            <span>
              <strong>
                {me.firstName} {me.lastName}
              </strong>
              <small>@{me.username}</small>
            </span>
          </NavLink>
        </aside>
        <div className="main">
          <Outlet />
        </div>
      </div>
      <nav className="tabbar" aria-label="Primary">
        {TABS.map((item) => (
          <NavLink key={item.to} to={item.to} className={item.fab ? "tab tab-fab" : "tab"}>
            <item.icon size={item.fab ? 22 : 20} />
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

function Unread() {
  const { db, me } = useZera();
  if (!me) return null;
  const count = db.notifications.filter((item) => item.userId === me.id && !item.read).length;
  if (!count) return null;
  return <span className="badge">{count > 9 ? "9+" : count}</span>;
}

function LockScreen() {
  const { me, unlock, logout } = useZera();
  const location = useLocation();
  const [pin, setPin] = useState("");
  const [shake, setShake] = useState(false);
  if (!me) return <Navigate to="/login" replace />;

  const submit = (value: string) => {
    if (unlock(value)) return;
    setShake(true);
    setPin("");
    window.setTimeout(() => setShake(false), 400);
  };

  const press = (digit: string) => {
    if (pin.length >= 4) return;
    const next = pin + digit;
    setPin(next);
    if (next.length === 4) submit(next);
  };

  return (
    <div className="app-bg">
      <section className="lock">
        <Logo />
        <h1>Welcome back, {me.firstName}</h1>
        <p className="muted">Enter your 4-digit PIN.</p>
        <div className={shake ? "pin-dots shake" : "pin-dots"} aria-hidden="true">
          {[0, 1, 2, 3].map((index) => (
            <span key={index} className={index < pin.length ? "dot on" : "dot"} />
          ))}
        </div>
        <input
          className="sr-only"
          autoFocus
          inputMode="numeric"
          aria-label="PIN"
          value={pin}
          onChange={(event) => {
            const next = event.target.value.replace(/\D/g, "").slice(0, 4);
            setPin(next);
            if (next.length === 4) submit(next);
          }}
        />
        <div className="numpad">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((digit) => (
            <button key={digit} type="button" onClick={() => press(digit)}>
              {digit}
            </button>
          ))}
          <span />
          <button type="button" onClick={() => press("0")}>
            0
          </button>
          <button type="button" aria-label="Delete" onClick={() => setPin((value) => value.slice(0, -1))}>
            <Delete size={18} />
          </button>
        </div>
        <button className="btn btn-ghost" type="button" onClick={logout}>
          <LogOut size={16} /> Log out
        </button>
        <span className="sr-only">{location.pathname}</span>
      </section>
    </div>
  );
}

export function Guest({ children }: { children: ReactNode }) {
  const { me } = useZera();
  if (me) return <Navigate to="/home" replace />;
  return children;
}
