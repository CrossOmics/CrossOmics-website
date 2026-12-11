import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { cp, mkdtemp, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const gardenerTarget = process.env.GARDENER_TEST_TARGET ?? "https://gardener.example.test";
let service, web, workspace, base, output = "", catalogUnavailable = false, detailMetadata = false, reviewsUnavailable = false;
const reviewRequests = new Map();
const pipeline = {
  id: "cp_example", name: "Example tool", description: "Example analysis", domain: "genomics",
  kind: "tool", status: "active", modalities: [], algorithms: [], keywords: [], inputs: [], outputs: [],
  repositories: [], papers: [], metrics: null,
  versions: [{ id: "cv_example", type: "origin", label: "v1", parent: null,
    repo: "https://github.com/example/pipeline", commit: "a".repeat(40), released_at: null,
    improvement: null, evidence_url: "https://github.com/example/pipeline/blob/main/benchmark.md", withdrawn: false, authors: [{ name: "Original author" }], citation: "Upstream paper citation", maintainers: [{ name: "Maintainer" }] }]
};

const governanceEventFixture={hash:"c".repeat(64),signature:"public-signature",body:{schemaVersion:1,logId:"fixture-log",sequence:2,eventId:"00000000-0000-4000-8000-000000000001",toolId:"cp_managed",action:"recommendation.changed",actor:{id:"member-public",name:"Tool maintainer"},recordedAt:"2026-11-22T00:00:00Z",policyVersion:"v1",reason:"Fixed commit reviewed",previousEventHash:"b".repeat(64),beforeStateHash:"a".repeat(64),afterStateHash:"d".repeat(64),change:{field:"recommendations",before:[],after:[{repository:"https://github.com/example/pipeline",versionId:"cv_example",commit:"a".repeat(40),label:"v1"}]},references:[{kind:"authority",id:"00000000-0000-4000-8000-000000000010"}]}};
const eventIds={invite:"00000000-0000-4000-8000-000000000040",expired:"00000000-0000-4000-8000-000000000041",remove:"00000000-0000-4000-8000-000000000042",global:"00000000-0000-4000-8000-000000000043",grant:"00000000-0000-4000-8000-000000000044"};
const fixtureProposal=(overrides)=>({id:"00000000-0000-4000-8000-000000000050",kind:"invite",candidate:{id:"candidate-public",name:"Fixture candidate"},subjectId:null,proposer:{id:"admin-public",name:"@fixture-admin"},memberIds:[],membershipVersion:1,approvalRule:"administrator",approverIds:["admin-public"],policyVersion:"2.0",required:1,votes:[{actorId:"admin-public",eventId:eventIds.invite}],status:"awaiting_acceptance",createdAt:"2026-11-22T00:00:00Z",expiresAt:"2099-11-29T00:00:00Z",reason:"Join the team",createdEventId:eventIds.invite,acceptedEventId:null,...overrides});
const fixtureEvent=(eventId,overrides)=>({hash:"c".repeat(64),signature:"public-signature",body:{schemaVersion:1,logId:"fixture-log",sequence:7,eventId,toolId:"cp_events",action:"maintainer.invited",actor:{id:"admin-public",name:"@fixture-admin"},recordedAt:"2026-11-22T00:00:00Z",policyVersion:"2.0",reason:"Join the team",previousEventHash:"b".repeat(64),beforeStateHash:"a".repeat(64),afterStateHash:"d".repeat(64),change:{field:"proposal",before:null,after:fixtureProposal()},references:[],...overrides}});
const expiredA=fixtureProposal({id:"00000000-0000-4000-8000-000000000051",createdEventId:"00000000-0000-4000-8000-000000000061",candidate:{id:"c-a",name:"First expired candidate"},status:"expired"});
const expiredB=fixtureProposal({id:"00000000-0000-4000-8000-000000000052",createdEventId:"00000000-0000-4000-8000-000000000062",kind:"add",approvalRule:"head",candidate:{id:"c-b",name:"Second expired candidate"},votes:[],status:"expired"});
const removal=fixtureProposal({id:"00000000-0000-4000-8000-000000000053",kind:"remove",candidate:null,subjectId:"gone-public",approvalRule:"majority",required:2,votes:[],createdEventId:eventIds.remove,status:"superseded"});
const lifecycleEvents={
 [eventIds.invite]:{event:fixtureEvent(eventIds.invite),dependencies:[]},
 [eventIds.expired]:{event:fixtureEvent(eventIds.expired,{action:"proposal.expired",actor:{id:"system",name:"Community service"},reason:"The seven-day proposal acceptance period elapsed.",change:{field:"proposals",before:[],after:[expiredA,expiredB]},references:[{id:expiredA.createdEventId,kind:"proposal"},{id:expiredB.createdEventId,kind:"proposal"}]}),dependencies:[]},
 [eventIds.remove]:{event:fixtureEvent(eventIds.remove,{action:"proposal.created",reason:"Stepping back",change:{field:"proposal",before:null,after:removal},references:[{id:eventIds.grant,kind:"authority"}]}),dependencies:[fixtureEvent(eventIds.grant,{action:"maintainer.accepted",change:{field:"members",before:[],after:[{actorId:"gone-public",name:"Former maintainer"}]}})]},
 [eventIds.global]:{event:fixtureEvent(eventIds.global,{toolId:"global",action:"administrators.observed",actor:{id:"system",name:"Community service"},reason:"Observed administrators.",change:{field:"administrators",before:null,after:["admin-public"]}}),dependencies:[]}
};
const lifecycleState={toolId:"cp_events",version:9,membershipVersion:1,policyVersion:"2.0",headMaintainerId:null,members:[],recommendations:[],adminPick:null,lastEventHash:null,proposals:[fixtureProposal({status:"effective",acceptedEventId:"00000000-0000-4000-8000-000000000045"}),expiredA,expiredB,removal]};
const fixtureCheckpoint={body:{logId:"fixture-log",keyId:"fixture-key",treeSize:9,rootHash:"e".repeat(64),lastEventHash:"c".repeat(64),stateHash:"d".repeat(64),previousCheckpointHash:null,recordedAt:"2026-11-22T00:00:00Z"},signature:"public-signature"};
const managed = { ...pipeline, id: "cp_managed", name: "Managed tool", maintainers: [{ name: "Tool maintainer" }], recommendedVersionIds: ["cv_recommended"],
  versions: [...pipeline.versions, { ...pipeline.versions[0], id: "cv_recommended", type: "update", label: "Recommended update", parent: "cv_example", updateAuthors: [{ name: "NuSTAR Developer" }], upstreamCitation: "Upstream paper citation", citation: "NuSTAR software citation", maintainers: [{ name: "Version-only maintainer" }] }] };

async function listen(server) {
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  return `http://127.0.0.1:${server.address().port}`;
}

before(async () => {
  service = createServer((request, response) => {
    response.setHeader("content-type", "application/json");
    const mode = request.headers.cookie?.match(/community_session=([^;]+)/)?.[1] ?? "anonymous";
    if (request.url === "/api/community/v1/session") {
      if (mode === "session-error") { response.writeHead(503).end("{}"); return; }
      response.end(JSON.stringify({
        contributor: ["anonymous", "login-old", "login-none"].includes(mode) ? null : { id: ["google", "apple"].includes(mode) ? mode + ":" + "a".repeat(64) : "123456", login: "test-user" },
        ...(mode === "login-old" ? {} : { sessionDurationDays: 30 }),
        signInAvailable: mode !== "login-none", signInProviders: ["login-none","provider-disabled"].includes(mode) ? [] : ["github", "google", "apple"],
        ...(["legacy","profile-old"].includes(mode) ? {} : {signInProvider:["google","apple"].includes(mode)?mode:"github"}),
        registrySubmissionAvailable: true, registryV2Enabled: mode !== "legacy",
        registryV2Available: !["legacy", "unavailable"].includes(mode),
        governanceAvailable: mode === "governance", registryUpdateAuthorsAvailable: mode !== "old-authors", canManageRegistry: mode === "admin", desktopAuthAvailable: true, canPostBounties: false, canManageBounties: mode === "bounty-admin"
      }));
    } else if(request.url==="/api/community/v2/governance/events/00000000-0000-4000-8000-000000000001"){
      response.end(JSON.stringify({event:governanceEventFixture,dependencies:[],checkpoint:{body:{logId:"fixture-log",keyId:"fixture-key",treeSize:2,rootHash:"e".repeat(64),lastEventHash:governanceEventFixture.hash,stateHash:"d".repeat(64),previousCheckpointHash:null,recordedAt:"2026-11-22T00:00:00Z"},signature:"public-signature"},assurance:{signatureType:"service",independentWitnesses:false,blockchainAnchored:false}}));
    } else if(request.url?.startsWith("/api/community/v2/governance/events/")&&lifecycleEvents[request.url.split("/").pop()]){
      const fixture=lifecycleEvents[request.url.split("/").pop()];
      response.end(JSON.stringify({...fixture,checkpoint:fixtureCheckpoint,assurance:{signatureType:"service",independentWitnesses:false,blockchainAnchored:false}}));
    } else if(request.url?.startsWith("/api/community/v2/catalog/cp_events/governance")){
      if(mode==="unavailable"){response.writeHead(503).end("{}");return;}
      response.end(JSON.stringify({available:true,publishingAvailable:true,pendingReceipts:[],state:lifecycleState,events:[lifecycleEvents[eventIds.invite].event,lifecycleEvents[eventIds.expired].event],hasMore:false,cursor:null,capabilities:{canManage:false,isAdmin:false,actorId:null},assurance:{signatureType:"service",independentWitnesses:false,blockchainAnchored:false}}));
    } else if(request.url==="/api/community/v2/catalog/cp_managed/governance/reviews"){
      reviewRequests.set(mode,(reviewRequests.get(mode)||0)+1);
      if(!["governance","reviewer"].includes(mode)){response.writeHead(403).end("{}");return;}
      if(reviewsUnavailable){response.writeHead(503).end("{}");return;}
      const update={id:"00000000-0000-4000-8000-000000000020",type:"update",name:"Pending scoped update",label:"2.0",description:"Pending performance update",repository:"https://github.com/example/review-update",commit:"a".repeat(40),pipelineId:"cp_managed",status:"submitted",contributor:{id:"google:"+"f".repeat(64),login:"public-review-author"},createdAt:"2026-11-22T00:00:00Z",authors:[],maintainers:[]};
      response.end(JSON.stringify({submissions:[update,{...update,id:"00000000-0000-4000-8000-000000000021",name:"My pending update",contributor:{id:"123456",login:"test-user"}},{...update,id:"00000000-0000-4000-8000-000000000022",type:"original",name:"Original must stay out"},{...update,id:"00000000-0000-4000-8000-000000000023",pipelineId:"cp_other",name:"Other Tool draft must stay out"}]}));
    } else if (request.url?.startsWith("/api/community/v2/catalog/cp_managed/governance")) {
      if (mode === "unavailable") { response.writeHead(503).end("{}"); return; }
      if (!["anonymous","governance","candidate","pending","reviewer"].includes(mode)) {response.writeHead(404).end("{}");return;}
      const state={toolId:"cp_managed",version:3,membershipVersion:2,policyVersion:"v1",members:[{actorId:"member-public",name:"Tool maintainer",credit:{name:"Tool maintainer"},grantEventId:"00000000-0000-4000-8000-000000000001"}],recommendations:[],adminPick:null,lastEventHash:null,proposals:[{id:"00000000-0000-4000-8000-000000000002",kind:"invite",candidate:{id:"candidate-public",name:"Candidate maintainer"},subjectId:null,proposer:{id:"member-public",name:"Tool maintainer"},memberIds:["member-public"],membershipVersion:2,policyVersion:"v1",required:1,votes:[],status:"awaiting_acceptance",createdAt:"2026-11-22T00:00:00Z",expiresAt:"2099-11-29T00:00:00Z",reason:"Expand maintenance",createdEventId:"00000000-0000-4000-8000-000000000001",acceptedEventId:null}]};
      if(request.method==="POST") {let body="";request.on("data",chunk=>body+=chunk);request.on("end",()=>{const command=JSON.parse(body);response.end(JSON.stringify({state,event:null,reused:false,received:command}));});return;}
      response.end(JSON.stringify({available:true,publishingAvailable:mode!=="pending",pendingReceipts:mode==="pending"?[{status:"pending",body:{toolId:"cp_managed",reason:"Access restricted during outage"},signature:"signed-receipt",publicKey:{kty:"OKP",crv:"Ed25519",x:"public-only"}}]:[],state,events:[governanceEventFixture],hasMore:false,cursor:null,capabilities:{canManage:["governance","reviewer"].includes(mode),isAdmin:mode==="governance",actorId:mode==="candidate"?"candidate-public":["governance","reviewer"].includes(mode)?"member-public":null},assurance:{signatureType:"service",independentWitnesses:false,blockchainAnchored:false}}));
    } else if (request.url?.startsWith("/api/community/v2/contributors")) {
      const q=new URL(request.url,"http://fixture").searchParams.get("q")||"";
      const contributor={slug:"contributor_"+"a".repeat(64),name:q.startsWith("𠮷")?q:"Public Researcher",login:"researcher"};
      if(request.url.includes("/contributor_"+"b".repeat(64))){response.writeHead(404).end("{}");return;}
      if(request.url.includes("/contributor_")) {
        const empty=section=>({section,entries:[],page:1,hasMore:false,total:0,counts:{maintained:1,original:0,update:0}});
        response.end(JSON.stringify({contributor,sections:{maintained:{...empty("maintained"),entries:[{kind:"maintained",tool:managed}],total:1},original:empty("original"),update:empty("update")}}));
      } else response.end(JSON.stringify({items:[contributor],page:1,hasMore:false}));
    } else if (request.url?.startsWith("/api/community/v2/admin/tools")) {
      if(mode!=="admin"){response.writeHead(403).end("{}");return;}
      response.end(JSON.stringify({items:[managed],page:1,hasMore:false}));
    } else if (request.url?.startsWith("/api/community/v2/access-requests")) {
      if(mode==="role-old"){response.writeHead(404).end("{}");return;}
      if(mode==="role-error"){response.writeHead(503).end("{}");return;}
      const item={id:"00000000-0000-4000-8000-000000000030",role:"tool_maintainer",toolId:"cp_managed",toolName:"Managed Tool",applicantName:"Applicant Researcher",reason:"I can help maintain and review updates for this tool.",status:["role-response","governance","reviewer"].includes(mode)?"reviewed":"pending",createdAt:"2026-12-08T00:00:00Z",reviewerName:mode==="role-response"?"Tool maintainer":null,response:mode==="role-response"?"Please continue with the invitation workflow.":null,reviewedAt:mode==="role-response"?"2026-12-08T01:00:00Z":null,responseReadAt:null};
      const requestedId=new URL(request.url,"http://fixture").pathname.match(/\/([a-f0-9-]{36})$/)?.[1];
      if(requestedId){item.id=requestedId;if(requestedId.endsWith("31"))item.toolId="cp_other";if(requestedId.endsWith("32"))item.status="pending";if(requestedId.endsWith("33")){item.role="platform_admin";item.toolId=null;item.toolName=null;}if(requestedId.endsWith("34"))item.status="declined";}
      if(request.method==="POST"){let body="";request.on("data",chunk=>body+=chunk);request.on("end",()=>{const received=JSON.parse(body);response.writeHead(request.url.includes("/review")||request.url.includes("/read")?200:201).end(JSON.stringify({request:{...item,status:received.decision||"pending"},read:true,reused:false,received}));});return;}
      const path=new URL(request.url,"http://fixture").pathname;
      if(path.endsWith(item.id))response.end(JSON.stringify({request:{...item,contributorId:["role-reviewer","governance","reviewer"].includes(mode)?"123459":"123456"},canReview:mode==="role-reviewer",viewerIsApplicant:!["role-reviewer","governance","reviewer"].includes(mode),hasRequestedRole:false}));
      else response.end(JSON.stringify({items:[item],total:1,page:1,hasMore:false,canReviewRequests:mode==="role-reviewer"}));
    } else if (request.url?.startsWith("/api/community/v2/me/notifications")) {
      if(mode==="notifications-error"){response.writeHead(503).end("{}");return;}
      if(mode==="notifications-old"){response.writeHead(404).end("{}");return;}
      const page=Number(new URL(request.url,"http://fixture").searchParams.get("page")||1);
      if(["role-reviewer","role-response"].includes(mode)){response.end(JSON.stringify({items:[{id:"00000000-0000-4000-8000-000000000030",kind:mode==="role-reviewer"?"role_request":"role_response",role:"tool_maintainer",status:mode==="role-reviewer"?"pending":"reviewed",toolId:"cp_managed",toolName:"Managed Tool",senderName:"Applicant Researcher",reason:"I can help maintain this tool.",createdAt:"2026-12-08T00:00:00Z"}],total:1,page:1,hasMore:false}));return;}
      const pending=mode==="notifications";
      response.end(JSON.stringify({items:pending&&page===1?[{id:"00000000-0000-4000-8000-000000000002",kind:"invite",toolId:"cp_managed",toolName:"Managed Tool",senderName:"Tool administrator",reason:"Help us maintain this tool.",createdAt:"2026-12-01T00:00:00Z",expiresAt:"2099-12-08T00:00:00Z"}]:[],total:pending?21:0,page,hasMore:pending&&page===1}));
    } else if (request.url === "/api/community/v2/me/profile") {
      if(mode==="profile-old"){response.writeHead(404).end("{}");return;}
      const profile={displayName:mode === "new-member" ? null : "Jiapeng Zhang",contributor:{slug:"contributor_"+(mode === "new-member"?"b":"a").repeat(64),name:mode === "new-member" ? "New researcher" : "Jiapeng Zhang",login:"test-user"}};
      if(request.method==="PATCH") {let body="";request.on("data",chunk=>body+=chunk);request.on("end",()=>response.end(JSON.stringify({...profile,...JSON.parse(body)})));return;}
      response.end(JSON.stringify(profile));
    } else if (request.url?.startsWith("/api/community/v2/me/contributions")) {
      const params = new URL(request.url,"http://fixture").searchParams;
      const section = params.get("section") || "original";
      const submission = { ...pipeline, id: "00000000-0000-4000-8000-000000000003", name: "My submitted tool", type: section === "original" ? "original" : "update", label: "v1", repository: "https://github.com/example/tool", status: "published", contributor: { id: "123456", login: "test-user" }, createdAt: "2026-11-18T00:00:00Z", pipelineId: "cp_example", authors: [], maintainers: [] };
      const entries = mode === "new-member" || (mode === "submitter-only" && section === "maintained") ? [] : section === "maintained" ? [{kind:"maintained",tool:managed}] : [{kind:"submission",submission}];
      response.end(JSON.stringify({ section, entries, page: Number(params.get("page") || 1), hasMore: section !== "maintained", total: mode === "new-member" ? 0 : 21, counts:mode === "new-member" ? {original:0,update:0,maintained:0} : mode === "submitter-only" ? {original:1,update:1,maintained:0} : {original:21,update:2,maintained:1} }));
    } else if (request.url === "/api/community/v2/catalog/cp_managed/management") {
      if (!["admin","maintainer","governance"].includes(mode)) {response.writeHead(403).end("{}");return;}
      response.end(JSON.stringify({item:managed,canAssignMaintainers:mode === "admin",maintainers:[{name:"Tool maintainer",...(mode === "admin" ? {contributorId:"123456"} : {})}]}));
    } else if (request.url === "/api/community/v2/catalog/cp_invalid") {
      response.end(JSON.stringify({item:{...pipeline,id:"cp_invalid",versions:[
        {...pipeline.versions[0],id:"cv_self",type:"update",label:"Cyclic version",parent:"cv_self"},
        {...pipeline.versions[0],id:"cv_orphan",type:"update",label:"Orphan version",parent:"not-found"}
      ]}}));
    } else if (request.url === "/api/community/v2/catalog/cp_managed") {
      response.end(JSON.stringify({item:managed}));
    } else if (request.url?.startsWith("/api/community/v1/catalog")) {
      response.end(JSON.stringify({ items: [pipeline, { ...pipeline, id: "cp_unknown", name: "Untyped tool fixture", kind: undefined }, { ...pipeline, id: "cp_workflow", name: "Workflow fixture", kind: "workflow" }], generatedAt: "2026-11-13T00:00:00Z" }));
    } else if (request.url?.startsWith("/api/community/v1/contributions")) {
      response.end(JSON.stringify({ items: [{ id: "00000000-0000-4000-8000-000000000002", type: "algorithm_update", subjectKind: "tool", subjectName: "Example tool", catalogId: "cp_example", summary: "A legacy update", occurredOn: "2026-11-01", projectUrl: "https://github.com/example/tool", evidenceUrl: "https://github.com/example/tool/pull/1", projectScope: "external", channel: "web", contributor: { id: "123456", login: "test-user" }, impact: [] }], page: 1, hasMore: false }));
    } else if (request.url?.startsWith("/api/community/v1/bounties")) {
      response.end(JSON.stringify({ items: [], page: 1, hasMore: false }));
    } else if (request.url?.startsWith("/api/community/v2/registry/submissions")) {
      response.end(JSON.stringify({ submissions: ["credits", "legacy-credits"].includes(mode) ? [{ id: "00000000-0000-4000-8000-000000000004", type: "update", name: "Example tool", label: "NuSTAR-dev", repository: "https://github.com/example/nustar", pipelineId: "cp_example", parentVersionId: "cv_example", commit: "b".repeat(40), status: "submitted", createdAt: "2026-11-18T00:00:00Z", contributor: { id: "123456", login: "test-user" }, authors: [{ name: "Original author" }], updateAuthors: mode === "legacy-credits" ? undefined : [{ name: "NuSTAR Developer" }], maintainers: mode === "legacy-credits" ? [{ name: "Historic version maintainer" }] : [], upstreamCitation: "Upstream paper citation", citation: "NuSTAR software citation" }] : [] }));
    } else if (request.url === "/api/community/v2/catalog/cp_workflow") {
      response.end(JSON.stringify({ item: { ...pipeline, id: "cp_workflow", name: "Workflow fixture", kind: "workflow" } }));
    } else if (request.url?.match(/^\/api\/community\/v2\/catalog\/cp_example$/)) {
      response.end(JSON.stringify({ item: detailMetadata ? { ...pipeline, modalities: ["RNA-seq"], inputs: ["FASTQ"] } : pipeline }));
    } else if (request.url?.endsWith("/metadata")) {
      response.end(JSON.stringify({ updated: true }));
    } else if (request.url?.startsWith("/api/community/v2/catalog")) {
      if (new URL(request.url, "http://fixture").searchParams.get("q") === "transitional") {
        const requested = new URL(request.url, "http://fixture").searchParams.get("type");
        if (requested === "original") { response.writeHead(422).end(JSON.stringify({ message: "Old backend needs origin." })); return; }
        const items = [pipeline, ...["improved", "fix"].map(type => ({ ...pipeline, id: "cp_" + type, name: "Legacy " + type + " tool", versions: pipeline.versions.map(v => ({ ...v, type })) }))];
        response.end(JSON.stringify({ items: requested ? items.filter(item => item.versions.some(v => v.type === requested)) : items, generatedAt: "2026-11-13T00:00:00Z" })); return;
      }
      response.writeHead(catalogUnavailable ? 503 : 200).end(JSON.stringify({ items: [pipeline, { ...pipeline, id: "cp_workflow", name: "Workflow fixture", kind: "workflow" }], generatedAt: "2026-11-13T00:00:00Z" }));
    } else if (request.url?.startsWith("/api/community/auth/callback")) {
      response.setHeader("set-cookie", "community_session=fixture; Path=/; HttpOnly; Secure; SameSite=Lax");
      response.writeHead(307, { location: "https://www.cross-omics.com/community/mine" }).end();
    } else response.writeHead(404).end("{}");
  });
  const serviceUrl = await listen(service);
  // Run the real Next page without touching an existing dev server, build, or .env.
  workspace = await mkdtemp(join(tmpdir(), "community-submit-test-"));
  await cp(root, workspace, { recursive: true, filter: (source) =>
    !["node_modules", ".next", ".git", ".superpowers"].includes(basename(source)) && !basename(source).startsWith(".env") });
  await symlink(join(root, "node_modules"), join(workspace, "node_modules"), "dir");
  const reservation = createServer();
  base = await listen(reservation);
  await new Promise((resolve) => reservation.close(resolve));
  const env = { ...process.env, COMMUNITY_SERVICE_URL: serviceUrl, GARDENER_WEBSITE_URL: gardenerTarget, NEXT_TELEMETRY_DISABLED: "1" };
  web = spawn(process.execPath, [join(root, "node_modules/next/dist/bin/next"), "dev", "--hostname", "127.0.0.1", "--port", new URL(base).port], { cwd: workspace, env });
  web.stdout.on("data", (chunk) => { output += chunk; });
  web.stderr.on("data", (chunk) => { output += chunk; });
  const deadline = Date.now() + 60000;
  while (Date.now() < deadline) {
    if (web.exitCode !== null) throw new Error(output);
    if (output.includes("Ready in")) return;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error("Next did not become ready: " + output);
});

after(async () => {
  if (web && web.exitCode === null) {
    const closed = new Promise((resolve) => web.once("exit", resolve));
    web.kill("SIGTERM");
    await closed;
  }
  if (service) await new Promise((resolve) => service.close(resolve));
  if (workspace) await rm(workspace, { recursive: true, force: true });
});

async function page(mode, query = "") {
  const response = await fetch(base + "/community/registry/submit" + query, { headers: { cookie: "community_session=" + mode } });
  assert.equal(response.status, 200);
  return (await response.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "");
}

function entryTypes(html) {
  const select = html.match(/<label>Type<select[^>]*>(.*?)<\/select>/s)?.[1];
  assert.ok(select, "The submission form must explain the tool type");
  assert.deepEqual([...select.matchAll(/<option value="([^"]+)"[^>]*>([^<]+)<\/option>/g)].map((match) => [match[1], match[2]]),
    [["original", "Original"], ["update", "Update"]]);
}

test("legacy service shows two types with submission controls disabled", async () => {
  const html = await page("legacy");
  entryTypes(html);
  assert.match(html, /<fieldset disabled="">/);
  assert.match(html, /<button[^>]*disabled=""[^>]*>Submit registration<\/button>/);
  assert.doesNotMatch(html, /Authorize and open PR|Preview registration/);
});

test("ready service shows two entry types and keeps pipeline lineage", async () => {
  const html = await page("ready", "?pipelineId=cp_example");
  entryTypes(html);
  assert.match(html, /value="update" selected=""/);
  assert.match(html, /value="cp_example" selected=""/);
  assert.match(html, /value="cv_example" selected=""/);
  assert.doesNotMatch(html, /<legend>Maintainers<\/legend>/);
  assert.match(html, /Update author names/);
  const authorsInput = html.match(/<input[^>]*name="updateAuthorNames"[^>]*>/)?.[0];
  assert.ok(authorsInput);
  assert.match(authorsInput, /required=""/);
  assert.match(authorsInput, /value=""/);
  assert.doesNotMatch(html, /name="authorNames"/);
  assert.match(html, /aria-label="Upstream attribution"/);
  assert.match(html, /<button[^>]*type="submit">Submit registration<\/button>/);
});

test("original tool asks for actual authors and citation without requiring a change summary", async () => {
  const html = await page("ready");
  assert.match(html, /value="original" selected=""/);
  assert.match(html, /Author names/);
  assert.match(html, /Separate names with a semicolon/);
  assert.match(html, /Citation information \(optional\)/);
  assert.doesNotMatch(html, /name="changeSummary"/);
  assert.match(html, /no earlier version is needed/);
  assert.doesNotMatch(html, /<legend>Maintainers<\/legend>/);
  assert.match(html, /maintainers must be registered members/);
  assert.match(html, /<button[^>]*type="submit">Submit registration<\/button>/);
});

test("Update offers a new repository or a based-on repository PR with benchmark verification", async () => {
  const html = await page("ready", "?pipelineId=cp_example");
  assert.match(html, /name="updateSource"/);
  assert.match(html, /New repository/);
  assert.match(html, /PR to the based-on repository/);
  assert.match(html, /name="verificationKind"/);
  assert.match(html, /Benchmark \(Markdown file\)/);
  assert.match(html, /Verification URL/);
  assert.doesNotMatch(html, /Evidence URL/);
  const original = await page("ready");
  assert.doesNotMatch(original, /name="updateSource"/);
  const response = await fetch(base + "/community/catalog/cp_example");
  const detail = (await response.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "");
  assert.match(detail, /Verification/);
  assert.match(detail, /<dt>Evidence<\/dt>/);
  const history = await fetch(base + "/community/mine", { headers: { cookie: "community_session=legacy" } });
  const historyHtml = (await history.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "");
  assert.match(historyHtml, /Add or update impact verification/);
  assert.match(historyHtml, /Save impact verification/);
  assert.doesNotMatch(historyHtml, /impact evidence|Submitted evidence|Evidence URL/i);
});

test("unavailable service retains the two-type form with submission disabled", async () => {
  const html = await page("unavailable");
  entryTypes(html);
  assert.match(html, /<fieldset disabled="">/);
  assert.match(html, /<button[^>]*disabled=""[^>]*>Submit registration<\/button>/);
});

test("catalog failure disables the form instead of offering an empty substitute catalog", async () => {
  catalogUnavailable = true;
  try {
    const html = await page("ready");
    entryTypes(html);
    assert.match(html, /<button[^>]*disabled=""[^>]*>Submit registration<\/button>/);
  } finally { catalogUnavailable = false; }
});

test("Google and Apple can submit projects and read history without switching accounts", async () => {
  for (const provider of ["google", "apple"]) {
    const html = await page(provider, "?pipelineId=cp_example");
    entryTypes(html);
    assert.match(html, /value="cp_example" selected=""/);
    assert.match(html, /Submit registration/);
    assert.doesNotMatch(html, /provider=github|Sign in with GitHub/);
    const history = await fetch(base + "/community/registry/submissions", { headers: { cookie: "community_session=" + provider } });
    assert.equal(history.status, 200);
    assert.match(await history.text(), /No submissions yet/);
  }
});

test("anonymous registration uses the dedicated sign-in page and keeps the target tool", async () => {
  const response = await fetch(base + "/community/registry/submit?pipelineId=cp_example", { redirect: "manual" });
  assert.equal(response.status, 307);
  assert.equal(response.headers.get("location"), "/community/sign-in?returnTo=%2Fcommunity%2Fregistry%2Fsubmit%3FpipelineId%3Dcp_example");
});

async function loginPage(mode = "anonymous", query = "") {
  return fetch(base + "/community/sign-in" + query, { headers: { cookie: "community_session=" + mode }, redirect: "manual" });
}

test("dedicated login has three provider actions and duration without the Community toolbar", async () => {
  const response = await loginPage("anonymous", "?returnTo=%2Fcommunity%2Fregistry%2Fsubmit%3FpipelineId%3Dcp_example");
  assert.equal(response.status, 200);
  const html = (await response.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "");
  assert.ok(html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").includes("Sign in to Community"));
  assert.match(html, /30 days/);
  for (const provider of ["github", "google", "apple"]) {
    assert.match(html, new RegExp("provider=" + provider));
  }
  assert.match(html, /returnTo=%2Fcommunity%2Fregistry%2Fsubmit%3FpipelineId%3Dcp_example/);
  assert.doesNotMatch(html, /aria-label="Community"|Log a contribution|Choose a sign-in method/);
  const footer = html.match(/<footer\b[^>]*>[\s\S]*?<\/footer>/)?.[0];
  assert.ok(footer);
  assert.match(footer.replaceAll("<!-- -->", ""), /© \d{4} CrossOmics, Inc\./);
  assert.doesNotMatch(footer, /<a\b/);
});

test("login handles old backend duration, unavailable providers and expired attempts", async () => {
  assert.match(await (await loginPage("login-old")).text(), /7 days/);
  assert.match(await (await loginPage("login-none")).text(), /Sign-in is unavailable/);
  assert.match(await (await loginPage("anonymous", "?login=expired")).text(), /expired/);
  assert.doesNotMatch(await (await loginPage("session-error")).text(), /provider=github|provider=google|provider=apple/);
});

test("already signed in users return safely without repeating OAuth", async () => {
  const good = await loginPage("google", "?returnTo=%2Fcommunity%2Fregistry%2Fsubmit%3FpipelineId%3Dcp_example");
  assert.equal(good.status, 307);
  assert.equal(good.headers.get("location"), "/community/registry/submit?pipelineId=cp_example");
  const bad = await loginPage("apple", "?returnTo=https%3A%2F%2Fevil.example");
  assert.equal(bad.headers.get("location"), "/community/account");
  const direct = await loginPage("google");
  assert.equal(direct.status, 307);
  assert.equal(direct.headers.get("location"), "/community/account");
  const home = await fetch(base + "/community/sign-in", { headers: { cookie: "community_session=google" } });
  assert.equal(new URL(home.url).pathname, "/community/account");
  const anonymous = await loginPage();
  const html = (await anonymous.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "");
  assert.equal((html.match(/returnTo=%2Fcommunity%2Faccount&amp;provider=/g) ?? []).length, 3);
});

test("session failure does not expose a submission form", async () => {
  assert.doesNotMatch(await page("session-error"), /<form/);
});

test("completed legacy PR callbacks still show the actual PR", async () => {
  const html = await page("legacy", "?pr=42");
  assert.match(html, /href="https:\/\/github.com\/CrossOmics\/pipeline-registry\/pull\/42"/);
  const forms=[...html.matchAll(/<form\b[^>]*>/g)].map(match=>match[0]);
  assert.ok(forms.every(form=>form.includes('action="/api/community/auth/logout"')));
});

test("failed legacy authorization callbacks explain the outcome without restoring the old form", async () => {
  const html = await page("legacy", "?result=denied");
  assert.match(html, /GitHub did not grant public repository access/);
  assert.doesNotMatch(html, /Authorize and open PR|Preview registration/);
});

test("Community root is the registry and keeps query filters", async () => {
  const response = await fetch(base + "/?q=example&type=fix");
  assert.equal(response.status, 200);
  const html = (await response.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "");
  assert.match(html, /Collaborative research software development/);
  assert.match(html, /Example tool/);
  assert.match(html, /action="\/#registry"/);
  assert.match(html, /name="q"[^>]*value="example"/);
  assert.doesNotMatch(html, /<select name="type"/);
  assert.match(html, /href="\/community\/sign-in\?returnTo=%2Fcommunity%2Faccount"/);
  assert.doesNotMatch(html, /href="\/tutorial|An Operating System/);
  const header = html.match(/<header\b[^>]*>[\s\S]*?<\/header>/)?.[0];
  const footer = html.match(/<footer\b[^>]*>[\s\S]*?<\/footer>/)?.[0];
  assert.ok(header);
  assert.doesNotMatch(header, /Gardener/);
  assert.ok(footer);
  assert.match(footer.replaceAll("<!-- -->", ""), /© \d{4} CrossOmics, Inc\./);
  assert.doesNotMatch(footer, /<a\b/);
});

test("old Community index redirects to root preserving repeated query parameters", async () => {
  const response = await fetch(base + "/community?q=example&type=fix&tag=a&tag=b", { redirect: "manual" });
  assert.equal(response.status, 307);
  assert.equal(response.headers.get("location"), "/?q=example&type=fix&tag=a&tag=b");
});

test("migrated product routes redirect to Gardener or clearly report missing configuration", async () => {
  for (const path of ["/about", "/tutorial", "/tutorial/setup/sphere-node", "/future", "/value"]) {
    const response = await fetch(base + path + "?tag=a&tag=b", { redirect: "manual" });
    if (gardenerTarget) {
      assert.equal(response.status, 307, path);
      assert.equal(response.headers.get("location"), gardenerTarget + path + "?tag=a&tag=b", path);
    } else {
      assert.equal(response.status, 200, path);
      assert.match(await response.text(), /Gardener website is temporarily unavailable/);
      assert.equal(response.headers.get("location"), null);
    }
  }
});

test("unmigrated paths and unknown API routes do not redirect", async () => {
  for (const path of ["/not-migrated", "/tutorial/not-a-page", "/api/community/not-a-route"]) {
    const response = await fetch(base + path, { redirect: "manual" });
    assert.equal(response.status, 404, path);
    assert.equal(response.headers.get("location"), null);
  }
});

test("Community proxy still forwards identity and OAuth response headers and limits bodies", async () => {
  const session = await fetch(base + "/api/community/v1/session", { headers: { cookie: "community_session=ready" } });
  assert.equal(session.status, 200);
  assert.equal((await session.json()).contributor.id, "123456");
  const callback = await fetch(base + "/api/community/auth/callback?state=fixture", { redirect: "manual" });
  assert.equal(callback.status, 307);
  assert.equal(callback.headers.get("location"), "https://www.cross-omics.com/community/mine");
  assert.match(callback.headers.getSetCookie()[0], /community_session=fixture.*HttpOnly.*Secure/);
  const oversized = await fetch(base + "/api/community/v2/registry/submissions", {
    method: "POST", headers: { "content-type": "application/json", origin: base }, body: JSON.stringify({data:"a".repeat(17000)})
  });
  assert.equal(oversized.status, 413);
});

test("everyone sees the bounty publishing entry and anonymous visitors return after sign-in", async () => {
  for (const mode of ["anonymous", "google", "apple", "ready"]) {
    const response = await fetch(base + "/community/requests", { headers: { cookie: "community_session=" + mode } });
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.match(html, /href="\/community\/requests\/new"[^>]*>Submit a Request/);
  }
  const anonymous = await fetch(base + "/community/requests/new", { redirect: "manual" });
  assert.equal(anonymous.status, 307);
  assert.equal(anonymous.headers.get("location"), "/community/sign-in?returnTo=%2Fcommunity%2Fbounties%2Fnew");
});

test("all authenticated accounts see the bounty form without contributions or editor access", async () => {
  for (const mode of ["google", "apple", "ready"]) {
    const response = await fetch(base + "/community/requests/new", { headers: { cookie: "community_session=" + mode } });
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.match(html, /Reward or recognition/);
    assert.match(html, /<button[^>]*type="submit"[^>]*>Publish request/);
    assert.doesNotMatch(html, /Record a contribution|editor access to post/);
  }
});

test("legacy request URLs redirect to the canonical requests path with filters intact",async()=>{
 for(const [legacy,canonical] of [
  ["/community/bounties?q=STAR&status=open&page=2","/community/requests?q=STAR&status=open&page=2"],
  ["/community/bounties/new","/community/requests/new"],
  ["/community/bounties/00000000-0000-4000-8000-000000000001?page=2","/community/requests/00000000-0000-4000-8000-000000000001?page=2"]
 ]){
  const response=await fetch(base+legacy,{redirect:"manual"});assert.equal(response.status,308);
  assert.equal(response.headers.get('location'),canonical);
 }
});

test("canonical request login destinations retain compatibility with the existing remote OAuth service",async()=>{
 const response=await loginPage('anonymous','?'+new URLSearchParams({returnTo:'/community/requests/new'}));
 const html=(await response.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,'');
 assert.match(html,/returnTo=%2Fcommunity%2Fbounties%2Fnew&amp;provider=github/);
 const signedIn=await loginPage('google','?'+new URLSearchParams({returnTo:'/community/requests/new'}));
 assert.equal(signedIn.status,307);assert.equal(signedIn.headers.get('location'),'/community/bounties/new');
});


test("tool registration offers optional metadata with examples", async () => {
  const html = await page("ready");
  for (const field of ["modalities", "algorithms", "inputs", "outputs"]) {
    assert.match(html, new RegExp('name="' + field + '"'));
    assert.doesNotMatch(html, new RegExp('name="' + field + '"[^>]*required'));
  }
});

test("project details hide empty metadata and show only populated fields", async () => {
  for (const mode of ["ready", "metadata", "admin"]) {
    detailMetadata = mode === "metadata";
    const response = await fetch(base + "/community/catalog/cp_example", { headers: { cookie: "community_session=" + mode } });
    assert.equal(response.status, 200);
    const html = (await response.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "");
    assert.doesNotMatch(html, /Unspecified/);
    assert.equal(html.includes("<h2>Algorithms and data</h2>"), mode === "metadata");
    assert.equal(html.includes("<dt>Modalities</dt>"), mode === "metadata");
    assert.equal(html.includes("<dt>Inputs</dt>"), mode === "metadata");
    assert.doesNotMatch(html, /<dt>Algorithms<\/dt>|<dt>Outputs<\/dt>/);
    assert.equal(html.includes("Edit tool metadata"), mode === "admin");
  }
});

test("project metadata correction is forwarded by the authenticated proxy", async () => {
  const response = await fetch(base + "/api/community/v2/catalog/cp_example/metadata", {
    method: "POST", headers: { "content-type": "application/json", origin: base, cookie: "community_session=admin" },
    body: JSON.stringify({ modalities: [], algorithms: [], inputs: [], outputs: [], reason: "Manual verified" })
  });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).updated, true);
});


test("registration keeps Original/Update while old self-recording links redirect to review", async () => {
  entryTypes(await page("ready"));
  const response = await fetch(base+"/community/submit?mode=record&catalogId=cp_example",{redirect:"manual"});
  assert.equal(response.status,307);
  assert.equal(response.headers.get("location"),"/community/registry/submit?pipelineId=cp_example");
  const post=await fetch(base+"/api/community/v1/contributions",{method:"POST",headers:{cookie:"community_session=ready"},body:"{}"});
  assert.equal(post.status,410);
});


test("tool catalog excludes workflow entries and uses Tool registration vocabulary", async () => {
  const response = await fetch(base + "/", { headers: { cookie: "community_session=ready" } });
  const html = (await response.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "");
  assert.match(html, /Contribute/);
  assert.doesNotMatch(html, /Workflow fixture|Register a project|>Workflows<|>Project<\/span>|>Tool<\/span>/);
});


test("legacy contribution types display the same Update label and workflows have no Tool detail page", async () => {
  const feed = await fetch(base + "/community/activity");
  assert.equal(feed.status, 200);
  const html = (await feed.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "");
  assert.match(html, />Update<\/span>/);
  assert.doesNotMatch(html, />Algorithm update<|>Optimization<|>Bug fix</);
  const workflow = await fetch(base + "/community/catalog/cp_workflow");
  assert.equal(workflow.status, 404);
});


test("legacy catalogs retain untyped tools while excluding workflows", async () => {
  const response = await fetch(base + "/", { headers: { cookie: "community_session=legacy" } });
  assert.equal(response.status, 200);
  const html = (await response.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "");
  assert.match(html, /Untyped tool fixture/);
  assert.doesNotMatch(html, /Workflow fixture/);
});


test("home lists only Original tools even with old Update-filter bookmarks", async () => {
  for (const type of ["original", "update"]) {
    const response = await fetch(base + "/?q=transitional&type=" + type, { headers: { cookie: "community_session=transitional" } });
    const html = (await response.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "");
    assert.doesNotMatch(html, /Old backend needs origin|temporarily unavailable/);
    assert.match(html, /Search Tools/); assert.match(html, /Example tool/);
    assert.doesNotMatch(html, /Legacy improved tool|Legacy fix tool|<select name="type"/);
  }
});


test("Community navigation uses task labels with a single submission entry", async () => {
  const response = await fetch(base + "/", { headers: { cookie: "community_session=ready" } });
  const html = (await response.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "");
  const nav = html.match(/<nav[^>]*aria-label="Community"[^>]*>(.*?)<\/nav>/s)?.[1];
  assert.ok(nav);
  for (const label of ["Contribute", "Explore Existing Tools", "Contributors", "Public Governance", "Development Requests"]) assert.match(nav, new RegExp(label));
  assert.equal([...nav.matchAll(/href="\/community\/submit"/g)].length, 1);
  assert.match(html, /href="\/community\/ranking"/);
  assert.doesNotMatch(nav, />Registry<|>Bounties<|>Contributions<|Log a contribution/);
  const registry = html.match(/<section[^>]*id="registry"[\s\S]*?<\/section>/)?.[0];
  assert.ok(registry);
  assert.doesNotMatch(registry, /Register a tool|Maintenance ranking/);
});


test("submission hub explains reviewed new tools and updates without direct recording", async () => {
  const response=await fetch(base+"/community/submit?catalogId=cp_example");
  assert.equal(response.status,200);
  const html=(await response.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,"");
  assert.match(html,/Submit a Tool/);assert.match(html,/Submit an Update/);
  assert.match(html,/href="\/community\/registry\/submit"/);
  assert.match(html,/href="\/community\/registry\/submit\?pipelineId=cp_example"/);
  assert.doesNotMatch(html,/Published directly|Record a Contribution|mode=record/);
});

test("legacy record bookmarks preserve the selected Tool through reviewed sign-in", async()=>{
  const response=await fetch(base+"/community/submit?mode=record&catalogId=cp_example",{redirect:"manual"});
  assert.equal(response.status,307);
  assert.equal(response.headers.get("location"),"/community/registry/submit?pipelineId=cp_example");
  const registration=await fetch(base+response.headers.get("location"),{redirect:"manual"});
  assert.match(registration.headers.get("location"),/returnTo=%2Fcommunity%2Fregistry%2Fsubmit%3FpipelineId%3Dcp_example/);
});


test("tool details show global maintainers once and the latest repository update with its recommendation", async () => {
  const response = await fetch(base + "/community/catalog/cp_managed",{headers:{cookie:"community_session=maintainer"}});
  const html = (await response.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "");
  assert.match(html, /Tool maintainer/); assert.doesNotMatch(html, /Version-only maintainer/);
  assert.match(html, /Recommended update/);
  assert.match(html, /Maintainer Pick/);
  assert.equal((html.match(/data-version-id=/g) ?? []).length, 1);
  assert.match(html, /href="\/community\/catalog\/cp_managed\/manage"/);
  assert.match(html, /href="\/community\/registry\/submit\?pipelineId=cp_managed"/);
  assert.doesNotMatch(html, /mode=record|Record work on this tool/);
  assert.doesNotMatch(html, /href="\/community\/submit\?catalogId=cp_managed"/);
});

test("My Contributions shows three anchored sections and independent pagination", async()=>{
  const response=await fetch(base+"/community/mine?originalPage=2&updatePage=3",{headers:{cookie:"community_session=maintainer"}});
  const html=(await response.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,"");
  for(const key of ["maintained","original","update"]){assert.match(html,new RegExp(`id="${key}"`));assert.match(html,new RegExp(`href="#${key}"`));}
  assert.ok(html.indexOf('id="maintained"')<html.indexOf('id="original"'));
  assert.match(html,/Manage this tool/);assert.match(html,/My submitted tool/);
  assert.match(html,/originalPage=3&amp;updatePage=3#original/);
  assert.doesNotMatch(html,/href="\/community\/mine\?section=/);
});


test("Tool management keeps sign-in destinations and hides administrator assignment from maintainers", async () => {
  const anon = await fetch(base+"/community/catalog/cp_managed/manage",{redirect:"manual"});
  assert.equal(anon.status,307);assert.equal(anon.headers.get("location"),"/community/sign-in?returnTo=%2Fcommunity%2Fcatalog%2Fcp_managed%2Fmanage");
  for(const mode of ["ready","maintainer","admin"]) {
    const response=await fetch(base+"/community/catalog/cp_managed/manage",{headers:{cookie:"community_session="+mode}});
    const html=(await response.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "");
    if(mode === "ready") assert.doesNotMatch(html,/Save Maintainer Picks|Save maintainers/);
    else {assert.match(html,/Save Maintainer Picks/);assert.equal(html.includes("Save maintainers"),mode === "admin");}
  }
});


test("private Tool routes reject bearer credentials even with a web cookie", async () => {
  for(const path of ["catalog/cp_managed/management","catalog/cp_managed/recommendations","catalog/cp_managed/maintainers","catalog/cp_managed/metadata","me/contributions"]) {
    const response=await fetch(base+"/api/community/v2/"+path,{headers:{cookie:"community_session=maintainer",authorization:"Bearer desktop-fixture"}});
    assert.equal(response.status,403,path);
  }
  const unknown=await fetch(base+"/api/community/v2/catalog/cp_managed/management/extra");
  assert.equal(unknown.status,404);
});


test("Update form does not substitute upstream citation or authors for this version", async () => {
  const html = await page("ready", "?pipelineId=cp_example");
  assert.match(html, /Update author names/);
  assert.match(html, /Update citation \(optional\)/);
  assert.match(html, /<h4>Upstream citation<\/h4><p[^>]*>Upstream paper citation<\/p>/);
  assert.match(html, /name="citation"[^>]*><\/textarea>/);
  assert.doesNotMatch(html, /name="authorNames"/);
  const old = await page("old-authors", "?pipelineId=cp_example");
  assert.match(old, /<button[^>]*disabled=""[^>]*>Submit registration<\/button>/);
});


test("published detail and submission history keep Update developers distinct from upstream authors", async () => {
  for (const [path, mode] of [["/community/catalog/cp_managed", "ready"], ["/community/registry/submissions", "credits"]]) {
    const response = await fetch(base + path, { headers: { cookie: "community_session=" + mode } });
    assert.equal(response.status, 200);
    const html = (await response.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "");
    assert.match(html, /<dt>Upstream authors<\/dt>/);
    assert.match(html, /<dt>Update authors<\/dt>/);
    assert.match(html, /NuSTAR Developer/);
    assert.match(html, /Upstream paper citation/);
    assert.match(html, /NuSTAR software citation/);
    assert.equal([...html.matchAll(/<dt>Update authors<\/dt>/g)].length, 1);
  }
});


test("legacy Update history retains neutral attribution and recorded maintainer credits", async () => {
  const response = await fetch(base + "/community/registry/submissions", { headers: { cookie: "community_session=legacy-credits" } });
  const html = (await response.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "");
  assert.match(html, /Historic version maintainer/);
  assert.match(html, /Recorded citation/);
  assert.match(html, /Recorded authors/);
  assert.doesNotMatch(html, /<h3>Update citation<\/h3>|<dt>Update authors<\/dt>/);
});

test('Tool versions retain full detail cards and expose a lineage view without backend changes', async () => {
  const response = await fetch(base + '/community/catalog/cp_managed', {headers:{cookie:'community_session=admin'}});
  assert.equal(response.status,200);
  const html=(await response.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,'');
  assert.match(html, /aria-expanded="false"[^>]*>View lineage/);
  assert.match(html, /Recommended update/);
  assert.match(html, /NuSTAR Developer/);
  assert.match(html, /Withdraw this version/);
  assert.match(html, /Update by <strong>NuSTAR Developer<\/strong>/);
  assert.match(html, /<summary>All credits<\/summary>/);
  assert.match(html, /<summary>Upstream citation<\/summary>/);
  assert.match(html, /<details class="community-version-manage"><summary aria-label="Manage [^"]+"/);
});


test('invalid ancestry never claims a self-parent or turns orphan Update credits into Original authors', async () => {
  const response=await fetch(base+'/community/catalog/cp_invalid');
  assert.equal(response.status,200);
  const html=(await response.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,'');
  assert.doesNotMatch(html,/Based on Cyclic version/);
  assert.match(html,/Invalid parent relationship/);
  assert.equal((html.match(/<dt>Recorded authors<\/dt>/g)??[]).length,1);
  assert.equal((html.match(/data-version-id=/g) ?? []).length, 1);
});

test("maintenance ranking is a native Community route with current home navigation", async () => {
  const response = await fetch(base + "/community/ranking");
  assert.equal(response.status, 200);
  const html = (await response.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "");
  assert.match(html, /<h1>Maintenance ranking<\/h1>/);
  assert.match(html, /aria-current="page" href="\/community\/ranking"/);
  assert.match(html, /<a href="\/">Home<\/a>/);
  assert.match(html, /href="\/community\/sign-in\?returnTo=%2Fcommunity%2Faccount"/);
  assert.match(html, /Not ranked/);
  assert.match(html, /How the score is computed/);
  assert.doesNotMatch(html, /href="https:\/\/crossomics.github.io\/pipeline-registry\/ranking/);
});


test("governance public page works anonymously and explains service signature limits",async()=>{
 const response=await fetch(base+"/community/catalog/cp_managed/governance");assert.equal(response.status,200);
 const html=(await response.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,"");
 assert.match(html,/<h1>Tool governance/);assert.match(html,/Public log/);assert.match(html,/Team and proposals/);assert.match(html,/independent witnesses/i);assert.doesNotMatch(html,/Accept invitation|Create proposal|Save maintainers/);
});
test("candidate can accept their invitation before receiving management access",async()=>{
 const response=await fetch(base+"/community/catalog/cp_managed/governance?tab=team",{headers:{cookie:"community_session=candidate"}});
 const html=(await response.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,"");
 assert.match(html,/Accept invitation/);assert.match(html,/Candidate maintainer/);assert.doesNotMatch(html,/Create proposal|Save maintainers/);
});
test("governance unavailable and stale event links report actual absence",async()=>{
 const response=await fetch(base+"/community/catalog/cp_managed/governance",{headers:{cookie:"community_session=unavailable"}});
 assert.match(await response.text(),/Governance is unavailable/);
 const missing=await fetch(base+"/community/catalog/cp_managed/governance/events/00000000-0000-4000-8000-000000000099");
 assert.match(await missing.text(),/Event unavailable/);
});
test("governance command proxy preserves request identity and rejects desktop credentials",async()=>{
 const path=base+"/api/community/v2/catalog/cp_managed/governance/commands";
 const command={requestId:"00000000-0000-4000-8000-000000000003",expectedVersion:3,action:"accept",reason:"I accept",proposalId:"00000000-0000-4000-8000-000000000002"};
 const response=await fetch(path,{method:"POST",headers:{origin:base,"content-type":"application/json",cookie:"community_session=candidate"},body:JSON.stringify(command)});assert.equal(response.status,200);assert.deepEqual((await response.json()).received,command);
 const denied=await fetch(path,{method:"POST",headers:{authorization:"Bearer desktop-fixture",cookie:"community_session=candidate"}});assert.equal(denied.status,403);
 const unknown=await fetch(path+"/extra");assert.equal(unknown.status,404);
});
test("enabled management replaces direct maintainer assignments with governance",async()=>{
 const response=await fetch(base+"/community/catalog/cp_managed/manage",{headers:{cookie:"community_session=governance"}});const html=(await response.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,"");
 assert.match(html,/Open governance/);assert.doesNotMatch(html,/Save maintainers|Save recommendations/);
});


test("event details show fixed commits, missing authority evidence and scoped download links",async()=>{
 const response=await fetch(base+"/community/catalog/cp_managed/governance/events/00000000-0000-4000-8000-000000000001");assert.equal(response.status,200);const html=(await response.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,"");
 assert.match(html,/Team recommendation changed/);assert.match(html,/Based on/);assert.match(html,/Event #<!-- -->\d+|Event #\d+/);assert.match(html,/Evidence incomplete/);assert.match(html,/github.com\/example\/pipeline\/commit\/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/);assert.match(html,/Download evidence package/);assert.match(html,/not personal user signatures|No independent witnesses/i);assert.doesNotMatch(html,/community_session=|candidateId|privateKey/);
});

test("event lifecycle follows the current public state and says when it falls back to the recorded copy",async()=>{
 const strip=html=>html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,"");
 const current=strip(await (await fetch(base+"/community/catalog/cp_events/governance/events/"+eventIds.invite)).text());
 assert.match(current,/Invitation for Fixture candidate/);assert.match(current,/Fixture candidate accepted/);assert.match(current,/Joins the maintenance team/);
 assert.doesNotMatch(current,/Showing the status recorded/);assert.match(current,/View acceptance record/);
 const recorded=strip(await (await fetch(base+"/community/catalog/cp_events/governance/events/"+eventIds.invite,{headers:{cookie:"community_session=unavailable"}})).text());
 assert.match(recorded,/Waiting for Fixture candidate to accept/);assert.match(recorded,/Showing the status recorded on/);
});

test("expiry events list every closed proposal and removals keep the published member name",async()=>{
 const strip=html=>html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,"");
 const expired=strip(await (await fetch(base+"/community/catalog/cp_events/governance/events/"+eventIds.expired)).text());
 assert.match(expired,/2 proposals expired/);assert.match(expired,/Proposals expired/);
 assert.match(expired,/Invitation for First expired candidate/);assert.match(expired,/Proposal to add Second expired candidate/);
 const removed=strip(await (await fetch(base+"/community/catalog/cp_events/governance/events/"+eventIds.remove)).text());
 assert.match(removed,/Proposal to remove Former maintainer/);assert.match(removed,/Superseded by a later team change/);
});

test("team proposal cards and public log rows share the lifecycle and status labels",async()=>{
 const strip=html=>html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,"");
 const team=strip(await (await fetch(base+"/community/catalog/cp_events/governance?tab=team")).text());
 assert.match(team,/Invitation for Fixture candidate/);assert.match(team,/community-pill/);assert.match(team,/Fixture candidate accepted/);
 assert.match(team,/Proposal to remove a maintainer|Proposal to remove Former maintainer/);
 const log=strip(await (await fetch(base+"/community/catalog/cp_events/governance")).text());
 assert.match(log,/Invitation for Fixture candidate/);assert.match(log,/2 proposals expired/);assert.match(log,/Completed/);assert.match(log,/Event #(<!-- -->)?7/);assert.match(log,/Nov 22, 2026 · 00:00 UTC/);
});

test("platform-wide events are labelled instead of being attributed to the tool in the address",async()=>{
 const html=(await (await fetch(base+"/community/catalog/cp_events/governance/events/"+eventIds.global)).text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,"");
 assert.match(html,/Platform-wide/);assert.match(html,/applies to every tool/);assert.match(html,/Recorded by Community service/);
});

test("pending emergency restrictions remain visible alongside readable public history",async()=>{
 const response=await fetch(base+"/community/catalog/cp_managed/governance",{headers:{cookie:"community_session=pending"}});const html=(await response.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,"");
 assert.match(html,/Public log publication is pending/);assert.match(html,/Download signed receipt/);assert.match(html,/Fixed commit reviewed/);assert.doesNotMatch(html,/Blockchain verified|Independently verified/);
});

test("governance private Update review queue is fetched only for authenticated Tool managers",async()=>{
 for(const mode of ["anonymous","candidate"]){const before=reviewRequests.get(mode)||0;const response=await fetch(base+"/community/catalog/cp_managed/governance?tab=team",{headers:{cookie:"community_session="+mode}});const html=await response.text();assert.equal(reviewRequests.get(mode)||0,before);assert.doesNotMatch(html,/Pending scoped update|Pending Update reviews/);}
 const before=reviewRequests.get("reviewer")||0,response=await fetch(base+"/community/catalog/cp_managed/governance?tab=team",{headers:{cookie:"community_session=reviewer"}}),raw=await response.text(),html=raw.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,"");
 assert.equal(reviewRequests.get("reviewer"),before+1);assert.match(html,/Pending Update reviews/);assert.match(html,/Pending scoped update/);assert.match(html.replaceAll("<!-- -->",""),/@public-review-author/);assert.match(html,/https:\/\/github.com\/example\/review-update/);assert.match(html,/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/);assert.match(html,/Independent reviewer required/);assert.equal((html.match(/Review this submission/g)||[]).length,1);assert.match(html,/name="reason"[^>]*required/);assert.doesNotMatch(raw,/google:ffffffff|Original must stay out|Other Tool draft must stay out/);
});
test("Update review queue failures are shown without substitute drafts",async()=>{
 reviewsUnavailable=true;try{const response=await fetch(base+"/community/catalog/cp_managed/governance?tab=team",{headers:{cookie:"community_session=governance"}}),html=await response.text();assert.match(html,/Update reviews are unavailable/);assert.doesNotMatch(html,/Pending scoped update/);}finally{reviewsUnavailable=false;}
});
test("Update review queue proxy allows only scoped website GET requests",async()=>{
 const path=base+"/api/community/v2/catalog/cp_managed/governance/reviews";
 const response=await fetch(path,{headers:{cookie:"community_session=governance"}});assert.equal(response.status,200);assert.equal((await response.json()).submissions[0].name,"Pending scoped update");
 assert.equal((await fetch(path,{headers:{authorization:"Bearer desktop",cookie:"community_session=governance"}})).status,403);
 assert.equal((await fetch(path,{method:"POST"})).status,405);assert.equal((await fetch(path+"/extra")).status,404);
});


test("public contributor directory links safe profiles without private management controls",async()=>{
  const directory=await fetch(base+"/community/contributors?q=Public");
  assert.equal(directory.status,200);
  const directoryHtml=await directory.text();
  assert.match(directoryHtml,/Public Researcher/);
  const profile=await fetch(base+"/community/contributors/contributor_"+"a".repeat(64));
  const html=await profile.text();
  assert.equal(profile.status,200);
  for(const section of ["maintained","original","update"])assert.match(html,new RegExp(`id="${section}"`));
  assert.doesNotMatch(html,/Manage this tool|Review status|google:|Contributor ID|Account settings/);
});

test("admin dashboard requires global permission and proxy rejects desktop credentials",async()=>{
  for(const mode of ["ready","maintainer","admin"]){
    const response=await fetch(base+"/community/admin",{headers:{cookie:"community_session="+mode}});
    const html=await response.text();
    assert.equal(html.includes("Manage registered tools"),mode==="admin");
    assert.equal(html.includes("cp_managed/manage"),mode==="admin");
  }
  const bearer=await fetch(base+"/api/community/v2/admin/tools",{headers:{authorization:"Bearer desktop-fixture",cookie:"community_session=admin"}});
  assert.equal(bearer.status,403);
  const publicWrite=await fetch(base+"/api/community/v2/contributors",{method:"POST",body:"{}"});
  assert.equal(publicWrite.status,405);
});


test("public name settings use the self-profile route and survive an older backend",async()=>{
 const response=await fetch(base+"/community/account/settings",{headers:{cookie:"community_session=ready"}});
 const html=(await response.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "");
 assert.match(html,/Public display name/);assert.match(html,/Jiapeng Zhang/);
 const saved=await fetch(base+"/api/community/v2/me/profile",{method:"PATCH",headers:{cookie:"community_session=ready","content-type":"application/json",origin:base},body:JSON.stringify({displayName:"New public name"})});
 assert.equal(saved.status,200);assert.equal((await saved.json()).displayName,"New public name");
 const bearer=await fetch(base+"/api/community/v2/me/profile",{headers:{cookie:"community_session=ready",authorization:"Bearer desktop"}});assert.equal(bearer.status,403);
 const wrongMethod=await fetch(base+"/api/community/v2/me/profile",{method:"POST",body:"{}"});assert.equal(wrongMethod.status,405);
 const extra=await fetch(base+"/api/community/v2/me/profile/another-user");assert.equal(extra.status,404);
 const old=await fetch(base+"/community/account/settings",{headers:{cookie:"community_session=profile-old"}});
 const oldHtml=(await old.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "");
 assert.match(oldHtml,/public name settings are temporarily unavailable/i);assert.match(oldHtml,/Profile settings/);
});


test("contributor search accepts complete supplementary names and explains overlong queries",async()=>{
 const name="𠮷".repeat(60)+"Zhang";
 const response=await fetch(base+"/community/contributors?"+new URLSearchParams({q:name}));
 const html=(await response.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "");
 const limit=Number(html.match(/maxLength="(\d+)"/)?.[1]);assert.ok(limit>=name.length);
 assert.match(html,/<span class="community-avatar"[^>]*>𠮷<\/span>/);
 const invalid=await fetch(base+"/community/contributors?"+new URLSearchParams({q:"a".repeat(121)}));
 const invalidHtml=(await invalid.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "");
 assert.match(invalidHtml,/120 characters/);assert.doesNotMatch(invalidHtml,/directory is temporarily unavailable/);
});


async function accountPage(path,mode="ready"){
 const response=await fetch(base+path,{headers:{cookie:"community_session="+mode},redirect:"manual"});
 return {response,html:(await response.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "")};
}

test("account home, settings and security require sign-in with exact return destinations",async()=>{
 for(const path of ["/community/account","/community/account/settings","/community/account/security","/community/account/notifications"]){
  const {response}=await accountPage(path,"anonymous");assert.equal(response.status,307,path);
  assert.equal(response.headers.get("location"),"/community/sign-in?"+new URLSearchParams({returnTo:path}));
 }
 const {html}=await accountPage("/community/account","session-error");
 assert.match(html,/account.*temporarily unavailable/i);assert.doesNotMatch(html,/name="displayName"|Generate access token/);
});

test("signed-in account home unifies personal destinations and public profile without placing settings in contributions",async()=>{
 const {response,html}=await accountPage("/community/account");assert.equal(response.status,200);
 assert.match(html,/Account home/);assert.match(html,/Jiapeng Zhang/);
 for(const path of ["/community/mine","/community/account/settings","/community/account/security"])assert.ok(html.includes('href="'+path+'"'),path);
 assert.doesNotMatch(html.match(/<aside class="community-account-sidebar"[\s\S]*?<\/aside>/)?.[0] ?? "",/href="\/community\/registry\/submissions"/);
 assert.match(html,/aria-label="Account navigation"/);assert.match(html,/aria-label="Account menu"/);
 assert.match(html,/View public profile/);assert.match(html,/contributor_aaaaaaaa/);
 const mine=await accountPage("/community/mine?originalPage=2&updatePage=3");
 assert.match(mine.html,/aria-label="Account navigation"/);assert.doesNotMatch(mine.html,/name="displayName"|Generate access token|Contributor ID/);
 assert.match(mine.html,/originalPage=3/);assert.match(mine.html,/updatePage=4/);
 assert.match(mine.html,/<a[^>]*href="\/community\/registry\/submissions"[^>]*>My Tool Submissions<\/a>/);
});

test("sign-in settings identify this session and distinguish site methods from connected accounts",async()=>{
 for(const [mode,provider] of [["ready","GitHub"],["google","Google"],["apple","Apple"],["profile-old","GitHub"],["provider-disabled","GitHub"]]){
  const {response,html}=await accountPage("/community/account/security",mode);assert.equal(response.status,200);
  assert.match(html,new RegExp('<dt>Current sign-in method</dt><dd>'+provider+'</dd>'));
  assert.match(html,/Available on this site|Not available on this site/);
  assert.match(html,/Generate access token/);assert.doesNotMatch(html,/Connect Google|Connect Apple|Linked account|member-0123456789abcdef/);
 }
});

test("account navigation gates each administration shortcut without granting permission",async()=>{
 for(const mode of ["ready","google","admin","bounty-admin"]){
  const {html}=await accountPage("/community/account",mode);
  assert.equal(html.includes('href="/community/admin"'),mode === "admin");
  assert.equal(html.includes('href="/community/registry/submissions?all=1"'),mode === "admin");
  assert.equal(html.includes('Request management'),mode === "bounty-admin");
 }
 const denied=await accountPage("/community/admin","ready");assert.match(denied.html,/Administrator access required/);assert.doesNotMatch(denied.html,/Manage registered tools/);
});

test("every member has a private home even without a public profile and old profile APIs degrade gracefully",async()=>{
 const fresh=await accountPage("/community/account","new-member");assert.equal(fresh.response.status,200);
 assert.match(fresh.html,/Account home/);assert.match(fresh.html,/first public contribution|public activity/i);
 assert.doesNotMatch(fresh.html,/View public profile|href="\/community\/contributors\/contributor_b/);
 const old=await accountPage("/community/account","profile-old");assert.equal(old.response.status,200);assert.match(old.html,/test-user/);assert.match(old.html,/public profile.*unavailable/i);
});

test("public personal home shows only public contribution summaries and identity",async()=>{
 const {response,html}=await accountPage("/community/contributors/contributor_"+"a".repeat(64),"anonymous");assert.equal(response.status,200);
 assert.match(html,/Public contribution summary/);assert.match(html,/Public Researcher/);
 assert.doesNotMatch(html,/Account navigation|name="displayName"|Generate access token|Contributor ID|google:|reviewer_id/);
});


test("account home previews work for submitters without maintenance assignments",async()=>{
 const {html}=await accountPage("/community/account","submitter-only");
 assert.match(html,/My submitted tool/);assert.doesNotMatch(html,/Nothing in this group yet/);
});
test("sign-in method availability is independent of the current session",async()=>{
 const {html}=await accountPage("/community/account/security","provider-disabled");
 const github=html.match(/<li><strong>GitHub<\/strong><span>([\s\S]*?)<\/span>/)?.[1]?.replace(/<!--.*?-->/g,"");
 assert.match(github,/Current session/);assert.match(github,/Not available on this site/);
});


test("account pages use compact workspace chrome while public pages retain Community navigation",async()=>{
 const {html}=await accountPage("/community/account");
 assert.doesNotMatch(html,/aria-label="Breadcrumb"|aria-label="Community"/);
 assert.match(html,/aria-label="Account navigation"/);
 assert.match(html,/<h1>Jiapeng Zhang<\/h1>/);
 assert.match(html,/Your contribution summary/);assert.match(html,/View public profile/);
 const pub=await accountPage("/community/contributors","anonymous");
 assert.doesNotMatch(pub.html,/aria-label="Breadcrumb"/);assert.match(pub.html,/aria-label="Community"/);
});

test("home exposes one top-level sign-in or profile link based on the verified session",async()=>{
 for(const mode of ["anonymous","session-error","ready","google","apple","new-member"]){
  const {response,html}=await accountPage("/",mode);assert.equal(response.status,200);
  const header=html.match(/<header class="site-header[^>]*>[\s\S]*?<\/header>/)?.[0];assert.ok(header);
  const signedIn=!["anonymous","session-error"].includes(mode);
  if(signedIn){assert.match(header,/<a[^>]*href="\/community\/account"[^>]*>My profile<\/a>/);assert.doesNotMatch(header,/>Sign in</);}
  else {assert.match(header,/<a[^>]*href="\/community\/sign-in\?returnTo=%2Fcommunity%2Faccount"[^>]*>Sign in<\/a>/);assert.doesNotMatch(header,/>My profile</);}
  const communityNav=html.match(/<nav class="community-nav"[\s\S]*?<\/nav>/)?.[0];assert.ok(communityNav);
  assert.doesNotMatch(communityNav,/Sign in|Account menu|My profile/);
  assert.doesNotMatch(html,/aria-label="Breadcrumb"/);
 }
});


test("notifications show private invitation context, direct proposal links, count and pagination",async()=>{
 const {response,html}=await accountPage("/community/account/notifications","notifications");assert.equal(response.status,200);
 assert.match(html,/<h1>Notifications<\/h1>/);assert.match(html,/Managed Tool/);assert.match(html,/Tool administrator/);assert.match(html,/Help us maintain this tool/);
 assert.match(html,/href="\/community\/catalog\/cp_managed\/governance\?tab=team#proposal-00000000-0000-4000-8000-000000000002"/);
 assert.match(html,/aria-label="Notifications, 21 items need attention"/);assert.match(html,/href="\/community\/account\/notifications\?page=2"/);
 assert.match(html,/aria-current="page"[^>]*>Notifications/);
 assert.match(html,/community-pill community-pill-pending[^>]*>Awaiting your (acceptance|approval)/);assert.match(html,/Expires [A-Z][a-z]{2} \d{1,2}, \d{4} · \d+ days? left/);
 const {html:empty}=await accountPage("/community/account/notifications");assert.match(empty,/No notifications need attention/);
 for(const mode of ["notifications-error","notifications-old","legacy"]){const {html:failure}=await accountPage("/community/account/notifications",mode);assert.match(failure,/Notifications are temporarily unavailable/);assert.doesNotMatch(failure,/No notifications need attention/);}
 const {html:invalid}=await accountPage("/community/account/notifications?page=wat","notifications");assert.match(invalid,/Choose a valid page/);
});

test("notifications proxy is a private GET-only route",async()=>{
 const path=base+"/api/community/v2/me/notifications";
 const read=await fetch(path,{headers:{cookie:"community_session=notifications"}});assert.equal(read.status,200);assert.equal((await read.json()).total,21);assert.match(read.headers.get("cache-control"),/no-store/);
 const bearer=await fetch(path,{headers:{cookie:"community_session=notifications",authorization:"Bearer desktop"}});assert.equal(bearer.status,403);
 const write=await fetch(path,{method:"POST",body:"{}"});assert.equal(write.status,405);
 const other=await fetch(path+"/123456");assert.equal(other.status,404);
 const {html}=await accountPage("/community","anonymous");assert.doesNotMatch(html,/aria-label="Notifications/);
});


test("role guide pages explain both access workflows publicly without granting permissions",async()=>{
 const guide=await accountPage("/community/guide","anonymous");assert.equal(guide.response.status,200);
 for(const path of ["/community/guide/tool-maintainer","/community/guide/platform-administrator"])assert.ok(guide.html.includes('href="'+path+'"'));
 const maintainer=await accountPage("/community/guide/tool-maintainer","anonymous");assert.equal(maintainer.response.status,200);
 assert.match(maintainer.html,/<h1>Become a tool maintainer<\/h1>/);
 for(const phrase of ["Prepare maintainer invitation","Prepare membership proposal","Only the head approves","without a maintainer vote","Designate head maintainer","Accept invitation","seven days"])assert.ok(maintainer.html.toLowerCase().includes(phrase.toLowerCase()),phrase);
 assert.match(maintainer.html,/aria-label="Alternative invitation routes"/);
 assert.match(maintainer.html,/href="\/community\/account\/role-requests\/new\?role=tool_maintainer"/);assert.match(maintainer.html,/href="\/community\/mine"/);
 const admin=await accountPage("/community/guide/platform-administrator","anonymous");assert.equal(admin.response.status,200);
 assert.match(admin.html,/<h1>Become a platform administrator<\/h1>/);
 assert.match(admin.html,/GitHub/);assert.match(admin.html,/authorized platform operator/);assert.match(admin.html,/does not grant administrator access/);
 assert.match(admin.html,/href="\/community\/admin"/);
 assert.doesNotMatch(admin.html,/<form|action="\/api\/community/);
});


test("private role request pages preserve login destinations and show real service availability",async()=>{
 const path="/community/account/role-requests/new?role=tool_maintainer";
 const anon=await accountPage(path,"anonymous");assert.equal(anon.response.status,307);assert.equal(anon.response.headers.get("location"),"/community/sign-in?"+new URLSearchParams({returnTo:path}));
 const form=await accountPage(path,"role-ready");assert.equal(form.response.status,200);assert.match(form.html,/<h1>Request a role<\/h1>/);assert.match(form.html,/name="reason"/);assert.match(form.html,/name="toolId"/);assert.match(form.html,/Example tool/);
 for(const mode of ["role-old","role-error"]){const failure=await accountPage(path,mode);assert.match(failure.html,/Role requests are temporarily unavailable/);assert.doesNotMatch(failure.html,/name="reason"/);}
 const list=await accountPage("/community/account/role-requests","role-ready");assert.match(list.html,/Pending review/);assert.match(list.html,/00000000-0000-4000-8000-000000000030/);
});

test("role request review and response pages keep permissions and next-step workflows distinct",async()=>{
 const path="/community/account/role-requests/00000000-0000-4000-8000-000000000030";
 const own=await accountPage(path,"role-ready");assert.match(own.html,/I can help maintain/);assert.doesNotMatch(own.html,/name="decision"/);
 const reviewer=await accountPage(path,"role-reviewer");assert.match(reviewer.html,/name="decision"/);assert.match(reviewer.html,/123459/);assert.match(reviewer.html,/does not grant/);
 const result=await accountPage(path,"role-response");assert.match(result.html,/Please continue with the invitation workflow/);assert.match(result.html,/Mark response as read/);
 for(const mode of ["role-reviewer","role-response"]){const feed=await accountPage("/community/account/notifications",mode);assert.match(feed.html,/href="\/community\/account\/role-requests\/00000000-0000-4000-8000-000000000030"/);assert.match(feed.html,/1 item needs attention/);}
 const endpoint=base+"/api/community/v2/access-requests";
 assert.equal((await fetch(endpoint,{headers:{cookie:"community_session=role-ready",authorization:"Bearer desktop"}})).status,403);
 assert.equal((await fetch(endpoint+"/00000000-0000-4000-8000-000000000030",{method:"POST",body:"{}"})).status,405);
 assert.equal((await fetch(endpoint+"/00000000-0000-4000-8000-000000000030/review",{headers:{cookie:"community_session=role-ready"}})).status,405);
});


test("reviewed maintainer requests prefill authorized governance forms without exposing private reasons",async()=>{
 const id="00000000-0000-4000-8000-000000000030",path="/community/catalog/cp_managed/governance?tab=team&request="+id;
 for(const mode of ["governance","reviewer"]){const {html}=await accountPage(path,mode);const candidate=html.match(/<input[^>]*name="candidateId"[^>]*>/)?.[0]||"";assert.match(candidate,/readOnly=""/);assert.match(candidate,/value="123459"/);assert.match(html,/name="candidateName"[^>]*value="Applicant Researcher"/);assert.doesNotMatch(html,/I can help maintain and review updates for this tool/);}
 for(const suffix of ["31","32","33","34"]){const {html}=await accountPage(path.replace(/30$/,suffix),"governance");assert.doesNotMatch(html,/name="candidateId"[^>]*value="123459"/);}
 const own=await accountPage(path,"candidate"),anonymous=await accountPage(path,"anonymous");assert.doesNotMatch(own.html,/name="candidateId"/);assert.doesNotMatch(anonymous.html,/name="candidateId"/);
 const detail=await accountPage("/community/account/role-requests/"+id,"reviewer");assert.match(detail.html,/request=00000000-0000-4000-8000-000000000030#manage-governance/);assert.match(detail.html,/Prepare membership proposal/);
});
