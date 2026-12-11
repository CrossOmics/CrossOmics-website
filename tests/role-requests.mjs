import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import ts from 'typescript';
import {JSDOM} from 'jsdom';
const dom=new JSDOM('<!doctype html><div id="root"></div>',{url:'https://test.example'});
Object.assign(globalThis,{window:dom.window,self:dom.window,document:dom.window.document,FormData:dom.window.FormData,IS_REACT_ACT_ENVIRONMENT:true});
const require=createRequire(import.meta.url),Module=require('node:module'),resolve=Module._resolveFilename,originalFetch=globalThis.fetch;
require.extensions['.tsx']=require.extensions['.ts']=(module,file)=>module._compile(ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,file);
require.extensions['.css']=module=>module.exports={__esModule:true,default:new Proxy({},{get:(_,key)=>String(key)})};
Module._resolveFilename=function(request,...args){return resolve.call(this,request.startsWith('@/')?fileURLToPath(new URL('../'+request.slice(2),import.meta.url)):request,...args);};
const {createElement,act}=require('react'),{createRoot}=require('react-dom/client'),{AppRouterContext}=require('next/dist/shared/lib/app-router-context.shared-runtime.js');
const root=createRoot(document.getElementById('root')),navigations=[];let refreshes=0,instance=0;
const router={push:path=>navigations.push(path),refresh:()=>refreshes++,prefetch:()=>{}};
async function render(Component,props){await act(()=>root.render(createElement(AppRouterContext.Provider,{value:router},createElement(Component,{key:++instance,...props}))));}
async function submit(){await act(async()=>{document.querySelector('form').dispatchEvent(new window.Event('submit',{bubbles:true,cancelable:true}));});}
async function choose(value){await act(()=>{const select=document.querySelector('[name="role"]');select.value=value;select.dispatchEvent(new window.Event('change',{bubbles:true}));});}
const RequestForm=require('../app/community/account/role-requests/RequestForm.tsx').default;
const props={tools:[{id:'cp_star',name:'STAR'}],initialRole:'tool_maintainer',initialToolId:'cp_star',github:true,name:'Researcher'};
after(async()=>{await act(()=>root.unmount());globalThis.fetch=originalFetch;Module._resolveFilename=resolve;dom.window.close();});

test('failed role submissions keep the reason and reuse the request key for an exact retry',async()=>{
 await render(RequestForm,props);const reason='I would like to help maintain and review STAR updates.';document.querySelector('textarea').value=reason;
 const requests=[];globalThis.fetch=async(url,init)=>{requests.push({url,body:JSON.parse(init.body)});return {ok:requests.length>1,json:async()=>requests.length===1?{message:'Temporary service error'}:{request:{id:'00000000-0000-4000-8000-000000000030'}}};};
 await submit();assert.match(document.querySelector('[role="alert"]').textContent,/Temporary service error/);assert.equal(document.querySelector('textarea').value,reason);
 await submit();assert.equal(requests.length,2);assert.equal(requests[0].body.requestId,requests[1].body.requestId);assert.equal(requests[1].body.toolId,'cp_star');assert.equal(requests[1].body.reason,reason);
 assert.deepEqual(Object.keys(requests[1].body).sort(),['reason','requestId','role','toolId']);assert.equal(navigations.at(-1),'/community/account/role-requests/00000000-0000-4000-8000-000000000030');
});

test('administrator requests omit target tools and unsupported provider accounts cannot submit them',async()=>{
 await render(RequestForm,{...props,github:false});await choose('platform_admin');assert.equal(document.querySelector('button').disabled,true);assert.equal(document.querySelector('[name="toolId"]'),null);assert.match(document.body.textContent,/require a GitHub account/);
 await render(RequestForm,{...props,initialRole:'platform_admin'});document.querySelector('textarea').value='I can help administer the platform and review submissions.';
 let body;globalThis.fetch=async(_,init)=>{body=JSON.parse(init.body);return {ok:true,json:async()=>({request:{id:'00000000-0000-4000-8000-000000000031'}})};};await submit();assert.equal(body.role,'platform_admin');assert.ok(!('toolId' in body));
});

test('review responses are separate from role grants and read acknowledgments refresh notifications',async()=>{
 const {ReviewRequest,ReadResponse}=require('../app/community/account/role-requests/RequestActions.tsx');
 await render(ReviewRequest,{id:'00000000-0000-4000-8000-000000000030'});assert.match(document.body.textContent,/does not grant role access/);
 document.querySelector('textarea').value='Please continue with the invitation workflow.';
 let sent;globalThis.fetch=async(url,init)=>{sent={url,body:JSON.parse(init.body)};return {ok:true,json:async()=>({request:{status:'reviewed'}})};};await submit();assert.match(sent.url,/\/review$/);assert.deepEqual(Object.keys(sent.body).sort(),['decision','reason']);assert.equal(sent.body.decision,'reviewed');
 await render(ReadResponse,{id:'00000000-0000-4000-8000-000000000030'});const previous=refreshes;await act(async()=>document.querySelector('button').click());assert.match(sent.url,/\/read$/);assert.deepEqual(sent.body,{});assert.equal(refreshes,previous+1);
});

test('only an eligible reviewed request supplies governance candidate details',()=>{
 const {maintainerRequestCandidate}=require('../lib/community/role-requests.ts');
 const detail={request:{id:'00000000-0000-4000-8000-000000000030',contributorId:'123459',applicantName:'Request applicant',role:'tool_maintainer',toolId:'cp_star',status:'reviewed',reason:'Private application reason'},viewerIsApplicant:false,hasRequestedRole:false,canReview:false};
 assert.deepEqual(maintainerRequestCandidate(detail,'cp_star'),{requestId:detail.request.id,id:'123459',name:'Request applicant'});
 for(const changed of [{viewerIsApplicant:true},{hasRequestedRole:true},{request:{...detail.request,status:'pending'}},{request:{...detail.request,status:'declined'}},{request:{...detail.request,role:'platform_admin'}},{request:{...detail.request,toolId:'cp_bwa'}}])assert.equal(maintainerRequestCandidate({...detail,...changed},'cp_star'),null);
 const long={...detail,request:{...detail.request,applicantName:'A'.repeat(99)+'𠮷'}};assert.equal(maintainerRequestCandidate(long,'cp_star').name,'A'.repeat(99));
});
