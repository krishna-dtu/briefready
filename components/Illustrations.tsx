/* Original pen-and-ink stationery illustrations. */
export function Flight() {
  return (
    <svg
      aria-hidden="true"
      className="flight"
      viewBox="0 0 302 150"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path
        d="M5 107C50 129 115 87 87 72C58 58 51 146 121 123C141 117 157 99 170 80"
        strokeDasharray="5 6"
      />
      <g transform="rotate(-6 225 72)">
        <path
          d="M133 48 285 14 224 120 194 81 164 99 170 65Z"
          fill="#fffdf6"
          strokeWidth="2.3"
        />
        <path
          d="m170 65 115-51-91 67-30 18Z"
          fill="#fb7547"
          strokeWidth="2.1"
        />
        <path d="M164 99 185 75 285 14 185 75 194 81Z" fill="#262720" />
        <path
          d="m185 75 39 45 61-106-100 61Z"
          fill="#fffdf6"
          strokeWidth="2.1"
        />
        <path d="m224 120 14-24-34-9Z" fill="#ff7142" strokeWidth="1.2" />
        <path
          d="m202 96 8 11m-14-4 8 10m-68-75 14-2m-9-9 9 3m103 53 18-28m-13 33 6-9"
          strokeWidth="1.5"
        />
        <path d="m151 52 67-19m-18 37 64-43m-40 81 10-14" strokeWidth=".85" />
      </g>
    </svg>
  );
}
export function Sketch({ index }: { index: number }) {
  return (
    <svg
      className="sketch"
      aria-hidden="true"
      viewBox="0 0 64 64"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {index === 0 ? (
        <g transform="rotate(-6,32,32)">
          <path d="M11 28v25h42V28M7 54h50M13 13h38l6 12H7z" fill="#fff" />
          <path
            d="M7 25c0 9 10 9 10 0 0 9 10 9 10 0 0 9 10 9 10 0 0 9 10 9 10 0 0 9 10 9 10 0"
            fill="#ff8354"
          />
          <path
            d="m13 13-6 12h10l4-12zm14 12 1-12h8l1 12zm16-12 4 12h10l-6-12z"
            fill="#ff8051"
          />
          <path d="M16 53V36h12v17m6-17h14v10H34zM11 10h42M24 45h1m14-3 3-3m-1 5 4-4" />
        </g>
      ) : index === 1 ? (
        <g transform="rotate(9,32,32)">
          <rect x="15" y="6" width="33" height="51" rx="6" fill="#ff8051" />
          <rect x="12" y="5" width="33" height="51" rx="6" fill="white" />
          <path d="M24 10h9m-8 41h7M17 30h5l4-9 5 17 4-8h5" strokeWidth="2.4" />
          <path d="M53 14l5-4m-4 11 6-1M5 42l-3 4m5 2-2 6" />
          <circle
            cx="28.5"
            cy="29"
            r="13"
            stroke="#ef6435"
            strokeWidth="1.7"
            strokeDasharray="27 15"
          />
        </g>
      ) : (
        <g transform="rotate(-8 32 32)">
          <path d="M30 13 11 46l9 9 32-22-7-15Z" fill="#fff" />
          <path d="M11 46l9 9-14 4zM31 12l10-7 17 19-7 9z" fill="#ff8051" />
          <circle cx="29" cy="34" r="4" />
          <path d="m26 37-15 13m30-36 11 12M6 15l9 4m1-13 4 8M4 26l9-1m38 18 4 5m-13-1 4 9" />
        </g>
      )}
    </svg>
  );
}
export function Logo() {
  return (
    <span className="brand">
      <svg
        aria-hidden="true"
        viewBox="0 0 34 38"
        width="31"
        height="35"
        fill="none"
      >
        <path fill="#ec5b2a" d="M2 3h21l8 8v24H2z" />
        <path fill="#fff9ee" d="M22 3v9h9z" />
        <path
          d="m9 20 5 5 10-11"
          stroke="white"
          strokeWidth="3.2"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      </svg>
      BriefReady
    </span>
  );
}
