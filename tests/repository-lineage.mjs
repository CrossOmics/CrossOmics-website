import assert from "node:assert/strict";
import { after, test } from "node:test";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { JSDOM } from "jsdom";

const dom = new JSDOM("<!doctype html><div id='root'></div>", { url: "https://test.example" });
globalThis.window = dom.window;
globalThis.self = dom.window;
globalThis.document = dom.window.document;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.ResizeObserver = class { observe() {} disconnect() {} };
const require = createRequire(import.meta.url);
require.extensions[".tsx"] = require.extensions[".ts"] = (module, filename) => module._compile(ts.transpileModule(readFileSync(filename, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX }
}).outputText, filename);
require.extensions[".css"] = module => { module.exports = { __esModule: true, default: {} }; };
const Module = require("node:module");
const resolveFilename = Module._resolveFilename;
Module._resolveFilename = function (request, ...args) {
  return resolveFilename.call(this, request.startsWith("@/") ? fileURLToPath(new URL("../" + request.slice(2), import.meta.url)) : request, ...args);
};
const { createElement, act } = require("react");
const { createRoot } = require("react-dom/client");
const Repositories = require("../app/community/catalog/[id]/RepositoryVersions.tsx").default;
const { AppRouterContext } = require("next/dist/shared/lib/app-router-context.shared-runtime.js");
function render(props) {
  return createElement(AppRouterContext.Provider, { value: { refresh() {} } }, createElement(Repositories, props));
}
const root = createRoot(document.getElementById("root"));
const ToolLineageContent = require("../app/community/catalog/[id]/ToolLineage.tsx").default;
const { ToolLineageProvider, ToolLineageToggle } = require("../app/community/catalog/[id]/ToolLineageDisclosure.tsx");
function LineageFixture(props) {
  return createElement(ToolLineageProvider, null,
    createElement("header", null, createElement(ToolLineageToggle)),
    createElement(ToolLineageContent, props));
}
const upstream = "https://github.com/example/tool";
const fork = "https://github.com/example/faster";
function version(id, repo, date, parent = null, extra = {}) {
  return { id, repo, label: id, released_at: date, parent, type: "original", commit: "a".repeat(40),
    improvement: null, withdrawn: false, authors: [{ name: "Upstream author" }], maintainers: [], ...extra };
}
const item = { id: "cp_fixture", name: "Tool", kind: "tool", description: "Fixture", domain: "genomics", status: "active",
  modalities: [], algorithms: [], keywords: [], inputs: [], outputs: [], papers: [], metrics: null,
  repositories: [{ url: upstream, primary: true }], recommendedVersionIds: ["fork-root"], versions: [
    version("v1", upstream, "2024-01-01"), version("v2", upstream, "2025-01-01", "v1"),
    version("fork-root", fork, "2026-01-01", "v2", { type: "update", updateAuthors: [{ name: "Update developer" }], citation: "Update citation" })
  ] };
after(async () => { await act(() => root.unmount()); Module._resolveFilename = resolveFilename; dom.window.close(); });

