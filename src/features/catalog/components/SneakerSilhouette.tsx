import type { AnkleProfile } from "@/lib/domain/product";

interface SneakerSilhouetteProps {
  name: string;
  ankleProfile: AnkleProfile;
  primaryColor: string;
  secondaryColors: string[];
  className?: string;
}

export function SneakerSilhouette({
  name,
  ankleProfile,
  primaryColor,
  secondaryColors,
  className = "",
}: SneakerSilhouetteProps) {


  const isHigh = ankleProfile === "high";
  const isMid = ankleProfile === "mid";

  return (
    <div
      className={`relative w-full aspect-4/3 bg-[#FFFFFF] rounded-lg border border-[#CFC0AE] flex items-center justify-center p-4 overflow-hidden select-none ${className}`}
      aria-label={`${name} architectural silhouette preview`}
    >

      <div
        className="absolute inset-0 opacity-[0.05] pointer-events-none bg-[linear-gradient(to_right,#A44A2F_1px,transparent_1px),linear-gradient(to_bottom,#A44A2F_1px,transparent_1px)] bg-[size:16px_16px]"
        aria-hidden="true"
      />


      <svg
        viewBox="0 0 320 180"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-auto max-h-[140px] drop-shadow-md"
        aria-hidden="true"
      >
        <defs>

          <linearGradient id={`sole-grad-${name.replace(/\s+/g, "-")}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#EFE5D8" />
            <stop offset="50%" stopColor="#E4D7C7" />
            <stop offset="100%" stopColor="#CFC0AE" />
          </linearGradient>

          <linearGradient id={`accent-grad-${name.replace(/\s+/g, "-")}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#A44A2F" />
            <stop offset="100%" stopColor="#667052" />
          </linearGradient>
        </defs>


        <path
          d="M 30 148 C 60 148, 120 148, 150 149 C 185 150, 230 151, 265 146 C 285 143, 298 135, 296 126 C 294 122, 280 122, 260 124 C 230 126, 175 125, 140 125 C 95 125, 55 127, 34 128 C 24 128, 22 136, 24 142 C 26 146, 28 148, 30 148 Z"
          fill={`url(#sole-grad-${name.replace(/\s+/g, "-")})`}
          stroke="#CFC0AE"
          strokeWidth="1.5"
        />


        <path
          d="M 60 143 C 90 142, 130 143, 160 143 C 160 137, 130 137, 60 138 Z"
          fill={`url(#accent-grad-${name.replace(/\s+/g, "-")})`}
          opacity="0.85"
        />


        {isHigh ? (

          <path
            d="M 34 128 C 30 115, 36 90, 48 65 C 56 48, 75 44, 100 48 C 112 50, 122 64, 128 80 C 135 94, 150 102, 175 106 C 205 110, 245 115, 275 119 C 290 121, 296 124, 296 126 C 294 128, 280 124, 260 124 C 210 124, 150 124, 100 126 C 60 126, 42 127, 34 128 Z"
            fill="#EFE5D8"
            stroke="#667052"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        ) : isMid ? (

          <path
            d="M 34 128 C 30 115, 38 95, 52 76 C 62 65, 80 64, 104 68 C 116 70, 126 82, 132 94 C 140 102, 158 108, 185 110 C 215 112, 250 116, 278 120 C 292 122, 296 124, 296 126 C 294 128, 280 124, 260 124 C 210 124, 150 124, 100 126 C 60 126, 42 127, 34 128 Z"
            fill="#EFE5D8"
            stroke="#A44A2F"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        ) : (

          <path
            d="M 34 128 C 30 118, 40 102, 58 92 C 68 85, 88 86, 110 92 C 122 96, 132 102, 142 105 C 158 108, 190 110, 225 112 C 255 114, 282 119, 296 124 C 296 126, 280 124, 260 124 C 210 124, 150 124, 100 126 C 60 126, 42 127, 34 128 Z"
            fill="#EFE5D8"
            stroke="#A44A2F"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        )}


        <path
          d="M 65 125 C 75 105, 100 105, 130 112 C 160 118, 200 121, 240 123"
          stroke="#6F655B"
          strokeWidth="1.5"
          strokeDasharray="4 2"
          opacity="0.7"
        />


        <g stroke="#2B2722" strokeWidth="1.5" opacity="0.8">
          <line x1="115" y1="96" x2="135" y2="108" />
          <line x1="125" y1="98" x2="145" y2="110" />
          <line x1="138" y1="102" x2="158" y2="112" />
          <line x1="152" y1="105" x2="172" y2="114" />
        </g>


        <path
          d="M 34 128 C 32 120, 35 110, 44 100 C 50 94, 60 94, 66 102 C 68 114, 62 125, 50 127 Z"
          fill="#E4D7C7"
          stroke="#A44A2F"
          strokeWidth="1"
        />


        <g fill="#667052" opacity="0.6">
          <circle cx="230" cy="118" r="1.5" />
          <circle cx="240" cy="119" r="1.5" />
          <circle cx="250" cy="120" r="1.5" />
          <circle cx="235" cy="122" r="1.5" />
          <circle cx="245" cy="123" r="1.5" />
        </g>
      </svg>


      <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between pointer-events-none">
        <span className="text-[9px] font-mono uppercase text-[#667052] bg-[#FAF8F3]/80 px-1.5 py-0.5 rounded border border-[#CFC0AE]">
          {ankleProfile.toUpperCase()} PROFILE
        </span>
        <span className="text-[9px] font-mono text-[#6F655B] bg-[#FAF8F3]/80 px-1.5 py-0.5 rounded border border-[#CFC0AE]">
          M2 ASSET SLOT
        </span>
      </div>


      <div className="absolute top-2 right-2 flex items-center gap-1">
        <span
          className="text-[9px] px-1.5 py-0.5 rounded bg-[#FAF8F3]/80 text-[#2B2722] border border-[#CFC0AE]"
          title={`Primary: ${primaryColor}`}
        >
          {primaryColor}
        </span>
        {secondaryColors.slice(0, 1).map((sec) => (
          <span
            key={sec}
            className="text-[9px] px-1.5 py-0.5 rounded bg-[#A44A2F]/15 text-[#A44A2F] border border-[#A44A2F]/30"
            title={`Secondary: ${sec}`}
          >
            {sec}
          </span>
        ))}
      </div>
    </div>
  );
}
