import { DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const issues = ['Tushuntirish', 'Dars sur’ati', 'Misollar', 'Savol-javob', 'Boshqa', 'Qiyinchilik bo‘lmadi'];
const digest = key => createHash('sha256').update(key).digest('hex');

export function lessonReports(file, json) {
  let db;
  function database() {
    if (!db) {
      mkdirSync(dirname(file), {recursive:true});
      db = new DatabaseSync(file);
      db.exec(`CREATE TABLE IF NOT EXISTS reports(room TEXT PRIMARY KEY, teacher TEXT, activity TEXT);
        CREATE TABLE IF NOT EXISTS responses(room TEXT, member TEXT, feedback TEXT, PRIMARY KEY(room,member));
        CREATE TABLE IF NOT EXISTS active_lessons(room TEXT PRIMARY KEY, owner TEXT UNIQUE NOT NULL, state TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS report_owners(room TEXT PRIMARY KEY, owner TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS active_lesson_ai(room TEXT PRIMARY KEY, state TEXT NOT NULL);`);
    }
    return db;
  }

  function activeBy(column, value) {
    const row = database().prepare('SELECT * FROM active_lessons WHERE '+column+'=?').get(value);
    if(!row)return;
    const activeAI=database().prepare('SELECT state FROM active_lesson_ai WHERE room=?').get(row.room);
    return {room:row.room,owner:row.owner,state:{...JSON.parse(row.state),...(activeAI?JSON.parse(activeAI.state):{})}};
  }

  function checkpoint(room, owner, state) {
    database().prepare(`INSERT INTO active_lessons VALUES (?,?,?)
      ON CONFLICT(room) DO UPDATE SET state=excluded.state`).run(room, owner, JSON.stringify(state));
  }

  function checkpointAI(room,state) {
    database().prepare(`INSERT INTO active_lesson_ai VALUES (?,?)
      ON CONFLICT(room) DO UPDATE SET state=excluded.state`).run(room,JSON.stringify(state));
  }

  function save(room, teacher, students, activity, owner) {
    const db = database();
    db.exec('BEGIN');
    try {
      db.prepare('INSERT INTO reports VALUES(?,?,?)').run(room, digest(teacher), JSON.stringify(activity));
      const add = db.prepare('INSERT INTO responses VALUES(?,?,NULL)');
      for (const key of students.keys()) add.run(room, digest(key));
      db.prepare('INSERT INTO report_owners VALUES (?,?)').run(room,owner);
      db.prepare('DELETE FROM active_lessons WHERE room=?').run(room);
      db.prepare('DELETE FROM active_lesson_ai WHERE room=?').run(room);
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  function history(owner) {
    return database().prepare(`SELECT reports.room, reports.activity FROM reports
      JOIN report_owners USING(room) WHERE owner=? ORDER BY reports.rowid DESC`)
      .all(owner).map(row=>{const {title,started,ended}=JSON.parse(row.activity);return {room:row.room,title,started,ended};});
  }

  async function handle(req,res,url,owner) {
    const room = url.searchParams.get('room');
    const bearer = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
    const key = digest(bearer || '');
    const view = url.searchParams.get('view');
    const db = database();
    const report = db.prepare('SELECT * FROM reports WHERE room=?').get(room);
    if (!report) return json(res,404,{error:'Bu dars uchun hisobot topilmadi.'});
    const activity=JSON.parse(report.activity);
    const ownsReport=owner && db.prepare('SELECT 1 FROM report_owners WHERE room=? AND owner=?').get(room,owner);
    const topics=activity.topics || [];
    const member = bearer && db.prepare('SELECT feedback FROM responses WHERE room=? AND member=?').get(room,key);
    // A participant credential takes precedence over the shared browser account.
    const teacherAccess = view !== 'student' && !member && (key === report.teacher || (!bearer && ownsReport));
    if (req.method === 'GET' && teacherAccess) {
      const rows = db.prepare('SELECT feedback FROM responses WHERE room=?').all(room);
      const replies = rows.filter(r=>r.feedback).map(r=>JSON.parse(r.feedback));
      const counts = issues.map(issue=>({issue,count:replies.filter(r=>r.issue===issue).length}));
      return json(res,200,{role:'teacher',activity, topics:topics.map(topic=>({topic,count:replies.filter(r=>r.topic===topic && r.issue!==issues.at(-1)).length})),eligible:rows.length,
        ratings:[1,2,3,4,5].map(score=>replies.filter(reply=>reply.rating===score).length),
        received:replies.length,average:replies.length ? replies.reduce((s,r)=>s+r.rating,0)/replies.length : null,
        counts,notes:replies.filter(r=>r.note).map(r=>({issue:r.issue,topic:r.topic,note:r.note}))});
    }
    if (!member || view==='teacher') return json(res,403,{error:'Bu hisobotga kirish huquqi yo‘q.'});
    if (req.method==='GET') return json(res,200,{role:'student',issues,topics,title:activity.title,feedback:JSON.parse(member.feedback)});
    if (req.method!=='POST' || req.headers['content-type']!=='application/json') return json(res,400,{error:'So‘rov noto‘g‘ri.'});
    const chunks=[];
    let size=0;
    for await(const chunk of req) {
      size+=chunk.length;
      if(size>4096) return json(res,413,{error:'Izoh juda uzun.'});
      chunks.push(chunk);
    }
    let value;
    try {value=JSON.parse(Buffer.concat(chunks));} catch {return json(res,400,{error:'Javobni tekshiring.'});}
    if (!Number.isInteger(value?.rating) || value.rating<1 || value.rating>5 || !issues.includes(value.issue) ||
        typeof value.note!=='string' || value.note.length>600) return json(res,400,{error:'Baho, javob va izohni tekshiring.'});
    if(value.topic && !topics.includes(value.topic))return json(res,400,{error:'Dars mavzusini tanlang.'});
    db.prepare('UPDATE responses SET feedback=? WHERE room=? AND member=?')
      .run(JSON.stringify({rating:value.rating,issue:value.issue,note:value.note.trim(),topic:value.topic || ''}),room,key);
    return json(res,200,{ok:true});
  }
  return {save,handle,history,checkpoint,checkpointAI,byOwner:owner=>activeBy('owner',owner),byRoom:room=>activeBy('room',room)};
}
