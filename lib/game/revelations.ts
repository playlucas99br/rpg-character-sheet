import { z } from "zod";

const fields = {
  title: z.string().trim().min(1, "Informe o título.").max(100),
  body: z.string().trim().max(12000),
  gmNotes: z.string().trim().max(12000).optional(),
};
export const npcSchema = z.object({
  kind: z.literal("npc"), ...fields,
  sheetId: z.string().min(1).max(100).optional(),
});
export const clueSchema = z.object({ kind: z.literal("clue"), ...fields });
export type RevelationContent = z.infer<typeof npcSchema> | z.infer<typeof clueSchema>;

/** Share an explicit projection so added private fields stay private by default. */
export function publicRevelation(content: RevelationContent): RevelationContent {
  return { kind: content.kind, title: content.title, body: content.body };
}
