import { existsSync } from "node:fs";
import { join } from "node:path";
import { LessonWorkspace } from "@/features/lesson/components/LessonWorkspace";
import { modeSchema } from "@/features/lesson/modes/mode-registry";
import { learnerCounts, learnerRoles, type LearnerVideos } from "@/features/lesson/model/learner-roles";

function availableLearnerVideos(): LearnerVideos {
  const videos: LearnerVideos = {};
  for (const { id } of learnerRoles.slice(0, Math.max(...learnerCounts))) {
    for (const [state, extension] of [["idle", "mp4"], ["speaking", "mp4"], ["poster", "webp"]] as const) {
      const filename = `${id}-${state}.${extension}`;
      if (existsSync(join(process.cwd(), "public", "oquvchilar", filename))) {
        (videos[id] ??= {})[state] = `/oquvchilar/${filename}`;
      }
    }
  }
  return videos;
}
export const metadata={title:"Ish xonasi • Saboqchi"};
export default async function Room({searchParams}:{searchParams: Promise<{rejim?: string|string[]; mavzu?: string|string[]; material?: string; dars?: string}>}){
  const params = await searchParams;
  const mode = modeSchema.safeParse(params.rejim).data;
  const topic = typeof params.mavzu === "string" ? params.mavzu.trim().slice(0, 500) : "";
  const receiveMaterial = mode === "defend" && params.material === "1";
  const lessonId = typeof params.dars === "string" && /^[a-f0-9-]{36}$/.test(params.dars) ? params.dars : undefined;
  return <LessonWorkspace key={JSON.stringify([mode, topic, receiveMaterial, lessonId])} lessonId={lessonId} requestedMode={mode} initialTopic={topic} receiveMaterial={receiveMaterial} learnerVideos={availableLearnerVideos()}/>;
}
