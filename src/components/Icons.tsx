import React from 'react';

interface IconProps {
  size?: number;
  className?: string;
}

const baseProps = (size: number, className?: string) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.75,
  strokeLinecap: 'square' as const,
  strokeLinejoin: 'miter' as const,
  className,
  'aria-hidden': true as const,
});

/** Geometric Walkman crest mark for ALUN: dual-tone TPS-L2 Walkman silhouette with twin spools & protruding keys */
export const AlunMark: React.FC<IconProps> = ({ size = 24, className }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
    <rect x="7.5" y="1.5" width="5" height="2.4" rx="0.9" fill="var(--accent)" />
    <rect x="25.2" y="9.5" width="3" height="5.2" rx="1" fill="var(--accent)" />
    <rect x="25.2" y="15.8" width="2.4" height="3.8" rx="0.8" fill="#B5B1A8" />
    <rect x="25.2" y="20.4" width="2.4" height="3.8" rx="0.8" fill="#8C94A3" />
    <rect x="4.8" y="3.2" width="21.4" height="27" rx="3" fill="#12161E" />
    <path d="M17.5 3.8 H23.6 Q25.6 3.8 25.6 5.8 V27.6 Q25.6 29.6 23.6 29.6 H17.5 Z" fill="#EAE6DC" />
    <path d="M7.4 3.8 H19.4 V29.6 H7.4 Q5.4 29.6 5.4 27.6 V5.8 Q5.4 3.8 7.4 3.8 Z" fill="#1B3D6E" />
    <circle cx="17.5" cy="6.6" r="0.95" fill="#FF4B2B" />
    <rect x="8.8" y="7.8" width="8.2" height="15.6" rx="1.6" fill="#0D1016" stroke="#4D5B70" strokeWidth="0.7" />
    <circle cx="12.9" cy="11.9" r="2.1" fill="#1B202A" stroke="#F2EFE9" strokeWidth="0.9" />
    <circle cx="12.9" cy="19.3" r="2.1" fill="#1B202A" stroke="#F2EFE9" strokeWidth="0.9" />
    <circle cx="12.9" cy="11.9" r="0.75" fill="var(--accent)" />
    <circle cx="12.9" cy="19.3" r="0.75" fill="var(--accent)" />
    <rect x="21.2" y="8.4" width="2.6" height="7.4" rx="1" fill="#212630" />
    <rect x="21.5" y="9.4" width="2" height="2.8" rx="0.6" fill="var(--accent)" />
  </svg>
);

export const PlayIcon: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M7 5L19 12L7 19V5Z" />
  </svg>
);

export const PauseIcon: React.FC<IconProps> = ({ size = 20, className }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <rect x="6" y="5" width="4.5" height="14" />
    <rect x="13.5" y="5" width="4.5" height="14" />
  </svg>
);

export const PrevIcon: React.FC<IconProps> = ({ size = 18, className }) => (
  <svg {...baseProps(size, className)}>
    <line x1="6" y1="6" x2="6" y2="18" />
    <path d="M18 6L9 12L18 18V6Z" fill="currentColor" stroke="none" />
  </svg>
);

export const NextIcon: React.FC<IconProps> = ({ size = 18, className }) => (
  <svg {...baseProps(size, className)}>
    <line x1="18" y1="6" x2="18" y2="18" />
    <path d="M6 6L15 12L6 18V6Z" fill="currentColor" stroke="none" />
  </svg>
);

export const ShuffleIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M3 7H7L16 17H21" />
    <path d="M3 17H7L10 13.5" />
    <path d="M14 10.5L16 7H21" />
    <path d="M18.5 4.5L21 7L18.5 9.5" />
    <path d="M18.5 14.5L21 17L18.5 19.5" />
  </svg>
);

export const RepeatIcon: React.FC<IconProps & { one?: boolean }> = ({ size = 16, className, one }) => (
  <svg {...baseProps(size, className)}>
    <path d="M4 11V8H19" />
    <path d="M16.5 5.5L19.5 8L16.5 10.5" />
    <path d="M20 13V16H5" />
    <path d="M7.5 13.5L4.5 16L7.5 18.5" />
    {one ? <line x1="12" y1="10" x2="12" y2="14" strokeWidth="2.1" /> : null}
  </svg>
);

export const VolumeIcon: React.FC<IconProps & { muted?: boolean }> = ({ size = 18, className, muted }) => (
  <svg {...baseProps(size, className)}>
    <path d="M4 9.5H8L13 5.5V18.5L8 14.5H4V9.5Z" />
    {muted ? (
      <>
        <line x1="16" y1="9" x2="21" y2="15" />
        <line x1="21" y1="9" x2="16" y2="15" />
      </>
    ) : (
      <>
        <path d="M16.5 9C17.8 10.4 17.8 13.6 16.5 15" />
        <path d="M19.2 6.5C21.6 9.3 21.6 14.7 19.2 17.5" />
      </>
    )}
  </svg>
);

export const SearchIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...baseProps(size, className)}>
    <circle cx="10.5" cy="10.5" r="6" />
    <line x1="15.2" y1="15.2" x2="20" y2="20" />
  </svg>
);

export const UploadIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M12 15V5" />
    <path d="M8 9L12 5L16 9" />
    <path d="M4 15V19H20V15" />
  </svg>
);

export const ThemeSunIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...baseProps(size, className)}>
    <circle cx="12" cy="12" r="4" />
    <line x1="12" y1="3" x2="12" y2="5.5" />
    <line x1="12" y1="18.5" x2="12" y2="21" />
    <line x1="3" y1="12" x2="5.5" y2="12" />
    <line x1="18.5" y1="12" x2="21" y2="12" />
  </svg>
);

export const ThemeMoonIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M19 14.5A7.5 7.5 0 0 1 9.5 5A7.5 7.5 0 1 0 19 14.5Z" />
  </svg>
);

export const TrashIcon: React.FC<IconProps> = ({ size = 15, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M4 7H20" />
    <path d="M9 7V4H15V7" />
    <path d="M6.5 7L7.5 20H16.5L17.5 7" />
  </svg>
);
