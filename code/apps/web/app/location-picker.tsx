"use client";

import { useState } from "react";
import type { Space } from "@/lib/api";

/**
 * Escolha do local a partir do catálogo de espaços (US-30). A pessoa escolhe o
 * edifício e, se souber, uma ou mais salas. Só o edifício, ou mais do que uma sala,
 * dá um local aproximado. Sem catálogo, aceita o local em texto livre.
 */
export function LocationPicker({ spaces }: { spaces: Space[] | null }) {
  const [building, setBuilding] = useState("");

  if (!spaces || spaces.length === 0) {
    return (
      <>
        <label htmlFor="location-text">Onde o perdeste?</label>
        <input
          id="location-text"
          name="locationText"
          maxLength={200}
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
              <input type="checkbox" name="rooms" value={room.code} />
              {room.name}
            </label>
          ))}
        </fieldset>
      )}
    </>
  );
}
