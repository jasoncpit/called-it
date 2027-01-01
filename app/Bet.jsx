import { eventKey } from "../lib/events.js";
import React, { useState, useEffect } from "react";
import { motion, AnimatePresence, MotionConfig } from "motion/react";
import {
  ShieldCheck,
  Zap,
  Flame,
  ChevronDown,
  Dices,
  Trash2,
  Check,
  ArrowRight,
} from "lucide-react";
import icons from "../lib/icons.json";
import { pool, key } from "../lib/game";
import { estimate, tiers } from "../lib/tier";
const badges = [ShieldCheck, Zap, Flame];
const memory = new Map();
export function classify(item) {
  if (item.rating) return { ...item.rating, source: item.rating.model };
  if (item.rating === null)
    return { tier: "Pending", source: "Waiting for AI rating" };
  const text = item.text;
  return memory.get(key(text)) || estimate(text);
}
export function Mix({ items }) {
  let counts = [0, 0, 0];
  for (let x of items)
    if (x && x.rating !== null) counts[tiers.indexOf(classify(x).tier)]++;
  return (
    <div className="mix">
      {tiers.map((t, i) => {
        let Mark = badges[i];
        return (
          <div key={t} className={"tone " + t}>
            <Mark />
            {t} <b>{counts[i]}</b>
          </div>
        );
      })}
    </div>
  );
}
export function Editor({
  pos,
  selected,
  input,
  I,
  icon,
  E,
  choices,
  items,
  put,
}) {
  const [palette, expand] = useState(false),
    [rating, set] = useState(null),
    [waiting, wait] = useState(false);
  let text = input.trim(),
    id = key(text),
    duplicate = items.some((x, i) => x && i !== pos && eventKey(x.text) === eventKey(text)),
    valid = text.length >= 4 && !duplicate;
  useEffect(() => {
    set(null);
    wait(false);
    if (!valid) return;
    if (memory.has(id)) {
      set(memory.get(id));
      return;
    }
    if (!/^https?:$/.test(location.protocol)) {
      set(estimate(text));
      return;
    }
    wait(true);
    const controller = new AbortController();
    let timer = setTimeout(async () => {
      try {
        let r = await fetch("/api/tier", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text }),
          signal: controller.signal,
        });
        if (r.status !== 200) throw Error();
        const result = { ...(await r.json()), source: "AI estimate" };
        if (!controller.signal.aborted) {
          memory.set(id, result);
          set(result);
        }
      } catch {
        if (!controller.signal.aborted) set(estimate(text));
      } finally {
        if (!controller.signal.aborted) wait(false);
      }
    }, 1000);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [id, valid]);
  const value = valid ? rating || estimate(text) : null;
  return (
    <MotionConfig reducedMotion="user">
      <div className="editor">
        <div className="ticket">
          <small>
            SQUARE {String(pos + (pos >= 12 ? 2 : 1)).padStart(2, "0")} / 25
          </small>
          <h2>{selected ? "Edit prediction" : "Add prediction"}</h2>
        </div>
        <div className="paper">
          <div className="call">
            <button
              className="symbol"
              onClick={() => expand(!palette)}
              aria-label="Change icon"
              aria-expanded={palette}
            >
              <img alt="" src={icons[icon]} />
              <ChevronDown />
            </button>
            <textarea
              autoFocus
              aria-label="Prediction"
              maxLength={120}
              value={input}
              onChange={(e) => I(e.target.value)}
              placeholder="What will happen in 2027?"
            />
          </div>
          <AnimatePresence>
            {palette && (
              <motion.div
                className="icons"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ height: 0, opacity: 0 }}
              >
                {pool.map((x) => (
                  <button
                    key={x.icon}
                    aria-label={x.icon}
                    className={icon === x.icon ? "active" : ""}
                    onClick={() => {
                      E(x.icon);
                      expand(false);
                    }}
                  >
                    <img alt="" src={icons[x.icon]} />
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
          <div className="between">
            <button
              className="idea"
              onClick={() => {
                let x = choices().find((x) => x.text !== text);
                E(x.icon);
                I(x.text);
                expand(false);
              }}
            >
              <Dices />
              Suggest one
            </button>
            <small>{input.length}/120</small>
          </div>
          <div className="meter" aria-live="polite">
            <div className="between">
              <b>How bold is it?</b>
              <small>{waiting ? "Checking…" : value?.source}</small>
            </div>
            <div className="scale">
              {tiers.map((t, i) => {
                const Mark = badges[i];
                return (
                  <div key={t} className={value?.tier === t ? "chosen" : ""}>
                    {value?.tier === t && (
                      <motion.div
                        layoutId="highlight"
                        className={"tone " + t}
                        transition={{
                          type: "spring",
                          damping: 23,
                          stiffness: 340,
                        }}
                      />
                    )}
                    <Mark />
                    <b>{t}</b>
                  </div>
                );
              })}
            </div>
            <motion.p
              key={value?.tier}
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
            >
              {duplicate
                ? "Already on your card. Try a different call."
                : value?.reason ||
                  "Write a prediction to see how likely it looks."}
            </motion.p>
          </div>
          <div className="row">
            {selected && (
              <button
                className="bin"
                aria-label="Remove prediction"
                onClick={() => put(pos, null)}
              >
                <Trash2 />
              </button>
            )}
            <button
              disabled={!valid}
              className="btn purple"
              onClick={() => put(pos, { icon, text })}
            >
              Save prediction <ArrowRight />
            </button>
          </div>
          <small className="fine">
            All hits earn 10 points. AI checks may send draft text to
            OpenRouter.
          </small>
        </div>
      </div>
    </MotionConfig>
  );
}
