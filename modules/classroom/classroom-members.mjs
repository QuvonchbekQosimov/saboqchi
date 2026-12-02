import { randomUUID } from 'node:crypto';

export async function classroomMembers(req, res, url, { room, students, roster, lesson, currentRoom, json }) {
  if (url.searchParams.get('room') !== room) {
    return json(res, 410, { error: 'Dars yakunlangan yoki havola eskirgan.' });
  }
  if (req.method === 'GET') {
    const access = req.headers.authorization?.replace(/^Bearer /, '');
    if (access === lesson.teacher) return json(res, 200, roster());
    if (!access) return json(res, 200, { open: true });
    if (lesson.blocked.has(access)) return json(res, 403, { error: 'Ustoz sizni ushbu darsdan chiqardi.' });
    const member = students.get(access);
    if (req.headers['x-classroom-check'] === 'admission') return json(res, 200, { open: true });
    if (!member) return json(res, 401, { error: 'Sinfga qayta kiring.' });
    member.lastSeen = Date.now();
    return json(res, 200, roster());
  }
  if (req.method !== 'POST' || req.headers['content-type'] !== 'application/json') {
    return json(res, 400, { error: 'So‘rov noto‘g‘ri.' });
  }
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 2048) return json(res, 413, { error: 'So‘rov juda uzun.' });
  }
  let data;
  try { data = JSON.parse(body); } catch { return json(res, 400, { error: 'So‘rov noto‘g‘ri.' }); }
  const key = data?.key;
  const name = typeof data?.name === 'string' ? data.name.trim() : '';
  if (typeof key !== 'string' || !/^[a-f0-9]{32}$/.test(key) || !name || name.length > 48) {
    return json(res, 400, { error: 'Ismingizni kiriting (48 belgigacha).' });
  }
  if (room !== currentRoom()) return json(res, 410, { error: 'Dars yakunlangan.' });
  if (lesson.blocked.has(key)) return json(res, 403, { error: 'Ustoz sizni ushbu darsdan chiqardi.' });
  const previous = students.get(key);
  const student = { reader: previous?.reader || randomUUID(), id: previous?.id || randomUUID(), name };
  students.set(key, { ...student, lastSeen: Date.now() });
  lesson.syncRoster();
  return json(res, 200, student);
}
