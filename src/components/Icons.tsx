export function JobsGharLogoIcon({ className = 'w-9 h-9' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* House roof silhouette */}
      <path
        d="M5 17.5L20 5L35 17.5"
        stroke="#1E4E8C"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Briefcase handle */}
      <path
        d="M15.5 16.5V14.5C15.5 13.6716 16.1716 13 17 13H23C23.8284 13 24.5 13.6716 24.5 14.5V16.5"
        stroke="#4A90D9"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      {/* Combined house-body + briefcase */}
      <rect
        x="8"
        y="16.5"
        width="24"
        height="17.5"
        rx="3.5"
        fill="#EAF3FC"
        stroke="#1E4E8C"
        strokeWidth="2.5"
      />
      {/* Briefcase clasp accent in amber */}
      <path
        d="M8 23.5H32"
        stroke="#4A90D9"
        strokeWidth="2"
      />
      <rect x="17.5" y="21.5" width="5" height="4" rx="1" fill="#F5A623" />
    </svg>
  );
}
