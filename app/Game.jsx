import { eventKey } from "../lib/events.js";
import { Gallery, Reviews } from "./Discover";
import Risk from "./Risk";
import { Editor, Mix, classify } from "./Bet";
import { motion, MotionConfig } from "motion/react";
import React, { useState as state, useEffect } from "react";
import {
  Grid3X3,
  Trophy,
  Compass,
  Plus,
  Check,
  Trash2,
  LockKeyhole,
  Shuffle,
  Dices,
  ChevronRight,
  ChevronDown,
  CircleHelp,
  ArrowRight,
  Share2,
  X,
  Bot,
  CalendarDays,
  Users,
  Undo2,
} from "lucide-react";
import confetti from "canvas-confetti";
import Visitors from "./Visitors";
import { estimate } from "../lib/tier";
import {
  markets,
  pool,
  key,
  grid,
  draft,
  shuffle,
  score,
  demoBots,
} from "../lib/game";
import icons from "../lib/icons.json";
import Intro from "./Intro";
export function Star() {
  return (
    <svg viewBox="0 0 100 100" className="star" aria-hidden>
      <g stroke="#211832" strokeWidth="5" strokeLinejoin="round" fill="#ffdb39">
        <path d="M43 10Q50 -2 57 10L68 31 91 35Q102 38 93 48L76 64 80 88Q81 99 68 93L49 82 27 93Q16 98 19 84L23 63 6 47Q-1 37 11 34L33 31Z" />
        <path
          d="M41 42v8m18-8v8M36 57Q49 75 64 57"
          fill="none"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}
function Icon({ s }) {
  return <img alt="" src={icons[s] || icons["🔭"]} />;
}
function Robot({ i }) {
  return (
    <svg width="44" height="44" viewBox="0 0 48 48" aria-hidden>
      <g
        stroke="#211832"
        strokeWidth="2"
        fill={["#66e8bc", "#ff956d", "#82bbff", "#bb9bff"][i % 4]}
      >
        <path d="M24 14V7" />
        <circle cx="24" cy="6" r="3" />
        <rect x="2" y="21" width="44" height="12" rx="4" />
        <rect x="7" y="12" width="34" height="29" rx={i % 2 ? 14 : 8} />
        <rect x="12" y="18" width="24" height="13" rx="6" fill="#211832" />
        <path
          d={
            [
              "M18 23v3m11-3v3",
              "M17 26l2-3 2 3m6 0 2-3 2 3",
              "M18 24h3m7 0h3",
              "M18 23v3m10-2h3",
            ][i % 4]
          }
          stroke="white"
          strokeLinecap="round"
        />
        <path d="M21 35q3 3 6 0" fill="none" />
      </g>
    </svg>
  );
}
const blank = () => ({ name: "Jason", items: draft(), id: "me" });
const pop = () =>
  confetti({ particleCount: 120, spread: 90, disableForReducedMotion: true });
const nav = ["My card", "Leaderboard", "Explore"];
export default function Game({ online = false }) {
  const [me, M] = state(() =>
      online
        ? { ...blank(), name: "Player", items: Array(24).fill(null) }
        : blank(),
    ),
    [others, O] = state(online ? [] : demoBots),
    [results, R] = state({}),
    [month, T] = state(0),
    [ready, A] = state(false),
    [view, V] = state(""),
    [page, P] = state(0),
    [modal, D] = state(""),
    [input, I] = state(""),
    [pos, S] = state(0),
    [icon, E] = state(""),
    [undo, U] = state(null),
    [err, F] = state(""),
    [busy, B] = state(false),
    [final, Z] = state(false);
  const [allowed, allow] = state(online ? null : true);
  const [intro, setIntro] = state(true);
  const store = online ? "called-online" : "called-demo";
  function show(m, t = "") {
    D(m);
    I(t);
    F("");
  }
  function restorePage() {
    const query = new URLSearchParams(location.search);
    const target = query.has("reviews") ? 3 : query.has("explore") ? 2 : query.has("standings") ? 1 : 0;
    P(target);
    V(query.get("card") || "");
    show("");
    if (target || query.has("card")) setIntro(false);
  }
  function go(p = 0, id = "") {
    if (online) {
      const url = location.pathname + (id ? "?card=" + encodeURIComponent(id) : p === 1 ? "?standings=1" : p === 2 ? "?explore=1" : "");
      if (url !== location.pathname + location.search) history.pushState(null, "", url);
    }
    P(p);
    V(id);
    show("");
    window.scrollTo(0, 0);
  }
  const all = [...others, ...(me.locked ? [me] : [])],
    bots = others.filter((x) => x.model);
  const card = others.find((x) => x.id === view) || me,
    own = card === me,
    edit = allowed && own && !me.locked,
    items = card.items,
    count = items.filter(Boolean).length;
  const { points, n, wins } = score(items, results),
    selected = items[pos],
    verdict = selected && results[key(selected.text)];
  const ranks = all
    .map((c) => ({ ...c, ...score(c.items, results) }))
    .sort((a, b) => b.points - a.points);
  const used = (x) => me.items.some((y) => y && eventKey(y.text) === eventKey(x.text));
  const choices = () => shuffle([...pool, ...markets].filter((x) => !used(x)));
  function change(a) {
    U(me.items);
    M({ ...me, items: a });
    show("");
  }
  function put(i, x) {
    change(me.items.map((v, j) => (i === j ? x : v)));
    go();
  }
  function open(i) {
    S(i);
    E(items[i]?.icon || "🚀");
    show(edit ? "edit" : "status", items[i]?.text || "");
  }
  function simulate(m, cards = all) {
    let r = {};
    for (let c of cards)
      for (let x of c.items) {
        let h = [...key(x.text)].reduce(
          (h, l) => (h * 31 + l.charCodeAt(0)) % 100003,
          7,
        );
        if (h % 12 < m || m === 12)
          r[key(x.text)] = {
            status: h % 5 < 3 ? "confirmed" : "busted",
            reason: "Simulated outcome for testing. No web search was run.",
          };
      }
    R(r);
    T(m);
    Z(m === 12);
  }
  async function task(fn) {
    B(true);
    F("");
    try {
      await fn();
    } catch (e) {
      F(e.message);
    } finally {
      B(false);
    }
  }
  async function sync(body, invite) {
    let res = await fetch("/api/game", {
      method: body ? "POST" : "GET",
      headers: {
        ...(invite
          ? {
              "x-bingo-invite": /^[a-f0-9]{48}$/.test(invite)
                ? invite
                : "invalid",
            }
          : {}),
        "Content-Type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
    });
    if (!res.ok) throw Error((await res.text()).slice(0, 120));
    let data = await res.json();
    allow(data.allowed);
    if (invite && !data.allowed)
      F("That invitation is invalid, expired or already used.");
    if (invite && data.allowed) {
      history.replaceState(null, "", location.pathname);
      P(0);
      V("");
      try {
        if (!data.mine && !localStorage.getItem(store + "-seen")) setIntro(true);
      } catch {}
    }
    O(data.others);
    R(data.results);
    Z(data.final);
    if (data.mine) {
      M(data.mine);
      setIntro(false);
    }
  }
  useEffect(() => {
    try {
      if (
        localStorage.getItem(store + "-seen") ||
        /[?&](card|standings)=/.test(location.search)
      )
        setIntro(false);
      let a = JSON.parse(localStorage.getItem(store));
      if (a) {
        M(a.me);
        if (!online) {
          O(a.others);
          simulate(a.month, [...a.others, ...(a.me.locked ? [a.me] : [])]);
        }
      }
    } catch {}
    A(true);
    if (online)
      task(async () => {
        restorePage();
        await sync(null, new URLSearchParams(location.hash.slice(1)).get("invite"));
      });
    const listener = (e) => {
      if (e.key === "Escape") show("");
    };
    window.addEventListener("keydown", listener);
    if (online) window.addEventListener("popstate", restorePage);
    return () => {
      window.removeEventListener("keydown", listener);
      window.removeEventListener("popstate", restorePage);
    };
  }, []);
  useEffect(() => {
    if (ready && allowed && !intro)
      try {
        localStorage.setItem(
          store,
          JSON.stringify(
            online
              ? {
                  me: me.locked
                    ? {
                        ...blank(),
                        name: "Player",
                        items: Array(24).fill(null),
                      }
                    : me,
                }
              : { me, others, month },
          ),
        );
      } catch {
        F("Storage unavailable. Changes last for this session only.");
      }
  }, [me, others, ready, month, intro, allowed]);
  function lock() {
    task(async () => {
      let c = { ...me, name: input.trim(), locked: true };
      if (online) await sync({ name: c.name, items: c.items });
      else {
        M(c);
        simulate(month, [...others, c]);
      }
      show("");
      pop();
    });
  }
  const finale = () => {
    show("final");
    pop();
  };
  const wild = final
    ? ranks
        .map((c) => ({
          name: c.name,
          n: c.items.filter(
            (x) =>
              results[key(x.text)]?.status === "confirmed" &&
              (online ? x.rating?.tier : estimate(x.text).tier) === "Wild",
          ).length,
        }))
        .sort((a, b) => b.n - a.n)
    : [];
  const award =
    wild[0]?.n > 0 ? (
      <p>
        🔥 Unhinged Oracle ·{" "}
        {wild
          .filter((x) => x.n === wild[0].n)
          .map((x) => x.name)
          .join(" & ")}{" "}
        · {wild[0].n} Wild hits (fixed season ratings)
      </p>
    ) : null;
  if (allowed === null && !err)
    return (
      <main className="visitors">
        <h2>Opening your game…</h2>
      </main>
    );
  if (!allowed)
    return (
      <Visitors
        {...{ ranks, view, go, err, busy, final, award, results, page }}
        enter={(code) => task(() => sync(null, code))}
      />
    );
  if (intro)
    return (
      <Intro
        online={online}
        Star={Star}
        rivalCount={bots.length}
        finish={(name, pick) => {
          if (pick && !me.locked) {
            let a = Array(24).fill(null);
            if (pick !== "write") a[0] = pick;
            M({ ...me, items: a, name: name.trim() || "Player" });
            if (pick === "write") {
              S(0);
              E("🚀");
              show("edit");
            }
          }
          try {
            localStorage.setItem(store + "-seen", "1");
          } catch {}
          setIntro(false);
        }}
      />
    );
  const share =
    online && card.locked
      ? location.origin + "/?card=" + card.id
      : card.name +
        " • Called It! 2027\n" +
        items
          .filter(Boolean)
          .map((x) => x.icon + " " + x.text)
          .join("\n");
  return (
    <>
      <header>
        <div className="wrap top">
          <button className="logo" onClick={() => go()}>
            <Star />
            Called It!
          </button>
          <nav>
            {nav.map((t, i) => {
              let Tag = [Grid3X3, Trophy, Compass][i];
              return (
                <button
                  key={t}
                  className={page === i ? "active" : ""}
                  onClick={() => go(i)}
                >
                  <Tag />
                  {t}
                </button>
              );
            })}
          </nav>
          <div className="row">
            <button aria-label="How to play" onClick={() => show("help")}>
              <CircleHelp size={23} />
            </button>
            <button
              className="profile"
              onClick={() => show("profile", me.name)}
            >
              <b>{me.name[0].toUpperCase()}</b>
              <span>{me.name}</span>
              <ChevronDown />
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        <div className="heading">
          <div>
            <div className="row">
              <h1>
                {page === 3
                  ? "Monthly reviews"
                  : page
                    ? nav[page]
                    : own
                      ? "2027 Bingo"
                      : card.name + "’s card"}
              </h1>
              {!page && <em>{edit ? "Draft" : card.model || "Locked"}</em>}
            </div>
            <p>
              {page === 1
                ? "10 points per hit. 50 more for every bingo."
                : page === 2
                  ? (me.locked ? "See what everyone picked." : "See what others picked and borrow a prediction.")
                  : page === 3
                    ? "Monthly decisions, reasoning and evidence."
                    : edit
                      ? "Tap a square to add or edit a prediction."
                      : own
                        ? "Your card is locked. Tap a square for its verdict."
                        : "Tap a prediction to see details or borrow it."}
            </p>
          </div>
          {!page && (
            <div className="row actions">
              {edit ? (
                <>
                  <button
                    className="btn"
                    onClick={() => change(shuffle(items))}
                  >
                    <Shuffle />
                    Shuffle
                  </button>
                  <button
                    className="btn yellow"
                    disabled={count === 24}
                    onClick={() => {
                      let a = choices();
                      change(items.map((x) => x || a.pop()));
                    }}
                  >
                    <Dices />
                    Lucky fill
                  </button>
                </>
              ) : (
                <button className="btn" onClick={() => show("share", share)}>
                  <Share2 />
                  Share
                </button>
              )}
            </div>
          )}
        </div>
        {err && !modal && <p role="alert">{err}</p>}
        <div className={page >= 2 ? "wideGallery" : "layout"}>
          <section>
            {!page ? (
              <>
                <MotionConfig reducedMotion="user">
                  <div className="board box">
                    {grid(items).map((x, i) => {
                      let status = x && results[key(x.text)]?.status;
                      return i === 12 ? (
                        <button
                          key={i}
                          className="free"
                          onClick={() => show("help")}
                        >
                          <Star />
                          FREE
                        </button>
                      ) : (
                        <motion.button
                          layout="position"
                          initial={{ opacity: 0, scale: 0.83, rotate: -4 }}
                          animate={{ opacity: 1, scale: 1, rotate: 0 }}
                          transition={{
                            type: "spring",
                            stiffness: 330,
                            damping: 21,
                            delay: i * 0.013,
                            layout: {
                              delay: 0,
                              type: "spring",
                              stiffness: 240,
                              damping: 22,
                            },
                          }}
                          whileTap={{ scale: 0.94, transition: { delay: 0 } }}
                          whileHover={{
                            y: -4,
                            rotate: i % 2 ? 2 : -2,
                            transition: { delay: 0, duration: 0.16 },
                          }}
                          key={x?.text || "empty" + i}
                          title={
                            x
                              ? classify(x).tier + " · " + x.text
                              : "Add prediction"
                          }
                          className={
                            (x
                              ? "tile c" +
                                [
                                  0, 1, 2, 3, 4, 4, 5, 0, 2, 1, 2, 3, 0, 1, 0,
                                  5, 1, 4, 0, 3, 2, 4, 3, 5, 1,
                                ][i]
                              : "empty") +
                            " " +
                            (status || "") +
                            (wins.flat().includes(i) ? " win" : "")
                          }
                          onClick={() => open(i > 12 ? i - 1 : i)}
                        >
                          {x ? (
                            <>
                              <i
                                className={"dot tone " + classify(x).tier}
                                aria-label={classify(x).tier}
                              />
                              <Icon s={x.icon} />
                              <span>{x.text}</span>
                              {status && status !== "pending" && (
                                <strong>
                                  {status === "confirmed"
                                    ? "✓"
                                    : status === "busted"
                                      ? "×"
                                      : "?"}
                                </strong>
                              )}
                            </>
                          ) : (
                            <>
                              <Plus />
                              Add
                            </>
                          )}
                        </motion.button>
                      );
                    })}
                  </div>
                </MotionConfig>
                <div className="under">
                  {edit ? (
                    <>
                      <button onClick={() => show("clear")}>
                        <Trash2 />
                        Clear card
                      </button>
                      {undo && (
                        <button
                          onClick={() => {
                            M({ ...me, items: undo });
                            U(null);
                          }}
                        >
                          <Undo2 />
                          Undo
                        </button>
                      )}
                    </>
                  ) : (
                    <button onClick={() => go(1)}>
                      <Trophy />
                      See standings
                    </button>
                  )}
                  <small>
                    {online
                      ? card.locked
                        ? "Synced"
                        : "Local draft"
                      : "Local demo • Sample opponents"}
                  </small>
                </div>
              </>
            ) : page === 1 ? (
              <div className="box list">
                <h2>Season standings</h2>
                <p>
                  {online ? "Public league" : "Local demo • Simulated scores"}{" "}
                  {month > 0 && " • Month " + month}
                </p>
                {!ranks.length && "No entries yet."}
                {ranks.map((x) => (
                  <button
                    className="rank"
                    key={x.id}
                    onClick={() => go(0, x.id)}
                  >
                    <b>#{1 + ranks.findIndex((y) => y.points === x.points)}</b>
                    <div>
                      {x.name} {x.model && <em>AI</em>}
                      <small>
                        {x.n} correct · {x.wins.length} bingos
                      </small>
                    </div>
                    <b>{x.points} pts</b>
                    <ChevronRight />
                  </button>
                ))}
                {online && (
                  <Risk
                    ranks={ranks}
                    results={results}
                    open={(id) => go(0, id)}
                  />
                )}
                {final && (
                  <button className="btn purple" onClick={finale}>
                    Reveal champion
                  </button>
                )}
              </div>
            ) : page === 2 ? (
              <Gallery cards={all} {...{ results, me, put, used }} />
            ) : (
              <Reviews cards={all} />
            )}
          </section>
          {page < 2 && (
            <aside>
              <article className="box progress">
                <div className="between">
                  <h2>{edit ? "Card progress" : card.name}</h2>
                  <b>{edit ? count + " / 24" : points + " pts"}</b>
                </div>
                <Mix items={items} />
                <div className="track">
                  <div
                    style={{ width: ((edit ? count : n) / 24) * 100 + "%" }}
                  />
                </div>
                <p>
                  {edit
                    ? count === 24
                      ? "All set. Ready to lock it in?"
                      : 24 - count + " more to go!"
                    : n + " correct · " + wins.length + " bingos"}
                </p>
                {edit ? (
                  <button
                    className="btn purple"
                    onClick={() =>
                      count < 24
                        ? (go(), open(items.indexOf(null)))
                        : show("lock", me.name === "Player" ? "" : me.name)
                    }
                  >
                    {count === 24 ? (
                      <>
                        <LockKeyhole />
                        Lock in card
                      </>
                    ) : (
                      <>
                        <Plus />
                        Add prediction
                      </>
                    )}
                  </button>
                ) : (
                  <button
                    className="btn purple"
                    onClick={() => (final ? finale() : own ? go(1) : go())}
                  >
                    {final
                      ? "Reveal champion"
                      : own
                        ? "Leaderboard"
                        : "Back to my card"}
                    <ArrowRight />
                  </button>
                )}
                <div className="deadline">
                  <CalendarDays />
                  Cards lock 7 Jan 2027, 23:59 UTC
                </div>
              </article>
              <article className="box rivals">
                <h2>
                  <Bot />
                  AI rivals
                </h2>
                <p>
                  {online
                    ? "Meet the competition."
                    : "Can you beat the bots? Sample cards."}
                </p>
                {bots.map((x, i) => (
                  <button key={x.id} onClick={() => go(0, x.id)}>
                    <Robot i={i} />
                    {x.name}
                    <ChevronRight />
                  </button>
                ))}
                {!bots.length && <small>Waiting for model submissions</small>}
              </article>
              {!online && (
                <article className="box demo">
                  <h2>Season simulator</h2>
                  <p>
                    {month
                      ? "Month " + month + " of 12 • Fictional results"
                      : "Try a year of fictional results."}
                  </p>
                  <div className="row">
                    <button
                      className="btn"
                      onClick={() => simulate(month === 12 ? 0 : month + 1)}
                    >
                      {month === 12 ? "Rewind" : "Next month"}
                    </button>
                    <button
                      className="btn yellow"
                      onClick={() => {
                        simulate(12);
                        finale();
                      }}
                    >
                      Finale
                    </button>
                  </div>
                </article>
              )}
            </aside>
          )}
        </div>
        <footer>
          Called It! · 2027 &nbsp; / &nbsp; Icons by{" "}
          <a href="https://github.com/twitter/twemoji">Twemoji</a> (CC BY 4.0)
        </footer>
      </main>
      {modal && (
        <div className="shade" onClick={() => !busy && show("")}>
          <article
            className={"box dialog " + (modal === "edit" ? "editBox" : "")}
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              aria-label="Close"
              className="close"
              disabled={busy}
              onClick={() => show("")}
            >
              <X />
            </button>
            {modal === "edit" && (
              <Editor
                {...{ pos, selected, input, I, icon, E, choices, items, put }}
              />
            )}
            {modal === "status" && (
              <>
                <Icon s={selected.icon} />
                <h2>{selected.text}</h2>
                <small>
                  {classify(selected).tier} · {classify(selected).source}
                </small>
                {selected.rating && <p>{selected.rating.reason}</p>}
                <em>{verdict?.status || "pending"}</em>
                <p>{verdict?.reason || "Waiting for a monthly review."}</p>
                {verdict?.sources?.map((link) => (
                  <p key={link}>
                    <a href={link} target="_blank" rel="noreferrer">
                      {new URL(link).hostname}
                    </a>
                  </p>
                ))}
                {!own &&
                  !me.locked &&
                  !used(selected) &&
                  me.items.includes(null) && (
                    <button
                      className="btn purple"
                      onClick={() => put(me.items.indexOf(null), selected)}
                    >
                      Add to my card
                    </button>
                  )}
              </>
            )}
            {modal === "profile" && (
              <>
                <h2>Player profile</h2>
                <p>
                  {online
                    ? "No login needed. This browser remembers your card. Save the share link to view it elsewhere."
                    : "Local players share this browser."}
                </p>
                {!me.locked && (
                  <>
                    <input
                      maxLength={24}
                      value={input}
                      onChange={(e) => I(e.target.value)}
                    />
                    <button
                      className="btn purple"
                      disabled={!input.trim()}
                      onClick={() => {
                        M({ ...me, name: input.trim() });
                        show("");
                      }}
                    >
                      Save name
                    </button>
                  </>
                )}
                {!online && (
                  <>
                    {me.locked && (
                      <button
                        className="btn"
                        onClick={() => {
                          O([...others, me]);
                          M({
                            ...blank(),
                            id: crypto.randomUUID(),
                            name: "Player " + (others.length - 2),
                            items: Array(24).fill(null),
                          });
                          U(null);
                          go();
                        }}
                      >
                        <Users />
                        Add local player
                      </button>
                    )}
                    <button onClick={() => show("reset")}>Reset demo</button>
                  </>
                )}
              </>
            )}
            {modal === "lock" && (
              <>
                <h2>Make it official?</h2>
                <p>
                  {online
                    ? "Your nickname and predictions will be public. Use this browser to return to your card. Predictions go to the AI referee for web checks."
                    : "This demo stays on your device."}{" "}
                  Once locked, the card cannot be edited.
                </p>
                <input
                  value={input}
                  maxLength={24}
                  onChange={(e) => I(e.target.value)}
                  placeholder="Display name"
                />
                <button
                  disabled={!input.trim() || busy}
                  className="btn purple"
                  onClick={lock}
                >
                  Confirm & lock
                </button>
              </>
            )}
            {modal === "share" && (
              <>
                <h2>Share card</h2>
                <textarea
                  readOnly
                  value={input}
                  onFocus={(e) => e.target.select()}
                />
                <button
                  className="btn purple"
                  onClick={() =>
                    task(async () => {
                      await navigator.clipboard.writeText(input);
                      show("copied");
                    })
                  }
                >
                  Copy
                </button>
              </>
            )}
            {modal === "copied" && <h2>Copied!</h2>}
            {modal === "help" && (
              <>
                <h2>How to play</h2>
                <p>
                  Make 24 predictions. Lucky fill completes empty squares and
                  Shuffle rearranges your picks. The centre star is always free.
                </p>
                <p>
                  Lock in by 7 January. Only events from 8 January through 31
                  December 2027 UTC count, so everyone gets the same start.
                </p>
                <p>
                  Earn 10 points for a hit and 50 per completed row, column or
                  diagonal. Ties share the crown.
                </p>
                <p>
                  {online
                    ? "The referee checks the web monthly. Tap a tile for sources."
                    : "Use the season simulator to try scoring. Add another player from your profile after locking."}
                </p>
              </>
            )}
            {["clear", "reset"].includes(modal) && (
              <>
                <h2>
                  {modal === "clear"
                    ? "Clear all picks?"
                    : "Erase all demo players?"}
                </h2>
                <button
                  className="btn purple"
                  onClick={() => {
                    if (modal === "clear") change(Array(24).fill(null));
                    else {
                      M(blank());
                      O(demoBots);
                      simulate(0);
                      U(null);
                      go();
                    }
                  }}
                >
                  Confirm
                </button>
              </>
            )}
            {modal === "final" && (
              <div className="champ">
                <Icon s="🏆" />
                <p>{!online && "SIMULATED · "}2027 CHAMPION</p>
                <h1>
                  {ranks
                    .filter((x) => x.points === ranks[0].points)
                    .map((x) => x.name)
                    .join(" & ")}
                </h1>
                <h2>{ranks[0]?.points} points</h2>
                {award}
                <button className="btn purple" onClick={() => go(1)}>
                  Full standings
                </button>
              </div>
            )}
            {err && <p role="alert">{err}</p>}
          </article>
        </div>
      )}
    </>
  );
}
