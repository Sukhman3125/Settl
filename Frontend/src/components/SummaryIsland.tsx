import { useState, type ReactNode } from "react";
import { ArrowRight, ChevronDown, Scale } from "lucide-react";
import type { SettlementsMap } from "../types/api";

interface SummaryIslandProps {
  participants: string[];
  settlements: SettlementsMap;
  currentUsername?: string;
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
        className="flex w-full items-center justify-between py-1 text-xs font-semibold uppercase tracking-wider text-slate-400 transition hover:text-slate-600"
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

export function SummaryIsland({
  participants,
  settlements,
  currentUsername,
}: SummaryIslandProps) {
  const tallies = computeNetTallies(participants, settlements);
  const transferList = Object.entries(settlements).flatMap(([from, entries]) =>
    entries.map((entry) => ({ from, to: entry.to, amount: entry.amount }))
  );

  const [open, setOpen] = useState(true);
  const [talliesOpen, setTalliesOpen] = useState(true);
  const [settlementsOpen, setSettlementsOpen] = useState(true);

  const yourNet = currentUsername
    ? Math.round((tallies.get(currentUsername) ?? 0) * 100) / 100
    : 0;

  return (
    <aside className="sticky top-16 z-20 rounded-2xl border border-slate-200 bg-white/95 p-4 shadow-sm backdrop-blur">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center gap-2.5 text-left"
      >
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
          <Scale className="h-4 w-4" />
        </div>
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Notebook Summary
          </h2>
          <p className="text-xs text-slate-500">Net balances &amp; settlements</p>
        </div>
        {currentUsername && (
          <span
            className={`ml-auto text-sm font-semibold ${
              yourNet > 0
                ? "text-emerald-600"
                : yourNet < 0
                  ? "text-rose-600"
                  : "text-slate-400"
            }`}
          >
            {yourNet === 0
              ? "Settled"
              : `You ${yourNet > 0 ? "+" : ""}${yourNet.toFixed(2)}`}
          </span>
        )}
        <ChevronDown
          className={`h-5 w-5 shrink-0 text-slate-400 transition-transform ${
            currentUsername ? "" : "ml-auto"
          } ${open ? "" : "-rotate-90"}`}
        />
      </button>

      {open && (
      <div className="mt-4 grid max-h-[60vh] gap-5 overflow-y-auto border-t border-slate-100 pt-4 md:grid-cols-2">
      <CollapsibleSection
        title="User Tallies"
        open={talliesOpen}
        onToggle={() => setTalliesOpen((v) => !v)}
      >
        {tallies.size === 0 ? (
          <p className="text-sm text-slate-500">No participants yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {[...tallies.entries()].map(([username, net]) => {
              const rounded = Math.round(net * 100) / 100;
              const isYou = username === currentUsername;
              const isPositive = rounded > 0;
              const isNegative = rounded < 0;

              return (
                <li
                  key={username}
                  className="flex items-center justify-between py-2.5 text-sm"
                >
                  <span className="font-medium text-slate-800">
                    @{username}
                    {isYou && (
                      <span className="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-xs font-normal text-slate-500">
                        you
                      </span>
                    )}
                  </span>

                  {isPositive ? (
                    <span className="font-semibold tabular-nums text-emerald-600">
                      +{rounded.toFixed(2)}
                    </span>
                  ) : isNegative ? (
                    <span className="font-semibold tabular-nums text-rose-600">
                      {rounded.toFixed(2)}
                    </span>
                  ) : (
                    <span className="text-xs font-medium text-slate-400">
                      Settled
                    </span>
                  )}
                </li>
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
          <p className="rounded-xl bg-slate-50 px-3 py-2.5 text-xs text-slate-500">
            Everyone is settled up!
          </p>
        ) : (
          <ul className="space-y-2">
            {transferList.map((item, idx) => {
              const involvesYou =
                item.from === currentUsername || item.to === currentUsername;
              return (
                <li
                  key={`${item.from}-${item.to}-${idx}`}
                  className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs ${
                    involvesYou
                      ? "border border-emerald-200 bg-emerald-50/70 text-slate-900"
                      : "bg-slate-50 text-slate-700"
                  }`}
                >
                  <span className="flex items-center gap-1.5 font-medium">
                    <span>@{item.from}</span>
                    <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                    <span>@{item.to}</span>
                  </span>
                  <span className="font-semibold tabular-nums">{item.amount.toFixed(2)}</span>
                </li>
              );
            })}
          </ul>
        )}
      </CollapsibleSection>
      </div>
      )}
    </aside>
  );
}
