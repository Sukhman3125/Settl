import { ArrowRight, Scale } from "lucide-react";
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

export function SummaryIsland({
  participants,
  settlements,
  currentUsername,
}: SummaryIslandProps) {
  const tallies = computeNetTallies(participants, settlements);
  const transferList = Object.entries(settlements).flatMap(([from, entries]) =>
    entries.map((entry) => ({ from, to: entry.to, amount: entry.amount }))
  );

  return (
    <aside className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:sticky lg:top-20">
      <div className="mb-4 flex items-center gap-2.5 border-b border-slate-100 pb-3">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
          <Scale className="h-4 w-4" />
        </div>
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Notebook Summary
          </h2>
          <p className="text-xs text-slate-500">Net balances &amp; settlements</p>
        </div>
      </div>

      <div className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          User Tallies
        </h3>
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
                      <span className="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-normal text-slate-500">
                        you
                      </span>
                    )}
                  </span>

                  {isPositive ? (
                    <span className="font-semibold text-emerald-600">
                      +{rounded.toFixed(2)}
                    </span>
                  ) : isNegative ? (
                    <span className="font-semibold text-rose-600">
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
      </div>

      <div className="mt-5 border-t border-slate-100 pt-4">
        <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
          Suggested Settlements
        </h3>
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
                  <span className="font-semibold">{item.amount.toFixed(2)}</span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </aside>
  );
}
