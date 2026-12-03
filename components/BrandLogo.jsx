import Link from "next/link";
import { useId } from "react";

// CometURL brand. The same artwork as the files in public/assets (made by hand
// as clean SVG). Drawn inline so it is sharp at every size and costs no request.
//   <BrandMark />      the comet + chain icon alone (mobile header, loading, 404)
//   <BrandWordmark />  the "CometURL" text
//   <BrandLogo />      icon + wordmark (navbar, footer, login, dashboard sidebar)
// The wordmark is Geist ExtraBold turned into outlines, so it never depends on
// a font being loaded and always keeps its proportions.

export const BRAND = {
  name: "CometURL",
  tagline: "Shorten • Share • Track",
  navy: "#050B2B",
  orange: "#FF7900",
  blue: "#1748B8",
};

const WORD_COMET =
  "M27.29 1.15L27.29 1.15Q20.23 1.15 14.72-2.02Q9.22-5.18 6.08-11.12Q2.95-17.06 2.95-25.49L2.95-25.49Q2.95-33.62 5.94-39.64Q8.93-45.65 14.47-48.96Q20.02-52.27 27.50-52.27L27.50-52.27Q37.80-52.27 43.52-47.23Q49.25-42.19 50.90-32.76L50.90-32.76L37.870-32.26Q37.08-36.86 34.42-39.46Q31.75-42.05 27.50-42.05L27.50-42.05Q23.76-42.05 21.13-39.96Q18.50-37.87 17.17-34.13Q15.84-30.38 15.84-25.49L15.84-25.49Q15.84-20.45 17.24-16.78Q18.65-13.10 21.24-11.09Q23.83-9.07 27.43-9.07L27.43-9.07Q32.11-9.07 34.67-11.84Q37.22-14.62 37.94-19.51L37.94-19.51L51.05-19.01Q49.97-12.60 46.94-8.10Q43.92-3.60 39.02-1.22Q34.13 1.15 27.29 1.15ZM75.74 0.86L75.74 0.86Q69.62 0.86 65.05-1.66Q60.48-4.18 57.92-8.71Q55.37-13.25 55.37-19.37L55.37-19.37Q55.37-25.49 57.92-30.02Q60.48-34.56 65.05-37.08Q69.62-39.60 75.74-39.60L75.74-39.60Q81.86-39.60 86.40-37.08Q90.94-34.56 93.49-30.02Q96.05-25.49 96.05-19.37L96.05-19.37Q96.05-13.25 93.49-8.71Q90.94-4.18 86.40-1.66Q81.86 0.86 75.74 0.86ZM75.74-8.28L75.74-8.28Q79.34-8.28 81.32-11.16Q83.30-14.04 83.30-19.37L83.30-19.37Q83.30-24.62 81.32-27.54Q79.34-30.46 75.74-30.46L75.74-30.46Q72.07-30.46 70.09-27.54Q68.11-24.62 68.11-19.37L68.11-19.37Q68.11-14.04 70.09-11.16Q72.07-8.28 75.74-8.28ZM114.55 0L102.17 0L102.17-38.74L113.26-38.74L113.69-29.52L112.68-30.10Q113.47-33.12 115.09-35.24Q116.71-37.37 118.98-38.48Q121.25-39.60 123.98-39.60L123.98-39.60Q128.81-39.60 131.72-36.79Q134.64-33.98 135.50-29.23L135.50-29.23L134.14-29.16Q134.78-32.54 136.44-34.88Q138.10-37.22 140.44-38.41Q142.78-39.60 145.66-39.60L145.66-39.60Q149.62-39.60 152.53-37.94Q155.45-36.29 157.10-33.01Q158.76-29.74 158.76-24.91L158.76-24.91L158.76 0L146.38 0L146.38-21.38Q146.38-25.70 145.19-27.83Q144-29.95 141.26-29.95L141.26-29.95Q139.46-29.95 138.31-28.94Q137.16-27.94 136.55-25.99Q135.94-24.05 135.94-21.24L135.94-21.24L135.94 0L124.92 0L124.92-21.24Q124.92-25.56 123.80-27.76Q122.69-29.95 119.88-29.95L119.88-29.95Q118.15-29.95 116.96-28.94Q115.78-27.94 115.16-25.99Q114.55-24.05 114.55-21.24L114.55-21.24L114.55 0ZM184.68 0.86L184.68 0.86Q178.63 0.86 174.10-1.66Q169.56-4.18 167.04-8.71Q164.52-13.25 164.52-19.37L164.52-19.37Q164.52-25.49 167.04-29.99Q169.56-34.49 174.06-37.04Q178.56-39.60 184.61-39.60L184.61-39.60Q190.66-39.60 195.08-37.04Q199.51-34.49 201.89-29.74Q204.26-24.98 204.26-18.43L204.26-18.43L204.26-16.13L177.34-16.13Q177.55-12.10 179.60-10.12Q181.66-8.14 184.90-8.14L184.90-8.14Q187.34-8.14 189-9.11Q190.66-10.08 191.38-12.31L191.38-12.31L203.76-11.59Q202.18-5.54 197.06-2.34Q191.95 0.86 184.68 0.86ZM177.34-23.18L177.34-23.18L191.74-23.18Q191.59-27.00 189.65-28.91Q187.70-30.82 184.61-30.82L184.61-30.82Q181.66-30.82 179.68-28.80Q177.70-26.78 177.34-23.18ZM236.45 0L226.01 0Q219.74 0 216.83-2.92Q213.91-5.83 213.91-12.24L213.91-12.24L213.91-47.81L226.30-47.81L226.30-13.82Q226.30-11.02 227.48-9.97Q228.67-8.93 231.12-8.93L231.12-8.93L236.45-8.93L236.45 0ZM236.45-29.81L207.50-29.81L207.50-38.74L236.45-38.74L236.45-29.81Z";
