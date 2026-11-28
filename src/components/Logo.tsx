import { useBranding } from "../contexts/BrandingContext";

export default function Logo({
  size = "md",
  vertical = false,
  hideText = false,
}: {
  size?: "sm" | "md" | "lg" | "xl" | "2xl";
  vertical?: boolean;
  hideText?: boolean;
}) {
  const { branding } = useBranding();

  const containerSize = {
    sm: "w-10 h-10 sm:w-12 sm:h-12",
    md: "w-8 h-8 sm:w-16 sm:h-16",
    lg: "w-16 h-16 sm:w-24 sm:h-24",
    xl: "w-32 h-32 sm:w-56 sm:h-56",
    "2xl": "w-48 h-48 sm:w-72 sm:h-72",
  }[size];

  const titleSize = {
    sm: "text-sm",
    md: "text-xl",
    lg: "text-3xl",
    xl: "text-6xl",
    "2xl": "text-7xl",
  }[size];

  return (
    <div
      className={`flex ${
        vertical ? "flex-col items-center" : "items-center"
      } gap-3 sm:gap-4`}
    >
      {/* Logo Image */}
      <div
        className={`relative ${containerSize} flex items-center justify-center shrink-0`}
      >
        {/* Official GR Studios Music logo from websites/music/public.
            The previous logo-96/logo-192.webp files were copies of the
            GR Legal logo and are not part of the Music website. */}
        <img
          src={`${import.meta.env.BASE_URL}android-chrome-192x192.png`}
          srcSet={`${import.meta.env.BASE_URL}android-chrome-192x192.png 1x, ${import.meta.env.BASE_URL}android-chrome-512x512.png 2x`}
          alt={branding.siteName}
          className="w-[70%] h-[70%] object-contain"
          draggable={false}
          width="96"
          height="96"
          loading="eager"
          fetchPriority="high"
        />
      </div>

      {/* Branding Text */}
      {!hideText && (
        <div
          className={`hidden sm:flex flex-col ${
            vertical ? "items-center text-center" : ""
          }`}
        >
          <span
            className={`${titleSize} font-black uppercase tracking-wider text-white`}
          >
            {branding.siteName}
          </span>

          <span className="mt-1 text-xs uppercase tracking-[0.3em] text-yellow-300">
            {branding.tagline}
          </span>
        </div>
      )}
    </div>
  );
}
