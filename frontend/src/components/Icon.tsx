/** Material Symbols glyph. Decorative by default; pass `label` when the icon is the only content. */
export function MaterialIcon({ name, className = "", label }: { name: string; className?: string; label?: string }) {
  return (
    <span
      className={`material-symbols-outlined ${className}`}
      aria-hidden={label ? undefined : true}
      aria-label={label}
      role={label ? "img" : undefined}
    >
      {name}
    </span>
  );
}
