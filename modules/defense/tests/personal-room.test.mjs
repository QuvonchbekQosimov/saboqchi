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
  assert.equal(publicState(state,candidate,'https://localhost').judgeInviteToken,state.judgeInvitation);
  assert.equal(publicState(state,judge,'https://localhost').judgeInviteToken,undefined);
  for(const m of publicState(state,judge,'https://localhost').members)assert.equal(m.inviteToken,undefined);
});

test('Separate human judges join once per device and both AI judges remain',()=>{
  const state=fresh({phase:'presentation',title:'Fotosintez'});
  preparePersonalRoom(state);
  const key='00000000-0000-4000-8000-000000000001';
  const chair=joinJudge(state,state.judgeInvitation,key,'Dilnoza');
  assert.equal(chair.role,'chair');
  assert.equal(joinJudge(state,state.judgeInvitation,key,'Dilnoza').id,chair.id);
  const second=joinJudge(state,state.judgeInvitation,key.replace(/1$/,'2'),'Akmal');
  assert.equal(second.role,'council');
  assert.equal(state.aiJudges.length,2);
  assert.equal(state.questions.length,2);
  apply(state,{action:'setPhase',phase:'voting'},{role:'chair',memberId:chair.id});
  assert.deepEqual(state.voters,[chair.id,second.id]);
  assert.throws(()=>joinJudge(state,state.judgeInvitation,key.replace(/1$/,'3'),'Salim'),e=>e.status===409);
  assert.equal(preparePersonalRoom(state),false);
});
