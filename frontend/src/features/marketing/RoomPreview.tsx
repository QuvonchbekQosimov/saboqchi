"use client";

import { useState } from "react";
import { ChartNoAxesColumnIncreasing, GraduationCap, Mic, Monitor, Presentation, Video } from "lucide-react";
import { laboratoryHref } from "@/shared/laboratories";

const students = [
  { id: "malika", name: "Malika" },
  { id: "sherbek", name: "Sherbek" },
  { id: "nodira", name: "Nodira" },
];

export function RoomPreview() {
  const [mode, setMode] = useState<"teach" | "defend">("teach");
  const defense = mode === "defend";
  return (
    <figure className="room-preview" aria-label="Saboqchi xonalari namunasi">
      <div className="room-preview-head">
        <div className="room-preview-tabs" role="group" aria-label="Xona namunasini tanlash">
          <button aria-pressed={!defense} onClick={() => setMode("teach")}><Monitor size={16} /> Jonli sinf</button>
          <button aria-pressed={defense} onClick={() => setMode("defend")}><GraduationCap size={17} /> Ilmiy himoya</button>
        </div>
        <span className="room-preview-label">Namuna</span>
      </div>
      <div key={mode} className={"room-preview-scene " + (defense ? "room-defense" : "room-classroom")}>
        <strong className="room-scene-label">{defense ? <Presentation size={15} /> : <Monitor size={15} />}{defense ? "Taqdimot va kengash" : "Sinf doskasi"}</strong>
        <div className="room-preview-content">
          {defense ? (
            <div className="room-whiteboard room-slide">
              <span>Tadqiqot natijalari</span>
              <strong>Mustaqil ta’lim odatlari</strong>
              <div className="room-chart" aria-hidden="true"><i /><i /><i /><i /><i /></div>
            </div>
          ) : (
            <div className="room-whiteboard">
              <span>Chiziqli funksiya</span>
              <strong>y = 2x − 1</strong>
              <div className="room-graph" aria-hidden="true"><i /><b /><em /></div>
              <small>Grafikning og‘ishi 2 ga teng.</small>
            </div>
          )}
          <div className="room-participants" aria-label={defense ? "Kengash namunasi" : "Talabalar namunasi"}>
            {(defense ? [{ id: "ustoz", name: "Kengash raisi" }, { id: "nodira", name: "Ustoz-hakam" }, { id: "sherbek", name: "Himoyachi" }] : students).map(({id,name}) => (
              <div className="room-person" key={id}>
                <img src={"/dizayn/xonalar/" + id + ".webp"} width="280" height="200" alt="" />
                <span>{name}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="room-preview-dock" aria-hidden="true"><Mic size={16} /><Video size={17} /><ChartNoAxesColumnIncreasing size={17} /></div>
      </div>
      <figcaption><span>{defense ? "Himoyachi va ustoz-hakam rollari" : "Doska va talabalar bitta xonada"}</span><a href={laboratoryHref(mode)}>{defense ? "Himoyani ochish" : "Sinfni ochish"}</a></figcaption>
    </figure>
  );
}
