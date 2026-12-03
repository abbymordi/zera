import type { FundingChoice, User } from "../types";
import { creditCardFee, formatRand, sameFunding } from "../lib/format";

export function FundingPicker({
  user,
  value,
  onChange,
  amount,
}: {
  user: User;
  value: FundingChoice;
  onChange: (choice: FundingChoice) => void;
  amount?: number;
}) {
  const options: { choice: FundingChoice; label: string; sub: string; disabled?: boolean }[] = [
    { choice: { kind: "balance" }, label: "Zera balance", sub: formatRand(user.balance) },
  ];
  for (const bank of user.banks) {
    options.push({
      choice: { kind: "bank", id: bank.id },
      label: `${bank.bank} ••${bank.last4}`,
      sub: bank.verified ? `${bank.accountType} account` : "Needs verification",
      disabled: !bank.verified,
    });
  }
  for (const card of user.linkedCards) {
    const brand = card.brand === "visa" ? "Visa" : "Mastercard";
    const fee = card.isCredit && amount ? creditCardFee(amount) : 0;
    options.push({
      choice: { kind: "card", id: card.id },
      label: `${brand} ••${card.last4}`,
      sub: card.isCredit ? (fee ? `Credit · fee ${formatRand(fee)}` : "Credit · 2.9% + R2") : "Debit · no fee",
    });
  }

  return (
    <div className="stack">
      {options.map((option) => {
        const selected = sameFunding(option.choice, value);
        return (
          <button
            key={option.choice.kind === "balance" ? "balance" : option.choice.id}
            type="button"
            className={selected ? "choice on" : "choice"}
            disabled={option.disabled}
            onClick={() => onChange(option.choice)}
          >
            <span>
              <strong>{option.label}</strong>
              <small>{option.sub}</small>
            </span>
            <span className="radio" aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
}
