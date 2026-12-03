import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { DEMO_PASSWORD } from "../data/seed";
import { AVATAR_COLORS, CITIES } from "../data/catalog";
import { normalizePhone } from "../lib/format";
import { useZera } from "../store/ZeraContext";
import { ErrorNote, Field, Logo, useTitle } from "../components/ui";

const DEMOS = [
  { name: "Thandi", email: "thandi@zera.demo", detail: "Cape Town · R2 450" },
  { name: "Liam", email: "liam@zera.demo", detail: "Durban · has a request waiting" },
  { name: "Aisha", email: "aisha@zera.demo", detail: "Johannesburg" },
];

export function LandingPage() {
  const { login } = useZera();
  const navigate = useNavigate();
  useTitle("Zera");
  return (
    <div className="landing">
      <header className="land-top">
        <Logo />
        <Link className="btn btn-soft" to="/login">Log in</Link>
      </header>
      <section className="land-hero">
        <div className="land-copy">
          <p className="eyebrow">South Africa · Rand</p>
          <h1>Pay friends without the fuss.</h1>
          <p className="lede">
            Send, request, and split with people you actually know. Zera keeps the balance in rand, and the cash-out path on local banks.
          </p>
          <div className="row">
            <Link className="btn btn-primary" to="/signup">Get started</Link>
            <button
              className="btn btn-soft"
              type="button"
              onClick={() => {
                const result = login("thandi@zera.demo", DEMO_PASSWORD);
                if (result.ok) navigate("/home");
              }}
            >
              Try Thandi's account
            </button>
          </div>
          <p className="fine" style={{ marginTop: 12 }}>
            Demo password for every sample account: {DEMO_PASSWORD}. Data stays in this browser.
          </p>
        </div>
        <div className="green-orb" aria-hidden="true">
          <div className="mini-phone">
            <p className="fine">Liam paid you</p>
            <strong>R180,00</strong>
            <p style={{ margin: "8px 0" }}>dinner on Kloof 🍝</p>
            <span className="pill good">In your balance</span>
          </div>
        </div>
      </section>
      <section className="land-points">
        <article>
          <h2>Pay or request</h2>
          <p>A note, an amount, and who it's for. That's the whole payment.</p>
        </article>
        <article>
          <h2>Split the bill</h2>
          <p>Dinner, petrol, the Woolies run. Ask each person for their share.</p>
        </article>
        <article>
          <h2>Cash out locally</h2>
          <p>FNB, Capitec, Standard Bank, and the rest. Instant PayShap or a free EFT.</p>
        </article>
      </section>
    </div>
  );
}

export function LoginPage() {
  const { login } = useZera();
  const navigate = useNavigate();
  const [ident, setIdent] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  useTitle("Log in");

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const result = login(ident, password);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    navigate("/home");
  };

  return (
    <AuthShell title="Log in" alt={{ to: "/signup", label: "Create account" }}>
      <form className="stack" onSubmit={submit}>
        <Field label="Email, username, or mobile">
          <input value={ident} onChange={(event) => setIdent(event.target.value)} autoComplete="username" required />
        </Field>
        <Field label="Password">
          <input
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            type={show ? "text" : "password"}
            autoComplete="current-password"
            required
          />
        </Field>
        <button className="btn btn-ghost btn-small" type="button" onClick={() => setShow((value) => !value)}>
          {show ? "Hide password" : "Show password"}
        </button>
        <ErrorNote>{error}</ErrorNote>
        <button className="btn btn-primary btn-full" type="submit">Log in</button>
        <Link to="/forgot" className="fine">Forgot password</Link>
      </form>
      <div className="stack" style={{ marginTop: 22 }}>
        <p className="eyebrow">Demo profiles</p>
        <div className="demo-grid">
          {DEMOS.map((demo) => (
            <button
              key={demo.email}
              className="choice"
              type="button"
              onClick={() => {
                const result = login(demo.email, DEMO_PASSWORD);
                if (result.ok) navigate("/home");
              }}
            >
              <span>
                <strong>{demo.name}</strong>
                <small>{demo.detail} · {DEMO_PASSWORD}</small>
              </span>
            </button>
          ))}
        </div>
      </div>
    </AuthShell>
  );
}

