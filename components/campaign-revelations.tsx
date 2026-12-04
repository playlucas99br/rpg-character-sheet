"use client";

import { useState } from "react";
import type { Campaign, Sheet } from "../lib/game/types";
import type { CampaignRecord } from "../lib/game/session-journal";
import { publicRevelation, type RevelationContent } from "../lib/game/revelations";
import { Button, Field, Modal } from "./ui";

type RevelationRecord = CampaignRecord & { content: RevelationContent };
type Editor = { content: RevelationContent; record?: RevelationRecord };
type Props = {
  campaign: Campaign;
  sheets: Sheet[];
  records: CampaignRecord[];
  busy: boolean;
  onAction: (input: Record<string, unknown>) => Promise<unknown>;
  onSheet: (id: string) => void;
};

function Description({ content }: { content: RevelationContent }) {
  return <><h3>{content.title}</h3><p>{content.body}</p></>;
}

export default function CampaignRevelations({ campaign, sheets, records, busy, onAction, onSheet }: Props) {
  const gm = campaign.role === "gm";
  const [editor, setEditor] = useState<Editor | null>(null);
  const [revealing, setRevealing] = useState<RevelationRecord | null>(null);
  const [error, setError] = useState("");
  const campaignSheets = sheets.filter(sheet => sheet.campaignId === campaign.id);
  const visible = records.filter((record): record is RevelationRecord =>
    record.campaignId === campaign.id && record.content.kind !== "session" && (gm || record.visibility === "table"),
  );

  function create(kind: RevelationContent["kind"]) {
    setError("");
    setEditor({ content: { kind, title: "", body: "", gmNotes: "" } });
  }
  function edit(record: RevelationRecord) {
    setError("");
    setEditor({ record, content: record.content });
  }
  function update(change: Partial<RevelationContent>) {
    setEditor(previous => previous && { ...previous, content: { ...previous.content, ...change } as RevelationContent });
  }
  async function changeVisibility(record: RevelationRecord) {
    if (busy) return;
    setError("");
    const result = await onAction({
      action: "set_record_visibility", campaignId: campaign.id, recordId: record.id, version: record.version,
      visibility: record.visibility === "gm" ? "table" : "gm",
    });
    if (result) setRevealing(null);
    else setError("A alteração não foi confirmada. Confira a versão atual do registro.");
  }

  return <section className="panel campaign-revelations">
    <h2>NPCs e pistas</h2>
    {gm && <div className="journal-actions">
      <Button disabled={busy} onClick={() => create("npc")}>Adicionar NPC</Button>
      <Button disabled={busy} onClick={() => create("clue")}>Adicionar pista</Button>
    </div>}
    {!visible.length && <p>{gm ? "Nenhum NPC ou pista registrado." : "O mestre ainda não revelou NPCs ou pistas."}</p>}
    {visible.map(record => <article key={record.id}>
      <span>{record.content.kind === "npc" ? "NPC" : "Pista"}</span>
      <Description content={publicRevelation(record.content)} />
      {gm && <>
        {record.content.gmNotes && <details><summary>Notas do mestre</summary><p>{record.content.gmNotes}</p></details>}
        {record.content.kind === "npc" && record.content.sheetId && (
          campaignSheets.some(sheet => record.content.kind === "npc" && sheet.id === record.content.sheetId)
            ? <Button variant="secondary" onClick={() => {
              if (record.content.kind === "npc" && record.content.sheetId) onSheet(record.content.sheetId);
            }}>Abrir ficha vinculada</Button>
            : <p>A ficha vinculada foi removida da campanha.</p>
        )}
        <div className="journal-actions">
          <span>{record.visibility === "gm" ? "Só o mestre" : "Revelado aos jogadores"}</span>
          <Button disabled={busy} variant="secondary" onClick={() => edit(record)}>Editar</Button>
          <Button disabled={busy} variant="secondary" onClick={() => {
            setError("");
            if (record.visibility === "gm") setRevealing(record);
            else void changeVisibility(record);
          }}>{record.visibility === "gm" ? "Revelar aos jogadores" : "Recolher registro"}</Button>
        </div>
      </>}
    </article>)}
    {error && <p className="form-error" role="alert">{error}</p>}
    {gm && editor && <Modal title={editor.record ? "Editar registro" : editor.content.kind === "npc" ? "Adicionar NPC" : "Adicionar pista"}
      onClose={() => { if (!busy) setEditor(null); }}>
      <form onSubmit={async event => {
        event.preventDefault();
        if (busy) return;
        setError("");
        const result = await onAction({
          action: editor.record ? "update_campaign_record" : "create_campaign_record",
          campaignId: campaign.id, recordId: editor.record?.id, version: editor.record?.version, content: editor.content,
        });
        if (result) setEditor(null);
        else setError("O salvamento não foi confirmado. Seu texto continua no formulário. Se houver conflito, copie o texto e reabra a versão atual.");
      }}>
        <div className="modal-body">
          <fieldset disabled={busy} className="revelation-fields">
            <Field label="Título"><input required maxLength={100} value={editor.content.title} onChange={event => update({ title: event.target.value })} /></Field>
            <Field label="Descrição para os jogadores"><textarea maxLength={12000} value={editor.content.body} onChange={event => update({ body: event.target.value })} /></Field>
            <Field label="Notas privadas do mestre"><textarea maxLength={12000} value={editor.content.gmNotes ?? ""} onChange={event => update({ gmNotes: event.target.value })} /></Field>
            {editor.content.kind === "npc" && <Field label="Ficha vinculada">
              <select value={editor.content.sheetId ?? ""} onChange={event => update({ sheetId: event.target.value || undefined })}>
                <option value="">Sem ficha vinculada</option>
                {editor.content.sheetId && !campaignSheets.some(sheet => editor.content.kind === "npc" && sheet.id === editor.content.sheetId) && <option value={editor.content.sheetId}>Ficha removida</option>}
                {campaignSheets.map(sheet => <option key={sheet.id} value={sheet.id}>{sheet.name}</option>)}
              </select>
            </Field>}
          </fieldset>
          {error && <p className="form-error" role="alert">{error}</p>}
        </div>
        <div className="modal-footer"><Button type="submit" disabled={busy}>{editor.record ? "Salvar alterações" : "Salvar registro privado"}</Button></div>
      </form>
    </Modal>}
    {gm && revealing && <Modal title="Revelar aos jogadores?" onClose={() => { if (!busy) setRevealing(null); }}>
      <div className="modal-body">
        <p>Os jogadores verão este conteúdo.</p>
        <div className="revelation-preview"><Description content={publicRevelation(revealing.content)} /></div>
        {error && <p className="form-error" role="alert">{error}</p>}
      </div>
      <div className="modal-footer"><Button disabled={busy} onClick={() => void changeVisibility(revealing)}>Confirmar revelação</Button></div>
    </Modal>}
  </section>;
}
