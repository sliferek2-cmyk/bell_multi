// Executable specification only. No Bellwright API, network or real save files.
// Events here represent facts already verified by a server, never client requests.
const id = value => {
  if (typeof value !== "string" || !value.trim()) throw Error("missing stable ID");
  return value;
};

export function newWorld(worldId) {
  return {version: 1, worldId: id(worldId), players: []};
}

export function restore(json, expectedWorldId) {
  const state = JSON.parse(json);
  if (state.version !== 1 || state.worldId !== id(expectedWorldId)) throw Error("wrong world or version");
  return state;
}

function profile(state, playerId) {
  id(playerId);
  const player = state.players.find(p => p.playerId === playerId);
  if (!player) throw Error("unknown player");
  return player;
}

// The hypothetical adapter would send this only to the authenticated owner.
export function privateView(state, playerId) {
  return structuredClone(profile(state, playerId));
}

export function join(state, playerId) {
  id(playerId);
  if (!state.players.some(p => p.playerId === playerId)) {
    state.players.push({playerId, settlement: null, journal: [], rewards: []});
  }
  return privateView(state, playerId);
}

export function found(state, playerId, settlementId) {
  const p = profile(state, playerId);
  id(settlementId);
  if (p.settlement?.id === settlementId) return false;
  if (p.settlement || state.players.some(other => other.settlement?.id === settlementId))
    throw Error("settlement conflict");
  p.settlement = {id: settlementId, buildings: []};
  return true;
}

export function build(state, playerId, settlementId, buildingId) {
  const p = profile(state, playerId);
  if (p.settlement?.id !== id(settlementId)) throw Error("not the owner");
  id(buildingId);
  if (p.settlement.buildings.includes(buildingId)) return false;
  if (state.players.some(other => other.settlement?.buildings.includes(buildingId)))
    throw Error("building conflict");
  p.settlement.buildings.push(buildingId);
  return true;
}

// The same definitions can be used by everyone. All stage and reward data
// belong to a profile. No global flag can advance another player's journal.
export function accept(state, playerId, definition) {
  const p = profile(state, playerId);
  const questId = id(definition.id);
  if (p.journal.some(q => q.questId === questId)) return false;
  for (const required of definition.requires ?? []) {
    if (!p.journal.some(q => q.questId === required && q.done))
      throw Error("missing prerequisite");
  }
  if (!Array.isArray(definition.stages) || !definition.stages.length)
    throw Error("empty quest");
  const stages = definition.stages.map(id);
  p.journal.push({questId, stages, next: 0, done: false});
  return true;
}

export function advance(state, playerId, questId, stageIndex, objective) {
  const p = profile(state, playerId);
  if (typeof objective === "string" && objective.startsWith("build:")) return false;
  return applyStage(p, questId, stageIndex, objective);
}

function applyStage(p, questId, stageIndex, objective) {
  const quest = p.journal.find(q => q.questId === id(questId));
  if (!quest) throw Error("quest not accepted");
  if (quest.done || stageIndex !== quest.next || quest.stages[quest.next] !== objective)
    return false;
  quest.next++;
  if (quest.next === quest.stages.length) {
    quest.done = true;
    // A receipt in this model, not an item or currency in the game.
    p.rewards.push(quest.questId);
  }
  return true;
}

// A server-confirmed completion, not the initial placement of a building.
// One building can satisfy one current step in each eligible personal quest.
// Never infer the builder from the closest character or from the shared faction.
export function constructionCompleted(state, playerId, settlementId, buildingId, kind) {
  const objective = "build:" + id(kind);
  const p = profile(state, playerId);
  if (!build(state, playerId, settlementId, buildingId)) return [];
  const advanced = [];
  for (const q of p.journal) {
    if (applyStage(p,q.questId,q.next,objective)) advanced.push(q.questId);
  }
  return advanced;
}
