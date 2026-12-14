import Image from "next/image";
import appIcon from "@/app/icon.jpg";

type BrandLogoProps = {
  size?: "sm" | "md" | "lg";
  layout?: "horizontal" | "vertical";
  showText?: boolean;
};

const iconSizes = {
  sm: { px: 36, className: "h-9 w-9 rounded-xl" },
  md: { px: 44, className: "h-11 w-11 rounded-xl" },
  lg: { px: 56, className: "h-14 w-14 rounded-2xl" },
};

const textSizes = {
  sm: "text-base",
  md: "text-lg",
  lg: "text-xl",
};

export function BrandLogo({
  size = "md",
  layout = "horizontal",
  showText = true,
}: BrandLogoProps) {
  const { px, className } = iconSizes[size];
  const isVertical = layout === "vertical";

  return (
    <div
      className={
        isVertical
          ? "flex flex-col items-center gap-3 text-center"
          : "flex items-center gap-2.5"
      }
    >
      <div
        className={`relative shrink-0 overflow-hidden ring-1 ring-blue-900/10 shadow-md shadow-blue-900/15 ${className}`}
      >
        <Image
          src={appIcon}
          alt="NoteSpace app icon"
          width={px}
          height={px}
          priority
          className="h-full w-full object-cover"
        />
      </div>

      {showText && (
        <span
          className={`font-semibold tracking-tight text-slate-900 ${textSizes[size]}`}
        >
          Note
          <span className="bg-gradient-to-r from-sky-500 via-blue-600 to-indigo-600 bg-clip-text text-transparent">
            Space
          </span>
        </span>
      )}
    </div>
  );
}
