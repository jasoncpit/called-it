import React, { useState, useEffect, useRef } from "react";
import { ArrowRight, ChevronRight, Dices } from "lucide-react";
import { pool, shuffle } from "../lib/game";
import { estimate, tiers } from "../lib/tier";
import icons from "../lib/icons.json";
export default function Intro({ finish, Star, online, rivalCount }) {
  const [step, next] = useState(false),
    [name, N] = useState(""),
    [picks, Q] = useState([pool[38], pool[2], pool[9]]);
  const canvas = useRef();
  useEffect(() => {
    if (step || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let clean,
      stopped = false;
    import("./StarShow")
      .then(({ starShow }) => {
        if (!stopped) clean = starShow(canvas.current);
      })
      .catch(() => {});
    return () => {
      stopped = true;
      clean?.();
    };
  }, [step]);
  return (
    <div className="intro">
      <div className="introbar">
        <b>{online ? "SEASON 01" : "PLAYABLE DEMO"}</b>
        <button onClick={() => finish()}>
          Skip intro <ChevronRight />
        </button>
      </div>
      {!step ? (
        <div className="stage">
          <div
            className="art"
            role="button"
            tabIndex={0}
            aria-label="Spin the star"
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") e.currentTarget.click();
            }}
          >
            <div className="orbit" />
            <div className="orbit second" />
            <Star />
            <canvas ref={canvas} />
            <i>✦</i>
            <i>✦</i>
            <i>✦</i>
          </div>
          <div className="pitch">
            <strong>2027 PREDICTION BINGO</strong>
            <h1>
              Called<span> It!</span>
            </h1>
            <p>
              Pick 24 predictions. Race your friends and {rivalCount} AI rivals to five
              in a row.
            </p>
            <button className="btn purple" onClick={() => next(true)}>
              Let’s play <ArrowRight />
            </button>
            <small>10 points per hit &nbsp; • &nbsp; 50 per bingo</small>
          </div>
        </div>
      ) : (
        <div className="pick box">
          <strong>YOUR FIRST SQUARE</strong>
          <h2>What’s your call?</h2>
          <label>
            Player name
            <input
              value={name}
              placeholder="Your nickname"
              maxLength={24}
              onChange={(e) => N(e.target.value)}
            />
          </label>
          <p>Choose a prediction to start your card.</p>
          {picks.map((x) => (
            <button
              className="rank"
              key={x.text}
              onClick={() => finish(name, x)}
            >
              <img src={icons[x.icon]} alt="" />
              <span>{x.text}</span>
              <b className={"tone " + estimate(x.text).tier}>
                {estimate(x.text).tier}
              </b>
              <ChevronRight />
            </button>
          ))}
          <button
            className="btn yellow"
            onClick={() =>
              Q(
                tiers.map(
                  (t) =>
                    shuffle(
                      pool.filter(
                        (x) =>
                          !picks.includes(x) && estimate(x.text).tier === t,
                      ),
                    )[0],
                ),
              )
            }
          >
            <Dices />
            New ideas
          </button>
          <button onClick={() => finish(name, "write")}>
            Write my own <ArrowRight />
          </button>
        </div>
      )}
    </div>
  );
}
