"use client";

import { useState } from "react";
import type { TVSlide } from "../../lib/tabletop/tv-presentation";

export default function TVSlideContent({ slide }: { slide: TVSlide }) {
  const [failedPortrait, setFailedPortrait] = useState<string>();
  return <section className={"vtt-tv-slide vtt-tv-" + slide.kind} aria-label="Conteúdo apresentado">
    <h1>{slide.title}</h1>
    {slide.kind === "clue" && <p>{slide.body}</p>}
    {slide.kind === "portrait" && (slide.portraitAssetId && failedPortrait !== slide.portraitAssetId
      ? <img src={"/api/media/image?assetId=" + encodeURIComponent(slide.portraitAssetId)} alt={slide.title} referrerPolicy="no-referrer" onError={() => setFailedPortrait(slide.portraitAssetId)} />
      : <div className="vtt-tv-initial" aria-label="Retrato sem imagem">{slide.title.slice(0, 1)}</div>)}
    {slide.kind === "initiative" && <>
      <p>Rodada {slide.round}</p>
      <ol>{slide.participants.map(participant => <li key={participant.id} aria-current={participant.active ? "step" : undefined}>
        <span>{participant.name}</span><strong>{participant.initiative}</strong>{participant.active && <span>Turno atual</span>}
      </li>)}</ol>
    </>}
  </section>;
}
