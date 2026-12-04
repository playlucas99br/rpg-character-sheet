import { database } from "./persistence";
import { GameError } from "./errors";
import { recordActionSchema, sessionSchema, type CampaignRecord } from "./session-journal";

export async function recordsFor(userId: string): Promise<CampaignRecord[]> {
  const { results } = await database().prepare("SELECT r.* FROM campaign_records r JOIN memberships m ON m.campaign_id=r.campaign_id WHERE m.user_id=? AND (m.role='gm' OR r.visibility='table')").bind(userId)
    .all<{id: string; campaign_id: string; data: string; visibility: CampaignRecord["visibility"]; version: number}>();
  return results.map(row => ({
    id: row.id, campaignId: row.campaign_id, content: sessionSchema.parse(JSON.parse(row.data)), visibility: row.visibility, version: row.version,
  }));
}

export async function mutateRecord(userId: string, input: Record<string, unknown>) {
  const change = recordActionSchema.parse(input);
  const db = database();
  const role = await db.prepare("SELECT role FROM memberships WHERE campaign_id=? AND user_id=?").bind(change.campaignId, userId).first<{role: string}>();
  if (role?.role !== "gm") throw new GameError("Somente o mestre pode alterar o diário.", 403);
  if (change.action === "create_campaign_record") {
    const id = crypto.randomUUID();
    await db.prepare("INSERT INTO campaign_records (id,campaign_id,data,visibility,version) VALUES (?,?,?,'gm',1)")
      .bind(id, change.campaignId, JSON.stringify(change.content)).run();
    return { id };
  }
  const statement = change.action === "update_campaign_record"
    ? db.prepare("UPDATE campaign_records SET data=?,version=version+1 WHERE id=? AND campaign_id=? AND version=?")
      .bind(JSON.stringify(change.content), change.recordId, change.campaignId, change.version)
    : db.prepare("UPDATE campaign_records SET visibility=?,version=version+1 WHERE id=? AND campaign_id=? AND version=?")
      .bind(change.visibility, change.recordId, change.campaignId, change.version);
  if (!(await statement.run()).meta.changes) throw new GameError("O registro mudou. Reabra a versão atual.", 409);
  return { id: change.recordId };
}
