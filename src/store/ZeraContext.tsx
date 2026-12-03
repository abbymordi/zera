import { createContext, useContext, useEffect, useMemo, useReducer, useRef, useState } from "react";
import type { ReactNode } from "react";
import { createSeed } from "../data/seed";
import type { Coin, Db, FundingChoice, Privacy, User } from "../types";
import { userById as findUser } from "../lib/social";
import {
  applyAcceptFriend,
  applyAddBank,
  applyAddCard,
  applyAddMoney,
  applyAppLock,
  applyAppPin,
  applyBlock,
  applyBuyCrypto,
  applyCancelRequest,
  applyCashOut,
  applyComment,
  applyCredit,
  applyCreditPin,
  applyDebitPin,
  applyDeclineFriend,
  applyDeclineRequest,
  applyDeleteComment,
  applyDispute,
  applyFreezeCredit,
  applyFreezeDebit,
  applyFriend,
  applyIssueDebit,
  applyLike,
  applyLogin,
  applyMarkAll,
  applyMarkRead,
  applyMerchantPay,
  applyNotifPrefs,
  applyOrderPhysical,
  applyPassword,
  applyPayRequest,
  applyPayStatement,
  applyPrivacy,
  applyProfile,
  applyRemind,
  applyRemoveBank,
  applyRemoveCard,
  applyRemoveFriend,
  applyReplaceDebit,
  applyRequest,
  applyResetPassword,
  applySellCrypto,
  applySend,
  applySignup,
  applySplit,
  applyTicket,
  applyToggleOffer,
  applyTxPrivacy,
  applyUnblock,
  applyVerifyBank,
  applyVerifyId,
  settleTransfers,
  type ProfilePatch,
  type RequestInput,
  type Result,
  type SendInput,
  type SignupInput,
} from "./logic";

const KEY = "zera-db-v1";

function loadDb(): Db {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Db;
      if (parsed?.version === 1 && Array.isArray(parsed.users) && Array.isArray(parsed.transfers)) {
        return parsed;
      }
    }
  } catch {
    /* keep the seed if storage is unreadable */
  }
  return createSeed();
}

type Action = { type: "replace"; db: Db };

function reducer(_state: Db, action: Action): Db {
  return action.db;
}

