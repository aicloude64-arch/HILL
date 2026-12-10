import React, { useId } from 'react';
import { DEFAULT_CUSTOMIZATIONS } from '../game/catalog';
import { VehicleCustomization, VehicleDecalId, VehicleId } from '../game/types';

interface VehiclePreviewProps {
  vehicleId: VehicleId;
  customization?: VehicleCustomization;
  className?: string;
}

const DecalGraphic: React.FC<{
  decal: VehicleDecalId;
  decalColor: string;
  accentColor: string;
  clipId: string;
  bounds: { x: number; y: number; w: number; h: number };
}> = ({ decal, decalColor, accentColor, clipId, bounds }) => {
  if (decal === 'none') return null;
  const { x, y, w, h } = bounds;
  const midY = y + h * 0.5;

  return (
    <g clipPath={`url(#${clipId})`}>
      {decal === 'stripe' && (
        <>
          <rect x={x - 4} y={midY - 3} width={w + 8} height={5} fill={decalColor} />
          <rect x={x - 4} y={midY + 3.5} width={w + 8} height={2} fill={accentColor} />
        </>
      )}

      {decal === 'flames' && (
        <>
          <path
            d={`M${x + w * 0.96} ${y + h * 0.22} Q${x + w * 0.55} ${y + h * 0.08} ${x + w * 0.22} ${y + h * 0.35} Q${x + w * 0.48} ${y + h * 0.45} ${x + w * 0.14} ${y + h * 0.6} Q${x + w * 0.5} ${y + h * 0.68} ${x + w * 0.28} ${y + h * 0.85} Q${x + w * 0.65} ${y + h * 0.85} ${x + w * 0.98} ${y + h * 0.72} Z`}
            fill={decalColor}
          />
          <path
            d={`M${x + w * 0.94} ${y + h * 0.34} Q${x + w * 0.64} ${y + h * 0.28} ${x + w * 0.42} ${y + h * 0.48} Q${x + w * 0.62} ${y + h * 0.62} ${x + w * 0.94} ${y + h * 0.58} Z`}
            fill={accentColor}
          />
        </>
      )}

      {decal === 'lightning' && (
        <>
          <polygon
            points={`${x + w * 0.14},${y + h * 0.72} ${x + w * 0.48},${y + h * 0.2} ${x + w * 0.52},${y + h * 0.46} ${x + w * 0.88},${y + h * 0.22} ${x + w * 0.54},${y + h * 0.78} ${x + w * 0.5},${y + h * 0.52}`}
            fill={decalColor}
          />
          <polygon
            points={`${x + w * 0.24},${y + h * 0.72} ${x + w * 0.5},${y + h * 0.32} ${x + w * 0.54},${y + h * 0.5} ${x + w * 0.78},${y + h * 0.34} ${x + w * 0.54},${y + h * 0.7} ${x + w * 0.5},${y + h * 0.54}`}
            fill={accentColor}
          />
        </>
      )}

      {decal === 'checkered' && (
        <g>
          {Array.from({ length: 8 }).map((_, col) =>
            [0, 1].map((row) =>
              (col + row) % 2 === 0 ? (
                <rect
                  key={`${col}-${row}`}
                  x={x + col * 11}
                  y={midY - 6 + row * 6}
                  width={11}
                  height={6}
                  fill={decalColor}
                />
              ) : (
                <rect
                  key={`${col}-${row}`}
                  x={x + col * 11}
                  y={midY - 6 + row * 6}
                  width={11}
                  height={6}
                  fill={accentColor}
                  fillOpacity={0.35}
                />
              )
            )
          )}
        </g>
      )}

      {decal === 'camo' && (
        <>
          <polygon
            points={`${x + w * 0.08},${y + h * 0.18} ${x + w * 0.34},${y + h * 0.08} ${x + w * 0.42},${y + h * 0.45} ${x + w * 0.16},${y + h * 0.58}`}
            fill={decalColor}
            fillOpacity={0.85}
          />
          <polygon
            points={`${x + w * 0.48},${y + h * 0.28} ${x + w * 0.74},${y + h * 0.14} ${x + w * 0.82},${y + h * 0.56} ${x + w * 0.56},${y + h * 0.7}`}
            fill={accentColor}
            fillOpacity={0.85}
          />
          <polygon
            points={`${x + w * 0.26},${y + h * 0.58} ${x + w * 0.52},${y + h * 0.5} ${x + w * 0.58},${y + h * 0.92} ${x + w * 0.24},${y + h * 0.9}`}
            fill={decalColor}
            fillOpacity={0.7}
          />
          <polygon
            points={`${x + w * 0.72},${y + h * 0.55} ${x + w * 0.98},${y + h * 0.4} ${x + w * 0.96},${y + h * 0.86} ${x + w * 0.68},${y + h * 0.88}`}
            fill={decalColor}
            fillOpacity={0.8}
          />
        </>
      )}
    </g>
  );
};

