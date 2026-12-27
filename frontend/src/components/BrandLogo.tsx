import { Link } from "react-router-dom";

/**
 * The İzMet logo, unmodified. `inverse` swaps navy/white for use on the
 * navy sidebar; `mark` is the favicon, used where the wordmark won't fit.
 */
export function BrandLogo({
  variant = "default",
  className = "h-10",
  to = "/"
}: {
  variant?: "default" | "inverse" | "mark";
  className?: string;
  to?: string | null;
}) {
  const src =
    variant === "inverse" ? "/brand/izmet-logo-inverse.png" : variant === "mark" ? "/favicon-32.png" : "/brand/izmet-logo.png";
  const img = <img alt="İzMet" className={`w-auto ${className}`} src={src} />;
  if (to === null) return img;
  return (
    <Link to={to} className="inline-flex shrink-0 items-center" aria-label="İzMet">
      {img}
    </Link>
  );
}
