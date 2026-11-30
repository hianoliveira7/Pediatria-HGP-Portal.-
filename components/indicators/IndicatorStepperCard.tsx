import React from 'react';
import { Minus, Plus, AlertCircle, AlertTriangle } from 'lucide-react';
import { IndicatorFieldDefinition, ValidationRuleIssue } from '../../types/careIndicators';

interface Props {
  field: IndicatorFieldDefinition;
  value: number | null;
  onChange: (newValue: number | null) => void;
  issues?: ValidationRuleIssue[];
  accentVariant?: 'blue' | 'sky' | 'teal';
  compact?: boolean;
  referenceHint?: string | null;
}

const IndicatorStepperCard: React.FC<Props> = ({
  field,
  value,
  onChange,
  issues = [],
  accentVariant = 'blue',
  compact = false,
  referenceHint = null,
}) => {
  const hasError = issues.some((i) => i.severity === 'error');
  const hasWarning = !hasError && issues.some((i) => i.severity === 'warning');
  const isUnfilled = value === null || value === undefined;

  const handleDecrement = () => {
    if (isUnfilled) {
      onChange(0);
      return;
    }
    onChange(Math.max(0, value - 1));
  };

  const handleIncrement = () => {
    if (isUnfilled) {
      onChange(1);
      return;
    }
    onChange(value + 1);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.trim();
    if (raw === '') {
      onChange(null);
      return;
    }
    const digitsOnly = raw.replace(/\D/g, '');
    if (digitsOnly === '') {
      onChange(null);
      return;
    }
    const parsed = parseInt(digitsOnly, 10);
    if (!Number.isNaN(parsed) && parsed >= 0) {
      onChange(parsed);
    }
  };

  const borderStyle = hasError
    ? 'border-rose-400 bg-rose-50/40 dark:bg-rose-950/20 dark:border-rose-700'
    : hasWarning
    ? 'border-amber-400 bg-amber-50/30 dark:bg-amber-950/20 dark:border-amber-700'
    : accentVariant === 'teal'
    ? 'border-sky-200/80 bg-white dark:bg-slate-900 dark:border-slate-800 hover:border-blue-300'
    : 'border-slate-200 bg-white dark:bg-slate-900 dark:border-slate-800 hover:border-blue-300';

  return (
    <div
      className={`rounded-2xl border transition-all shadow-xs flex flex-col justify-between ${
        compact ? 'p-3.5 sm:p-4' : 'p-4 sm:p-5'
      } ${borderStyle}`}
    >
      <div className={compact ? 'space-y-3' : 'flex flex-col md:flex-row md:items-center justify-between gap-4'}>
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <h4
              className={`font-semibold text-slate-900 dark:text-slate-100 leading-snug ${
                compact ? 'text-sm' : 'text-sm sm:text-base'
              }`}
            >
              {compact ? field.shortLabel : field.label}
            </h4>
            {isUnfilled ? (
              <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                Pendente
              </span>
            ) : (
              <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300">
                OK
              </span>
            )}
          </div>
          {field.description && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed line-clamp-2">
              {field.description}
            </p>
          )}
          {referenceHint && (
            <p className="text-[11px] font-medium text-blue-600 dark:text-blue-400 mt-1 tabular-nums">
              {referenceHint}
            </p>
          )}
        </div>

        <div className={`flex items-center gap-2 shrink-0 ${compact ? 'justify-between sm:justify-end pt-1 border-t border-slate-100 dark:border-slate-800/80' : 'self-end md:self-center'}`}>
          {isUnfilled ? (
            <button
              type="button"
              onClick={() => onChange(0)}
              className={`px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-blue-50 hover:text-blue-700 hover:border-blue-300 transition-colors ${
                compact ? 'h-11' : 'h-12'
              }`}
              title="Definir como zero"
            >
              Zero (0)
            </button>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={handleDecrement}
              aria-label={`Diminuir ${field.shortLabel}`}
              className={`rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 active:scale-95 text-slate-700 dark:text-slate-200 flex items-center justify-center transition-all shadow-xs ${
                compact ? 'w-11 h-11' : 'w-12 h-12 sm:w-14 sm:h-14'
              }`}
            >
              <Minus className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>

            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              value={isUnfilled ? '' : String(value)}
              placeholder="—"
              onChange={handleInputChange}
              aria-label={field.label}
              className={`rounded-xl border text-center font-bold tabular-nums outline-none transition-all ${
                compact ? 'w-16 sm:w-20 h-11 text-lg' : 'w-20 sm:w-24 h-12 sm:h-14 text-xl'
              } ${
                hasError
                  ? 'border-rose-400 bg-white dark:bg-slate-950 text-rose-700 dark:text-rose-300 focus:ring-2 focus:ring-rose-500'
                  : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20'
              }`}
            />

            <button
              type="button"
              onClick={handleIncrement}
              aria-label={`Aumentar ${field.shortLabel}`}
              className={`rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-95 text-white flex items-center justify-center transition-all shadow-sm ${
                compact ? 'w-11 h-11' : 'w-12 h-12 sm:w-14 sm:h-14'
              }`}
            >
              <Plus className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          </div>
        </div>
      </div>

      {issues.length > 0 && (
        <div className="mt-2.5 space-y-1">
          {issues.map((issue) => (
            <div
              key={issue.id}
              className={`flex items-start gap-2 text-xs font-medium px-3 py-1.5 rounded-xl ${
                issue.severity === 'error'
                  ? 'bg-rose-100/80 text-rose-800 dark:bg-rose-900/40 dark:text-rose-200'
                  : 'bg-amber-100/80 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200'
              }`}
            >
              {issue.severity === 'error' ? (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
              )}
              <span>{issue.message}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default IndicatorStepperCard;