type Api = {
  db: Db;
  me: User | null;
  locked: boolean;
  userById: (id?: string | null) => User | null;
  unlock: (pin: string) => boolean;
  login: (ident: string, password: string) => Result<string>;
  signup: (input: Omit<SignupInput, "now">) => Result<string>;
  resetPassword: (email: string, password: string) => Result<null>;
  logout: () => void;
  updateProfile: (patch: ProfilePatch) => Result<null>;
  setPrivacy: (privacy: Privacy) => Result<null>;
  setNotifPrefs: (prefs: User["notifPrefs"]) => Result<null>;
  changePassword: (current: string, next: string) => Result<null>;
  setAppPin: (pin: string | null) => Result<null>;
  setAppLock: (on: boolean) => Result<null>;
  send: (input: Omit<SendInput, "now">) => Result<{ ids: string[] }>;
  request: (input: Omit<RequestInput, "now">) => Result<{ ids: string[] }>;
  split: (input: { shares: { userId: string; amount: number }[]; note: string; privacy: Privacy }) => Result<{ ids: string[] }>;
  payRequest: (txId: string, funding: FundingChoice) => Result<null>;
  declineRequest: (txId: string) => Result<null>;
  cancelRequest: (txId: string) => Result<null>;
  remind: (txId: string) => Result<null>;
  toggleLike: (txId: string) => Result<null>;
  comment: (txId: string, text: string) => Result<null>;
  deleteComment: (txId: string, commentId: string) => Result<null>;
  setTxPrivacy: (txId: string, privacy: Privacy) => Result<null>;
  addFriend: (userId: string) => Result<"sent" | "accepted">;
  acceptFriend: (friendshipId: string) => Result<null>;
  declineFriend: (friendshipId: string) => Result<null>;
  removeFriend: (userId: string) => Result<null>;
  block: (userId: string) => Result<null>;
  unblock: (userId: string) => Result<null>;
  addBank: (input: { bank: string; accountType: "cheque" | "savings"; last4: string; holder: string }) => Result<null>;
  verifyBank: (bankId: string, a: number, b: number) => Result<null>;
  removeBank: (bankId: string) => Result<null>;
  addCard: (input: { brand: "visa" | "mastercard"; last4: string; expiry: string; isCredit: boolean }) => Result<null>;
  removeCard: (cardId: string) => Result<null>;
  addMoney: (bankId: string, amount: number) => Result<null>;
  cashOut: (bankId: string, amount: number, speed: "standard" | "instant") => Result<null>;
  issueDebit: () => Result<{ pin: string }>;
  freezeDebit: (frozen: boolean) => Result<null>;
  setDebitPin: (pin: string) => Result<null>;
  orderPhysical: () => Result<null>;
  replaceDebit: () => Result<{ pin: string }>;
  applyCredit: () => Result<{ pin: string }>;
  freezeCredit: (frozen: boolean) => Result<null>;
  setCreditPin: (pin: string) => Result<null>;
  merchantPay: (input: { merchant: string; category: string; amount: number; card: "debit" | "credit" }) => Result<{ cashback: number }>;
  payStatement: (amount: number, funding: FundingChoice) => Result<null>;
  toggleOffer: (offerId: string) => Result<null>;
  buyCrypto: (coin: Coin, amount: number) => Result<{ coins: number }>;
  sellCrypto: (coin: Coin, amount: number) => Result<{ coins: number }>;
  verifyId: (idNumber: string) => Result<null>;
  dispute: (input: { txId?: string; reason: string; details: string }) => Result<null>;
  ticket: (topic: string, message: string) => Result<null>;
  markRead: (id: string) => void;
  markAllRead: () => void;
  resetDemo: () => void;
  toast: (text: string) => void;
};

const Ctx = createContext<Api | null>(null);

