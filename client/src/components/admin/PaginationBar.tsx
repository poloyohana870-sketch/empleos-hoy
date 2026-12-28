export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  pages: number;
}

interface PaginationBarProps {
  meta?: PageMeta;
  onPageChange: (nextPage: number) => void;
  label?: string;
}

export default function PaginationBar({ meta, onPageChange, label }: PaginationBarProps) {
  if (!meta || meta.pages <= 1) return null;
  return (
    <div className="px-4 py-3 border-t border-slate-100 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2 text-xs">
      <span className="text-slate-500 font-semibold">
        Página <strong className="text-slate-800">{meta.page}</strong> de{' '}
        <strong className="text-slate-800">{meta.pages}</strong>
        {label ? ` • ${meta.total} ${label}` : ` • ${meta.total} registros`}
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={meta.page <= 1}
          onClick={() => onPageChange(meta.page - 1)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
        >
          Anterior
        </button>
        <button
          type="button"
          disabled={meta.page >= meta.pages}
          onClick={() => onPageChange(meta.page + 1)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
        >
          Siguiente
        </button>
      </div>
    </div>
  );
}
