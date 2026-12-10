import { useState, type ReactNode } from "react";
import { ArrowRight, ChevronDown, Scale } from "lucide-react";
import type { SettlementsMap, Transaction } from "../types/api";

export interface SuggestedSettlement {
  from: string;
  to: string;
  amount: number;
}

interface SummaryIslandProps {
  participants: string[];
  transactions: Transaction[];
  settlements: SettlementsMap;
  currentUsername?: string;
  selectedPerson?: string;
  onSelectPerson?: (username: string) => void;
  onSettle?: (settlement: SuggestedSettlement) => void;
}

function computeNetTallies(
  participants: string[],
  settlements: SettlementsMap
): Map<string, number> {
  const tallies = new Map<string, number>();
  for (const p of participants) {
    tallies.set(p, 0);
  }

  for (const [debtor, entries] of Object.entries(settlements)) {
    for (const { to, amount } of entries) {
      tallies.set(debtor, (tallies.get(debtor) ?? 0) - amount);
      tallies.set(to, (tallies.get(to) ?? 0) + amount);
    }
  }

  return tallies;
}

function computeTotalSpent(
  participants: string[],
  transactions: Transaction[]
): Map<string, number> {
  const spent = new Map<string, number>();
  for (const p of participants) {
    spent.set(p, 0);
  }

  for (const tx of transactions) {
    if (tx.isSettlement || tx.participants.length === 0) continue;
    const share = tx.amount / tx.participants.length;
    for (const participant of tx.participants) {
      spent.set(participant, (spent.get(participant) ?? 0) + share);
    }
  }

  return spent;
}

function CollapsibleSection({
  title,
  open,
  onToggle,
  children,
}: {
  title: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <div>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center justify-between py-1 text-xs font-semibold uppercase tracking-wider text-base-content/60 transition hover:text-base-content"
      >
        {title}
        <ChevronDown
          className={`h-4 w-4 transition-transform ${open ? "" : "-rotate-90"}`}
        />
      </button>
      {open && <div className="mt-2">{children}</div>}
    </div>
  );
}

