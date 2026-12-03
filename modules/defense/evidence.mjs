import { randomUUID } from 'node:crypto';
import { DefenseError } from './model.mjs';

const panels=[
  ['chair','Rais','male','maqsad','Bu maqsad tadqiqot savoliga qanday bog‘lanadi?'],
  ['method','Opponent · Metodika','female','usul metod tajriba','Tanlangan usulni muqobil usul bilan qanday solishtirdingiz?'],
  ['results','Opponent · Natijalar','male','natija tekshir ball','Bu natijaning ishonchliligini qaysi tekshiruv tasdiqlaydi?'],
  ['supervisor','Ilmiy rahbar','male','yangilik','Ushbu jihat avvalgi ishlardan nimasi bilan farq qiladi?'],
  ['council','Kengash a’zosi','female','amal','Natija qayerda qo‘llanadi va qanday cheklovlar bor?'],
  ['secretary','Ilmiy kotib','female','xulosa','Ushbu da’voni bayonnomaga qanday dalil bilan kiritish mumkin?'],
];

export async function materialEvidence(buffer,type,hasNotes) {
  if(type==='text/plain'){
    let text;
    try{text=new TextDecoder('utf-8',{fatal:true}).decode(buffer).trim();}
    catch{throw new DefenseError(422,'TXT faylini UTF-8 formatida saqlang.');}
    if(!text)throw new DefenseError(422,'Faylda matn yo‘q.');
    return {pages:[{page:null,text:text.slice(0,48000)}],truncated:text.length>48000};
  }
  if(type!=='application/pdf')return {pages:[]};
  const {getDocument}=await import('pdfjs-dist/legacy/build/pdf.mjs');
  const task=getDocument({data:new Uint8Array(buffer),verbosity:0,stopAtErrors:true,disableFontFace:true,
    useSystemFonts:false,isEvalSupported:false});
  try{
    const pdf=await task.promise;
    const pages=[];
    let remaining=48000;
    let page=1;
    for(;page<=Math.min(pdf.numPages,45) && remaining>0;page++){
      const content=await (await pdf.getPage(page)).getTextContent();
      const text=content.items.map(item=>item.str||'').join(' ').replace(/\s+/g,' ').trim();
      if(text){pages.push({page,text:text.slice(0,remaining)});remaining-=text.length;}
    }
    if(!pages.length && !hasNotes)throw new DefenseError(422,'PDFda o‘qiladigan matn yo‘q. Skan uchun matnli PDF yoki kerakli parchani kiriting.');
    return {pages,truncated:page<=pdf.numPages || remaining<0};
  }catch(error){
    if(error instanceof DefenseError)throw error;
    throw new DefenseError(422,error.name==='PasswordException'?'Parolsiz PDF nusxasini yuklang.':'PDF faylini o‘qib bo‘lmadi. Uni qayta eksport qilib yuklang.');
  }finally{await task.destroy().catch(()=>{});}
}

export function defenseSources(state){
  return [...state.documents,...state.slides].flatMap(item=>[
    ...(item.evidence?.pages||[]),
    ...((item.text||item.content)?.trim()?[{page:null,text:item.text||item.content}]:[]),
  ].map(page=>({...page,material:item.title,materialId:item.id})));
}

export function prepareCouncil(state){
  const sources=defenseSources(state);
  const passages=sources.flatMap(source=>source.text.split(/(?<=[.!?])\s+|\n+/)
    .filter(text=>text.trim().length>=24).map(text=>({...source,quote:text.trim().slice(0,260)})));
  if(!passages.length)throw new DefenseError(422,'Savollar uchun materialga tadqiqot matni yoki matnli PDF qo‘shing.');
  const used=new Set();
  const questions=panels.map(([id,name,clip,keyword,prompt])=>{
    const terms=keyword.split(' ');
    const score=piece=>terms.filter(term=>piece.quote.toLocaleLowerCase('uz').includes(term)).length*2+Number(!used.has(piece));
    const item=passages.reduce((best,piece)=>score(piece)>score(best)?piece:best);
    used.add(item);
    return {id:randomUUID(),authorId:'ai-'+id,author:name,text:prompt,answer:'',status:'pending',
      createdAt:new Date().toISOString(),source:{material:item.material,materialId:item.materialId,page:item.page,quote:item.quote}};
  });
  const previousIds=new Set((state.aiJudges||[]).map(judge=>judge.id));
  state.questions=state.questions.filter(question=>!previousIds.has(question.authorId) || question.status!=='pending').concat(questions);
  state.aiJudges=panels.map(([id,name,clip])=>({id:'ai-'+id,name,clip}));
  if(!state.questions.some(question=>question.id===state.pinnedQuestionId))state.pinnedQuestionId=questions[0].id;
  return questions;
}
