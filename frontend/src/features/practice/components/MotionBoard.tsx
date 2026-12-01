"use client";

import { useState } from "react";
import { MoveHorizontal } from "lucide-react";

export function MotionBoard() {
  const [speed, setSpeed] = useState(3);
  const baseline = 124;
  const top = baseline - speed * 17;
  return (
    <section className="motion-board" aria-labelledby="motion-title">
      <div className="motion-controls">
        <h3 id="motion-title">Tezlik va masofa</h3>
        <p>Tezlikni o‘zgartiring. Jism 4 soniyada qancha yo‘l bosadi?</p>
        <label htmlFor="velocity"><MoveHorizontal size={18}/> Tezlik <b>{speed} m/s</b></label>
        <input id="velocity" type="range" min="1" max="6" value={speed}
          aria-valuetext={speed + " metr taqsim soniya"}
          onChange={(event) => setSpeed(Number(event.target.value))} />
      </div>
      <svg viewBox="0 0 340 154" role="img" aria-label={speed + " metr taqsim soniyada to‘rt soniya tekis harakat grafigi"}>
        <defs><pattern id="chalk-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(27)"><path d="M0 0V8" stroke="#b1d98f" opacity=".65" strokeWidth="3"/></pattern></defs>
        <path d={`M42 ${top} H267 V124 H42Z`} fill="url(#chalk-hatch)"/>
        <path d={`M42 ${top} H267`} stroke="#d8ffa7" strokeWidth="3"/>
        <path d="M42 14V124H306" fill="none" stroke="#c5d6c6" strokeWidth="2"/>
        <g fill="#f4faeb" fontSize="13"><text x="3" y="13">m/s</text><text x="20" y={top+4}>{speed}</text><text x="29" y="142">0</text><text x="258" y="142">4 s</text></g>
      </svg>
      <div className="motion-result"><span>Bosib o‘tilgan yo‘l</span><output htmlFor="velocity">{speed*4} <i>m</i></output><span>{speed} m/s × 4 s</span></div>
    </section>
  );
}