function UserSummaryRow({
  username,
  isSelected,
  onSelect,
  badges,
  rightContent,
}: {
  username: string;
  isSelected: boolean;
  onSelect?: (username: string) => void;
  badges?: ReactNode;
  rightContent: ReactNode;
}) {
  const content = (
    <>
      <span className="font-medium text-base-content">
        @{username}
        {badges}
      </span>
      {rightContent}
    </>
  );

  if (!onSelect) {
    return (
      <li className="flex items-center justify-between py-2.5 text-sm">
        {content}
      </li>
    );
  }

  return (
    <li>
      <button
        type="button"
        onClick={() => onSelect(username)}
        aria-pressed={isSelected}
        title={
          isSelected
            ? `Clear @${username} filter`
            : `Filter transactions by @${username}`
        }
        className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm transition ${
          isSelected
            ? "bg-primary/12 ring-1 ring-primary/40"
            : "hover:bg-base-200/70"
        }`}
      >
        {content}
      </button>
    </li>
  );
}

export function SummaryIsland({
  participants,
  transactions,
  settlements,
  currentUsername,
  selectedPerson,
  onSelectPerson,
  onSettle,
}: SummaryIslandProps) {
  const tallies = computeNetTallies(participants, settlements);
  const spentByPerson = computeTotalSpent(participants, transactions);
  const totalNotebookSpend = transactions.reduce(
    (sum, tx) => (tx.isSettlement ? sum : sum + tx.amount),
    0
  );
  const transferList = Object.entries(settlements).flatMap(([from, entries]) =>
    entries.map((entry) => ({ from, to: entry.to, amount: entry.amount }))
  );

  const [open, setOpen] = useState(true);
  const [talliesOpen, setTalliesOpen] = useState(true);
  const [settlementsOpen, setSettlementsOpen] = useState(true);
  const [spentOpen, setSpentOpen] = useState(true);

  const yourNet = currentUsername
    ? Math.round((tallies.get(currentUsername) ?? 0) * 100) / 100
    : 0;

  return (
    <aside className="sticky top-16 z-20 rounded-box border border-base-300 bg-base-100/95 p-4 shadow-sm backdrop-blur">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center gap-2.5 text-left"
      >
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/15 text-primary">
          <Scale className="h-4 w-4" />
        </div>
        <div>
          <h2 className="text-base font-semibold text-base-content">
            Notebook Summary
          </h2>
          <p className="text-xs text-base-content/60">
            Balances, settlements &amp; total spent
          </p>
        </div>
        {currentUsername && (
          <span
            className={`ml-auto text-sm font-semibold tabular-nums ${
              yourNet > 0
                ? "text-success"
                : yourNet < 0
                  ? "text-error"
                  : "text-base-content/50"
            }`}
          >
            {yourNet === 0
              ? "Settled"
              : `You ${yourNet > 0 ? "+" : ""}${yourNet.toFixed(2)}`}
          </span>
        )}
        <ChevronDown
          className={`h-5 w-5 shrink-0 text-base-content/50 transition-transform ${
            currentUsername ? "" : "ml-auto"
          } ${open ? "" : "-rotate-90"}`}
        />
      </button>

      {open && (
        <div className="mt-4 grid max-h-[60vh] gap-5 overflow-y-auto border-t border-base-300 pt-4 md:grid-cols-2 lg:grid-cols-3">
          <CollapsibleSection
            title="User Tallies"
            open={talliesOpen}
            onToggle={() => setTalliesOpen((v) => !v)}
          >
            {tallies.size === 0 ? (
              <p className="text-sm text-base-content/60">
                No participants yet.
              </p>
            ) : (
              <ul className="space-y-0.5">
                {[...tallies.entries()].map(([username, net]) => {
                  const rounded = Math.round(net * 100) / 100;
                  const isYou = username === currentUsername;
                  const isPositive = rounded > 0;
                  const isNegative = rounded < 0;

                  return (
                    <UserSummaryRow
                      key={username}
                      username={username}
                      isSelected={selectedPerson === username}
                      onSelect={onSelectPerson}
                      badges={
                        isYou ? (
                          <span className="badge badge-ghost badge-xs ml-1.5">
                            you
                          </span>
                        ) : null
                      }
                      rightContent={
                        isPositive ? (
                          <span className="font-semibold tabular-nums text-success">
                            +{rounded.toFixed(2)}
                          </span>
                        ) : isNegative ? (
                          <span className="font-semibold tabular-nums text-error">
                            {rounded.toFixed(2)}
                          </span>
                        ) : (
                          <span className="text-xs font-medium text-base-content/50">
                            Settled
                          </span>
                        )
                      }
                    />
                  );
                })}
              </ul>
            )}
          </CollapsibleSection>

          <CollapsibleSection
            title="Suggested Settlements"
            open={settlementsOpen}
            onToggle={() => setSettlementsOpen((v) => !v)}
          >
            {transferList.length === 0 ? (
              <p className="rounded-box bg-base-200 px-3 py-2.5 text-xs text-base-content/60">
                Everyone is settled up!
              </p>
            ) : (
              <ul className="space-y-2">
                {transferList.map((item, idx) => {
                  const involvesYou =
                    item.from === currentUsername || item.to === currentUsername;
                  const canSettle =
                    participants.includes(item.from) &&
                    participants.includes(item.to);
                  return (
                    <li
                      key={`${item.from}-${item.to}-${idx}`}
                      className={`flex items-center justify-between gap-2 rounded-box px-3 py-2 text-xs ${
                        involvesYou
                          ? "border border-primary/40 bg-primary/10 text-base-content"
                          : "bg-base-200 text-base-content/80"
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-1.5 font-medium">
                        <span className="truncate">@{item.from}</span>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-base-content/50" />
                        <span className="truncate">@{item.to}</span>
                      </span>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="font-semibold tabular-nums">
                          {item.amount.toFixed(2)}
                        </span>
                        {onSettle && (
                          <button
                            type="button"
                            disabled={!canSettle}
                            onClick={() => onSettle(item)}
                            title={
                              canSettle
                                ? `Settle debt from @${item.from} to @${item.to}`
                                : "Both users must still be in this notebook to settle"
                            }
                            className="btn btn-primary btn-xs"
                          >
                            Settle
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </CollapsibleSection>

          <div className="md:col-span-2 lg:col-span-1">
            <CollapsibleSection
              title="Total Spent (After Settlements)"
              open={spentOpen}
              onToggle={() => setSpentOpen((v) => !v)}
            >
              {spentByPerson.size === 0 ? (
                <p className="text-sm text-base-content/60">
                  No participants yet.
                </p>
              ) : (
                <ul className="space-y-0.5">
                  {[...spentByPerson.entries()].map(([username, amount]) => {
                    const rounded = Math.round(amount * 100) / 100;
                    const isYou = username === currentUsername;
                    const stillInNotebook = participants.includes(username);

                    return (
                      <UserSummaryRow
                        key={username}
                        username={username}
                        isSelected={selectedPerson === username}
                        onSelect={onSelectPerson}
                        badges={
                          <>
                            {isYou && (
                              <span className="badge badge-ghost badge-xs ml-1.5">
                                you
                              </span>
                            )}
                            {!stillInNotebook && (
                              <span className="badge badge-warning badge-soft badge-xs ml-1.5">
                                left
                              </span>
                            )}
                          </>
                        }
                        rightContent={
                          <span
                            className={`font-semibold tabular-nums ${
                              rounded > 0
                                ? "text-base-content"
                                : "text-base-content/50"
                            }`}
                          >
                            {rounded.toFixed(2)}
                          </span>
                        }
                      />
                    );
                  })}
                  {transactions.length > 0 && (
                    <li className="mt-1.5 flex items-center justify-between border-t border-base-300/70 px-2.5 pt-2.5 text-xs font-semibold text-base-content/70">
                      <span>Notebook Total</span>
                      <span className="tabular-nums">
                        {(Math.round(totalNotebookSpend * 100) / 100).toFixed(2)}
                      </span>
                    </li>
                  )}
                </ul>
              )}
            </CollapsibleSection>
          </div>
        </div>
      )}
    </aside>
  );
}