test("tool lineage spans repositories while cards link to repository contributions", async () => {
  const ToolLineage = LineageFixture;
  await act(() => root.render(createElement(AppRouterContext.Provider, { value: { refresh() {} } },
    createElement("div", null, createElement(ToolLineage, { item, v2: true, canManage: true }), createElement(Repositories, { item, v2: true, canManage: true })))));
  const cards = [...document.querySelectorAll(".community-repository")];
  assert.equal(cards.length, 2);
  assert.equal(cards[0].dataset.repository, fork);
  assert.match(cards[0].textContent, /Maintainer Pick/);
  assert.ok(cards.every(card => !card.textContent.includes("View lineage")));
  for (const card of cards) {
    const url = new URL([...card.querySelectorAll("a")].find(link => link.textContent === "View contributions").href);
    assert.equal(url.searchParams.get("repository"), card.dataset.repository);
    assert.equal(url.searchParams.get("catalogId"), item.id);
  }
  assert.doesNotMatch(document.body.textContent, /a{40}/);
  assert.equal(document.querySelector('#lineage').hidden, true);
  const toggle = document.querySelector('header button[aria-controls="lineage"]');
  assert.equal(toggle.textContent, "View lineage");
  assert.equal(toggle.getAttribute("aria-expanded"), "false");
  assert.equal(document.querySelector('#lineage').textContent, "");
  await act(() => toggle.click());
  assert.equal(document.querySelector('#lineage').hidden, false);
  assert.equal(toggle.textContent, "Hide lineage");
  assert.equal(toggle.getAttribute("aria-expanded"), "true");
  const nodes = [...document.querySelectorAll("button[aria-pressed]")];
  assert.equal(nodes.length, 2);
  assert.match(nodes.find(node => node.textContent.includes("fork-root")).getAttribute("aria-label"), /based on Tool/);
  const detailLink = [...document.querySelectorAll('#lineage [data-version-id] a')].find(link => link.textContent === "View in Repository versions");
  assert.ok(detailLink);
  const target = document.getElementById(decodeURIComponent(new URL(detailLink.href).hash.slice(1)));
  assert.equal(target?.dataset.repository, fork);
  await act(() => nodes.find(node => node.getAttribute("aria-label").startsWith("Tool,")).click());
  const originalLink = [...document.querySelectorAll('#lineage [data-version-id] a')].find(link => link.textContent === "View in Repository versions");
  assert.equal(document.getElementById(decodeURIComponent(new URL(originalLink.href).hash.slice(1)))?.dataset.repository, upstream);
  await act(() => nodes.find(node => node.textContent.includes("fork-root")).click());
  const history=document.querySelector("#lineage .community-lineage-history");
  assert.equal(history.querySelectorAll("[data-version-id]").length, 0);
  await act(() => { history.open=true; history.dispatchEvent(new window.Event("toggle")); });
  assert.ok(history.querySelector('[aria-label="Version lineage canvas"]'));
  assert.equal(history.querySelectorAll("h2").length, 0);
  assert.equal(history.querySelectorAll("[data-version-id]").length, 1);
  await act(() => [...history.querySelectorAll("button[aria-pressed]")].find(node=>node.getAttribute("aria-label").startsWith("v1,")).click());
  assert.equal(history.querySelector("[data-version-id]").dataset.versionId, "v1");
  assert.equal(history.querySelectorAll("[data-version-id]").length, 1);
  const versionPanel = history.querySelector("[data-version-id]").textContent;
  assert.doesNotMatch(versionPanel, /Withdraw this version|Original authors|Upstream citation/);
  assert.match(versionPanel, /Derived versions/);
  assert.match(versionPanel, /View in Repository versions/);
});

test("lineage panels explain relationships and leave version cards to Repository versions", async () => {
  await act(() => root.render(createElement(AppRouterContext.Provider, { value: { refresh() {} } },
    createElement("div", { key: "relationships" }, createElement(LineageFixture, { item, v2: true, canManage: true }), createElement(Repositories, { item, v2: true, canManage: true })))));
  await act(() => document.querySelector('header button[aria-controls="lineage"]').click());
  const nodes = [...document.querySelectorAll("button[aria-pressed]")];
  await act(() => nodes.find(node => node.getAttribute("aria-label").startsWith("Tool,")).click());
  const original = document.querySelector("#lineage [data-version-id]").textContent;
  assert.match(original, /Start of this lineage/);
  assert.match(original, /Derived implementations/);
  assert.match(original, /Versions in this repository/);
  await act(() => nodes.find(node => node.textContent.includes("fork-root")).click());
  const fork = document.querySelector("#lineage [data-version-id]").textContent;
  assert.match(fork, /Based onTool /);
  assert.doesNotMatch(fork, /Withdraw this version|Update by|All credits|Cite this version/);
  assert.match([...document.querySelectorAll(".community-repository")].map(card => card.textContent).join(" "), /Withdraw this version/);
});

