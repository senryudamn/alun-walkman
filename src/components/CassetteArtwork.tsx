import React from 'react';
import { getCassetteSkin } from '../audio/cassetteSkins';
import type { Track } from '../types/music';

interface CassetteShellProps {
  track: Track | null;
  index?: number;
  isPlaying?: boolean;
  progress?: number; // 0..1
  compact?: boolean;
}

const ReelWheel: React.FC<{
  cx: number;
  cy: number;
  teethFill: string;
  hubFill: string;
  spinning?: boolean;
}> = ({ cx, cy, teethFill, hubFill, spinning }) => (
  <g transform={`translate(${cx}, ${cy})`}>
    <g className={spinning ? 'reel-spin' : undefined}>
      <circle cx="0" cy="0" r="16" fill={hubFill} />
      <circle
        cx="0"
        cy="0"
        r="11.2"
        fill="none"
        stroke={teethFill}
        strokeWidth="2.4"
        strokeDasharray="3 3"
      />
      <circle cx="0" cy="0" r="7" fill={teethFill} />
      {[0, 60, 120, 180, 240, 300].map((deg) => (
        <rect
          key={deg}
          x="-1.3"
          y="-9.8"
          width="2.6"
          height="3.8"
          fill={hubFill}
          transform={`rotate(${deg})`}
        />
      ))}
    </g>
  </g>
);

