import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
// Bundled copies of the approved uploaded logo, so it also loads inside the
// installed phone app and on any host, not only where the asset CDN is served.
import logoLight from "@/assets/brand/prescriblycare-logo-light.png";
import logoDark from "@/assets/brand/prescriblycare-logo-dark.png";
import iconSrc from "@/assets/brand/prescriblycare-icon.png";

interface LogoProps {
  size?: "sm" | "md" | "lg";
  withLink?: boolean;
  className?: string;
  priority?: boolean;
  compact?: boolean;
  /** Always on a dark surface (white wordmark). */
  onDark?: boolean;
  /** Surface that is dark in light mode and light in dark mode (e.g. the footer). */
  inverse?: boolean;
}

export const Logo = ({
  size = "md",
  withLink = false,
  className,
  priority = false,
  compact = false,
  onDark = false,
  inverse = false,
}: LogoProps) => {
  const heightCls = size === "sm" ? "h-10" : size === "lg" ? "h-24" : "h-14";
  const base = cn(
    "w-auto max-w-none object-contain shrink-0",
    compact ? "h-9 w-9" : heightCls,
    className,
  );
  const common = {
    alt: "PrescriblyCare logo",
    width: compact ? 64 : 449,
    height: compact ? 64 : 289,
    loading: priority ? ("eager" as const) : ("lazy" as const),
    fetchPriority: priority ? ("high" as const) : undefined,
    decoding: "async" as const,
  };

  let Img: JSX.Element;
  if (compact) {
    Img = <img src={iconSrc} {...common} className={base} />;
  } else if (onDark) {
    Img = <img src={logoDark} {...common} className={base} />;
  } else {
    // Wordmark colour follows the theme so it never blends into the background.
    const lightModeSrc = inverse ? logoDark : logoLight;
    const darkModeSrc = inverse ? logoLight : logoDark;
    Img = (
      <>
        <img src={lightModeSrc} {...common} className={cn(base, "dark:hidden")} />
        <img src={darkModeSrc} {...common} alt="" aria-hidden="true" className={cn(base, "hidden dark:block")} />
      </>
    );
  }

  if (withLink) {
    return (
      <Link to="/" aria-label="PrescriblyCare home" className="flex items-center shrink-0">
        {Img}
      </Link>
    );
  }

  return <span className="inline-flex items-center shrink-0">{Img}</span>;
};
