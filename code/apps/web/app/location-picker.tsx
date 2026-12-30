"use client";

import { useState } from "react";
import type { Space } from "@/lib/api";

/**
 * Escolha do local a partir do catálogo de espaços (US-30). A pessoa escolhe o
 * edifício e, se souber, uma ou mais salas. Se o local não estiver na lista (o bar, o
 * parque), escreve-o em "Outro local". Sem catálogo, aceita só o local em texto livre.
 */
export function LocationPicker({
  spaces,
  initial,
}: {
  spaces: Space[] | null;
  /** Ao editar uma perda (US-07), o local já registado. */
  initial?: {
    building: string;
    rooms: string[];
    otherLocation: string;
    registeredOther?: string;
  };
}) {
  const [building, setBuilding] = useState(initial?.building ?? "");

  const registered = initial?.registeredOther && (
    <input
      type="hidden"
      name="registeredOther"
      value={initial.registeredOther}
    />
  );

  if (!spaces || spaces.length === 0) {
    return (
      <>
        {registered}
        <label htmlFor="other-location">Onde o perdeste?</label>
        <input
          id="other-location"
          name="otherLocation"
          maxLength={200}
          defaultValue={initial?.otherLocation}
          placeholder="Por exemplo: sala B201"
          aria-describedby="location-fallback"
        />
        <p id="location-fallback" className="hint">
          A lista de salas não está disponível agora: escreve o local.
        </p>
      </>
    );
  }

  const buildings = [...new Set(spaces.map((s) => s.building))].sort();
  const rooms = spaces.filter((s) => s.building === building);

  return (
    <>
      {registered}
      <label htmlFor="building">Em que edifício o perdeste?</label>
      <select
        id="building"
        name="building"
        value={building}
        onChange={(e) => setBuilding(e.target.value)}
      >
        <option value="">Não sei</option>
        {buildings.map((b) => (
          <option key={b} value={b}>
            Bloco {b}
          </option>
        ))}
      </select>

      {building && (
        <fieldset className="rooms">
          <legend>
            Em que sala? Escolhe uma ou mais; se não souberes, deixa em branco.
          </legend>
          {rooms.map((room) => (
            <label key={room.code} className="room">
              <input
                type="checkbox"
                name="rooms"
                value={room.code}
                defaultChecked={initial?.rooms.includes(room.code)}
              />
              {room.name}
            </label>
          ))}
        </fieldset>
      )}

      <label htmlFor="other-location">Outro local</label>
      <input
        id="other-location"
        name="otherLocation"
        maxLength={200}
        defaultValue={initial?.otherLocation}
        placeholder="Por exemplo: bar do Bloco B, parque de estacionamento"
        aria-describedby="other-location-hint"
      />
      <p id="other-location-hint" className="hint">
        Se o local não estiver na lista, ou se o perdeste pelo caminho.
      </p>
    </>
  );
}
