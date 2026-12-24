import { useState } from 'react';
import type { StudioAsset } from '../types';

interface Props {
  asset: StudioAsset;
  className?: string;
}

export function AssetSvgGraphic({ asset, className = 'w-full h-full' }: Props) {
  const [imgFailed, setImgFailed] = useState(false);

  if (asset.imageUrl && !imgFailed) {
    return (
      <img
        src={asset.imageUrl}
        alt={asset.name}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${className} object-cover`}
      />
    );
  }

  const c1 = asset.color;
  const c2 = asset.secondaryColor;

  return (
    <svg
      viewBox="0 0 160 120"
      className={className}
      aria-label={asset.name}
      role="img"
    >
      <defs>
        <linearGradient id={`grad_${asset.id}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={c1} stopOpacity="0.92" />
          <stop offset="100%" stopColor={c2} stopOpacity="0.88" />
        </linearGradient>
      </defs>
      <rect width="160" height="120" fill={`url(#grad_${asset.id})`} />
      {asset.shapeKind === 'circle_ring' && (
        <g fill="none" stroke="rgba(255,255,255,0.82)">
          <circle cx="80" cy="60" r="34" strokeWidth="2.5" />
          <circle cx="80" cy="60" r="20" strokeWidth="1.5" strokeDasharray="5 4" />
          <circle cx="80" cy="60" r="6" fill="#fff" />
        </g>
      )}
      {asset.shapeKind === 'prism' && (
        <g fill="rgba(255,255,255,0.18)" stroke="rgba(255,255,255,0.85)" strokeWidth="2">
          <polygon points="80,22 118,88 42,88" />
          <line x1="80" y1="22" x2="80" y2="88" strokeOpacity="0.6" />
        </g>
      )}
      {asset.shapeKind === 'waves' && (
        <g fill="none" stroke="rgba(255,255,255,0.75)" strokeWidth="2">
          <path d="M0 44 Q40 24 80 44 T160 44" />
          <path d="M0 64 Q40 44 80 64 T160 64" strokeOpacity="0.65" />
          <path d="M0 84 Q40 64 80 84 T160 84" strokeOpacity="0.4" />
        </g>
      )}
      {asset.shapeKind === 'grid_dots' && (
        <g fill="rgba(255,255,255,0.7)">
          {[32, 64, 96, 128].map((x) =>
            [30, 60, 90].map((y) => <circle key={`${x}_${y}`} cx={x} cy={y} r="3.2" />)
          )}
        </g>
      )}
      {asset.shapeKind === 'arch' && (
        <g fill="none" stroke="rgba(255,255,255,0.8)" strokeWidth="2">
          <path d="M40 100 L40 62 A40 40 0 0 1 120 62 L120 100" />
          <path d="M56 100 L56 66 A24 24 0 0 1 104 66 L104 100" strokeOpacity="0.55" />
        </g>
      )}
      {asset.shapeKind === 'bars' && (
        <g fill="rgba(255,255,255,0.82)">
          <rect x="42" y="64" width="14" height="32" rx="3" fillOpacity="0.65" />
          <rect x="64" y="46" width="14" height="50" rx="3" fillOpacity="0.82" />
          <rect x="86" y="34" width="14" height="62" rx="3" />
          <rect x="108" y="54" width="14" height="42" rx="3" fillOpacity="0.72" />
        </g>
      )}
      {asset.shapeKind === 'orbit' && (
        <g fill="none" stroke="rgba(255,255,255,0.78)" strokeWidth="1.8">
          <ellipse cx="80" cy="60" rx="46" ry="18" transform="rotate(-18 80 60)" />
          <ellipse cx="80" cy="60" rx="46" ry="18" transform="rotate(18 80 60)" strokeOpacity="0.55" />
          <circle cx="80" cy="60" r="7" fill="#fff" />
        </g>
      )}
      {asset.shapeKind === 'diamonds' && (
        <g fill="rgba(255,255,255,0.22)" stroke="rgba(255,255,255,0.85)" strokeWidth="1.8">
          <rect x="60" y="40" width="40" height="40" transform="rotate(45 80 60)" />
          <rect x="68" y="48" width="24" height="24" transform="rotate(45 80 60)" />
        </g>
      )}
      {asset.shapeKind === 'hexagon' && (
        <polygon
          points="80,22 112,41 112,79 80,98 48,79 48,41"
          fill="rgba(255,255,255,0.2)"
          stroke="rgba(255,255,255,0.86)"
          strokeWidth="2"
        />
      )}
      {asset.shapeKind === 'rays' && (
        <g stroke="rgba(255,255,255,0.72)" strokeWidth="2">
          <line x1="80" y1="60" x2="80" y2="18" />
          <line x1="80" y1="60" x2="122" y2="30" />
          <line x1="80" y1="60" x2="126" y2="66" />
          <line x1="80" y1="60" x2="40" y2="32" />
          <line x1="80" y1="60" x2="36" y2="68" />
          <circle cx="80" cy="60" r="10" fill="rgba(255,255,255,0.9)" />
        </g>
      )}
      {asset.shapeKind === 'layers' && (
        <g fill="rgba(255,255,255,0.24)" stroke="rgba(255,255,255,0.8)" strokeWidth="1.8">
          <polygon points="80,30 120,48 80,66 40,48" />
          <polygon points="80,46 120,64 80,82 40,64" fillOpacity="0.18" />
          <polygon points="80,62 120,80 80,98 40,80" fillOpacity="0.12" />
        </g>
      )}
      {(asset.shapeKind === 'ribbon' || asset.shapeKind === 'photo') && (
        <path
          d="M20 84 C50 28, 110 92, 140 36"
          fill="none"
          stroke="rgba(255,255,255,0.82)"
          strokeWidth="6"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}