export const CassetteShellSvg: React.FC<CassetteShellProps> = ({
  track,
  index = 0,
  isPlaying = false,
  progress = 0.25,
  compact = false,
}) => {
  const activeTrack: Track = track ?? {
    id: 'empty-slot',
    title: 'Kaset Siap Muat',
    artist: 'Cari YouTube atau Impor File',
    album: 'ALUN',
    durationSec: 0,
    source: 'local',
    cassetteSkin: 'walkman-a60',
    sideLabel: 'SIDE A',
    palette: { base: '#23272E', mid: '#3A4352', accent: '#D86A3B' },
    lyrics: [],
  };

  const skin = getCassetteSkin(activeTrack.cassetteSkin, index);
  const clamped = Math.max(0.05, Math.min(0.95, progress));
  const leftSpoolR = 22 + (1 - clamped) * 13;
  const rightSpoolR = 22 + clamped * 13;
  const shortTitle =
    activeTrack.title.length > 21 ? `${activeTrack.title.slice(0, 20)}...` : activeTrack.title;
  const shortArtist =
    activeTrack.artist.length > 26
      ? `${activeTrack.artist.slice(0, 25)}...`
      : activeTrack.artist;
  const uid = `cas-${activeTrack.id.replace(/[^a-zA-Z0-9]/g, '')}-${compact ? 'c' : 'f'}`;
  const hasCover = Boolean(activeTrack.coverUrl);

  return (
    <svg
      viewBox="0 0 340 214"
      className="cassette-svg"
      role="img"
      aria-label={`Kaset ${activeTrack.title} oleh ${activeTrack.artist}`}
    >
      <defs>
        <clipPath id={`${uid}-label`}>
          <rect x="24" y="18" width="292" height="128" rx="7" />
        </clipPath>
        <clipPath id={`${uid}-window`}>
          <rect x="74" y="57" width="192" height="58" rx="6" />
        </clipPath>
      </defs>

      {/* Outer physical cassette shell */}
      <rect
        x="3"
        y="3"
        width="334"
        height="208"
        rx="12"
        fill={skin.shellBg}
        stroke={skin.shellEdge}
        strokeWidth="2.5"
      />
      <rect
        x="8"
        y="8"
        width="324"
        height="198"
        rx="9"
        fill="none"
        stroke="rgba(255,255,255,0.14)"
        strokeWidth="1"
      />

      {/* 4 corner screws */}
      {[
        [16, 16],
        [324, 16],
        [16, 198],
        [324, 198],
      ].map(([sx, sy], i) => (
        <g key={i} transform={`translate(${sx}, ${sy})`}>
          <circle
            cx="0"
            cy="0"
            r="4.5"
            fill="rgba(0,0,0,0.45)"
            stroke="rgba(255,255,255,0.22)"
            strokeWidth="0.8"
          />
          <line
            x1="-2.4"
            y1="-2.4"
            x2="2.4"
            y2="2.4"
            stroke="rgba(255,255,255,0.35)"
            strokeWidth="1"
          />
        </g>
      ))}

      {/* Sticker Label (Album Cover Art when present, or graphic mixtape stripes) */}
      <g clipPath={`url(#${uid}-label)`}>
        <rect x="24" y="18" width="292" height="128" rx="7" fill={skin.labelBg} />

        {hasCover ? (
          <>
            <image
              href={activeTrack.coverUrl}
              x="24"
              y="18"
              width="292"
              height="128"
              preserveAspectRatio="xMidYMid slice"
            />
            {/* Top & bottom legible scrim bands over cover art */}
            <rect x="24" y="18" width="292" height="33" fill="rgba(14, 16, 20, 0.72)" />
            <rect x="24" y="121" width="292" height="25" fill="rgba(14, 16, 20, 0.78)" />
            {/* Thin mixtape accent bar on left edge */}
            <rect x="24" y="18" width="8" height="128" fill={skin.stripeA} />
            <rect x="32" y="18" width="4" height="128" fill={skin.stripeB} />
          </>
        ) : (
          <>
            {skin.spinePattern === 'checker' && (
              <g opacity="0.9">
                {Array.from({ length: 14 }).map((_, i) => (
                  <rect
                    key={i}
                    x={24 + i * 21}
                    y={i % 2 === 0 ? 126 : 136}
                    width="21"
                    height="10"
                    fill={skin.stripeB}
                  />
                ))}
              </g>
            )}
            <path d="M24 18 H108 L72 146 H24 Z" fill={skin.stripeA} opacity="0.92" />
            <path d="M108 18 H124 L88 146 H72 Z" fill={skin.stripeB} opacity="0.95" />
            <rect x="24" y="136" width="292" height="10" fill={skin.stripeB} opacity="0.85" />
          </>
        )}

        {/* Side & Grade markers */}
        <rect
          x={hasCover ? 42 : 34}
          y="25"
          width="22"
          height="18"
          rx="3"
          fill={hasCover ? '#F2EFE9' : skin.labelInk}
        />
        <text
          x={hasCover ? 53 : 45}
          y="37.5"
          textAnchor="middle"
          fill={hasCover ? '#141517' : skin.labelBg}
          fontSize="10"
          fontFamily="IBM Plex Mono, monospace"
          fontWeight="600"
        >
          {activeTrack.sideLabel === 'SIDE B' ? 'B' : 'A'}
        </text>
        <text
          x="306"
          y="37.5"
          textAnchor="end"
          fill={hasCover ? '#F2EFE9' : skin.labelInk}
          fontSize="9.5"
          fontFamily="IBM Plex Mono, monospace"
          fontWeight="600"
        >
          {skin.grade}
        </text>

        {/* Title Header */}
        <text
          x="178"
          y="38"
          textAnchor="middle"
          fill={hasCover ? '#F2EFE9' : skin.labelInk}
          fontSize={compact ? '12' : '13'}
          fontFamily="Fraunces, Georgia, serif"
          fontWeight="600"
        >
          {shortTitle}
        </text>
        <line
          x1="74"
          y1="47"
          x2="296"
          y2="47"
          stroke={hasCover ? 'rgba(255,255,255,0.28)' : skin.labelInk}
          strokeOpacity={hasCover ? 1 : 0.24}
          strokeWidth="1"
        />

        {/* Artist Footer positioned cleanly below tape window (y=133, well clear of window bottom y=118) */}
        <text
          x="174"
          y="133"
          textAnchor="middle"
          fill={hasCover ? '#F2EFE9' : skin.labelInk}
          fontSize="9.2"
          fontFamily="DM Sans, sans-serif"
          fontWeight="600"
          letterSpacing="0.06em"
        >
          {shortArtist.toUpperCase()}
        </text>
      </g>

      {/* Transparent central tape window (y=53..119) */}
      <rect
        x="70"
        y="53"
        width="200"
        height="66"
        rx="9"
        fill="#101215"
        stroke={skin.shellEdge}
        strokeWidth="2"
      />
      <g clipPath={`url(#${uid}-window)`}>
        <rect x="74" y="57" width="192" height="58" fill="#14161A" />
        <circle cx="116" cy="86" r={leftSpoolR} fill="#36241B" />
        <circle cx="224" cy="86" r={rightSpoolR} fill="#36241B" />
        <line x1="116" y1="86" x2="224" y2="86" stroke="#221712" strokeWidth="14" opacity="0.55" />

        <rect
          x="148"
          y="68"
          width="44"
          height="36"
          rx="3"
          fill="#0B0C0E"
          stroke="rgba(255,255,255,0.2)"
          strokeWidth="1"
        />
        <line x1="154" y1="86" x2="186" y2="86" stroke="rgba(255,255,255,0.35)" strokeWidth="1" />
        {[158, 164, 170, 176, 182].map((tx) => (
          <line
            key={tx}
            x1={tx}
            y1="81"
            x2={tx}
            y2="91"
            stroke="rgba(255,255,255,0.35)"
            strokeWidth="1"
          />
        ))}

        <ReelWheel cx={116} cy={86} teethFill="#ECE9E2" hubFill="#181A1F" spinning={isPlaying} />
        <ReelWheel cx={224} cy={86} teethFill="#ECE9E2" hubFill="#181A1F" spinning={isPlaying} />
      </g>

      {/* Glass specular glint */}
      <path d="M78 58 H132 L106 114 H78 Z" fill="rgba(255,255,255,0.06)" pointerEvents="none" />

      {/* Bottom trapezoidal tape bridge */}
      <path
        d="M54 211 L66 160 H274 L286 211 Z"
        fill="rgba(0,0,0,0.34)"
        stroke="rgba(255,255,255,0.14)"
        strokeWidth="1.2"
      />
      <circle cx="98" cy="189" r="6" fill="#0B0C0E" stroke="rgba(255,255,255,0.22)" strokeWidth="1" />
      <circle cx="242" cy="189" r="6" fill="#0B0C0E" stroke="rgba(255,255,255,0.22)" strokeWidth="1" />
      <circle cx="132" cy="193" r="4.5" fill="#0B0C0E" />
      <circle cx="208" cy="193" r="4.5" fill="#0B0C0E" />
      <rect x="160" y="182" width="20" height="10" rx="2" fill="#8C6E4A" opacity="0.85" />
    </svg>
  );
};

