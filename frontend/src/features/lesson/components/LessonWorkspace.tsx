"use client";

import Link from "next/link";
import { useCallback, useRef, useState, type CSSProperties } from "react";
import { BookOpen, ChevronRight, GraduationCap, LayoutGrid, LockKeyhole, MessageCircle, PanelLeftClose, PanelRightClose, Pencil, Presentation } from "lucide-react";
import { BrandLink } from "@/shared/ui/BrandLink";
import { useLessonSession, type LessonSessionOptions } from "../hooks/useLessonSession";
import type { LearnerVideos } from "../model/learner-roles";
import type { LessonRequest } from "../model/lesson.schema";
import { modes } from "../modes/mode-registry";
import { LearnerSpotlight } from "./LearnerRoom";
import { BoardPanel } from "./BoardPanel";
import { ChatPanel } from "./ChatPanel";
import { LessonDialogs } from "./LessonDialogs";
import { WorkspaceDivider } from "./WorkspaceDivider";

const modeIcons = { general: LayoutGrid, learn: BookOpen, defend: GraduationCap, teach: Presentation };

type Panel = "board" | "chat";
const workspacePanels = [
  { id: "modes", label: "Rejimlar", title: "Rejimlar panelini", icon: LayoutGrid },
  { id: "board", label: "Doska", title: "Doskani", icon: Pencil },
  { id: "chat", label: "Suhbat", title: "Suhbatni", icon: MessageCircle },
] as const;
type WorkspacePanel = typeof workspacePanels[number]["id"];

export function LessonWorkspace({ learnerVideos, ...options }: LessonSessionOptions & { learnerVideos: LearnerVideos }) {
  const [panel, setPanel] = useState<Panel | null>("board");
  const [collapsed, setCollapsed] = useState<Record<WorkspacePanel, boolean>>({ modes: false, board: false, chat: false });
  const [modesWidth, setModesWidth] = useState<number | null>(null);
  const [chatWidth, setChatWidth] = useState<number | null>(null);
  const workspace = useRef<HTMLElement>(null);

  const showPanel = useCallback((next: Panel) => {
    setPanel(next);
    setCollapsed(previous => previous[next] ? { ...previous, [next]: false } : previous);
  }, []);

  function changePanel(id: WorkspacePanel, open: boolean, compact = matchMedia("(max-width: 780px)").matches) {
    if (id === "modes" || !compact) setCollapsed(previous => ({ ...previous, [id]: !open }));
    if (id !== "modes" && (compact || open)) setPanel(open ? id : null);
    requestAnimationFrame(() => workspace.current?.querySelector<HTMLButtonElement>(
      open ? `[data-panel-close=${id}]` : `[data-panel-open=${id}][data-compact=${compact && id !== "modes"}]`,
    )?.focus({ preventScroll: true }));
  }

  function closePanel(id: WorkspacePanel) {
    const title = `${workspacePanels.find(item => item.id === id)!.title} yig‘ish`;
    const Icon = id === "chat" ? PanelRightClose : PanelLeftClose;
    return <button type="button" className="panel-corner" data-panel-close={id} aria-controls={`workspace-${id}`}
      aria-expanded={true} aria-label={title} title={title} onClick={() => changePanel(id, false)}>
      <Icon size={16} aria-hidden="true" />
    </button>;
  }

  function openPanel(item: typeof workspacePanels[number], compact = false) {
    const { id, title, label, icon: Icon } = item;
    return <button key={id} type="button" className="panel-reopen" data-panel-open={id} data-compact={compact}
      aria-controls={`workspace-${id}`} aria-expanded={false} aria-label={`${title} ochish`} title={`${label} · ochish`}
      onClick={() => changePanel(id, true, compact)}><Icon size={17} aria-hidden="true" /></button>;
  }

  const {
    mode, level, setLevel, selectMode, restored, blocked, material, openMaterial,
    configured, enabled, openAccessDialog, spotlight, boardPanel, chatPanel, dialogs,
  } = useLessonSession(options, showPanel);
  const video = spotlight.learner ? learnerVideos[spotlight.learner] : undefined;

  return <div className="app-shell">
    {spotlight.learner && video?.speaking && <LearnerSpotlight
      learner={spotlight.learner}
      clip={video.speaking}
      poster={video.poster}
      sampleQuestion={spotlight.sampleQuestion}
      onDismiss={spotlight.dismiss}
    />}
    <header className="topbar">
      <BrandLink className="brand" />
      <div className="topbar-right">
        <Link href="/rejimlar">Rejimlar</Link>
        {configured && <button className="connection" onClick={openAccessDialog}>
          {enabled ? <span className="connection-dot" /> : <LockKeyhole size={15} />}{enabled ? "Gemini ulangan" : "AI ulanishi"}
        </button>}
      </div>
    </header>

    <main ref={workspace} className="workspace" data-panel={panel ?? "none"} data-modes-closed={collapsed.modes}
      data-board-closed={collapsed.board} data-chat-closed={collapsed.chat}
      style={{ "--modes-custom": modesWidth === null ? undefined : `${modesWidth}px`, "--chat-custom": chatWidth === null ? undefined : `${chatWidth}px` } as CSSProperties}>
      <div className="workspace-mobile-panels" role="group" aria-label="Yig‘ilgan panellar">
        {workspacePanels.filter(item => item.id !== "modes" && item.id !== panel).map(item => openPanel(item, true))}
      </div>
      {workspacePanels.filter(item => collapsed[item.id]).map(item => openPanel(item))}
      <aside className="navigation" id="workspace-modes" aria-label="Mashq rejimlari">
        <div className="workspace-modes-header"><h2>Mashq rejimlari</h2>{closePanel("modes")}</div>
        <div className="mode-list">
          {modes.map((item) => {
            const Icon = modeIcons[item.id];
            return <button className="mode-button" key={item.id} data-active={mode === item.id}
              aria-pressed={mode === item.id} onClick={() => selectMode(item.id)} disabled={!restored || blocked}>
              <span className="mode-icon"><Icon size={19} strokeWidth={1.9} /></span>
              <span className="mode-copy"><strong>{item.label}</strong><small>{item.description}</small></span>
              <ChevronRight className="mode-chevron" size={14} />
            </button>;
          })}
        </div>
        <div className="nav-bottom">
          <label htmlFor="level">Daraja</label>
          <select id="level" value={level} onChange={(event) => setLevel(event.target.value as LessonRequest["level"])}>
            <option value="auto">Avtomatik</option><option value="beginner">Boshlang‘ich</option>
            <option value="intermediate">O‘rta</option><option value="advanced">Ilg‘or</option>
          </select>
          {mode === "defend" && <button className="button secondary material-button" disabled={blocked} onClick={openMaterial}>
            <BookOpen size={16} /> {material ? "Materialni tahrirlash" : "Material kiritish"}
          </button>}
        </div>
      </aside>
      {!collapsed.modes && (!collapsed.board || !collapsed.chat) && <WorkspaceDivider pane="modes" neighbor={collapsed.board ? "chat" : "board"} onResize={setModesWidth} />}

      <BoardPanel {...boardPanel} closeButton={closePanel("board")} learnerVideos={learnerVideos} />
      {!collapsed.board && !collapsed.chat && <WorkspaceDivider pane="chat" neighbor="board" onResize={setChatWidth} />}

      <ChatPanel {...chatPanel} closeButton={closePanel("chat")} />
    </main>
    <LessonDialogs {...dialogs} />
  </div>;
}
