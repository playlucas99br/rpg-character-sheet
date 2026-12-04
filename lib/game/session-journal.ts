import { z } from "zod";
import type { Workspace } from "./types";
import { randomId } from "./id";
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
export type CampaignRecord = {
  id: string;
  campaignId: string;
  content: SessionContent;
  visibility: "gm" | "table";
  version: number;
};
const identity = z.object({ campaignId: z.string().min(1).max(100) });
const existing = identity.extend({ recordId: z.string().min(1).max(100), version: z.number().int().positive() });
export const recordActionSchema = z.discriminatedUnion("action", [
  identity.extend({ action: z.literal("create_campaign_record"), content: sessionSchema }),
  existing.extend({ action: z.literal("update_campaign_record"), content: sessionSchema }),
  existing.extend({ action: z.literal("set_record_visibility"), visibility: z.enum(["gm", "table"]) }),
]);
export function isRecordAction(action: unknown) {
  return recordActionSchema.options.some(option => option.shape.action.value === action);
}
export function orderedSessions(records: CampaignRecord[], campaignId: string) {
  return records.filter(record => record.campaignId === campaignId).sort((a,b) =>
    b.content.date.localeCompare(a.content.date) || a.content.title.localeCompare(b.content.title,"pt-BR") || a.id.localeCompare(b.id));
}
export function mutateDemoRecord(state: Workspace, input: Record<string, unknown>) {
  const change = recordActionSchema.parse(input);
  if (!state.campaigns.some(c => c.id === change.campaignId && c.role === "gm")) throw new GameError("Somente o mestre pode alterar o diário.", 403);
  const records = state.records ??= [];
  if (change.action === "create_campaign_record") {
    const id = randomId();
    records.push({ id, campaignId: change.campaignId, content: change.content, version: 1, visibility: "gm" });
    return { id };
  }
  const record = records.find(r => r.id === change.recordId && r.campaignId === change.campaignId);
  if (!record || record.version !== change.version) throw new GameError("O registro mudou. Reabra a versão atual.", 409);
  if (change.action === "update_campaign_record") record.content = change.content;
  else record.visibility = change.visibility;
  record.version++;
  return { id: record.id };
}