interface CassetteSpineProps {
  track: Track;
  index: number;
  active: boolean;
  durationLabel: string;
}

export const CassetteSpineRow: React.FC<CassetteSpineProps> = ({
  track,
  index,
  active,
  durationLabel,
}) => {
  const skin = getCassetteSkin(track.cassetteSkin, index);

  return (
    <div
      className={`cassette-spine ${active ? 'is-active' : ''}`}
      style={{
        background: skin.spineBg,
        color: skin.spineInk,
        borderColor: active ? 'var(--accent)' : skin.shellEdge,
        ['--pat-a' as string]: skin.stripeA,
        ['--pat-b' as string]: skin.stripeB,
      }}
    >
      <span className="cassette-spine-stripe" aria-hidden="true" />
      {track.coverUrl ? (
        <img
          src={track.coverUrl}
          alt=""
          className="spine-cover-thumb"
          width={44}
          height={44}
        />
      ) : (
        <div
          className={`spine-pattern pattern-${skin.spinePattern}`}
          aria-hidden="true"
        />
      )}
      <span className="spine-grade mono">{skin.grade}</span>
      <span className="spine-title">{track.title}</span>
      <span className="spine-artist">{track.artist}</span>
      <span className="spine-dur mono">{durationLabel}</span>
    </div>
  );
};
