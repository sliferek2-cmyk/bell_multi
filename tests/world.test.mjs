import test from "node:test";
import assert from "node:assert/strict";
import {newWorld, restore, join, privateView, found, build, accept, advance, constructionCompleted} from "../prototype/world.mjs";

const intro = {id:"story-1", stages:["talk", "report"]};
const chapter2 = {id:"story-2", requires:[intro.id], stages:["meet"]};
const side = {id:"side-1", stages:["deliver"]};

function threePlayers() {
  const w = newWorld("world-a");
  for (const player of ["A","B","C"]) {
    join(w, player);
    found(w, player, "town-" + player);
    build(w, player, "town-" + player, "hut-" + player);
    accept(w, player, intro);
  }
  return w;
}

test("three owners, no building in a neighbour's town, unique buildings", () => {
  const w = threePlayers();
  assert.throws(() => build(w,"A","town-B","barn"), /owner/);
  assert.throws(() => build(w,"B","town-B","hut-A"), /conflict/);
  assert.throws(() => found(w,"B","town-C"), /conflict/);
  const view = privateView(w,"B");
  assert.deepEqual(view.settlement, {id:"town-B", buildings:["hut-B"]});
  view.settlement.buildings.push("client-only");
  assert.deepEqual(privateView(w,"B").settlement.buildings, ["hut-B"]);
});

test("players can be in three different stages of the same campaign", () => {
  const w = threePlayers();
  advance(w,"A",intro.id,0,"talk");
  advance(w,"B",intro.id,0,"talk");
  advance(w,"A",intro.id,1,"report");
  assert.ok(accept(w,"A",chapter2));
  assert.throws(() => accept(w,"B",chapter2), /prerequisite/);
  assert.deepEqual(["A","B","C"].map(p => privateView(w,p).journal[0].next),[2,1,0]);
  assert.ok(accept(w,"C",side));
  advance(w,"C",side.id,0,"deliver");
  assert.deepEqual(privateView(w,"A").rewards,[intro.id]);
  assert.deepEqual(privateView(w,"B").rewards,[]);
  assert.deepEqual(privateView(w,"C").rewards,[side.id]);
});

test("restart, different join order, duplicate events and one reward per player", () => {
  const w = threePlayers();
  assert.equal(advance(w,"A",intro.id,1,"report"), false);
  assert.equal(advance(w,"A",intro.id,0,"other"), false);
  advance(w,"A",intro.id,0,"talk");
  const snapshot = JSON.stringify(w);
  assert.throws(() => restore(snapshot, "world-b"), /wrong world/);
  const loaded = restore(snapshot,"world-a");
  for (const p of ["C","A","B"]) assert.deepEqual(join(loaded,p), privateView(w,p));
  assert.equal(advance(loaded,"A",intro.id,0,"talk"), false);
  advance(loaded,"A",intro.id,1,"report");
  const again = restore(JSON.stringify(loaded),"world-a");
  assert.equal(accept(again,"A",intro),false);
  assert.equal(advance(again,"A",intro.id,1,"report"),false);
  for (const p of ["B","C"]) {
    advance(again,p,intro.id,0,"talk");
    advance(again,p,intro.id,1,"report");
  }
  for (const p of ["A","B","C"]) assert.deepEqual(privateView(again,p).rewards,[intro.id]);
});

test("fourth player joins later without inheriting anything", () => {
  const w = threePlayers();
  assert.throws(() => join(w," "), /ID/);
  assert.throws(() => privateView(w,"D"), /unknown/);
  assert.deepEqual(join(w,"D"), {playerId:"D",settlement:null,journal:[],rewards:[]});
  assert.throws(() => found(w,"D","town-A"), /conflict/);
  assert.ok(found(w,"D","town-D"));
  assert.equal(w.players.length,4);
});

test("only the owner's confirmed construction advances their active task", () => {
  const w = threePlayers();
  const task = {id:"farm", stages:["build:coop","report"]};
  accept(w,"A",task);
  accept(w,"B",task);
  assert.equal(advance(w,"A","farm",0,"build:coop"),false);
  assert.throws(() => constructionCompleted(w,"A","town-B","coop-A","coop"), /owner/);
  assert.deepEqual(constructionCompleted(w,"A","town-A","mill","mill"),[]);
  assert.deepEqual(constructionCompleted(w,"A","town-A","coop-A","coop"),["farm"]);
  assert.throws(() => constructionCompleted(w,"B","town-B","coop-A","coop"), /conflict/);
  assert.equal(advance(w,"A","farm",1,"report"),true);
  assert.equal(advance(w,"B","farm",1,"report"),false);
  const loaded = restore(JSON.stringify(w),"world-a");
  for (const p of ["C","B","A"]) join(loaded,p);
  assert.deepEqual(privateView(loaded,"A").rewards,["farm"]);
  assert.equal(privateView(loaded,"B").journal.find(q => q.questId === "farm").next,0);
  assert.equal(privateView(loaded,"C").journal.some(q => q.questId === "farm"),false);
  assert.ok(accept(loaded,"C",task));
  assert.deepEqual(constructionCompleted(loaded,"B","town-B","coop-B","coop"),["farm"]);
  assert.deepEqual(constructionCompleted(loaded,"C","town-C","coop-C","coop"),["farm"]);
});

test("replayed construction cannot count twice across restarts", () => {
  const w = threePlayers();
  accept(w,"A",{id:"farming", stages:["build:coop","build:coop"]});
  constructionCompleted(w,"A","town-A","first","coop");
  const loaded = restore(JSON.stringify(w),"world-a");
  assert.deepEqual(constructionCompleted(loaded,"A","town-A","first","coop"),[]);
  assert.deepEqual(privateView(loaded,"A").rewards,[]);
  assert.deepEqual(constructionCompleted(loaded,"A","town-A","second","coop"),["farming"]);
  assert.deepEqual(privateView(loaded,"A").rewards,["farming"]);
});
