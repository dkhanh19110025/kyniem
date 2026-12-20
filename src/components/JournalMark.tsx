/** The same landscape stamp appears on the cover and in the journal header. */
export function JournalMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 96 96"
      className={className}
      aria-hidden="true"
      fill="none"
    >
      <circle
        cx="48"
        cy="48"
        r="45"
        fill="var(--color-paper)"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <circle
        cx="48"
        cy="48"
        r="40"
        stroke="currentColor"
        strokeWidth="1"
        strokeDasharray="1 3"
      />
      <circle cx="57" cy="33" r="10" fill="var(--color-clay)" />
      <g
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        <path d="m15 58 22-25 20 25m-9-11 7-6 13 14 6-5 7 8" />
        <path d="m28 44 8 2 4-5 7 4M17 59h62M24 65h23m8 0h17m-38 6h27" />
        <path
          d="M22 30q4-1 7 3 1-5 6-6m-2-6q3 0 5 2 1-3 4-4"
          strokeWidth="1.7"
        />
      </g>
    </svg>
  );
}
