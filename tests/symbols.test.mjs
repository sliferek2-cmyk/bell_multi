import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const html = readFileSync(new URL("../Sprawdz-Funkcje.html",import.meta.url), "utf8");
const script = html.match(/<script id="reader">([\s\S]*?)<\/script>/)[1];
const inspect = runInNewContext(script + "\ninspect",{TextDecoder});

function record(name, kind = 0x110e, min = 0) {
  const size = Math.ceil(Math.max(min,15+name.length)/4)*4;
  const bytes = Buffer.alloc(size);
  bytes.writeUInt16LE(size-2);
  bytes.writeUInt16LE(kind,2);
  bytes.write(name,14,"ascii");
  return bytes;
}

// Small synthetic MSF with records straddling discontiguous 512-byte pages.
function fixture(records) {
  const symbols = Buffer.concat(records);
  const bytes = Buffer.alloc(512*9);
  const put = (start, ...nums) => nums.forEach((v,i)=>bytes.writeUInt32LE(v,start+i*4));
  bytes.write("Microsoft C/C++ MSF 7.00\r\n\x1aDS\0\0\0","ascii");
  const pages = [8,6,7].slice(0,Math.ceil(symbols.length/512));
  const directory = [5,0xffffffff,0,0,64,symbols.length,4,...pages];
  put(32,512,1,9,directory.length*4,0,2);
  put(2*512,3);
  put(3*512,...directory);
  bytes.writeUInt16LE(4,4*512+20);
  pages.forEach((p,i)=>symbols.copy(bytes,p*512,i*512,(i+1)*512));
  return bytes;
}

test("symbol reader reassembles pages and keeps only generated gameplay names",async () => {
  const data = fixture([
    record("C:/Users/ExamplePrivate/Source.cpp",0x110e,500),
    record("?execGetObjective@UMistExampleQuest@@SAX"),
    record("UMistExampleQuest::execGetObjective",0x1125),
    record("?NewProp_Player@Z_Construct_UFunction_UMistExampleQuest_GetObjective_Statics@@2HA"),
    record("Z_Construct_UFunction_UMistExampleQuest_GetObjective_Statics::NewProp_QuestId",0x110d),
    record("?Z_Construct_UFunction_AOasisExampleState_GetSettlement@@YAHXZ"),
    record("?execGetQuest@UOtherModule@@SAX"),
    record("?execGetColor@UMistExampleCamera@@SAX"),
    record("?execGetQuest@UMistExampleQuest@@SAX",0x1108)
  ]);
  let progress;
  const {count, report} = await inspect(new Blob([data]), n=>progress=n);
  assert.equal(count,2);
  assert.equal(progress,100);
  assert.match(report,/UMistExampleQuest\.GetObjective \[Player, QuestId\]/);
  assert.match(report,/AOasisExampleState\.GetSettlement/);
  assert.doesNotMatch(report,/ExamplePrivate|Users|\.cpp|@@|OtherModule|GetColor|\.GetQuest\b/);
});

test("lack of matching symbols is inconclusive",async () => {
  const {count,report} = await inspect(new Blob([fixture([record("main")])]));
  assert.equal(count,0);
  assert.match(report,/nierozstrzygający/);
});

test("reader rejects invalid headers, missing pages, missing table and invalid record length",async () => {
  const data = fixture([record("main")]);
  await assert.rejects(inspect(new Blob([Buffer.alloc(64)])), /PDB/);
  await assert.rejects(inspect(new Blob([data.subarray(0,4000)])), /PDB/);
  data.writeUInt16LE(0xffff,4*512+20);
  await assert.rejects(inspect(new Blob([data])), /tabeli symboli/);
  data.writeUInt16LE(4,4*512+20);
  data.writeUInt16LE(0,8*512);
  await assert.rejects(inspect(new Blob([data])), /PDB/);
});
