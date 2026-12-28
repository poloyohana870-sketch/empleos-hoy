import { useState } from 'react';
import { getInitials } from '../utils/format';

interface CompanyAvatarProps {
  name: string;
  logoColor?: string;
  logoFilename?: string;
  className?: string;
}

export default function CompanyAvatar({
  name,
  logoColor = '#0d3878',
  logoFilename,
  className = 'h-11 w-11 rounded-xl text-sm',
}: CompanyAvatarProps) {
  const [imgError, setImgError] = useState(false);

  if (logoFilename && !imgError) {
    return (
      <img
        src={`/api/companies/logos/${encodeURIComponent(logoFilename)}`}
        alt={`Logo de ${name}`}
        loading="lazy"
        onError={() => setImgError(true)}
        className={`shrink-0 object-cover border border-slate-200 bg-white shadow-2xs ${className}`}
      />
    );
  }

  return (
    <div
      className={`flex shrink-0 items-center justify-center text-white font-bold shadow-2xs ${className}`}
      style={{ backgroundColor: logoColor || '#0d3878' }}
    >
      {getInitials(name)}
    </div>
  );
}
