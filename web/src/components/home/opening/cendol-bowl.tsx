/** Our own mascot: a smiling bowl of cendol with a stick of satay in it. */
export function CendolBowl({ className = "" }: { className?: string }) {
  return (
    <svg className={`cendol-bowl ${className}`} viewBox="0 0 400 400" aria-hidden>
      <ellipse className="fill-gula-900/25" cx="200" cy="356" rx="130" ry="14" />
      <path className="stroke-gula-500" strokeWidth="9" strokeLinecap="round" d="M285 190 352 34" />
      <g className="fill-satay-700 stroke-gula-900" strokeWidth="5">
        <rect x="290" y="112" width="52" height="38" rx="13" transform="rotate(-66 316 131)" />
        <rect x="308" y="68" width="52" height="38" rx="13" transform="rotate(-66 334 87)" />
      </g>
      <path className="fill-coconut" d="M78 196q18-92 122-96 104 4 122 96z" />
      <path className="fill-gula-600" d="M122 150q34-46 78-50 44 4 78 50-30 26-52 4-24 30-48 2-28 22-56-6z" />
      <path className="fill-none stroke-pandan-500" strokeWidth="13" strokeLinecap="round" d="M104 188q12-26 34-14M158 190q6-30 32-20M212 188q16-26 34-8M266 190q2-24 26-18" />
      <path className="fill-pandan-700" d="M52 194h296q-6 130-104 152h-88Q58 324 52 194z" />
      <path className="fill-pandan-900" d="M52 194h296l-3 24H55z" />
      <circle className="fill-coconut" cx="160" cy="262" r="10" />
      <circle className="fill-coconut" cx="240" cy="262" r="10" />
      <path className="fill-none stroke-coconut" strokeWidth="9" strokeLinecap="round" d="M170 288q30 28 60 0" />
    </svg>
  );
}

const BIT_COLOURS = ["fill-pandan-500", "fill-marigold-400", "fill-satay-500", "fill-pandan-400"];

/** Cendol, corn and satay bits floating in the dark part of the opening scene. */
export function FloatingBits({ className = "" }: { className?: string }) {
  return (
    <svg className={`floating-bits ${className}`} viewBox="0 0 1000 800" preserveAspectRatio="xMidYMid slice" aria-hidden>
      {Array.from({ length: 22 }, (_, i) => {
        const size = 8 + ((i * 7) % 14);
        const x = (i * 370) % 1000;
        const y = (i * 424) % 1100;
        return (
          <g key={i} data-bit className={`opacity-75 ${BIT_COLOURS[i % 4]}`}>
            <rect x={x} y={y} width={i % 3 ? size : size * 4} height={size} rx={size / 2} transform={`rotate(${i * 41} ${x} ${y})`} />
          </g>
        );
      })}
    </svg>
  );
}
