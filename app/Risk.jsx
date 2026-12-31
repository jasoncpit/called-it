import React, { useState } from "react";
import { tiers } from "../lib/tier";
import { risk } from "../lib/risk";
export default function Risk({ ranks, results, open }) {
  const [mode, set] = useState("Mix");
  const rows = ranks.map((c) => ({ ...c, ...risk(c.items, results) }));
  if (!rows.length) return null;
  rows.sort((a, b) =>
    mode === "Mix"
      ? b.counts[2] - a.counts[2] || b.counts[1] - a.counts[1]
      : b.points - a.points,
  );
  return (
    <section className="risk">
      <div className="riskTabs">
        {["Mix", "Accuracy", "Risk points"].map((m) => (
          <button key={m} aria-pressed={mode === m} onClick={() => set(m)}>
            {m}
          </button>
        ))}
      </div>
      <p>
        {mode === "Mix"
          ? "Who took the biggest swings? Most Wild picks first."
          : mode === "Accuracy"
            ? "Hits out of settled predictions. Pending calls don’t count."
            : "A separate leaderboard. Safe hits earn 1, Bold 2 and Wild 3. Bingo scores stay the same."}
      </p>
      <div className="riskRow">
        <b>Player</b>
        {mode === "Risk points" ? (
          <b>Pts</b>
        ) : (
          tiers.map((t) => (
            <b className={"tone " + t} key={t}>
              {t}
            </b>
          ))
        )}
      </div>
      {rows.map((c) => (
        <button className="riskRow" key={c.id} onClick={() => open(c.id)}>
          <span>
            {c.name}
            {c.waiting > 0 && <small>{c.waiting} awaiting ratings</small>}
          </span>
          {mode === "Risk points" ? (
            <b>{c.points}</b>
          ) : (
            tiers.map((t, i) => (
              <b key={t} className={"tone " + t}>
                {mode === "Mix"
                  ? c.counts[i]
                  : c.resolved[i]
                    ? c.hits[i] + "/" + c.resolved[i]
                    : "—"}
              </b>
            ))
          )}
        </button>
      ))}
    </section>
  );
}
