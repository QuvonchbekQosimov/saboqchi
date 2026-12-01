export const materialHandoffKey = "saboqchi.pending-defense-material";

export const topicHandoffKey = "saboqchi:incoming-topic";

export function openLesson(mode: string, topic: string, material: string, fresh = false) {
  const value = topic.trim();
  if (!value && !material) throw new Error("Mavzuni yozing yoki material tanlang.");
  const query = new URLSearchParams({ rejim: mode });
  if (fresh) query.set("dars", crypto.randomUUID());
  try {
    if (value) {
      sessionStorage.setItem(topicHandoffKey, value);
      query.set("topic", "1");
    }
    if (material) {
      sessionStorage.setItem(materialHandoffKey, material);
      query.set("material", "1");
    }
  } catch {
    throw new Error("Darsni ochish uchun brauzerda vaqtinchalik saqlashga ruxsat bering.");
  }
  window.location.assign("/ish-xonasi?" + query.toString());
}
