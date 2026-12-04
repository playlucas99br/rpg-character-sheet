"use client";

import { useState } from "react";
import type { Encounter, Sheet } from "../../lib/game/types";
import type { CampaignRecord } from "../../lib/game/session-journal";
import type { TVSelection } from "../../lib/tabletop/tv-presentation";

export default function TVControls({ encounters, sheets, records, onPresent }: {
  encounters: Encounter[];
  sheets: Sheet[];
  records: CampaignRecord[];
  onPresent: (selection: TVSelection) => void;
}) {
  const [kind, setKind] = useState<TVSelection["kind"]>("initiative");
  const [encounterId, setEncounterId] = useState("");
  const [participantIds, setParticipantIds] = useState<string[]>([]);
  const [sheetId, setSheetId] = useState("");
  const [recordId, setRecordId] = useState("");
  const active = encounters.filter(encounter => encounter.status === "active");
  const encounter = active.find(entry => entry.id === encounterId);
  const clues = records.filter(record => record.visibility === "table" && record.content.kind === "clue");
  const eligible = encounter?.participants.filter(participant => sheets.some(sheet => sheet.id === participant.sheetId)) ?? [];
  const selectedIds = eligible.filter(participant => participantIds.includes(participant.sheetId)).map(participant => participant.sheetId);
  let selection: TVSelection | null = null;
  if (kind === "initiative" && encounter && selectedIds.length) selection = { kind, encounterId, participantIds: selectedIds };
  if (kind === "portrait" && sheets.some(sheet => sheet.id === sheetId)) selection = { kind, sheetId };
  if (kind === "clue" && clues.some(record => record.id === recordId)) selection = { kind, recordId };

  return <section className="vtt-tv-settings" aria-label="Apresentação na TV">
    <h2>Apresentar na TV</h2>
    <label className="vtt-field"><span>Conteúdo</span>
      <select aria-label="Conteúdo" value={kind} onChange={event => setKind(event.target.value as TVSelection["kind"])}>
        <option value="initiative">Ordem de iniciativa</option>
        <option value="portrait">Retrato</option>
        <option value="clue">Pista revelada</option>
      </select>
    </label>
    {kind === "initiative" && <>
      <label className="vtt-field"><span>Encontro ativo</span>
        <select aria-label="Encontro ativo" value={encounter?.id ?? ""} onChange={event => { setEncounterId(event.target.value); setParticipantIds([]); }}>
          <option value="">Escolha um encontro</option>
          {active.map(entry => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
        </select>
      </label>
      {!active.length && <p className="vtt-caption">Inicie um encontro no painel do mestre para apresentar a iniciativa.</p>}
      {encounter && <fieldset className="vtt-tv-participants"><legend>Participantes que aparecerão na TV</legend>
        {eligible.map(participant => <label className="vtt-check" key={participant.sheetId}>
          <input type="checkbox" checked={participantIds.includes(participant.sheetId)} onChange={event => {
            const checked = event.target.checked;
            setParticipantIds(previous => checked ? [...previous, participant.sheetId] : previous.filter(id => id !== participant.sheetId));
          }} />{sheets.find(sheet => sheet.id === participant.sheetId)?.name}
        </label>)}
      </fieldset>}
    </>}
    {kind === "portrait" && <label className="vtt-field"><span>Retrato da ficha</span>
      <select aria-label="Retrato da ficha" value={sheets.some(sheet => sheet.id === sheetId) ? sheetId : ""} onChange={event => setSheetId(event.target.value)}>
        <option value="">Escolha uma ficha</option>
        {sheets.map(sheet => <option key={sheet.id} value={sheet.id}>{sheet.name}</option>)}
      </select>
    </label>}
    {kind === "clue" && <>
      <label className="vtt-field"><span>Pista revelada</span>
        <select aria-label="Pista revelada" value={clues.some(record => record.id === recordId) ? recordId : ""} onChange={event => setRecordId(event.target.value)}>
          <option value="">Escolha uma pista</option>
          {clues.map(record => <option key={record.id} value={record.id}>{record.content.title}</option>)}
        </select>
      </label>
      {!clues.length && <p className="vtt-caption">Revele uma pista na campanha para apresentá-la aqui.</p>}
    </>}
    <button type="button" className="vtt-primary" disabled={!selection} onClick={() => { if (selection) onPresent(selection); }}>Mostrar na TV</button>
  </section>;
}
