// Etiqueta de bagagem: a que se prende aos objetos guardados nos perdidos e achados.
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden="true"
    >
      <path d="M10 3h12l5 6v20H5V9z" />
      <circle cx="16" cy="9" r="2.2" />
      <path d="M10 17h12M10 22h8" />
    </svg>
  );
}
