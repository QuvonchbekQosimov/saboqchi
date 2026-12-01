function openSessionDatabase() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("saboqchi-workspace", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("workspace");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function readLocal<T>(key: string): Promise<T | undefined> {
  const database = await openSessionDatabase();
  try {
    return await new Promise<T | undefined>((resolve, reject) => {
      const operation = database.transaction("workspace").objectStore("workspace").get(key);
      operation.onsuccess = () => resolve(operation.result);
      operation.onerror = () => reject(operation.error);
    });
  } finally {
    database.close();
  }
}

export async function writeLocal<T>(key: string, value: T) {
  const database = await openSessionDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction("workspace", "readwrite");
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error);
      transaction.objectStore("workspace").put(value, key);
    });
  } finally {
    database.close();
  }
}
import type { BoardState } from "@/shared/board/Board";
import type { SavedSession, SavedWorkspace, SessionBoard } from "../model/session.types";
import { modes } from "../modes/mode-registry";


async function readConversations(storageKey: (key: string) => string): Promise<SavedWorkspace | undefined> {
  const saved = await readLocal<SavedWorkspace>(storageKey("conversations"));
  if (saved) return saved;
  const previous = await readLocal<SavedSession>(storageKey("chat"));
  if (!previous) return undefined;
  const duplicateSummary = previous.ending && !previous.observations && previous.lastReply &&
    previous.messages.at(-1)?.role === "assistant" && previous.messages.at(-1)?.text === previous.lastReply.message;
  return {
    mode: previous.mode,
    sessions: previous.mode === "defend" ? {} : {
      [previous.mode]: { ...previous, messages: duplicateSummary ? previous.messages.slice(0, -1) : previous.messages },
    },
  };
}

export function readStoredLesson(storageKey: (key: string) => string) {
  return Promise.all([
    readConversations(storageKey).catch(() => undefined),
    readLocal<BoardState>(storageKey("board")).catch(() => undefined),
    readLocal<number>("learner-count").catch(() => undefined),
    Promise.all(modes.filter(({ id }) => id !== "defend").map(async ({ id }) =>
      [id, await readLocal<SessionBoard>(storageKey(`board-${id}`)).catch(() => undefined)] as const)),
  ]);
}

export function saveConversations(storageKey: (key: string) => string, { mode, sessions }: SavedWorkspace) {
  const saved: SavedWorkspace["sessions"] = {};
  for (const { id } of modes) {
    const session = sessions[id];
    if (id !== "defend" && session) saved[id] = { ...session, messages: session.messages.slice(-18) };
  }
  return writeLocal<SavedWorkspace>(storageKey("conversations"), { mode, sessions: saved });
}
