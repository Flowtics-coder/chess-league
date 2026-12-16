import React from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { useAdmin } from '../../context/AdminContext';

export default function Toast() {
  const { toast, clearToast } = useAdmin();
  if (!toast) return null;

  const isError = toast.type === 'error';
  const isWarning = toast.type === 'warning';

  const Icon = isError ? AlertCircle : isWarning ? Info : CheckCircle2;
  const colorClasses = isError
    ? 'bg-rose-950/95 border-rose-500/50 text-rose-100'
    : isWarning
      ? 'bg-amber-950/95 border-amber-500/50 text-amber-100'
      : 'bg-emerald-950/95 border-emerald-500/50 text-emerald-100';

  return (
    <div className="fixed bottom-5 right-5 z-[100] max-w-sm animate-fade-in">
      <div
        className={`flex items-start gap-3 px-4 py-3 rounded-xl border shadow-2xl backdrop-blur-md ${colorClasses}`}
      >
        <Icon className="w-5 h-5 shrink-0 mt-0.5" />
        <p className="text-sm font-medium leading-snug">{toast.message}</p>
        <button
          onClick={clearToast}
          className="ml-2 opacity-70 hover:opacity-100 transition shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
