import React from 'react';
import { VEHICLES } from '../game/catalog';
import { VehicleId } from '../game/types';

interface VehiclePreviewProps {
  vehicleId: VehicleId;
  className?: string;
}

export const VehiclePreview: React.FC<VehiclePreviewProps> = ({ vehicleId, className = 'w-28 h-16' }) => {
  const v = VEHICLES[vehicleId];

  return (
    <svg viewBox="0 0 140 80" className={className} aria-hidden="true">
      {vehicleId === 'jeep' && (
        <g>
          {/* Roll cage */}
          <path d="M36 44 L42 18 L82 18 L92 38" fill="none" stroke="#334155" strokeWidth="4" strokeLinejoin="round" />
          {/* Body */}
          <path d="M22 48 L24 34 L94 34 L118 37 L120 48 L112 53 L26 53 Z" fill={v.primaryColor} stroke="#0F172A" strokeWidth="3" />
          <rect x="28" y="40" width="84" height="5" fill={v.secondaryColor} />
          {/* Spare tire */}
          <rect x="14" y="31" width="9" height="20" rx="3" fill="#0F172A" />
          {/* Wheels */}
          <circle cx="42" cy="57" r="14" fill="#1E293B" stroke="#020617" strokeWidth="3" />
          <circle cx="42" cy="57" r="7" fill="#E2E8F0" />
          <circle cx="98" cy="57" r="14" fill="#1E293B" stroke="#020617" strokeWidth="3" />
          <circle cx="98" cy="57" r="7" fill="#E2E8F0" />
        </g>
      )}

      {vehicleId === 'moto' && (
        <g>
          {/* Frame */}
          <path d="M44 55 L64 38 L86 35 L98 55" fill="none" stroke="#CBD5E1" strokeWidth="4" strokeLinecap="round" />
          {/* Fairing */}
          <path d="M40 38 L64 34 L82 26 L95 32 L80 44 L50 44 Z" fill={v.primaryColor} stroke="#0F172A" strokeWidth="2.5" />
          {/* Handlebars */}
          <path d="M84 34 L80 21" stroke="#334155" strokeWidth="3.5" strokeLinecap="round" />
          {/* Wheels */}
          <circle cx="43" cy="57" r="13.5" fill="#1E293B" stroke="#020617" strokeWidth="3" />
          <circle cx="43" cy="57" r="6.5" fill="#E2E8F0" />
          <circle cx="98" cy="57" r="13.5" fill="#1E293B" stroke="#020617" strokeWidth="3" />
          <circle cx="98" cy="57" r="6.5" fill="#E2E8F0" />
        </g>
      )}

      {vehicleId === 'buggy' && (
        <g>
          {/* Spoiler */}
          <path d="M16 25 L34 27 L31 33 L14 31 Z" fill={v.accentColor} />
          {/* Roll cage */}
          <path d="M28 45 L42 18 L78 16 L108 40" fill="none" stroke="#1E293B" strokeWidth="4" strokeLinejoin="round" />
          {/* Wedge body */}
          <path d="M22 49 L28 34 L76 34 L122 43 L118 52 L24 53 Z" fill={v.primaryColor} stroke="#0F172A" strokeWidth="3" />
          {/* Wheels */}
          <circle cx="38" cy="57" r="15" fill="#1E293B" stroke="#020617" strokeWidth="3" />
          <circle cx="38" cy="57" r="7.5" fill="#E2E8F0" />
          <circle cx="102" cy="57" r="15" fill="#1E293B" stroke="#020617" strokeWidth="3" />
          <circle cx="102" cy="57" r="7.5" fill="#E2E8F0" />
        </g>
      )}
    </svg>
  );
};
