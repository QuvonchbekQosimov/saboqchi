export const personas = {
  malika:{name:'Malika',voice:'Kore',role:'Yangi tushunchani o‘z so‘zing bilan tekshirasan. Atama noaniq bo‘lsa, aynan qaysi so‘zni tushunmaganingni aytasan.'},
  nodira:{name:'Nodira',voice:'Aoede',role:'Qoidani tanish hayotiy misol bilan bog‘laysan. Misolni o‘zing topolmasang, qaysi vaziyatga qo‘llashni so‘raysan.'},
  sherbek:{name:'Sherbek',voice:'Puck',role:'Hisobni bir qadamdan davom ettirasan. Qiyin joyi bo‘lsa, qaysi ikki qadam orasida qolganingni aytasan.'},
  aziz:{name:'Aziz',voice:'Charon',role:'Qoidaning chegarasini konkret misol orqali tekshirasan. Avval asosiy holatni tushunganingni ayt, kerak bo‘lsa boshqa holatni so‘ra.'},
};

const aliases={
  malika:['malika','malike','malica','maleka','малика'],
  nodira:['nodira','nadira','nodire','nadzira','нодира','надира'],
  sherbek:['sherbek','serbek','sherbekh','sherbekjon','шербек'],
  aziz:['aziz','azis','azizjon','азиз'],
};
export const normalize=text=>text.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/[‘’ʻʼ`]/g,"'");

function addressed(phrase) {
  const result=[];
  const spoken=phrase.replace(/[«“][^»”]*[»”]|"[^"]*"/gu,match=>' '.repeat(match.length));
  for(const match of spoken.matchAll(/\p{L}+/gu)){
    const id=Object.keys(aliases).find(key=>aliases[key].includes(match[0]));
    if(!id)continue;
    const before=spoken.slice(0,match.index).trim();
    const after=spoken.slice(match.index+match[0].length).trim();
    if(/^(emas|aytgan|yozgan|haqida|misoli|kelgan|deganda|bo'lsa kerak|degan)\b/.test(after))continue;
    if(/\b(aytdi|yozdi|dedi|degandi|gapirdi|tushunmadi|chiqdi|qo'shildi|yo'q edi)\b/.test(after) && !/[,?!:]$/.test(before) && !/^,/.test(after))continue;
    if(/\b(misolimizdagi|masaladagi|qahramonimiz|tasavvur qiling)\s*$/.test(before))continue;
    if(!before || /[,!?:]$/.test(before) || !after || /^[?!.,]/.test(after) ||
      /\b(sen|javob ber|nima deysan|aytib ber|tushuntir|ayting|navbat bilan|boshlang|boshlagin|boshlayver)\b/.test(after))result.push(id);
  }
  return [...new Set(result)];
}

export function routeTeacherTurn(text, available, preferred, lastSpeaker) {
  const phrase=normalize(text.trim());
  if(!phrase)return {kind:'listen'};
  // Imperatives outside quotations control the floor before vocative routing.
  const control=phrase.replace(/[«“][^»”]*[»”]|"[^"]*"/gu,' ');
  const named=addressed(phrase);
  const ids=named.filter(id=>available.includes(id));
  if(/\b(?:yetarli|bas|to'xta(?:ng|b tur(?:ing)?)?|gapirma(?:ng)?|bir (?:oz|daqiqa) kut(?:ing)?|hozircha tingla(?:ng)?)\b/.test(control) &&
    (/^(?:yetarli|bas|to'xta|gapirma|bir (?:oz|daqiqa)|hozircha tingla)/.test(control) || ids.length || !control.includes('?')))return {kind:'stop'};
  if(/^bir daqiqa[.!?\s]*$/.test(control))return {kind:'stop'};
  if(/savol(?:lar)?(?:ni)?\s+(?:dars(?:ning)?\s+)?oxir|(?:hozircha|hozir)\s+savol\s+berma(?:ng)?/.test(control))return {kind:'defer'};
  if(/qo'l(?:ingni|ingizni|larni)?\s+tushir(?:ing)?\b/.test(control))return {kind:'clear-hand',ids};
  if(/(?:bu ritorik savol|javob berma(?:ng)?\b|(?:o'zim|men) (?:aytaman|tushuntiraman|tushuntirib olay)|(?:avval|oldin) o'ylab tur)/.test(control))return {kind:'hold'};
  if(named.length && !ids.length)return {kind:'hold'};
  const first=available.includes(preferred)?preferred:available[0];
  if(!first)return {kind:'listen'};
  if(/\b(?:savollar bormi|savollaringiz bormi|savolingiz bormi|qanday savolingiz bor|kimning savoli bor|savol berish mumkin)\b/.test(phrase)){
    return ids.length?{kind:'grant',ids}:{kind:'questions'};
  }
  if(/\b(?:savolingni (?:ber|ayt)|savolingizni (?:bering|ayting)|savol(?:ing|ingiz) nima)\b/.test(phrase)){
    return ids.length?{kind:'grant',ids}:{kind:'questions'};
  }
  if(ids.length===1 && /^(?:ha[,.]?\s+|marhamat[,.]?\s+)?\p{L}+(?:\s*,?\s+marhamat)?[.?!\s]*$/u.test(phrase)){
    return {kind:'grant',ids};
  }
  if(/\bkim(?:lar)?\b.*\b(javob beradi|aytadi|misol keltiradi|tayyor)\b/.test(phrase) || /qo'l\s+ko'tar(?:ing|sin)\b/.test(phrase)){
    return {kind:'hand',ids:[ids[0]||first],explicit:ids.length>0};
  }
  if(ids.length)return {kind:'reply',ids:/navbat bilan|ikkalangiz|har biringiz/.test(phrase)?ids:ids.slice(-1)};
  if(/^(?:endi\s+)?(davom et|qisqaroq ayt|yana ayt|boshqa misol ber|fikringni tugat|nega bunday deding)\b/.test(phrase)){
    return {kind:'reply',ids:[available.includes(lastSpeaker)?lastSpeaker:first]};
  }
  if(/^(salom|assalomu? alaykum)\b/.test(phrase) ||
     /\b(tayyormisiz|eshtyapsizmi|eshityapsizmi|tushunarlimi|boshlaymizmi)\b/.test(phrase) ||
     /^(birortangiz|biringiz|talabalar[,!])/.test(phrase) && /(?:\?|\bayt|\bjavob)/.test(phrase) ||
     /\b(?:aytinglar|yechinglar|tushuntiringlar|misol keltiringlar)\b/.test(phrase) ||
     /\b(nima|qanday|necha|nimaga|qayerda|qachon|qaysi|qancha|nega)\b[^.!]*\?\s*$/.test(phrase) ||
     /\b(?:qanday|nima)\b[^.!]*\b(?:tushundingiz|o'ylaysiz|deysiz)\b[.?!\s]*$/.test(phrase)){
    return {kind:'reply',ids:[first]};
  }
  if(/\b(?:kimdir|qaysi biringiz|eshitishimiz mumkinmi|so'z sizlarda|sizlardan|fikringiz)\b/.test(phrase))return {kind:'unclear'};
  return {kind:'listen'};
}
