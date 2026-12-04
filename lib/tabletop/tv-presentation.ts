import type { Encounter, Sheet } from "../game/types";
import type { CampaignRecord } from "../game/session-journal";

export type TVSelection =
  | { kind: "initiative"; encounterId: string; participantIds: string[] }
  | { kind: "portrait"; sheetId: string }
  | { kind: "clue"; recordId: string };

export type TVSlide =
  | { kind: "initiative"; title: string; round: number; participants: { id: string; name: string; initiative: number; active: boolean }[] }
  | { kind: "portrait"; title: string; portraitAssetId?: string }
  | { kind: "clue"; title: string; body: string };

/** Resolve IDs against current campaign state on every render, so a retraction clears the TV. */
export function resolveTVSlide(
  campaignId: string, selection: TVSelection | null, encounters: readonly Encounter[],
  sheets: readonly Sheet[], records: readonly CampaignRecord[],
): TVSlide | null {
  if (!selection) return null;
  const campaignSheets = sheets.filter(sheet => sheet.campaignId === campaignId);
  if (selection.kind === "portrait") {
    const sheet = campaignSheets.find(entry => entry.id === selection.sheetId);
    return sheet ? { kind: "portrait", title: sheet.name, portraitAssetId: sheet.portraitAssetId } : null;
  }
  if (selection.kind === "clue") {
    const record = records.find(entry => entry.id === selection.recordId && entry.campaignId === campaignId && entry.visibility === "table");
    if (record?.content.kind !== "clue") return null;
    return { kind: "clue", title: record.content.title, body: record.content.body };
  }
  const encounter = encounters.find(entry => entry.id === selection.encounterId && entry.campaignId === campaignId && entry.status === "active");
  if (!encounter) return null;
  const participants = encounter.participants.flatMap(participant => {
    const sheet = campaignSheets.find(entry => entry.id === participant.sheetId);
    if (!sheet || !selection.participantIds.includes(sheet.id)) return [];
    return [{
      id: sheet.id, name: sheet.name, initiative: participant.initiative,
      active: encounter.currentParticipantId === sheet.id,
    }];
  });
  return participants.length ? { kind: "initiative", title: "Ordem de iniciativa", round: encounter.round, participants } : null;
}