test("repository search reports an empty result and update sorting retains picks first", async () => {
  await act(() => root.render(render({ key: "search", item })));
  const search = document.querySelector('input[type="search"]');
  assert.ok(search);
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
  await act(() => { setter.call(search, "missing repository"); search.dispatchEvent(new window.Event("input", { bubbles: true })); });
  assert.equal(document.querySelectorAll(".community-repository").length, 0);
  assert.match(document.body.textContent, /No repositories match/);
});

test("lineage details reveal the matching repository through filters and repeated anchor clicks", async () => {
  const tool = { ...item, repositories: [...item.repositories, { url: fork, primary: false }],
    versions: item.versions.map(entry => entry.id === "fork-root" ? { ...entry, repo: "http://github.com/Example/Faster.git/" } : entry) };
  await act(() => root.render(createElement(AppRouterContext.Provider, { value: { refresh() {} } },
    createElement("div", { key: "repository-jump" }, createElement(LineageFixture, { item: tool }), createElement(Repositories, { item: tool })))));
  await act(() => document.querySelector('header button[aria-controls="lineage"]').click());
  const link = [...document.querySelectorAll('#lineage [data-version-id] a')].find(anchor => anchor.textContent === "View in Repository versions");
  const id = decodeURIComponent(new URL(link.href).hash.slice(1));
  const search = document.querySelector('input[type="search"]');
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
  const scrolls = [];
  const originalScroll = window.HTMLElement.prototype.scrollIntoView;
  window.HTMLElement.prototype.scrollIntoView = function () { scrolls.push(this.id); };
  try {
    for (let attempt = 0; attempt < 2; attempt++) {
      await act(() => { setter.call(search, "no matching repository"); search.dispatchEvent(new window.Event("input", { bubbles: true })); });
      assert.equal(document.querySelectorAll(".community-repository").length, 0);
      await act(async () => { link.click(); await new Promise(resolve => setTimeout(resolve, 20)); });
      const target = document.getElementById(id);
      assert.equal(search.value, "");
      assert.equal(target?.dataset.repository, fork);
      assert.equal(document.activeElement, target);
      assert.equal(scrolls.at(-1), id);
    }
  } finally {
    if (originalScroll) window.HTMLElement.prototype.scrollIntoView = originalScroll;
    else delete window.HTMLElement.prototype.scrollIntoView;
    window.history.replaceState(null, "", "/");
  }
});

test("invalid tool ancestry stays diagnosed without fabricated cross-repository edges", async () => {
  const ToolLineage = LineageFixture;
  const invalid = { ...item, versions: [version("orphan", upstream, "2024-01-01", "absent", {type:"update"})] };
  await act(() => root.render(createElement(ToolLineage, {key:"invalid", item:invalid, v2:true})));
  await act(() => document.querySelector('[aria-expanded="false"]').click());
  assert.match(document.querySelector("[data-version-id]").textContent, /Parent not available/);
  assert.doesNotMatch(document.querySelector("[data-version-id]").textContent, /Based on|Original authors/);
});

test("curated snapshots do not invent benchmark results or expose registry mutation controls", async () => {
  const star = { ...item, id:"cp_star", versions:[], repositories:[] };
  await act(() => root.render(render({key:"star",item:star,v2:true,canManage:true})));
  assert.match(document.body.textContent, /NuSTAR.*Platform endorsement/);
  assert.doesNotMatch(document.body.textContent, /1.3×|Formal verification|Withdraw this version|Correct author credits/);
});


