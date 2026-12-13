import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

// Run the actual parser shipped in the single offline file.
const page = readFileSync(new URL("../Sprawdz-Bellwright.html",import.meta.url), "utf8");
const parser = page.match(/<script id="parser">([\s\S]*?)<\/script>/)[1];
const {analyse, decodeManifest} = runInNewContext(parser + "\n;({analyse, decodeManifest})", {TextDecoder});

test("paths are relative, unique per group and omit local prefix, timestamps and other data", () => {
  const {count, report, selected} = analyse([
    "C:\\Users\\PrivateUser\\Bellwright\\Bellwright\\Content\\Town\\BP_Settlement.uasset\t2026-01-02",
    "../../../Bellwright/Content/Town/BP_Settlement.uexp",
    '"Bellwright/Content/Story/Quest Journal.uasset"\tother',
    "../Mist/Content/Net/BP_PlayerState.uasset",
    "Bellwright/Content/Developers/PrivateUser/BP_Quest.uasset",
    "Bellwright/Content/../Players/PrivateUser.uasset",
    "Engine/Content/Player/PrivateUser.uasset",
    "Bellwright/Content/Materials/M_Player.uasset",
    "Bellwright/Content/bad<script>Quest.uasset",
    "Bellwright/Content/Saved/Quest.ini"
  ].join("\r\n"));
  assert.equal(count,4);
  assert.equal(selected,3);
  assert.match(report,/\/Game\/Town\/BP_Settlement/);
  assert.match(report,/\/Game\/Story\/Quest Journal/);
  assert.match(report,/\/Game\/Net\/BP_PlayerState/);
  assert.doesNotMatch(report,/PrivateUser|2026|M_Player|<script>|\.ini|other/);
});

test("UTF-8 and UTF-16, with and without BOM", () => {
  const text = "Bellwright/Content/Quest/Łąka.uasset";
  for (const prefix of ["","\ufeff"]) {
    for (const encoding of ["utf8","utf16le"]) {
      const buf = Buffer.from(prefix + text, encoding);
      assert.equal(decodeManifest(buf),text);
      if (encoding === "utf16le") assert.equal(decodeManifest(buf.swap16()),text);
    }
  }
});

test("a container alone provides no evidence of missing game functions", () => {
  const info = analyse("../../../Bellwright/Content/Paks/pakchunk0-Windows.utoc\t0");
  assert.equal(info.count,0);
  assert.match(info.note,/tylko kontenery/);
  assert.throws(() => analyse("just a log"), /Brak rozpoznanych/);
  assert.throws(() => decodeManifest(Buffer.from("abc\0def")),/manifest/);
});

test("report size is bounded and likely managers come first", () => {
  const lines = Array.from({length:500},(_,i) => "Bellwright/Content/Quest/Task" + i + ".uasset");
  lines.push("Bellwright/Content/Quest/BP_QuestManager.uasset");
  const {report,selected} = analyse(lines.join("\n"));
  assert.equal(selected,160);
  assert.match(report,/\(160 z 501\)\r\n\/Game\/Quest\/BP_QuestManager/);
});