export const VehiclePreview: React.FC<VehiclePreviewProps> = ({
  vehicleId,
  customization,
  className = 'w-28 h-16',
}) => {
  const uid = useId().replace(/:/g, '');
  const paint = customization ?? DEFAULT_CUSTOMIZATIONS[vehicleId];
  const jeepClipId = `jeep-body-${uid}`;
  const motoClipId = `moto-body-${uid}`;
  const buggyClipId = `buggy-body-${uid}`;
  const monsterClipId = `monster-body-${uid}`;
  const tankClipId = `tank-body-${uid}`;

  return (
    <svg viewBox="0 0 140 80" className={className} aria-hidden="true">
      <defs>
        <clipPath id={jeepClipId}>
          <path d="M22 48 L24 34 L94 34 L118 37 L120 48 L112 53 L26 53 Z" />
        </clipPath>
        <clipPath id={motoClipId}>
          <path d="M40 38 L64 34 L82 26 L95 32 L80 44 L50 44 Z" />
        </clipPath>
        <clipPath id={buggyClipId}>
          <path d="M22 49 L28 34 L76 34 L122 43 L118 52 L24 53 Z" />
        </clipPath>
        <clipPath id={monsterClipId}>
          <path d="M22 41 L24 27 L46 27 L54 15 L84 15 L94 27 L118 30 L120 41 L114 45 L26 45 Z" />
        </clipPath>
        <clipPath id={tankClipId}>
          <path d="M18 46 L26 30 L114 30 L124 44 L112 51 L24 51 Z" />
        </clipPath>
      </defs>

      {vehicleId === 'jeep' && (
        <g>
          <line x1="42" y1="48" x2="42" y2="57" stroke={paint.accentColor} strokeWidth="3.5" strokeLinecap="round" />
          <line x1="98" y1="48" x2="98" y2="57" stroke={paint.accentColor} strokeWidth="3.5" strokeLinecap="round" />
          <path d="M36 44 L42 18 L82 18 L92 38" fill="none" stroke="#334155" strokeWidth="4" strokeLinejoin="round" />
          <path d="M22 48 L24 34 L94 34 L118 37 L120 48 L112 53 L26 53 Z" fill={paint.primaryColor} />
          <DecalGraphic
            decal={paint.decal}
            decalColor={paint.decalColor}
            accentColor={paint.accentColor}
            clipId={jeepClipId}
            bounds={{ x: 22, y: 34, w: 98, h: 19 }}
          />
          <path d="M22 48 L24 34 L94 34 L118 37 L120 48 L112 53 L26 53 Z" fill="none" stroke="#0F172A" strokeWidth="3" />
          <rect x="14" y="31" width="9" height="20" rx="3" fill="#0F172A" />
          <circle cx="42" cy="57" r="14" fill="#1E293B" stroke="#020617" strokeWidth="3" />
          <circle cx="42" cy="57" r="7" fill="#E2E8F0" />
          <circle cx="42" cy="57" r="2.6" fill={paint.primaryColor} />
          <circle cx="98" cy="57" r="14" fill="#1E293B" stroke="#020617" strokeWidth="3" />
          <circle cx="98" cy="57" r="7" fill="#E2E8F0" />
          <circle cx="98" cy="57" r="2.6" fill={paint.primaryColor} />
        </g>
      )}

      {vehicleId === 'moto' && (
        <g>
          <line x1="48" y1="45" x2="43" y2="57" stroke={paint.accentColor} strokeWidth="3.2" strokeLinecap="round" />
          <line x1="88" y1="40" x2="98" y2="57" stroke={paint.accentColor} strokeWidth="3.2" strokeLinecap="round" />
          <path d="M44 55 L64 38 L86 35 L98 55" fill="none" stroke="#CBD5E1" strokeWidth="4" strokeLinecap="round" />
          <path d="M40 38 L64 34 L82 26 L95 32 L80 44 L50 44 Z" fill={paint.primaryColor} />
          <DecalGraphic
            decal={paint.decal}
            decalColor={paint.decalColor}
            accentColor={paint.accentColor}
            clipId={motoClipId}
            bounds={{ x: 40, y: 26, w: 55, h: 18 }}
          />
          <path d="M40 38 L64 34 L82 26 L95 32 L80 44 L50 44 Z" fill="none" stroke="#0F172A" strokeWidth="2.5" />
          <path d="M84 34 L80 21" stroke="#334155" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="43" cy="57" r="13.5" fill="#1E293B" stroke="#020617" strokeWidth="3" />
          <circle cx="43" cy="57" r="6.5" fill="#E2E8F0" />
          <circle cx="43" cy="57" r="2.5" fill={paint.primaryColor} />
          <circle cx="98" cy="57" r="13.5" fill="#1E293B" stroke="#020617" strokeWidth="3" />
          <circle cx="98" cy="57" r="6.5" fill="#E2E8F0" />
          <circle cx="98" cy="57" r="2.5" fill={paint.primaryColor} />
        </g>
      )}

      {vehicleId === 'buggy' && (
        <g>
          <line x1="38" y1="48" x2="38" y2="57" stroke={paint.accentColor} strokeWidth="3.5" strokeLinecap="round" />
          <line x1="102" y1="48" x2="102" y2="57" stroke={paint.accentColor} strokeWidth="3.5" strokeLinecap="round" />
          <path d="M16 25 L34 27 L31 33 L14 31 Z" fill={paint.accentColor} />
          <path d="M28 45 L42 18 L78 16 L108 40" fill="none" stroke="#1E293B" strokeWidth="4" strokeLinejoin="round" />
          <path d="M22 49 L28 34 L76 34 L122 43 L118 52 L24 53 Z" fill={paint.primaryColor} />
          <DecalGraphic
            decal={paint.decal}
            decalColor={paint.decalColor}
            accentColor={paint.accentColor}
            clipId={buggyClipId}
            bounds={{ x: 22, y: 34, w: 100, h: 19 }}
          />
          <path d="M22 49 L28 34 L76 34 L122 43 L118 52 L24 53 Z" fill="none" stroke="#0F172A" strokeWidth="3" />
          <circle cx="38" cy="57" r="15" fill="#1E293B" stroke="#020617" strokeWidth="3" />
          <circle cx="38" cy="57" r="7.5" fill="#E2E8F0" />
          <circle cx="38" cy="57" r="2.8" fill={paint.primaryColor} />
          <circle cx="102" cy="57" r="15" fill="#1E293B" stroke="#020617" strokeWidth="3" />
          <circle cx="102" cy="57" r="7.5" fill="#E2E8F0" />
          <circle cx="102" cy="57" r="2.8" fill={paint.primaryColor} />
        </g>
      )}

      {vehicleId === 'monster' && (
        <g>
          {/* Twin heavy lifted coil shocks */}
          <line x1="39" y1="40" x2="39" y2="55" stroke={paint.accentColor} strokeWidth="4.2" strokeLinecap="round" />
          <line x1="101" y1="40" x2="101" y2="55" stroke={paint.accentColor} strokeWidth="4.2" strokeLinecap="round" />
          <line x1="45" y1="40" x2="42" y2="55" stroke="#475569" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="95" y1="40" x2="98" y2="55" stroke="#475569" strokeWidth="2.5" strokeLinecap="round" />
          {/* Rollbar & roof spotlights */}
          <path d="M36 27 L44 12 L56 15" fill="none" stroke="#334155" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="62" cy="12" r="2.5" fill="#FEF08A" />
          <circle cx="70" cy="12" r="2.5" fill="#FEF08A" />
          {/* Pickup truck cab body */}
          <path d="M22 41 L24 27 L46 27 L54 15 L84 15 L94 27 L118 30 L120 41 L114 45 L26 45 Z" fill={paint.primaryColor} />
          <DecalGraphic
            decal={paint.decal}
            decalColor={paint.decalColor}
            accentColor={paint.accentColor}
            clipId={monsterClipId}
            bounds={{ x: 22, y: 15, w: 98, h: 30 }}
          />
          {/* Cab window */}
          <path d="M56 18 L81 18 L89 27 L52 27 Z" fill="#0F172A" fillOpacity="0.72" />
          <path d="M22 41 L24 27 L46 27 L54 15 L84 15 L94 27 L118 30 L120 41 L114 45 L26 45 Z" fill="none" stroke="#0F172A" strokeWidth="3" />
          {/* Giant monster wheels */}
          <circle cx="39" cy="56" r="19" fill="#1E293B" stroke="#020617" strokeWidth="4" strokeDasharray="6 3" />
          <circle cx="39" cy="56" r="9" fill="#E2E8F0" />
          <circle cx="39" cy="56" r="3.4" fill={paint.primaryColor} />
          <circle cx="101" cy="56" r="19" fill="#1E293B" stroke="#020617" strokeWidth="4" strokeDasharray="6 3" />
          <circle cx="101" cy="56" r="9" fill="#E2E8F0" />
          <circle cx="101" cy="56" r="3.4" fill={paint.primaryColor} />
        </g>
      )}

      {vehicleId === 'tank' && (
        <g>
          {/* Turret cupola & barrel */}
          <rect x="44" y="18" width="42" height="14" rx="5" fill={paint.primaryColor} stroke="#0F172A" strokeWidth="2.8" />
          <rect x="84" y="22" width="38" height="6" rx="2" fill="#334155" stroke="#0F172A" strokeWidth="2" />
          {/* Armored hull */}
          <path d="M18 46 L26 30 L114 30 L124 44 L112 51 L24 51 Z" fill={paint.primaryColor} />
          <DecalGraphic
            decal={paint.decal}
            decalColor={paint.decalColor}
            accentColor={paint.accentColor}
            clipId={tankClipId}
            bounds={{ x: 18, y: 30, w: 106, h: 21 }}
          />
          <path d="M18 46 L26 30 L114 30 L124 44 L112 51 L24 51 Z" fill="none" stroke="#0F172A" strokeWidth="3" />
          {/* Continuous caterpillar track belt */}
          <rect x="20" y="47" width="100" height="23" rx="11.5" fill="#1E293B" stroke="#020617" strokeWidth="3.5" />
          <circle cx="33" cy="58.5" r="7.5" fill="#94A3B8" stroke="#0F172A" strokeWidth="2" />
          <circle cx="52" cy="59.5" r="6" fill="#CBD5E1" stroke="#0F172A" strokeWidth="1.8" />
          <circle cx="70" cy="59.5" r="6" fill="#CBD5E1" stroke="#0F172A" strokeWidth="1.8" />
          <circle cx="88" cy="59.5" r="6" fill="#CBD5E1" stroke="#0F172A" strokeWidth="1.8" />
          <circle cx="107" cy="58.5" r="7.5" fill="#94A3B8" stroke="#0F172A" strokeWidth="2" />
          <circle cx="70" cy="59.5" r="2.2" fill={paint.accentColor} />
        </g>
      )}
    </svg>
  );
};
