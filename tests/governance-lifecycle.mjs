import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import ts from 'typescript';
const require=createRequire(import.meta.url);
require.extensions['.ts']=(module,filename)=>module._compile(ts.transpileModule(readFileSync(filename,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,filename);
const api=require('../lib/community/governance-lifecycle.ts');

const now=Date.parse('2026-12-11T03:00:00Z');
const proposal=(overrides={})=>({id:'p1',kind:'invite',candidate:{id:'actor_c',name:'Sizchode'},subjectId:null,proposer:{id:'actor_a',name:'@JustinXre2020'},memberIds:[],membershipVersion:1,approvalRule:'administrator',approverIds:['actor_a'],policyVersion:'2.0',required:1,votes:[{actorId:'actor_a',eventId:'e1'}],status:'awaiting_acceptance',createdAt:'2026-12-11T02:43:05.010Z',expiresAt:'2026-12-18T02:43:05.010Z',reason:'Help maintain.',createdEventId:'e1',acceptedEventId:null,...overrides});
const body=(overrides={})=>({action:'maintainer.invited',eventId:'e1',references:[],change:{field:'proposal',before:null,after:proposal()},...overrides});
const states=steps=>steps.map(step=>`${step.key}:${step.state}`);

test('an open invitation waits for the candidate with the remaining time',()=>{
 const steps=api.proposalLifecycle(proposal(),now);
 assert.deepEqual(states(steps),['created:done','acceptance:current','effect:upcoming']);
 assert.equal(steps[0].title,'Invited by @JustinXre2020');
 assert.equal(steps[1].title,'Waiting for Sizchode to accept');
 assert.equal(steps[1].detail,'Expires Dec 18, 2026 · 7 days left');
});

test('a lapsed invitation stops even before the stored status is updated',()=>{
 const steps=api.proposalLifecycle(proposal(),Date.parse('2026-12-19T00:00:00Z'));
 assert.deepEqual(states(steps),['created:done','acceptance:stopped','effect:stopped']);
 assert.equal(steps[1].detail,'Expired on Dec 18, 2026');
});

test('a member addition under head approval waits for approval before acceptance',()=>{
 const steps=api.proposalLifecycle(proposal({kind:'add',approvalRule:'head',votes:[],status:'voting'}),now);
 assert.deepEqual(states(steps),['created:done','approval:current','acceptance:upcoming','effect:upcoming']);
 assert.equal(steps[1].title,'Waiting for head maintainer approval');
 assert.match(steps[1].detail,/^0 of 1 approvals/);
});

test('an accepted handoff shows every step complete',()=>{
 const steps=api.proposalLifecycle(proposal({kind:'transfer',approvalRule:'majority',status:'effective',acceptedEventId:'e9'}),now);
 assert.deepEqual(states(steps),['created:done','approval:done','acceptance:done','effect:done']);
 assert.equal(steps[3].title,'Takes over the maintainer role');
});

test('a superseded removal has no acceptance step and makes no change',()=>{
 const steps=api.proposalLifecycle(proposal({kind:'remove',candidate:null,subjectId:'actor_m',approvalRule:'majority',required:2,status:'superseded'}),now);
 assert.deepEqual(states(steps),['created:done','approval:stopped','effect:stopped']);
 assert.match(steps[1].detail,/Superseded by a later team change/);
 assert.equal(steps[2].detail,'No change was made');
});

test('the current public state wins and a recorded copy is marked as such',()=>{
 const state={members:[],proposals:[proposal({status:'effective',acceptedEventId:'e9'})]};
 assert.deepEqual(api.eventProposals(body(),state).map(item=>[item.proposal.status,item.source]),[['effective','current']]);
 assert.deepEqual(api.eventProposals(body(),null).map(item=>[item.proposal.status,item.source]),[['awaiting_acceptance','recorded']]);
});

test('approval and acceptance events resolve their proposal through the proposal reference',()=>{
 const state={members:[],proposals:[proposal()]};
 const vote=body({action:'maintainer.accepted',eventId:'e5',references:[{id:'e1',kind:'proposal'}],change:{field:'members',before:[],after:[]}});
 assert.deepEqual(api.eventProposals(vote,state).map(item=>item.proposal.id),['p1']);
 assert.deepEqual(api.eventProposals(vote,null),[]);
 assert.deepEqual(api.eventProposals(body({action:'policy.changed',change:{field:'membershipPolicy',before:{},after:{}}}),state),[]);
});

test('an expiry event keeps every proposal it closed',()=>{
 const a=proposal({id:'pa',createdEventId:'ea',status:'expired'}),b=proposal({id:'pb',createdEventId:'eb',kind:'add',candidate:{id:'actor_x',name:'Robin'},status:'expired'});
 const expiry=body({action:'proposal.expired',eventId:'e7',references:[{id:'ea',kind:'proposal'},{id:'eb',kind:'proposal'}],change:{field:'proposals',before:[],after:[a,b]}});
 const items=api.eventProposals(expiry,null);
 assert.deepEqual(items.map(item=>item.proposal.id),['pa','pb']);
 const names=api.actorNames(null,[]);
 assert.equal(api.eventHeadline(expiry,items.map(item=>item.proposal),names,'Proposals expired'),'2 proposals expired');
 assert.equal(api.eventHeadline(expiry,[a],names,'Proposals expired'),'Invitation for Sizchode expired');
});

test('names of removed maintainers come from published events when they are no longer members',()=>{
 const grant={body:{change:{field:'members',before:[],after:[{actorId:'actor_m',name:'Former maintainer'}]}}};
 const names=api.actorNames({members:[],proposals:[]},[grant]);
 assert.equal(names('actor_m'),'Former maintainer');
 assert.equal(names('actor_unknown'),null);
 assert.equal(api.actorNames({members:[{actorId:'actor_m',name:'Current name'}],proposals:[]},[grant])('actor_m'),'Current name');
 const removal=proposal({kind:'remove',candidate:null,subjectId:'actor_m'});
 assert.equal(api.eventHeadline(body({action:'proposal.created'}),[removal],names,'x'),'Proposal to remove Former maintainer');
 assert.equal(api.eventHeadline(body({action:'proposal.created'}),[removal],api.actorNames(null,[]),'x'),'Proposal to remove a maintainer');
});

test('departures and revocations name the member who left',()=>{
 const change={field:'members',before:[{actorId:'a',name:'Alex'},{actorId:'b',name:'Sam'}],after:[{actorId:'a',name:'Alex'}]};
 const names=api.actorNames(null,[]);
 assert.equal(api.eventHeadline(body({action:'maintainer.left',change}),[],names,'Maintainer left'),'Sam left the maintenance team');
 assert.equal(api.eventHeadline(body({action:'maintainer.revoked',change}),[],names,'Maintainer revoked'),'Access revoked for Sam');
});

test('headlines name the candidate and fall back to the action label',()=>{
 const names=api.actorNames(null,[]);
 assert.equal(api.eventHeadline(body(),[proposal()],names,'Maintainer invited'),'Invitation for Sizchode');
 assert.equal(api.eventHeadline(body({action:'proposal.created'}),[proposal({kind:'add'})],names,'x'),'Proposal to add Sizchode');
 assert.equal(api.eventHeadline(body({action:'proposal.voted'}),[proposal()],names,'Proposal approval'),'Proposal approval');
});

test('times render in UTC and identifiers shorten without losing their ends',()=>{
 assert.deepEqual(api.formatGovernanceTime('2026-12-11T02:43:05.010Z'),{date:'Dec 11, 2026',time:'02:43 UTC',label:'Dec 11, 2026 · 02:43 UTC'});
 assert.equal(api.shortId('d63c1675-afe2-4f61-baae-a09d7a7131d3'),'d63c1675…131d3');
 assert.equal(api.shortId('short'),'short');
});

test('list status and expiry text follow the same expiry rule as the lifecycle',()=>{
 const now=Date.parse('2026-12-11T02:43:00Z');
 assert.deepEqual(api.proposalStatus(proposal(),now),{label:'Awaiting acceptance',tone:'pending'});
 assert.deepEqual(api.proposalStatus(proposal({status:'voting',approvalRule:'head'}),now),{label:'Awaiting head approval',tone:'pending'});
 assert.deepEqual(api.proposalStatus(proposal(),Date.parse('2026-12-19T00:00:00Z')),{label:'Expired',tone:'stopped'});
 assert.deepEqual(api.proposalStatus(proposal({status:'effective'}),now),{label:'Completed',tone:'done'});
 assert.equal(api.expiryText('2026-12-18T02:43:00Z',now),'Expires Dec 18, 2026 · 7 days left');
 assert.equal(api.expiryText('2026-12-11T12:00:00Z',now),'Expires Dec 11, 2026 · 1 day left');
 assert.equal(api.expiryText('2026-12-01T00:00:00Z',now),'Expired on Dec 1, 2026');
});
