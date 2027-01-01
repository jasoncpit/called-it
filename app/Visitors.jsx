import { Gallery, Reviews } from "./Discover";
import Risk from "./Risk";
import React from "react";
import { key } from "../lib/game";
export default function Visitors({
  page,
  go,
  ranks,
  view,
  err,
  busy,
  enter,
  final,
  award,
  results,
}) {
  const card = ranks.find((c) => c.id === view);
  const tabs = (
    <nav className="spectate">
      {["Standings", "Explore"].map((t, i) => (
        <button
          key={t}
          className={(page < 2 ? 0 : page - 1) === i ? "active" : ""}
          onClick={() => {
            go(i ? 2 : 0);
          }}
        >
          {t}
        </button>
      ))}
    </nav>
  );
  if (page >= 2)
    return (
      <main className="wrap guestExplore">
        <h2>★ Called It! · 2027</h2>
        {tabs}
        <h1>{page === 2 ? "Explore" : "Monthly reviews"}</h1>
        {page === 2 ? (
          <Gallery cards={ranks} results={results} />
        ) : (
          <Reviews cards={ranks} />
        )}
      </main>
    );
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
      {tabs}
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
            <button className="btn" onClick={() => go()}>
              ← Standings
            </button>
            <h2>{card.name}</h2>
            <p>{card.n} correct · {card.wins.length} bingos · {card.points} pts</p>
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
                {results[key(x.text)] && (
                  <>
                    <br />{results[key(x.text)].reason}
                    {results[key(x.text)].sources?.filter(link => link.startsWith("https://") && URL.canParse(link)).map(link =>
                      <a key={link} href={link} target="_blank" rel="noreferrer"> {new URL(link).hostname}</a>
                    )}
                  </>
                )}
              </p>
            ))}
          </>
        ) : (
          <>
            <h2>Season standings</h2>
            {ranks.map((c) => (
              <button key={c.id} className="rank" onClick={() => go(0, c.id)}>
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
            <Risk ranks={ranks} results={results} open={(id) => go(0, id)} />
          </>
        )}
      </section>
    </main>
  );
}
