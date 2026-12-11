/** App logo: white N on black with a red north arrow. */
export function Logo({ size = 22 }: { size?: number }) {
  return (
    <svg
      className="logo"
      viewBox="100 60 330 340"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
    >
      <rect x="100" y="60" width="330" height="340" fill="#000000" />
      <path d="M257 78v34M240 95h34" stroke="#3a3a3a" strokeWidth="3" />
      <path d="M148 124h34v256h-34z" fill="#ffffff" />
      <path d="M182 124l182 256h-34L148 124z" fill="#ffffff" />
      <path d="M330 210h34v170h-34z" fill="#ffffff" />
      <path d="M346 88l51 124-51-34-51 34z" fill="#ff3b3b" />
    </svg>
  );
}
