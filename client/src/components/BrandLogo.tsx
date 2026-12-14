import { BRAND } from '../config/brand';

export default function BrandLogo({ light = false }: { light?: boolean }) {
  return (
    <div className="flex items-center gap-2.5 shrink-0">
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
            className={`rounded px-1.5 py-0.2 text-[9px] font-extrabold ${
              light
                ? 'bg-emerald-400/20 text-emerald-200'
                : 'bg-emerald-500/15 text-emerald-700'
            }`}
          >
            100% GRATIS
          </span>
        </div>
      </div>
    </div>
  );
}
