import type { FoundItemPhoto } from "@/lib/api";

/**
 * As fotos de um objeto (US-08.2), para o vigilante reconhecer o objeto. Cada uma abre
 * em tamanho real noutro separador. As imagens vêm da web, nunca da api diretamente.
 */
export function PhotoGallery({
  foundItemId,
  photos,
}: {
  foundItemId: string;
  photos: FoundItemPhoto[];
}) {
  if (photos.length === 0) {
    return <p className="muted">Ainda não há fotos deste objeto.</p>;
  }
  return (
    <ul className="photos">
      {photos.map((photo, index) => {
        const src = `/api/fotos/${foundItemId}/${photo.id}`;
        return (
          <li key={photo.id}>
            <a href={src} target="_blank" rel="noreferrer">
              {/* Imagens privadas e sem cache: o next/image não serve aqui. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt={`Foto ${index + 1} do objeto`} />
            </a>
          </li>
        );
      })}
    </ul>
  );
}
