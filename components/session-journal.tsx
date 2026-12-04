"use client";

import { useState } from "react";
import type { Campaign } from "../lib/game/types";
import { orderedSessions, type CampaignRecord, type SessionContent } from "../lib/game/session-journal";
import { Button, Field, Modal } from "./ui";

type Editor = { content: SessionContent; record?: CampaignRecord };
const fields = [
  ["summary", "Resumo", 6000], ["events", "Acontecimentos", 8000], ["objectives", "Objetivos", 4000],
] as const;

export default function SessionJournal({ campaign, records, busy, onAction }: {
  campaign: Campaign; records: CampaignRecord[]; busy: boolean;
  onAction: (input: Record<string, unknown>) => Promise<unknown>;
}) {
  const [editor, setEditor] = useState<Editor | null>(null);
  const gm = campaign.role === "gm";
  const sessions = orderedSessions(records, campaign.id).filter(r => gm || r.visibility === "table");
  function create() {
    const now = new Date();
    const date = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0,10);
    setEditor({ content: { kind: "session", title: "", date, summary: "", events: "", objectives: "" } });
  }
  function update(key: keyof Omit<SessionContent,"kind">, value: string) {
    setEditor(previous => previous && ({...previous, content: {...previous.content, [key]: value}}));
  }
  return <section className="panel session-journal">
    <h2>Diário de sessões</h2>
    {gm && <Button onClick={create} disabled={busy}>Registrar sessão</Button>}
    {!sessions.length && <p>{gm ? "Nenhuma sessão registrada." : "O mestre ainda não compartilhou sessões."}</p>}
    {sessions.map(record => <article key={record.id}>
      <time dateTime={record.content.date}>{record.content.date.split("-").reverse().join("/")}</time>
      <h3>{record.content.title}</h3>
      {fields.map(([key,label]) => record.content[key] && <div key={key}><strong>{label}</strong><p>{record.content[key]}</p></div>)}
      {gm && <div className="journal-actions">
        <span>{record.visibility === "gm" ? "Só o mestre" : "Visível aos jogadores"}</span>
        <Button variant="secondary" disabled={busy} onClick={() => setEditor({ content: record.content, record })}>Editar</Button>
        <Button variant="secondary" disabled={busy} onClick={() => void onAction({
          action: "set_record_visibility", campaignId: campaign.id, recordId: record.id, version: record.version,
          visibility: record.visibility === "gm" ? "table" : "gm",
        })}>{record.visibility === "gm" ? "Compartilhar com jogadores" : "Recolher sessão"}</Button>
      </div>}
    </article>)}
    {gm && editor && <Modal title={editor.record ? "Editar sessão" : "Registrar sessão"} onClose={() => { if (!busy) setEditor(null); }}>
      <form onSubmit={async e => {
        e.preventDefault();
        if (busy) return;
        const result = await onAction({
          ...(editor.record ? { action: "update_campaign_record", recordId: editor.record.id, version: editor.record.version }
            : { action: "create_campaign_record" }), campaignId: campaign.id, content: editor.content,
        });
        if (result) setEditor(null);
      }}>
        <div className="modal-body">
          <Field label="Título"><input required maxLength={100} value={editor.content.title} onChange={e => update("title",e.target.value)} /></Field>
          <Field label="Data da sessão"><input required type="date" value={editor.content.date} onChange={e => update("date",e.target.value)} /></Field>
          {fields.map(([key,label,limit]) => <Field key={key} label={label}><textarea maxLength={limit} value={editor.content[key]} onChange={e => update(key,e.target.value)} /></Field>)}
        </div>
        <div className="modal-footer"><Button type="submit" disabled={busy}>{editor.record ? "Salvar alterações" : "Salvar sessão privada"}</Button></div>
      </form>
    </Modal>}
  </section>;
}
