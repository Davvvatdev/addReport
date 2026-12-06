export function CircleDiagram({ circleId }: { circleId: string }) {
  switch (circleId) {
    case 'atelier-critique':
      return (
        <svg className="ut-circle-diagram" viewBox="0 0 220 96" fill="none" aria-hidden="true">
          <rect
            x="8"
            y="10"
            width="204"
            height="76"
            rx="2"
            stroke="currentColor"
            strokeOpacity="0.2"
            strokeDasharray="3 3"
          />
          <line x1="8" y1="48" x2="212" y2="48" stroke="currentColor" strokeOpacity="0.14" />
          <line x1="110" y1="10" x2="110" y2="86" stroke="currentColor" strokeOpacity="0.14" />
          <rect
            x="26"
            y="22"
            width="52"
            height="34"
            fill="currentColor"
            fillOpacity="0.07"
            stroke="currentColor"
            strokeWidth="1.4"
          />
          <rect
            x="88"
            y="26"
            width="44"
            height="48"
            fill="currentColor"
            fillOpacity="0.13"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <rect x="142" y="18" width="48" height="24" stroke="currentColor" strokeWidth="1.4" />
          <rect
            x="142"
            y="50"
            width="34"
            height="24"
            fill="currentColor"
            fillOpacity="0.06"
            stroke="currentColor"
            strokeWidth="1.4"
          />
          <circle cx="52" cy="70" r="7" stroke="#B33215" strokeWidth="1.7" />
          <path d="M59 70H88" stroke="#B33215" strokeWidth="1.5" strokeDasharray="2 2" />
        </svg>
      );

    case 'notes-archive':
      return (
        <svg className="ut-circle-diagram" viewBox="0 0 220 96" fill="none" aria-hidden="true">
          <rect
            x="34"
            y="14"
            width="128"
            height="68"
            rx="2"
            stroke="currentColor"
            strokeOpacity="0.28"
            strokeWidth="1.3"
          />
          <rect
            x="44"
            y="20"
            width="128"
            height="64"
            rx="2"
            fill="currentColor"
            fillOpacity="0.05"
            stroke="currentColor"
            strokeOpacity="0.45"
            strokeWidth="1.3"
          />
          <rect
            x="54"
            y="10"
            width="128"
            height="68"
            rx="2"
            fill="#FFFFFF"
            fillOpacity="0.92"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <line x1="68" y1="26" x2="146" y2="26" stroke="#B33215" strokeWidth="2" />
          <line x1="68" y1="38" x2="166" y2="38" stroke="currentColor" strokeOpacity="0.58" strokeWidth="1.3" />
          <line x1="68" y1="49" x2="158" y2="49" stroke="currentColor" strokeOpacity="0.42" strokeWidth="1.3" />
          <line x1="68" y1="60" x2="132" y2="60" stroke="currentColor" strokeOpacity="0.42" strokeWidth="1.3" />
          <rect x="152" y="54" width="18" height="14" stroke="#B33215" strokeWidth="1.3" />
        </svg>
      );

    case 'gis-data':
      return (
        <svg className="ut-circle-diagram" viewBox="0 0 220 96" fill="none" aria-hidden="true">
          <path
            d="M16 74C48 56 72 68 106 44C140 20 172 34 204 18"
            stroke="currentColor"
            strokeOpacity="0.28"
            strokeWidth="1.3"
          />
          <path
            d="M16 84C54 68 84 78 118 54C152 30 176 46 204 32"
            stroke="currentColor"
            strokeOpacity="0.18"
            strokeWidth="1.2"
          />
          <circle cx="110" cy="48" r="32" stroke="currentColor" strokeOpacity="0.24" strokeDasharray="3 3" />
          <circle cx="110" cy="48" r="18" stroke="currentColor" strokeOpacity="0.42" />
          <line x1="62" y1="32" x2="110" y2="48" stroke="currentColor" strokeWidth="1.4" />
          <line x1="110" y1="48" x2="160" y2="28" stroke="currentColor" strokeWidth="1.4" />
          <line x1="110" y1="48" x2="148" y2="72" stroke="#B33215" strokeWidth="1.6" />
          <circle cx="62" cy="32" r="4" fill="currentColor" />
          <circle cx="160" cy="28" r="4" fill="currentColor" />
          <circle cx="148" cy="72" r="4.5" fill="#B33215" />
          <circle cx="110" cy="48" r="5" fill="#141413" stroke="#FFFFFF" strokeWidth="1.5" />
        </svg>
      );

    case 'field-walks':
    default:
      return (
        <svg className="ut-circle-diagram" viewBox="0 0 220 96" fill="none" aria-hidden="true">
          <line x1="14" y1="76" x2="206" y2="76" stroke="currentColor" strokeWidth="1.5" />
          <path
            d="M26 76V42H54V76M54 76V28H88V76M132 76V34H168V76M168 76V48H192V76"
            stroke="currentColor"
            strokeWidth="1.4"
          />
          <path d="M71 28L71 18M65 24H77" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.2" />
          <path
            d="M96 76C96 58 124 58 124 76"
            fill="currentColor"
            fillOpacity="0.1"
            stroke="#B33215"
            strokeWidth="1.7"
          />
          <path d="M36 84H184" stroke="#B33215" strokeWidth="1.4" strokeDasharray="4 3" />
          <circle cx="188" cy="24" r="10" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.2" />
          <path d="M188 16L191 26L188 24L185 26L188 16Z" fill="#B33215" />
        </svg>
      );
  }
}

export function CompassIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeOpacity="0.5" strokeWidth="1.5" />
      <path d="M12 4.5L15 13.5L12 11.6L9 13.5L12 4.5Z" fill="#FF8B70" />
    </svg>
  );
}

export function TopographicLines() {
  return (
    <svg className="ut-topo-svg" viewBox="0 0 800 360" fill="none" preserveAspectRatio="none" aria-hidden="true">
      <path
        d="M-40 290C110 230 240 310 410 235C580 160 690 220 840 155"
        stroke="currentColor"
        strokeOpacity="0.08"
        strokeWidth="1.2"
      />
      <path
        d="M-40 325C130 265 265 340 435 268C605 196 705 255 840 195"
        stroke="currentColor"
        strokeOpacity="0.06"
        strokeWidth="1.1"
      />
      <path
        d="M-40 250C95 190 220 270 390 198C560 126 675 182 840 112"
        stroke="#B33215"
        strokeOpacity="0.12"
        strokeWidth="1.2"
        strokeDasharray="5 5"
      />
    </svg>
  );
}
