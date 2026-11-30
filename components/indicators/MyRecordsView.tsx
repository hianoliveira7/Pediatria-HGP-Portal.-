import React, { useMemo, useState } from 'react';
import {
  Eye,
  Edit3,
  MessageSquareWarning,
  ClipboardPlus,
  Search,
  Calendar,
  Building2,
  Clock,
  RotateCcw,
  Trash2,
  AlertCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { UserProfile } from '../../types';
import {
  CareIndicatorAuditLog,
  CareIndicatorShift,
  IndicatorRole,
  IndicatorShiftType,
} from '../../types/careIndicators';
import {
  deleteIndicatorShift,
  fetchIndicatorAuditLogs,
  formatBrDate,
  formatBrDateTime,
  saveIndicatorShift,
} from '../../services/careIndicatorsApi';
import ShiftDetailModal, { ShiftStatusBadge } from './ShiftDetailModal';

interface Props {
  currentUser: UserProfile;
  indicatorRole: IndicatorRole;
  shifts: CareIndicatorShift[];
  onEditShift: (shift: CareIndicatorShift) => void;
  onRedoShift: (preset: { unit_id: string; shift_date: string; shift_type: IndicatorShiftType }) => void;
  onNewShift: () => void;
  onRefresh: () => Promise<void> | void;
}

const MyRecordsView: React.FC<Props> = ({
  currentUser,
  indicatorRole,
  shifts,
  onEditShift,
  onRedoShift,
  onNewShift,
  onRefresh,
}) => {
  const [statusFilter, setStatusFilter] = useState<'ALL' | CareIndicatorShift['status']>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedShift, setSelectedShift] = useState<CareIndicatorShift | null>(null);
  const [selectedAuditLogs, setSelectedAuditLogs] = useState<CareIndicatorAuditLog[]>([]);
  const [correctionModalShift, setCorrectionModalShift] = useState<CareIndicatorShift | null>(null);
  const [correctionReason, setCorrectionReason] = useState('');
  const [isSubmittingRequest, setIsSubmittingRequest] = useState(false);
  const [deleteConfirmShift, setDeleteConfirmShift] = useState<{
    shift: CareIndicatorShift;
    andRedo: boolean;
  } | null>(null);
  const [isDeletingShift, setIsDeletingShift] = useState(false);

  const handleExecuteDelete = async (shiftToDel?: CareIndicatorShift, andRedoParam?: boolean) => {
    const targetShift = shiftToDel || deleteConfirmShift?.shift;
    const redoFlag = andRedoParam !== undefined ? andRedoParam : Boolean(deleteConfirmShift?.andRedo);
    if (!targetShift) return;

    setIsDeletingShift(true);
    try {
      await deleteIndicatorShift({
        shiftId: targetShift.id,
        audit: {
          actor_id: currentUser.id,
          actor_name: currentUser.full_name,
          actor_role: indicatorRole,
          justification: redoFlag
            ? 'Registro excluído pelo profissional para correção e novo preenchimento.'
            : 'Registro excluído pelo usuário.',
        },
      });
      setDeleteConfirmShift(null);
      setSelectedShift(null);
      await onRefresh();
      if (redoFlag) {
        toast.success(
          `Registro de ${formatBrDate(targetShift.shift_date)} (${targetShift.shift_type}) excluído. Preencha os dados corretos no formulário.`
        );
        onRedoShift({
          unit_id: targetShift.unit_id,
          shift_date: targetShift.shift_date,
          shift_type: targetShift.shift_type,
        });
      } else {
        toast.success(`Registro de ${formatBrDate(targetShift.shift_date)} (${targetShift.shift_type}) excluído.`);
      }
    } catch (err: any) {
      toast.error(err?.message || 'Erro ao excluir registro.');
      throw err;
    } finally {
      setIsDeletingShift(false);
    }
  };

  const myShifts = useMemo(() => {
    return shifts
      .filter((s) => s.professional_id === currentUser.id)
      .filter((s) => {
        if (statusFilter === 'ALL') return true;
        if (statusFilter === 'APROVADO') {
          return s.status === 'APROVADO' || s.status === 'AGUARDANDO_VALIDACAO';
        }
        return s.status === statusFilter;
      })
      .filter((s) => {
        if (!searchTerm.trim()) return true;
        const q = searchTerm.toLowerCase();
        return (
          s.unit_name.toLowerCase().includes(q) ||
          formatBrDate(s.shift_date).includes(q) ||
          s.shift_type.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.shift_date.localeCompare(a.shift_date) || b.updated_at.localeCompare(a.updated_at));
  }, [shifts, currentUser.id, statusFilter, searchTerm]);

  const handleOpenDetails = async (shift: CareIndicatorShift) => {
    setSelectedShift(shift);
    try {
      const logs = await fetchIndicatorAuditLogs(shift.id);
      setSelectedAuditLogs(logs);
    } catch {
      setSelectedAuditLogs([]);
    }
  };

  return (
    <div className="space-y-6">
      {/* Cabeçalho e Filtros */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-xs">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Meus Registros</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Consulte, edite ou refaça seus plantões registrados por posto e data.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por data, turno ou posto..."
              className="h-11 pl-9 pr-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-100 outline-none focus:border-blue-600 w-60"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 outline-none focus:border-blue-600"
          >
            <option value="ALL">Todas as situações</option>
            <option value="APROVADO">Registrado</option>
            <option value="RASCUNHO">Rascunho</option>
          </select>

          <button
            type="button"
            onClick={onNewShift}
            className="h-11 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-2 transition-colors"
          >
            <ClipboardPlus className="w-4 h-4" />
            Novo Plantão
          </button>
        </div>
      </div>

      {/* Lista de Registros */}
      {myShifts.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center">
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
            Nenhum registro encontrado para os filtros atuais.
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-5">
            Inicie a coleta diária clicando em Registrar Plantão.
          </p>
          <button
            type="button"
            onClick={onNewShift}
            className="h-11 px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-2"
          >
            <ClipboardPlus className="w-4 h-4" />
            Registrar Plantão
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {myShifts.map((shift) => {
            return (
              <div
                key={shift.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-xs hover:border-blue-300 transition-colors"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
                      <Calendar className="w-4 h-4 text-blue-600" />
                      {formatBrDate(shift.shift_date)}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 text-xs font-semibold">
                      Turno {shift.shift_type}
                    </span>
                    <ShiftStatusBadge status={shift.status} />
                  </div>

                  <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5" />
                      {shift.unit_name}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" />
                      Registro: {shift.submitted_at ? formatBrDateTime(shift.submitted_at) : 'Rascunho salvo'}
                    </span>
                    <span className="tabular-nums">
                      Internados: <strong>{shift.patients_hospitalized ?? '—'}</strong> • VM:{' '}
                      <strong>{shift.patients_on_mv ?? '—'}</strong> • Condutas:{' '}
                      <strong>{shift.respiratory_conducts ?? '—'}</strong>
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleOpenDetails(shift)}
                    className="h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center gap-1.5"
                  >
                    <Eye className="w-4 h-4" />
                    Visualizar
                  </button>

                  <button
                    type="button"
                    onClick={() => onEditShift(shift)}
                    className="h-10 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5"
                  >
                    <Edit3 className="w-4 h-4" />
                    {shift.status === 'RASCUNHO' ? 'Continuar Rascunho' : 'Editar'}
                  </button>

                  <button
                    type="button"
                    onClick={() => setDeleteConfirmShift({ shift, andRedo: true })}
                    className="h-10 px-3.5 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/50 text-xs font-bold flex items-center gap-1.5 transition-colors"
                    title="Exclui este registro feito incorretamente e abre novo formulário para você refazer"
                  >
                    <RotateCcw className="w-4 h-4 text-rose-600" />
                    Excluir e Refazer
                  </button>

                  <button
                    type="button"
                    onClick={() => setDeleteConfirmShift({ shift, andRedo: false })}
                    className="h-10 w-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-500 hover:text-rose-600 hover:border-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center justify-center transition-colors"
                    title="Excluir Registro"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal de Visualização */}
      <ShiftDetailModal
        shift={selectedShift}
        auditLogs={selectedAuditLogs}
        currentUser={currentUser}
        indicatorRole={indicatorRole}
        onDeleteShift={handleExecuteDelete}
        onClose={() => setSelectedShift(null)}
        footerActions={
          selectedShift ? (
            <button
              type="button"
              onClick={() => {
                const target = selectedShift;
                setSelectedShift(null);
                onEditShift(target);
              }}
              className="h-11 px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold"
            >
              Editar Registro
            </button>
          ) : undefined
        }
      />

      {/* Modal de Confirmação de Exclusão / Refazimento */}
      {deleteConfirmShift && (
        <div className="fixed inset-0 z-[140] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 flex items-center justify-center shrink-0">
                <AlertCircle className="w-6 h-6" />
              </div>
              <div>
                <h4 className="text-base font-bold text-slate-900 dark:text-white">
                  {deleteConfirmShift.andRedo ? 'Excluir e Refazer Registro' : 'Excluir Registro de Plantão'}
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {formatBrDate(deleteConfirmShift.shift.shift_date)} • Turno {deleteConfirmShift.shift.shift_type} • {deleteConfirmShift.shift.unit_name}
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-slate-800/60 p-3 rounded-xl border border-slate-200 dark:border-slate-700">
              {deleteConfirmShift.andRedo
                ? 'O registro atual deste plantão será excluído e você será direcionado imediatamente ao formulário para inserir os dados corretos. A vaga será liberada.'
                : 'Tem certeza que deseja excluir permanentemente este registro? A vaga do plantão ficará disponível novamente no sistema.'}
            </p>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={isDeletingShift}
                onClick={() => setDeleteConfirmShift(null)}
                className="h-11 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isDeletingShift}
                onClick={() => handleExecuteDelete()}
                className="h-11 px-5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60 transition-colors shadow-sm"
              >
                {deleteConfirmShift.andRedo ? <RotateCcw className="w-4 h-4" /> : <Trash2 className="w-4 h-4" />}
                {isDeletingShift
                  ? 'Excluindo...'
                  : deleteConfirmShift.andRedo
                  ? 'Excluir e Refazer Agora'
                  : 'Sim, Excluir Registro'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MyRecordsView;
