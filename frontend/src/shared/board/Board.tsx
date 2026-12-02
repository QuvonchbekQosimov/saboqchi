"use client";

import "./asset-path";
import { Excalidraw, CaptureUpdateAction, convertToExcalidrawElements, exportToBlob } from "@excalidraw/excalidraw";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Circle, Diamond, Eraser, Frame, Hand, ImagePlus, Minus, MousePointer2, Pencil, Pointer, Square, Type } from "lucide-react";
import type { BinaryFiles, DataURL, ExcalidrawImperativeAPI, ToolType } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement, FileId } from "@excalidraw/excalidraw/element/types";
import "@excalidraw/excalidraw/index.css";
import type { DrawingShape } from "./drawing";
import { localizeBoard } from "../../../../modules/classroom/board-src/uzbek.js";

export type BoardApi = ExcalidrawImperativeAPI;
export type BoardElements = readonly ExcalidrawElement[];
export type BoardState = { elements: BoardElements; files: BinaryFiles };

const drawingTools = [
  { type: "selection", label: "Tanlash", icon: MousePointer2 },
  { type: "freedraw", label: "Qalam", icon: Pencil },
  { type: "text", label: "Matn", icon: Type },
  { type: "rectangle", label: "To‘rtburchak", icon: Square },
  { type: "ellipse", label: "Aylana", icon: Circle },
  { type: "diamond", label: "Romb", icon: Diamond },
  { type: "line", label: "Chiziq", icon: Minus },
  { type: "arrow", label: "Strelka", icon: ArrowUpRight },
  { type: "image", label: "Rasm", icon: ImagePlus },
  { type: "frame", label: "Ramka", icon: Frame },
  { type: "eraser", label: "O‘chirg‘ich", icon: Eraser },
  { type: "hand", label: "Surish", icon: Hand },
  { type: "laser", label: "Ko‘rsatkich", icon: Pointer },
] as const;

export function readBoard(api: BoardApi): BoardState {
  return { elements: api.getSceneElements(), files: api.getFiles() };
}

export async function boardSnapshot(scene: BoardState | null) {
  if (!scene?.elements.length) return { image: "", elements: "" };
  const { elements, files } = scene;
  const blob = await exportToBlob({
    elements,
    files,
    appState: { exportBackground: true, viewBackgroundColor: "#ffffff" },
    mimeType: "image/jpeg",
    quality: 0.76,
    maxWidthOrHeight: 1440,
  });
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
  const structure = elements.slice(-50).map((item) => "text" in item
    ? { type: item.type, x: item.x, y: item.y, text: item.text }
    : { type: item.type, x: item.x, y: item.y, width: item.width, height: item.height });
  return { image: dataUrl.split(",")[1] || "", elements: JSON.stringify(structure).slice(0, 6000) };
}

export function applyDrawing(api: BoardApi, drawing: DrawingShape[]) {
  const previous = api.getSceneElements();
  const offset = previous.length ? Math.max(...previous.map((item) => item.x + item.width)) + 90 : 100;
  const elements = convertToExcalidrawElements(drawing.map((shape) => {
    const common = { x: shape.x + offset, y: shape.y + 160, strokeColor: "#244bd6" };
    if (shape.kind === "text") return { ...common, type: "text" as const, text: shape.label || " ", fontSize: 22 };
    if (shape.kind === "arrow") return { ...common, type: "arrow" as const, points: [[0, 0], [shape.width, shape.height]] as [number, number][] };
    return {
      ...common, type: shape.kind, width: shape.width, height: shape.height,
      backgroundColor: "#e7efff", fillStyle: "solid" as const,
      label: shape.label ? { text: shape.label, fontSize: 20 } : undefined,
    };
  }));
  api.updateScene({ elements: [...previous, ...elements], captureUpdate: CaptureUpdateAction.IMMEDIATELY });
  api.scrollToContent(elements, { fitToViewport: true, animate: false, maxZoom: 1 });
}

export default function Board({ onReady, onChange, saved }: {
  onReady: (api: BoardApi) => void;
  onChange: (elements: BoardElements, _appState: unknown, files: BinaryFiles) => void;
  saved: BoardState | null;
}) {
  const api = useRef<BoardApi | null>(null);
  const imageInput = useRef<HTMLInputElement | null>(null);
  const canvasHost = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (canvasHost.current) return localizeBoard(canvasHost.current);
  }, []);
  const [activeTool, setActiveTool] = useState<ToolType | "custom">("selection");
  const [imageError, setImageError] = useState(false);

  function selectTool(type: ToolType) {
    if (type === "image") {
      imageInput.current?.click();
      return;
    }
    api.current?.setActiveTool({ type });
  }

  async function insertImage(file: File) {
    const board = api.current;
    const mimeType = file.type;
    setImageError(false);
    if (!board) return;
    try {
      if (mimeType !== "image/png" && mimeType !== "image/jpeg" && mimeType !== "image/webp" && mimeType !== "image/gif") {
        throw new Error("Unsupported image");
      }
      const bitmap = await createImageBitmap(file);
      const scale = Math.min(1, 480 / Math.max(bitmap.width, bitmap.height));
      const width = bitmap.width * scale;
      const height = bitmap.height * scale;
      bitmap.close();
      const dataURL = await new Promise<DataURL>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as DataURL);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      if (!imageInput.current) return;
      const fileId = crypto.randomUUID() as FileId;
      const previous = board.getSceneElements();
      const x = previous.length ? Math.max(...previous.map(item => item.x + item.width)) + 32 : 100;
      const elements = convertToExcalidrawElements([{ type: "image", fileId, x, y: 100, width, height, status: "saved" }]);
      board.addFiles([{ id: fileId, dataURL, mimeType, created: Date.now() }]);
      board.updateScene({ elements: [...previous, ...elements], captureUpdate: CaptureUpdateAction.IMMEDIATELY });
      board.scrollToContent(elements, { fitToViewport: true, maxZoom: 1 });
    } catch {
      setImageError(true);
    }
  }

  return <div className="board-editor">
    <div className="drawing-tools" role="group" aria-label="Doska asboblari">
      {drawingTools.map(({ type, label, icon: Icon }) => (
        <button key={type} type="button" title={label} aria-label={label} aria-pressed={activeTool === type}
          onClick={() => selectTool(type)}>
          <Icon size={18} aria-hidden="true" />
        </button>
      ))}
    </div>
    <input hidden type="file" ref={imageInput} accept="image/png,image/jpeg,image/webp,image/gif" onChange={event => {
      const file = event.currentTarget.files?.[0];
      event.currentTarget.value = "";
      if (file) void insertImage(file);
    }} />
    <div className="drawing-canvas" ref={canvasHost}>
    {imageError && <p className="drawing-image-error" role="alert">Rasmni ochib bo‘lmadi.</p>}
    <Excalidraw
      excalidrawAPI={(instance) => {
        api.current = instance;
        onReady(instance);
      }}
      initialData={{
        ...saved,
        appState: { viewBackgroundColor: "#ffffff", gridSize: 24, gridModeEnabled: true },
        scrollToContent: Boolean(saved?.elements.length),
      }}
      onChange={(elements, appState, files) => {
        if (appState.openSidebar?.name === "default") {
          api.current?.toggleSidebar({ name: "default", force: false });
        }
        setActiveTool(appState.activeTool.type);
        onChange(elements, appState, files);
      }}
      handleKeyboardGlobally={false}
      validateEmbeddable={() => false}
      UIOptions={{ canvasActions: { toggleTheme: false, export: false, loadScene: false, saveAsImage: false } }}
    />
    </div>
  </div>;
}
