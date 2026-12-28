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

/** Geometric crest mark for ALUN: Walkman window + "A" structural bridge + copper acoustic ribbon */
export const AlunMark: React.FC<IconProps> = ({ size = 24, className }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
    <rect x="1.5" y="1.5" width="29" height="29" rx="7" fill="#181B20" stroke="currentColor" strokeWidth="1.5" opacity="0.92" />
    <circle cx="25.5" cy="6.5" r="1.35" fill="var(--accent)" />
    <path
      d="M10.8 21.2 L15 10.6 Q16 8.4 17 10.6 L21.2 21.2"
      stroke="#F2EFE9"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M7 16.4 H12 C14.2 16.4 14.6 13.8 16 13.8 C17.4 13.8 17.8 16.4 20 16.4 H25"
      stroke="var(--accent)"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <circle cx="10.8" cy="21.2" r="2.6" fill="#181B20" stroke="#F2EFE9" strokeWidth="1.2" />
    <circle cx="21.2" cy="21.2" r="2.6" fill="#181B20" stroke="#F2EFE9" strokeWidth="1.2" />
    <circle cx="10.8" cy="21.2" r="0.9" fill="var(--accent)" />
    <circle cx="21.2" cy="21.2" r="0.9" fill="var(--accent)" />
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