const WORD_URL =
  "M265.66 1.15L265.66 1.15Q259.04 1.15 254.18-1.26Q249.32-3.67 246.66-8.14Q243.99-12.60 243.99-18.65L243.99-18.65L243.99-51.12L256.52-51.12L256.52-18.65Q256.52-14.11 258.86-11.59Q261.20-9.07 265.66-9.07L265.66-9.07Q270.13-9.07 272.47-11.59Q274.81-14.11 274.81-18.65L274.81-18.65L274.81-51.12L287.34-51.12L287.34-18.65Q287.34-12.60 284.67-8.14Q282.01-3.67 277.15-1.26Q272.29 1.15 265.66 1.15ZM309.66 0L297.13 0L297.13-51.12L320.53-51.12Q326.22-51.12 330.43-49.25Q334.64-47.38 336.94-43.96Q339.25-40.54 339.25-35.93L339.25-35.93Q339.25-32.33 337.81-29.59Q336.37-26.86 333.81-25.09Q331.26-23.33 327.73-22.75L327.73-22.75L327.51-23.47Q332.77-23.47 335.47-21.24Q338.17-19.01 338.46-14.54L338.46-14.54L339.68 0L326.86 0L326.07-12.46Q325.86-15.34 324.38-16.70Q322.90-18.07 319.23-18.07L319.23-18.07L309.66-18.07L309.66 0ZM309.66-40.90L309.66-28.30L318.58-28.30Q322.40-28.30 324.42-29.95Q326.43-31.61 326.43-34.63L326.43-34.63Q326.43-37.73 324.38-39.31Q322.33-40.90 318.44-40.90L318.44-40.90L309.66-40.90ZM382.52 0L347.10 0L347.10-51.12L359.62-51.12L359.62-2.95L352.57-10.22L382.52-10.22L382.52 0Z";