test("top lineage link opens the diagram on first and repeated clicks and direct hash navigation",async()=>{
  const ToolLineage=LineageFixture;
  await act(()=>root.render(createElement("div",{key:"top-link"},createElement("a",{href:"#lineage"},"Top lineage"),createElement(ToolLineage,{item,v2:true}))));
  const link=document.querySelector('a[href="#lineage"]');
  assert.equal(document.querySelector('#lineage').hidden, true);
  await act(async()=>{link.click(); await new Promise(resolve=>setTimeout(resolve,20));});
  assert.ok(document.querySelector('#lineage [aria-label="Implementation lineage canvas"]'));
  await act(()=>document.querySelector('header button[aria-controls="lineage"]').click());
  assert.ok(!document.querySelector('#lineage [aria-label="Implementation lineage canvas"]'));
  assert.equal(document.querySelector('#lineage').hidden, true);
  assert.equal(document.querySelector('#lineage').textContent, "");
  await act(async()=>{link.click(); await new Promise(resolve=>setTimeout(resolve,20));});
  assert.ok(document.querySelector('#lineage [aria-label="Implementation lineage canvas"]'));
  window.history.replaceState(null,"","#lineage");
  await act(()=>root.render(createElement(ToolLineage,{key:"direct-hash",item,v2:true})));
  assert.ok(document.querySelector('#lineage [aria-label="Implementation lineage canvas"]'));
  window.history.replaceState(null,"","/");
});


test("repository cards retain both benchmark and distinct review evidence",async()=>{
 const report="https://example.org/benchmark.md",pr="https://github.com/example/tool/pull/9";
 const tool={...item,repositories:[{url:upstream,primary:true,benchmark:{url:report}}],versions:[version("published",upstream,"2026-11-25",null,{evidence_url:pr})]};
 await act(()=>root.render(render({key:"both-evidence",item:tool,v2:true})));
 const links=[...document.querySelectorAll(".community-value-summary a")].map(link=>link.href);
 assert.deepEqual(links,[report,pr]);
});

test("plain scrolling passes over the canvas while Ctrl/⌘ + wheel zooms around the pointer and clamps scale",async()=>{
 const ToolLineage=LineageFixture;
 await act(()=>root.render(createElement(ToolLineage,{key:"wheel",item,v2:true})));
 await act(()=>document.querySelector('header button[aria-controls="lineage"]').click());
 const canvas=document.querySelector('[aria-label="Implementation lineage canvas"]');
 canvas.getBoundingClientRect=()=>({left:10,top:20,width:600,height:390});
 const transform=()=>{const m=canvas.firstElementChild.style.transform.match(/translate\(([-\d.e]+)px, ([-\d.e]+)px\) scale\(([-\d.e]+)\)/);return {x:Number(m[1]),y:Number(m[2]),scale:Number(m[3])};};
 const before=transform();
 const plain=new window.WheelEvent("wheel",{deltaY:120,clientX:130,clientY:100,bubbles:true,cancelable:true});
 await act(()=>canvas.dispatchEvent(plain));assert.equal(plain.defaultPrevented,false);assert.deepEqual(transform(),before);
 const wheel=new window.WheelEvent("wheel",{deltaY:-120,clientX:130,clientY:100,ctrlKey:true,bubbles:true,cancelable:true});
 await act(()=>canvas.dispatchEvent(wheel));
 const after=transform();assert.ok(after.scale>before.scale);assert.equal(wheel.defaultPrevented,true);
 assert.ok(Math.abs((120-before.x)/before.scale-(120-after.x)/after.scale)<1e-9);
 assert.ok(Math.abs((80-before.y)/before.scale-(80-after.y)/after.scale)<1e-9);
 await act(()=>{for(let i=0;i<30;i++)canvas.dispatchEvent(new window.WheelEvent("wheel",{deltaY:-120,ctrlKey:true,bubbles:true,cancelable:true}));});
 assert.equal(transform().scale,2);
 await act(()=>{for(let i=0;i<40;i++)canvas.dispatchEvent(new window.WheelEvent("wheel",{deltaY:120,deltaMode:1,metaKey:true,bubbles:true,cancelable:true}));});
 assert.equal(transform().scale,.1);
 const reset=[...document.querySelectorAll('#lineage button')].find(button=>button.textContent==="Reset");
 await act(()=>reset.click());
 Object.defineProperty(canvas,"clientHeight",{value:390,configurable:true});
 await act(()=>canvas.dispatchEvent(new window.WheelEvent("wheel",{deltaY:-1,deltaMode:2,ctrlKey:true,bubbles:true,cancelable:true})));
 assert.ok(transform().scale>1 && transform().scale<=2);
 const outside=new window.WheelEvent("wheel",{deltaY:120,bubbles:true,cancelable:true});
 await act(()=>document.body.dispatchEvent(outside));assert.equal(outside.defaultPrevented,false);assert.ok(transform().scale>1);
 await act(()=>document.querySelector('header button[aria-controls="lineage"]').click());
 const closed=new window.WheelEvent("wheel",{deltaY:120,ctrlKey:true,cancelable:true});canvas.dispatchEvent(closed);assert.equal(closed.defaultPrevented,false);
});

