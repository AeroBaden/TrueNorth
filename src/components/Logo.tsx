/** App logo: white N on black with a red north arrow. */
export function Logo({ size = 26 }: { size?: number }) {
  return (
    <svg
      className="logo"
      viewBox="100 58 348 348"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
    >
      <rect x="100" y="58" width="348" height="348" fill="#000000" />
      <path d="M262 84v24M250 96h24" stroke="#3a3a3a" strokeWidth="2" />
      <path d="M146 120h38v264h-38z" fill="#ffffff" />
      <path d="M184 120l184 264h-38L146 120z" fill="#ffffff" />
      <path d="M330 220h38v164h-38z" fill="#ffffff" />
      <path d="M349 78l53 136-53-38-53 38z" fill="#ff3b3b" />
    </svg>
  );
}
