import { randomUUID } from 'node:crypto';

export async function classroomMembers(req, res, url, { room, students, roster, lesson, currentRoom, json, owner }) {
  if (url.searchParams.get('room') !== room) {
    return json(res, 410, { error: 'Dars yakunlangan yoki havola eskirgan.' });
  }
  if (req.method === 'GET') {
    const access = req.headers.authorization?.replace(/^Bearer /, '');
    if (access === lesson.teacher) return json(res, 200, roster());
    if (!access) return json(res, 200, { open: true });
    if (lesson.blocked.has(access) || (owner && lesson.blockedOwners.has(owner))) return json(res, 403, { error: 'Ustoz sizni ushbu darsdan chiqardi.' });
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
  if (lesson.blocked.has(key) || (owner && lesson.blockedOwners.has(owner))) return json(res, 403, { error: 'Ustoz sizni ushbu darsdan chiqardi.' });
  const requested = students.get(key);
  if (requested?.owner && requested.owner!==owner) return json(res,403,{error:'Bu sinf a’zoligi boshqa hisobga tegishli.'});
  const existing=owner && [...students].find(([,student])=>student.owner===owner);
  const [memberKey,previous]=existing || [key,requested];
  const student = { reader: previous?.reader || randomUUID(), id: previous?.id || randomUUID(), name };
  students.set(memberKey, { ...student, owner, lastSeen: Date.now() });
  lesson.syncRoster();
  return json(res, 200, {...student,...(memberKey!==key?{key:memberKey}:{})});
}