export function SignupPage() {
  const { signup } = useZera();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    username: "",
    email: "",
    phone: "",
    city: "Cape Town",
    password: "",
  });
  const [error, setError] = useState("");
  useTitle("Sign up");

  const set = (key: keyof typeof form) => (value: string) => setForm((current) => ({ ...current, [key]: value }));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const phone = normalizePhone(form.phone);
    if (!phone) {
      setError("Use a South African number, like 082 555 0142.");
      return;
    }
    const result = signup({
      ...form,
      phone,
      color: AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)] ?? "#1E7A34",
    });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    navigate("/home");
  };

  return (
    <AuthShell title="Create your Zera" alt={{ to: "/login", label: "Log in" }}>
      <form className="stack" onSubmit={submit}>
        <div className="grid-2">
          <Field label="First name">
            <input value={form.firstName} onChange={(event) => set("firstName")(event.target.value)} required />
          </Field>
          <Field label="Last name">
            <input value={form.lastName} onChange={(event) => set("lastName")(event.target.value)} required />
          </Field>
        </div>
        <Field label="Username" hint="This is how friends find you.">
          <input value={form.username} onChange={(event) => set("username")(event.target.value)} autoCapitalize="none" required />
        </Field>
        <Field label="Email">
          <input type="email" value={form.email} onChange={(event) => set("email")(event.target.value)} required />
        </Field>
        <Field label="Mobile" hint="South African numbers only.">
          <input value={form.phone} onChange={(event) => set("phone")(event.target.value)} inputMode="tel" required />
        </Field>
        <Field label="City">
          <input list="cities" value={form.city} onChange={(event) => set("city")(event.target.value)} />
          <datalist id="cities">
            {CITIES.map((city) => <option key={city} value={city} />)}
          </datalist>
        </Field>
        <Field label="Password" hint="At least 8 characters.">
          <input type="password" value={form.password} onChange={(event) => set("password")(event.target.value)} required />
        </Field>
        <ErrorNote>{error}</ErrorNote>
        <button className="btn btn-primary btn-full" type="submit">Create account</button>
      </form>
    </AuthShell>
  );
}

export function ForgotPage() {
  const { resetPassword } = useZera();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  useTitle("Reset password");
  return (
    <AuthShell title="Reset password" alt={{ to: "/login", label: "Back to log in" }}>
      <p className="muted">This demo doesn't send email. If the address matches an account in this browser, the password updates immediately.</p>
      <form
        className="stack"
        onSubmit={(event) => {
          event.preventDefault();
          const result = resetPassword(email, password);
          if (!result.ok) {
            setError(result.error);
            return;
          }
          navigate("/login");
        }}
      >
        <Field label="Email">
          <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
        </Field>
        <Field label="New password">
          <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} required />
        </Field>
        <ErrorNote>{error}</ErrorNote>
        <button className="btn btn-primary btn-full" type="submit">Update password</button>
      </form>
    </AuthShell>
  );
}

function AuthShell({
  title,
  alt,
  children,
}: {
  title: string;
  alt: { to: string; label: string };
  children: React.ReactNode;
}) {
  return (
    <div className="landing">
      <header className="land-top">
        <Link to="/"><Logo /></Link>
        <Link className="btn btn-soft" to={alt.to}>{alt.label}</Link>
      </header>
      <main className="panel" style={{ width: "min(560px, 100%)", margin: "28px auto", minHeight: "auto" }}>
        <div className="page-body stack">
          <h1 style={{ fontSize: 32 }}>{title}</h1>
          {children}
        </div>
      </main>
    </div>
  );
}