export function ZeraProvider({ children }: { children: ReactNode }) {
  const [db, dispatch] = useReducer(reducer, undefined, loadDb);
  const stateRef = useRef(db);
  stateRef.current = db;
  const [unlocked, setUnlocked] = useState(false);
  const [toasts, setToasts] = useState<{ id: string; text: string }[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(db));
    } catch {
      /* private mode can refuse storage */
    }
  }, [db]);

  useEffect(() => {
    const id = window.setInterval(() => {
      const next = settleTransfers(stateRef.current, new Date().toISOString());
      if (next === stateRef.current) return;
      stateRef.current = next;
      dispatch({ type: "replace", db: next });
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const toast = (text: string) => {
    const id = crypto.randomUUID();
    setToasts((current) => [...current, { id, text }]);
    window.setTimeout(() => {
      setToasts((current) => current.filter((item) => item.id !== id));
    }, 3400);
  };

  const commit = <T,>(apply: (current: Db) => { db: Db; result: Result<T> }, success?: string): Result<T> => {
    const out = apply(stateRef.current);
    if (!out.result.ok) {
      toast(out.result.error);
      return out.result;
    }
    stateRef.current = out.db;
    dispatch({ type: "replace", db: out.db });
    if (success) toast(success);
    return out.result;
  };

  const replace = (next: Db) => {
    stateRef.current = next;
    dispatch({ type: "replace", db: next });
  };

  const me = findUser(db, db.sessionUserId);
  const locked = Boolean(me?.appLock && me.appPin && !unlocked);
  const now = () => new Date().toISOString();
  const requireMe = () => stateRef.current.sessionUserId;

  const api = useMemo<Api>(() => {
    return {
      db,
      me,
      locked,
      userById: (id) => findUser(db, id),
      unlock: (pin) => {
        const user = findUser(stateRef.current, stateRef.current.sessionUserId);
        if (user?.appPin === pin) {
          setUnlocked(true);
          return true;
        }
        return false;
      },
      login: (ident, password) => {
        const result = commit((current) => applyLogin(current, ident, password));
        if (result.ok) setUnlocked(true);
        return result;
      },
      signup: (input) => {
        const result = commit((current) => applySignup(current, { ...input, now: now() }));
        if (result.ok) setUnlocked(true);
        return result;
      },
      resetPassword: (email, password) => commit((current) => applyResetPassword(current, email, password), "Password updated. You can log in."),
      logout: () => {
        setUnlocked(false);
        replace({ ...stateRef.current, sessionUserId: null });
      },
      updateProfile: (patch) => commit((current) => applyProfile(current, requireMe() ?? "", patch), "Profile saved."),
      setPrivacy: (privacy) => commit((current) => applyPrivacy(current, requireMe() ?? "", privacy), "Default privacy updated."),
      setNotifPrefs: (prefs) => commit((current) => applyNotifPrefs(current, requireMe() ?? "", prefs)),
      changePassword: (currentPw, next) => commit((current) => applyPassword(current, requireMe() ?? "", currentPw, next), "Password changed."),
      setAppPin: (pin) => commit((current) => applyAppPin(current, requireMe() ?? "", pin), pin ? "PIN saved." : "PIN removed."),
      setAppLock: (on) => commit((current) => applyAppLock(current, requireMe() ?? "", on), on ? "App lock is on." : "App lock is off."),
      send: (input) => commit((current) => applySend(current, requireMe() ?? "", { ...input, now: now() })),
      request: (input) => commit((current) => applyRequest(current, requireMe() ?? "", { ...input, now: now() })),
      split: (input) => commit((current) => applySplit(current, requireMe() ?? "", { ...input, now: now() })),
      payRequest: (txId, funding) => commit((current) => applyPayRequest(current, requireMe() ?? "", txId, funding, now())),
      declineRequest: (txId) => commit((current) => applyDeclineRequest(current, requireMe() ?? "", txId, now()), "Request declined."),
      cancelRequest: (txId) => commit((current) => applyCancelRequest(current, requireMe() ?? "", txId, now()), "Request cancelled."),
      remind: (txId) => commit((current) => applyRemind(current, requireMe() ?? "", txId, now()), "Reminder sent."),
      toggleLike: (txId) => commit((current) => applyLike(current, requireMe() ?? "", txId, now())),
      comment: (txId, text) => commit((current) => applyComment(current, requireMe() ?? "", txId, text, now())),
      deleteComment: (txId, commentId) => commit((current) => applyDeleteComment(current, requireMe() ?? "", txId, commentId)),
      setTxPrivacy: (txId, privacy) => commit((current) => applyTxPrivacy(current, requireMe() ?? "", txId, privacy), "Privacy updated."),
      addFriend: (userId) => {
        const result = commit((current) => applyFriend(current, requireMe() ?? "", userId, now()));
        if (result.ok) toast(result.data === "accepted" ? "You're now friends." : "Friend request sent.");
        return result;
      },
      acceptFriend: (friendshipId) => commit((current) => applyAcceptFriend(current, requireMe() ?? "", friendshipId, now()), "You're now friends."),
      declineFriend: (friendshipId) => commit((current) => applyDeclineFriend(current, requireMe() ?? "", friendshipId), "Request removed."),
      removeFriend: (userId) => commit((current) => applyRemoveFriend(current, requireMe() ?? "", userId), "Removed from friends."),
      block: (userId) => commit((current) => applyBlock(current, requireMe() ?? "", userId), "Blocked."),
      unblock: (userId) => commit((current) => applyUnblock(current, requireMe() ?? "", userId), "Unblocked."),
      addBank: (input) => commit((current) => applyAddBank(current, requireMe() ?? "", input), "Bank added. Verify it with the two small deposits."),
      verifyBank: (bankId, a, b) => commit((current) => applyVerifyBank(current, requireMe() ?? "", bankId, a, b), "Bank verified."),
      removeBank: (bankId) => commit((current) => applyRemoveBank(current, requireMe() ?? "", bankId), "Bank removed."),
      addCard: (input) => commit((current) => applyAddCard(current, requireMe() ?? "", { ...input, now: now() }), "Card linked."),
      removeCard: (cardId) => commit((current) => applyRemoveCard(current, requireMe() ?? "", cardId), "Card removed."),
      addMoney: (bankId, amount) => commit((current) => applyAddMoney(current, requireMe() ?? "", bankId, amount, now())),
      cashOut: (bankId, amount, speed) => commit((current) => applyCashOut(current, requireMe() ?? "", bankId, amount, speed, now())),
      issueDebit: () => commit((current) => applyIssueDebit(current, requireMe() ?? "")),
      freezeDebit: (frozen) => commit((current) => applyFreezeDebit(current, requireMe() ?? "", frozen), frozen ? "Debit card frozen." : "Debit card unfrozen."),
      setDebitPin: (pin) => commit((current) => applyDebitPin(current, requireMe() ?? "", pin), "Card PIN updated."),
      orderPhysical: () => commit((current) => applyOrderPhysical(current, requireMe() ?? "", now()), "Physical card ordered."),
      replaceDebit: () => commit((current) => applyReplaceDebit(current, requireMe() ?? "")),
      applyCredit: () => commit((current) => applyCredit(current, requireMe() ?? "", now())),
      freezeCredit: (frozen) => commit((current) => applyFreezeCredit(current, requireMe() ?? "", frozen), frozen ? "Credit card frozen." : "Credit card unfrozen."),
      setCreditPin: (pin) => commit((current) => applyCreditPin(current, requireMe() ?? "", pin), "Credit PIN updated."),
      merchantPay: (input) => commit((current) => applyMerchantPay(current, requireMe() ?? "", { ...input, now: now() })),
      payStatement: (amount, funding) => commit((current) => applyPayStatement(current, requireMe() ?? "", amount, funding, now()), "Statement payment sent."),
      toggleOffer: (offerId) => commit((current) => applyToggleOffer(current, requireMe() ?? "", offerId)),
      buyCrypto: (coin, amount) => commit((current) => applyBuyCrypto(current, requireMe() ?? "", coin, amount, now())),
      sellCrypto: (coin, amount) => commit((current) => applySellCrypto(current, requireMe() ?? "", coin, amount, now())),
      verifyId: (idNumber) => commit((current) => applyVerifyId(current, requireMe() ?? "", idNumber), "You're verified. Weekly limit raised."),
      dispute: (input) => commit((current) => applyDispute(current, requireMe() ?? "", { ...input, now: now() }), "Report filed."),
      ticket: (topic, message) => commit((current) => applyTicket(current, requireMe() ?? "", topic, message, now()), "Message sent."),
      markRead: (id) => {
        const userId = requireMe();
        if (!userId) return;
        replace(applyMarkRead(stateRef.current, userId, id));
      },
      markAllRead: () => {
        const userId = requireMe();
        if (!userId) return;
        replace(applyMarkAll(stateRef.current, userId));
      },
      resetDemo: () => {
        setUnlocked(false);
        const fresh = createSeed();
        try {
          localStorage.removeItem(KEY);
        } catch {
          /* ignore */
        }
        replace(fresh);
        toast("Demo data reset.");
      },
      toast,
    };
    // commit closes over toast and db via stateRef; db/me/locked must refresh the object
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, me, locked]);

  return (
    <Ctx.Provider value={api}>
      {children}
      <div className="toasts" aria-live="polite">
        {toasts.map((item) => (
          <div className="toast" key={item.id}>
            {item.text}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export function useZera(): Api {
  const value = useContext(Ctx);
  if (!value) throw new Error("useZera must be used inside ZeraProvider");
  return value;
}
