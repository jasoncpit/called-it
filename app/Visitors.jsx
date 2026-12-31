import Risk from "./Risk";
import React from "react";
import { key } from "../lib/game";
export default function Visitors({
  ranks,
  view,
  V,
  err,
  busy,
  enter,
  final,
  award,
  results,
}) {
  const card = ranks.find((c) => c.id === view);
  return (
    <main className="visitors">
      <section className="box list">
        <b>★ 2027 PREDICTION BINGO</b>
        <h1>Called It!</h1>
        <p>One invite, one card. No sign-up.</p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            enter(e.currentTarget.code.value.trim().split("#invite=").pop());
          }}
        >
          <input
            aria-label="Invitation code"
            required
            name="code"
            placeholder="Paste your code or invite link"
            autoComplete="off"
          />
          <button disabled={busy} className="btn purple">
            Join the game →
          </button>
        </form>
        {err && <p role="alert">{err}</p>}
      </section>
      <section className="box list">
        {final && (
          <details>
            <summary>🏆 Reveal the champion</summary>
            <h2>
              {ranks
                .filter((c) => c.points === ranks[0].points)
                .map((c) => c.name)
                .join(" & ")}
            </h2>
            {award}
          </details>
        )}
        {card ? (
          <>
            <button className="btn" onClick={() => V("")}>
              ← Standings
            </button>
            <h2>{card.name}</h2>
            {card.items.map((x) => (
              <p key={x.text}>
                {x.icon} {x.text}{" "}
                <small>{results?.[key(x.text)]?.status}</small>
                {x.rating && (
                  <>
                    <br />
                    <b className={"tone " + x.rating.tier}>
                      {x.rating.tier}
                    </b> · {x.rating.reason}
                  </>
                )}
              </p>
            ))}
          </>
        ) : (
          <>
            <h2>Season standings</h2>
            {ranks.map((c) => (
              <button key={c.id} className="rank" onClick={() => V(c.id)}>
                <div>
                  {c.name}
                  {c.model && <em> AI</em>}
                  <small>
                    {c.n} correct · {c.wins.length} bingos
                  </small>
                </div>
                <b>{c.points} pts</b>
              </button>
            ))}
            <Risk ranks={ranks} results={results} open={V} />
          </>
        )}
      </section>
    </main>
  );
}