// The icon. `className` sets the size (e.g. "h-8 w-8"); keep width = height.
export function BrandMark({ className = "h-8 w-8", title }) {
  // Unique gradient ids: several logos can be on one page.
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  return (
    <svg
      viewBox="0 0 128 128"
      className={`shrink-0 ${className}`}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <defs>
        <linearGradient
          id={`${id}t`}
          x1="8"
          y1="120"
          x2="84"
          y2="40"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stopColor={BRAND.orange} stopOpacity="0" />
          <stop offset="0.45" stopColor={BRAND.orange} stopOpacity="0.85" />
          <stop offset="1" stopColor="#FFB347" />
        </linearGradient>
        <linearGradient
          id={`${id}r`}
          x1="44"
          y1="92"
          x2="112"
          y2="22"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stopColor="#FFB347" />
          <stop offset="1" stopColor={BRAND.orange} />
        </linearGradient>
      </defs>
      {/* Flame tail */}
      <path
        fill={`url(#${id}t)`}
        d="M62 28 C44 38 24 60 2 102 C20 90 34 84 48 82 C36 94 26 108 16 126 C38 106 58 96 84 92 Z"
      />
      <path
        fill="#FF9A2E"
        d="M58 44 C42 58 28 76 14 102 C30 90 44 84 62 82 Z"
      />
      <path fill="#FFD27A" d="M64 60 C54 68 46 78 38 92 C50 84 60 80 72 80 Z" />
      <path
        fill="#FFB347"
        d="M26 30l2.2 5.4 5.4 2.2-5.4 2.2-2.2 5.4-2.2-5.4-5.4-2.2 5.4-2.2z"
      />
      {/* Comet head with the chain link */}
      <circle
        cx="78"
        cy="56"
        r="34"
        fill={BRAND.navy}
        stroke={`url(#${id}r)`}
        strokeWidth="6"
      />
      <g
        transform="rotate(-45 78 56)"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="7.5"
        strokeLinecap="round"
      >
        <rect x="53" y="46" width="30" height="20" rx="10" />
        <rect x="73" y="46" width="30" height="20" rx="10" />
      </g>
    </svg>
  );
}

// "CometURL" text. tone="dark" → white "Comet" (for dark backgrounds),
// tone="light" → navy "Comet" (for light backgrounds). "URL" is always orange.
export function BrandWordmark({ tone = "dark", className = "h-5" }) {
  return (
    <svg
      viewBox="0 -54 386 57"
      className={`w-auto shrink-0 ${className}`}
      aria-hidden="true"
    >
      <path fill={tone === "dark" ? "#FFFFFF" : BRAND.navy} d={WORD_COMET} />
      <path fill={BRAND.orange} d={WORD_URL} />
    </svg>
  );
}

const SIZES = {
  sm: { mark: "h-9 w-9", word: "h-[17px]", gap: "gap-1.5" },
  md: { mark: "h-11 w-11", word: "h-[21px]", gap: "gap-2.5" },
  lg: { mark: "h-14 w-14", word: "h-[30px]", gap: "gap-3" },
};

// Icon + wordmark as one link (or plain, with href={null}).
// size: "sm" | "md" | "lg". compact: phones show only the icon.
export default function BrandLogo({
  href = "/",
  tone = "dark",
  size = "md",
  compact = false,
  className = "",
}) {
  const s = SIZES[size];
  const content = (
    <>
      <BrandMark
        className={`${s.mark} transition-transform duration-300 group-hover:-rotate-6`}
      />
      <BrandWordmark
        tone={tone}
        className={`${s.word} ${compact ? "hidden sm:block" : ""}`}
      />
    </>
  );
  const classes = `group inline-flex items-center ${s.gap} ${className}`;

  if (!href) {
    return (
      <span role="img" aria-label={BRAND.name} className={classes}>
        {content}
      </span>
    );
  }
  return (
    <Link href={href} aria-label={`${BRAND.name} home`} className={classes}>
      {content}
    </Link>
  );
}
