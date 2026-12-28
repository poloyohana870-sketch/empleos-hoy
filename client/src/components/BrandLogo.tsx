import { useEffect, useState } from 'react';
import { BRAND } from '../config/brand';

export interface BrandLogoState {
  filename: string;
  mode: 'icon' | 'full';
}

const BRAND_EVENT = 'eh-brand-logo-updated';
let cachedBrand: BrandLogoState | null = null;
let inflightPromise: Promise<BrandLogoState> | null = null;

export function notifyBrandLogoUpdated(next: BrandLogoState) {
  cachedBrand = next;
  inflightPromise = null;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<BrandLogoState>(BRAND_EVENT, { detail: next }));
  }
}

function fetchBrandLogo(): Promise<BrandLogoState> {
  if (cachedBrand) return Promise.resolve(cachedBrand);
  if (!inflightPromise) {
    inflightPromise = fetch('/api/jobs/meta')
      .then((r) => r.json())
      .then((d) => {
        const state: BrandLogoState = {
          filename: typeof d.site_logo_filename === 'string' ? d.site_logo_filename : '',
          mode: d.site_logo_mode === 'full' ? 'full' : 'icon',
        };
        cachedBrand = state;
        return state;
      })
      .catch(() => ({ filename: '', mode: 'icon' as const }))
      .finally(() => {
        inflightPromise = null;
      });
  }
  return inflightPromise;
}

export default function BrandLogo({ light = false }: { light?: boolean }) {
  const [brand, setBrand] = useState<BrandLogoState>(
    cachedBrand || { filename: '', mode: 'icon' }
  );
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    let active = true;
    fetchBrandLogo().then((res) => {
      if (active) {
        setBrand(res);
        setImgError(false);
      }
    });

    const onUpdate = (e: Event) => {
      const detail = (e as CustomEvent<BrandLogoState>).detail;
      if (detail) {
        setBrand(detail);
        setImgError(false);
      }
    };
    window.addEventListener(BRAND_EVENT, onUpdate);
    return () => {
      active = false;
      window.removeEventListener(BRAND_EVENT, onUpdate);
    };
  }, []);

  const customUrl =
    brand.filename && !imgError
      ? `/api/jobs/brand/logo/${encodeURIComponent(brand.filename)}`
      : '';

  if (customUrl && brand.mode === 'full') {
    return (
      <div className="flex items-center shrink-0">
        <img
          src={customUrl}
          alt={BRAND.name}
          onError={() => setImgError(true)}
          className={`h-10 max-w-[190px] object-contain rounded-lg ${
            light ? 'bg-white/95 px-2 py-0.5' : ''
          }`}
        />
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2.5 shrink-0">
      {customUrl ? (
        <img
          src={customUrl}
          alt={BRAND.name}
          onError={() => setImgError(true)}
          className={`h-[38px] w-[38px] shrink-0 rounded-[11px] object-contain shadow-xs ${
            light ? 'bg-white p-0.5' : 'bg-white border border-slate-200 p-0.5'
          }`}
        />
      ) : (
        <svg
          width="38"
          height="38"
          viewBox="0 0 40 40"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="shrink-0 drop-shadow-xs"
        >
          <rect width="40" height="40" rx="11" fill={light ? '#ffffff' : '#0d3878'} />
          <path
            d="M12 16.5C12 15.1193 13.1193 14 14.5 14H25.5C26.8807 14 28 15.1193 28 16.5V27.5C28 28.8807 26.8807 30 25.5 30H14.5C13.1193 30 12 28.8807 12 27.5V16.5Z"
            fill={light ? '#0d3878' : '#ffffff'}
            fillOpacity="0.16"
          />
          <path
            d="M16 14V12.5C16 11.1193 17.1193 10 18.5 10H21.5C22.8807 10 24 11.1193 24 12.5V14"
            stroke={light ? '#0d3878' : '#ffffff'}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <rect
            x="10.5"
            y="14"
            width="19"
            height="14.5"
            rx="3"
            stroke={light ? '#0d3878' : '#ffffff'}
            strokeWidth="2.2"
          />
          <path
            d="M10.5 20.5C14.5 22.3 25.5 22.3 29.5 20.5"
            stroke="#ff5a00"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <circle cx="20" cy="21" r="2.2" fill="#ff5a00" />
        </svg>
      )}

      <div className="leading-tight">
        <div className="flex items-center gap-1">
          <span
            className={`font-display text-lg font-extrabold tracking-tight ${
              light ? 'text-white' : 'text-[#0d3878]'
            }`}
          >
            {BRAND.shortFirst}
          </span>
          <span className="font-display text-lg font-extrabold text-[#ff5a00] tracking-tight">
            {BRAND.shortSecond}
          </span>
        </div>
        <div className="flex items-center gap-1.5 -mt-0.5">
          <p className={`text-[10px] font-semibold ${light ? 'text-blue-200' : 'text-slate-500'}`}>
            Guanare
          </p>
          <span
            className={`rounded px-1.5 py-0.2 text-[9px] font-extrabold tracking-wide ${
              light ? 'bg-white/15 text-blue-100' : 'bg-blue-50 text-[#0d3878]'
            }`}
          >
            PORTUGUESA
          </span>
        </div>
      </div>
    </div>
  );
}
