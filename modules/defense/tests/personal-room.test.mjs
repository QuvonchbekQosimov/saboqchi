import test from 'node:test';
import assert from 'node:assert/strict';
import {apply, fresh, publicState, joinJudge, preparePersonalRoom} from '../model.mjs';

test('Personal defense separates the author of the answer from the judge', () => {
  const state=fresh();
  const operator={role:'operator'};
  apply(state,{action:'setup',title:'Sinov',candidate:'Ali',institution:''},operator);
  for(const [role,name] of [['candidate','Ali'],['chair','Lola']])
    apply(state,{action:'addMember',role,name},operator);
  apply(state,{action:'setPhase',phase:'presentation'},operator);
  preparePersonalRoom(state);
  const [candidate,judge]=state.members.map(m=>({role:m.role,memberId:m.id,name:m.name,personal:true}));
  apply(state,{action:'ask',text:'Natijani izohlang.'},judge);
  const id=state.questions.at(-1).id;
  assert.throws(()=>apply(state,{action:'answer',id,answer:'Soxta javob'},judge),e=>e.status===403);
  apply(state,{action:'answer',id,answer:'Himoyachi javobi'},candidate);
  assert.equal(state.questions.at(-1).answer,'Himoyachi javobi');
  assert.deepEqual(publicState(state,candidate,'https://localhost').judgeInvites,[]);
  assert.equal(publicState(state,judge,'https://localhost').judgeInvites,undefined);
  for(const m of publicState(state,judge,'https://localhost').members)assert.equal(m.inviteToken,undefined);
});


test('Personal role assignment survives reverse join order and supports revocation',()=>{
  const state=fresh({phase:'presentation',title:'Fotosintez'});
  preparePersonalRoom(state);
  const candidate={role:'candidate',personal:true};
  for(const [role,label] of [['chair','Rais'],['council','A’zo'],['council','Bekor qilinadi']])
    apply(state,{action:'judge-invite',role,label},candidate);
  const [chairSlot,memberSlot,revoked]=state.judgeInvites;
  const key=crypto.randomUUID();
  const member=joinJudge(state,memberSlot.token,key,'Akmal');
  const chair=joinJudge(state,chairSlot.token,crypto.randomUUID(),'Dilnoza');
  assert.equal(chair.role,'chair');
  assert.equal(member.role,'council');
  assert.equal(joinJudge(state,memberSlot.token,key,'Akmal').id,member.id);
  assert.throws(()=>joinJudge(state,memberSlot.token,crypto.randomUUID(),'Boshqa'),e=>e.status===403);
  apply(state,{action:'revoke-invite',token:revoked.token},candidate);
  assert.throws(()=>joinJudge(state,revoked.token,crypto.randomUUID(),'Salim'),e=>e.status===403);
  assert.equal(state.aiJudges.length,2);
  assert.equal(state.questions.length,2);
});

test('Pause preserves a ballot and quorum counts the entire roster',()=>{
  const state=fresh({phase:'presentation',title:'Sinov'});
  for(const [role,name] of [['chair','Rais'],['council','Birinchi'],['council','Ikkinchi']])
    apply(state,{action:'addMember',role,name},{role:'operator'});
  const [chair,member]=state.members.map(person=>({...person,memberId:person.id}));
  apply(state,{action:'setPhase',phase:'voting'},chair);
  apply(state,{action:'vote',choice:'yes'},chair);
  apply(state,{action:'pause-vote'},chair);
  assert.throws(()=>apply(state,{action:'vote',choice:'yes'},member),e=>e.status===409);
  assert.equal(state.votes[chair.id].choice,'yes');
  apply(state,{action:'resume-vote'},chair);
  assert.throws(()=>apply(state,{action:'finalize',allowQuorum:true},chair),e=>e.status===409);
  apply(state,{action:'vote',choice:'yes'},member);
  assert.throws(()=>apply(state,{action:'finalize'},chair),e=>e.status===409);
  apply(state,{action:'finalize',allowQuorum:true},chair);
  assert.equal(state.result.passed,true);
  assert.equal(state.result.absent,1);
});

test('council anchors roles to extracted PDF pages and detects faulty or scanned documents', async ()=>{
  const {default:PDFDocument}=await import('pdfkit');
  const {materialEvidence,prepareCouncil}=await import('../evidence.mjs');
  async function pdf(withText){
    const document=new PDFDocument();
    const parts=[];
    const finished=new Promise((resolve,reject)=>{
      document.on('data',part=>parts.push(part));document.on('end',()=>resolve(Buffer.concat(parts)));document.on('error',reject);
    });
    if(withText){
      document.text('Tadqiqot maqsadi ikki guruhning natijasini taqqoslashdan iborat.');
      document.addPage().text('Tadqiqot natijalari ikki guruhning oxirgi ballarini solishtirish orqali tekshirildi.');
    }
    document.end();
    return finished;
  }
  const evidence=await materialEvidence(await pdf(true),'application/pdf',false);
  assert.deepEqual(evidence.pages.map(item=>item.page),[1,2]);
  const state={documents:[{id:'paper',title:'Dissertatsiya',evidence}],slides:[],questions:[]};
  const questions=prepareCouncil(state);
  assert.equal(questions.length,6);
  assert.equal(questions[0].source.page,1);
  assert.equal(questions[2].source.page,2);
  const scanned=await pdf(false);
  await assert.rejects(materialEvidence(scanned,'application/pdf',false),{status:422});
  assert.deepEqual((await materialEvidence(scanned,'application/pdf',true)).pages,[]);
  await assert.rejects(materialEvidence(Buffer.from('%PDF-corrupt'),'application/pdf',false),{status:422});
});
