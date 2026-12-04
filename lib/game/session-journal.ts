import { z } from "zod";
import type { Workspace } from "./types";
import { randomId } from "./id";
import { npcSchema, clueSchema, publicRevelation } from "./revelations";
import { GameError } from "./errors";

export const sessionSchema = z.object({
  kind: z.literal("session"),
  title: z.string().trim().min(1).max(100),
  date: z.string().date().refine(date => !date.startsWith("0000")),
  summary: z.string().trim().max(6000),
  events: z.string().trim().max(8000),
  objectives: z.string().trim().max(4000),
});
export type SessionContent = z.infer<typeof sessionSchema>;
export const recordContentSchema = z.discriminatedUnion("kind", [sessionSchema, npcSchema, clueSchema]);
export type RecordContent = z.infer<typeof recordContentSchema>;
export type CampaignRecord = {
  id: string;
  campaignId: string;
  content: RecordContent;
  visibility: "gm" | "table";
  version: number;
};
const identity = z.object({ campaignId: z.string().min(1).max(100) });
const existing = identity.extend({ recordId: z.string().min(1).max(100), version: z.number().int().positive() });
export const recordActionSchema = z.discriminatedUnion("action", [
  identity.extend({ action: z.literal("create_campaign_record"), content: recordContentSchema }),
  existing.extend({ action: z.literal("update_campaign_record"), content: recordContentSchema }),
  existing.extend({ action: z.literal("set_record_visibility"), visibility: z.enum(["gm", "table"]) }),
]);
export function isRecordAction(action: unknown) {
  return recordActionSchema.options.some(option => option.shape.action.value === action);
}
export function orderedSessions(records: CampaignRecord[], campaignId: string) {
  return records.filter((record): record is CampaignRecord & { content: SessionContent } => record.campaignId === campaignId && record.content.kind === "session").sort((a,b) =>
    b.content.date.localeCompare(a.content.date) || a.content.title.localeCompare(b.content.title,"pt-BR") || a.id.localeCompare(b.id));
}
export function mutateDemoRecord(state: Workspace, input: Record<string, unknown>) {
  const change = recordActionSchema.parse(input);
  if (!state.campaigns.some(c => c.id === change.campaignId && c.role === "gm")) throw new GameError("Somente o mestre pode alterar os registros.", 403);
  const records = state.records ??= [];
  if (change.action === "create_campaign_record") {
    validateLinkedSheet(state, change.campaignId, change.content);
    const id = randomId();
    records.push({ id, campaignId: change.campaignId, content: change.content, version: 1, visibility: "gm" });
    return { id };
  }
  const record = records.find(r => r.id === change.recordId && r.campaignId === change.campaignId);
  if (!record || record.version !== change.version) throw new GameError("O registro mudou. Reabra a versão atual.", 409);
  if (change.action === "update_campaign_record") {
    if (change.content.kind !== record.content.kind) throw new GameError("O tipo do registro deve ser mantido.");
    validateLinkedSheet(state, change.campaignId, change.content);
    record.content = change.content;
  }
  else record.visibility = change.visibility;
  record.version++;
  return { id: record.id };
}


export function publicRecord(record: CampaignRecord): CampaignRecord {
  return { ...record, content: record.content.kind === "session" ? record.content : publicRevelation(record.content) };
}

function validateLinkedSheet(state: Workspace, campaignId: string, content: RecordContent) {
  if (content.kind === "npc" && content.sheetId && !state.sheets.some(sheet => sheet.id === content.sheetId && sheet.campaignId === campaignId)) {
    throw new GameError("A ficha vinculada precisa pertencer a esta campanha.", 403);
  }
}