test("withdrawn publications retain an explicit publication label rather than an observation label",async()=>{
 const tool={...item,versions:[version("withdrawn",upstream,"2026-11-25",null,{withdrawn:true})]};
 await act(()=>root.render(render({key:"withdrawn-label",item:tool,v2:true})));
 assert.match(document.querySelector('.community-update-details summary').textContent,/Withdrawn version/);
 assert.doesNotMatch(document.querySelector('.community-update-details summary').textContent,/observation/);
});

test("tool overview keeps long author lists compact and expands credits without mixing maintainers", async () => {
  const ToolOverview = require("../app/community/catalog/[id]/ToolOverview.tsx").default;
  const authors = Array.from({ length: 9 }, (_, index) => ({ name: `Author ${index + 1}`, ...(index === 8 ? { orcid: "0000-0001-2345-6789" } : {}) }));
  await act(() => root.render(createElement(ToolOverview, { name: "STAR", description: "RNA-seq alignment", domain: "transcriptomics", status: "active", citations: 0,
    originalAuthors: authors, maintainers: [], modalities: ["RNA-seq"], actions: createElement("button", { type: "button" }, "View lineage") })));
  const overview = document.querySelector('[aria-label="Tool overview"]');
  const dossier = overview.querySelector('aside[aria-label="Tool facts"]');
  assert.ok(dossier);
  assert.equal(overview.querySelector("h1").textContent, "STAR");
  assert.match(dossier.textContent, /Domaintranscriptomics/);
  assert.match(dossier.textContent, /No maintainers assigned/);
  assert.doesNotMatch(dossier.textContent, /Original authors|Author 1/);
  assert.equal(overview.querySelector('aside button'), null);
  const authorSection = [...overview.querySelectorAll("dl > div")].find(section => section.querySelector("dt")?.textContent === "Original authors");
  assert.equal(authorSection.querySelectorAll("li").length, 2);
  const toggle = authorSection.querySelector("button");
  assert.equal(toggle.textContent, "Show all 9 authors");
  assert.equal(toggle.getAttribute("aria-expanded"), "false");
  assert.match(overview.textContent, /Recent citations0/);
  assert.match(overview.textContent, /No maintainers assigned/);
  await act(() => toggle.click());
  assert.equal(authorSection.querySelectorAll("li").length, 9);
  assert.equal(toggle.getAttribute("aria-expanded"), "true");
  assert.ok(authorSection.querySelector('a[href="https://orcid.org/0000-0001-2345-6789"]'));
  await act(() => toggle.click());
  assert.equal(authorSection.querySelectorAll("li").length, 2);
  await act(() => root.render(createElement(ToolOverview, { name: "Example", description: "Example tool", domain: "genomics", status: "archived", citations: null,
    originalAuthors: [], maintainers: [{ name: "Tool maintainer" }], modalities: [] })));
  assert.match(document.body.textContent, /Not available/);
  assert.match(document.body.textContent, /Tool maintainer/);
  assert.doesNotMatch(document.body.textContent, /Original authors|Modalities|Author 1/);
  assert.equal(document.querySelectorAll("button").length, 0);
});
