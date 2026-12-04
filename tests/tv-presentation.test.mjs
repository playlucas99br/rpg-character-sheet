import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { resolveTVSlide } from "../lib/tabletop/tv-presentation.ts";
import TVSlideContent from "../components/tabletop/tv-slide.tsx";

const sheets = [
  { id: "hero", campaignId: "a", name: "Agente", portraitAssetId: "portrait", notes: "private hero" },
  { id: "monster", campaignId: "a", name: "Criatura secreta", resources: { hp: { current: 9 } } },
  { id: "foreign", campaignId: "b", name: "Outro grupo" },
];
const encounter = { id: "combat", campaignId: "a", name: "Nome privado", status: "active", round: 1, currentParticipantId: "hero",
  participants: [{ sheetId: "hero", name: "Nome antigo", initiative: 18 }, { sheetId: "monster", initiative: 12 }] };
const clue = { id: "clue", campaignId: "a", visibility: "table", content: { kind: "clue", title: "Bilhete", body: "À meia-noite", gmNotes: "assassino secreto" } };

test("TV exposes only selected participants and tracks the current turn and round", () => {
  const selection = { kind: "initiative", encounterId: "combat", participantIds: ["hero"] };
  const slide = resolveTVSlide("a", selection, [encounter], sheets, []);
  assert.deepEqual(slide, { kind: "initiative", title: "Ordem de iniciativa", round: 1, participants: [{ id: "hero", name: "Agente", initiative: 18, active: true }] });
  const advanced = resolveTVSlide("a", selection, [{ ...encounter, currentParticipantId: "monster", round: 2 }], sheets, []);
  assert.equal(advanced.round, 2);
  assert.equal(advanced.participants[0].active, false);
  for (const status of ["finished", "draft"]) assert.equal(resolveTVSlide("a", selection, [{ ...encounter, status }], sheets, []), null);
  assert.equal(resolveTVSlide("b", selection, [encounter], sheets, []), null);
  assert.equal(resolveTVSlide("a", { ...selection, participantIds: ["foreign"] }, [encounter], sheets, []), null);
});

test("retracting or removing a clue clears the TV and private notes never enter the slide", () => {
  const selection = { kind: "clue", recordId: clue.id };
  const slide = resolveTVSlide("a", selection, [], sheets, [clue]);
  assert.deepEqual(slide, { kind: "clue", title: "Bilhete", body: "À meia-noite" });
  const markup = renderToStaticMarkup(React.createElement(TVSlideContent, { slide }));
  assert.ok(!markup.includes("assassino"));
  assert.match(markup, /À meia-noite/);
  assert.equal(resolveTVSlide("a", selection, [], sheets, [{ ...clue, visibility: "gm" }]), null);
  assert.equal(resolveTVSlide("b", selection, [], sheets, [clue]), null);
  assert.equal(resolveTVSlide("a", selection, [], sheets, []), null);
  assert.equal(resolveTVSlide("a", selection, [], sheets, [{ ...clue, content: { ...clue.content, kind: "npc" } }]), null);
});

test("portrait selection projects only the current campaign's name and image", () => {
  const selection = { kind: "portrait", sheetId: "hero" };
  assert.deepEqual(resolveTVSlide("a", selection, [], sheets, []), { kind: "portrait", title: "Agente", portraitAssetId: "portrait" });
  assert.equal(resolveTVSlide("b", selection, [], sheets, []), null);
  assert.equal(resolveTVSlide("a", selection, [], [], []), null);
  const markup = renderToStaticMarkup(React.createElement(TVSlideContent, { slide: { kind: "portrait", title: "Agente" } }));
  assert.match(markup, /Retrato sem imagem/);
});
