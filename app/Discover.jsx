import React, { useEffect, useState } from "react";
import {
  Search,
  Plus,
  Check,
  BookOpenCheck,
  ExternalLink,
  CalendarDays,
  Globe2,
  ChevronDown,
} from "lucide-react";
import { key, markets, pool } from "../lib/game";
import { estimate } from "../lib/tier";
import icons from "../lib/icons.json";
const names = {
  confirmed: "Hit",
  busted: "Miss",
  pending: "Pending",
  review: "Needs review",
};
const months = Array.from({ length: 12 }, (_, i) =>
  new Date(Date.UTC(2027, i, 1)).toLocaleString("en-GB", {
    month: "long",
    timeZone: "UTC",
  }),
);
function collect(cards) {
  const map = new Map();
  for (const c of cards)
    for (const x of c.items) {
      const id = key(x.text);
      if (!map.has(id)) map.set(id, { ...x, owners: [] });
      map.get(id).owners.push(c);
    }
  for (const x of [...markets, ...pool])
    if (!map.has(key(x.text))) map.set(key(x.text), { ...x, owners: [] });
  return map;
}
function Badge({ tier }) {
  return <b className={"stamp tone " + tier}>{tier}</b>;
}
function SearchBox({ q, set }) {
  return (
    <label className="finder">
      <Search />
      <input
        aria-label="Find predictions"
        type="search"
        placeholder="Search predictions or players"
        value={q}
        onChange={(e) => set(e.target.value)}
      />
    </label>
  );
}
function Chips({ options, active, set }) {
  return (
    <div className="chips">
      {options.map((t) => (
        <button key={t} aria-pressed={active === t} onClick={() => set(t)}>
          {t}
        </button>
      ))}
    </div>
  );
}
function matches(x, q) {
  return key(
    [x.text, x.field, ...x.owners.map((o) => o.name)].join(" "),
  ).includes(key(q));
}
export function Gallery({ cards, results, me, put, used }) {
  const [saved] = useState(() => {
    try { return JSON.parse(sessionStorage.getItem("gallery")) || {}; }
    catch { return {}; }
  });
  const [q, set] = useState(saved.q || ""),
    [tier, T] = useState(saved.tier || "All"),
    [who, W] = useState(saved.who === "ideas" || cards.some(c => c.id === saved.who) ? saved.who : ""),
    [limit, L] = useState(24);
  useEffect(() => {
    try { sessionStorage.setItem("gallery", JSON.stringify({ q, tier, who })); } catch {}
  }, [q, tier, who]);
  const items = [...collect(cards).values()]
    .map((x) => ({
      ...x,
      display:
        x.rating ||
        (x.rating === null
          ? { tier: "Pending", reason: "This call is queued for a rating." }
          : estimate(x.text)),
    }))
    .filter(
      (x) =>
        matches(x, q) &&
        (tier === "All" || x.display.tier === tier) &&
        (!who ||
          (who === "ideas"
            ? !x.owners.length
            : x.owners.some((c) => c.id === who))),
    );
  const slot = me?.items.indexOf(null);
  return (
    <div className="discover">
      <div className="toolbox">
        <SearchBox q={q} set={set} />
        <select
          aria-label="Filter by player"
          value={who}
          onChange={(e) => W(e.target.value)}
        >
          <option value="">All players & ideas</option>
          <option value="ideas">Starter ideas</option>
          {cards.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>
      <div className="between">
        <Chips
          options={["All", "Safe", "Bold", "Wild"]}
          active={tier}
          set={T}
        />
        <small aria-live="polite">{items.length} picks</small>
      </div>
      <div className="gallery">
        {items.slice(0, limit).map((x, i) => {
          const status = results[key(x.text)]?.status;
          return (
            <article
              key={x.text}
              className={"box pickCard shade" + (i % 5)}
              style={{ animationDelay: Math.min(i, 8) * 30 + "ms" }}
            >
              <div className="between">
                <img alt="" src={icons[x.icon] || icons["🔭"]} />
                <Badge tier={x.display.tier} />
              </div>
              <h3>{x.text}</h3>
              <small>
                {x.owners.map((o) => o.name).join(" · ") ||
                  x.field ||
                  "Starter idea"}
                {status && " · " + names[status]}
              </small>
              <div className="pickBase">
                <details>
                  <summary>
                    Why? <ChevronDown />
                  </summary>
                  <p>{x.display.reason}</p>
                  <small>{x.rating?.model || x.display.source}</small>
                </details>
                {me && !me.locked && (
                  <button
                    disabled={slot < 0 || used(x)}
                    onClick={() => put(slot, x)}
                    aria-label={
                      used(x)
                        ? "Already on card"
                        : slot < 0
                          ? "Card full"
                          : "Add " + x.text
                    }
                  >
                    {used(x) ? <Check /> : <Plus />}
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
      {!items.length && <p>No matches. Try another player or rating.</p>}
      {items.length > limit && (
        <button className="btn yellow more" onClick={() => L(limit + 24)}>
          Show more <ChevronDown />
        </button>
      )}
    </div>
  );
}
function source(link) {
  try {
    const url = new URL(link);
    return url.protocol === "https:" && !url.username && !url.password
      ? url
      : null;
  } catch {
    return null;
  }
}
export function Reviews({ cards }) {
  const [month, M] = useState(() =>
    Math.max(
      1,
      Math.min(
        12,
        (new Date().getUTCFullYear() - 2027) * 12 + new Date().getUTCMonth(),
      ),
    ),
  );
  const [q, set] = useState(""),
    [filter, F] = useState("All"),
    [data, D] = useState(null),
    [retry, R] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    D(null);
    fetch("/api/evidence?month=" + month, { signal: controller.signal })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((d) => {
        if (!controller.signal.aborted) D({ ...d, month });
      })
      .catch(() => {
        if (!controller.signal.aborted) D({ error: true, month });
      });
    return () => controller.abort();
  }, [month, retry]);
  const date = new Date(Date.UTC(2027, month, 1, 0, 5)),
    label = date.toLocaleDateString("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    });
  const map = collect(cards),
    ready = data?.month === month;
  const rows = (ready && data.reviews) || [];
  const shown = rows.filter(
    (r) =>
      (filter === "All" || names[r.status] === filter) &&
      matches(map.get(r.prediction) || { text: r.prediction, owners: [] }, q),
  );
  return (
    <div className="discover">
      <section className="box edition">
        <div className="between">
          <b>
            <Globe2 /> WEB REVIEW · 2027
          </b>
          <select
            aria-label="Review month"
            value={month}
            onChange={(e) => {
              M(Number(e.target.value));
              F("All");
              set("");
            }}
          >
            {months.map((m, i) => (
              <option key={m} value={i + 1}>
                {m}
              </option>
            ))}
          </select>
        </div>
        <h2>{months[month - 1]} verdicts</h2>
        <span>
          <CalendarDays /> {label} · 00:05 UTC
        </span>
        <div className="tally">
          {Object.entries(names).map(([s, title]) => (
            <div key={s}>
              <b>
                {rows.length || data?.complete
                  ? rows.filter((r) => r.status === s).length
                  : "—"}
              </b>
              {title}
            </div>
          ))}
        </div>
      </section>
      {!ready ? (
        <p role="status">Checking the review log…</p>
      ) : data.error ? (
        <button className="btn" onClick={() => R(retry + 1)}>
          Can’t load reviews · Retry
        </button>
      ) : !rows.length ? (
        <div className="box waiting">
          <BookOpenCheck />
          <h2>
            {Date.now() < date
              ? "Review scheduled"
              : data.complete
                ? "No new verdicts"
                : "Awaiting results"}
          </h2>
          <p>
            {Date.now() < date
              ? "GPT-6 Luna will search the web on " +
                label +
                " for evidence about unresolved predictions."
              : "No decisions have been published for this month yet."}{" "}
            The original rating stays fixed. Each verdict will show the
            reasoning and any sources the referee cited.
          </p>
        </div>
      ) : (
        <>
          <p>
            {rows.length} of {data.scheduled} checked ·{" "}
            {data.complete ? "Review complete" : "In progress"}
          </p>
          <SearchBox q={q} set={set} />
          <Chips
            active={filter}
            set={F}
            options={["All", ...Object.values(names)]}
          />
          {!shown.length && <p>No matching decisions.</p>}
          {shown.map((r) => {
            const x = map.get(r.prediction),
              links = (r.sources || []).map(source).filter(Boolean);
            return (
              <article className="box receipt" key={r.prediction}>
                <div className="between">
                  <b className={"stamp " + r.status}>{names[r.status]}</b>
                  <small>
                    {r.model} · {r.checked.slice(0, 10)}
                  </small>
                </div>
                <h3>
                  {x?.icon} {x?.text || r.prediction}
                </h3>
                <small>{x?.owners.map((c) => c.name).join(" · ")}</small>
                {x?.rating && (
                  <div className="prior">
                    <Badge tier={x.rating.tier} /> {x.rating.reason}
                  </div>
                )}
                <h4>Referee’s reasoning</h4>
                <p>{r.reason}</p>
                <h4>Evidence</h4>
                {links.length ? (
                  links.map((url, i) => (
                    <a
                      key={i}
                      target="_blank"
                      rel="noopener noreferrer"
                      href={url.href}
                    >
                      {i + 1}. {url.hostname.replace(/^www\./, "")}{" "}
                      <ExternalLink />
                    </a>
                  ))
                ) : (
                  <p>No source cited. This call remains unresolved.</p>
                )}
              </article>
            );
          })}
        </>
      )}
    </div>
  );
}
