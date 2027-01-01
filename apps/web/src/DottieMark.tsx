// A single decorative mark for the guide and its entry points. The parent
// button supplies the accessible name, also when this icon is collapsed.
export function DottieMark({ size = 22 }: { size?: number }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      className="dottie-mark"
    >
      <path d="M6 24v-4a14 14 0 0 1 28 0v5" stroke="#b3a5ff" strokeWidth="3" />
      <path d="M20 9V5" stroke="#9de7fa" strokeWidth="2.2" />
      <rect x="16.6" y="1" width="6.8" height="6.3" rx="3.1" fill="#ffe0a5" />
      <path
        d="M3 18h4v11H4a3 3 0 0 1-3-3v-5a3 3 0 0 1 2-3ZM37 18h-4v11h3a3 3 0 0 0 3-3v-5a3 3 0 0 0-2-3Z"
        fill="#91cdfc"
      />
      <path
        d="M20 8c11 0 16 6 16 15 0 8-6 13-16 13-2 0-4-.2-6-.7L8 38l1-5C6 31 4 28 4 23 4 14 9 8 20 8Z"
        fill="#ccbfff"
      />
      <path d="M20 9c9 0 14.8 4.8 15.6 12.6L25 19 7 24l-2-2.5C6 14 11 9 20 9Z" fill="#ebefff" />
      <rect x="6.8" y="13" width="26.4" height="18.5" rx="8.5" fill="#112846" />
      <rect x="12.4" y="17" width="4" height="7.3" rx="2" fill="#84ffdb" />
      <rect x="23.6" y="17" width="4" height="7.3" rx="2" fill="#84ffdb" />
      <path d="M17 26q3 3 6 0" stroke="#c2e8ff" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}
