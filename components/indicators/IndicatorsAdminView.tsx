import React, { useEffect, useState } from 'react';
import {
  Building2,
  Users,
  FileClock,
  Save,
  RefreshCw,
} from 'lucide-react';
import { toast } from 'sonner';
import { UserProfile } from '../../types';
import {
  CareIndicatorAuditLog,
  CareUnitConfig,
  IndicatorPermissionEntry,
  IndicatorRole,
} from '../../types/careIndicators';
import {
  fetchIndicatorAuditLogs,
  fetchIndicatorPermissions,
  formatBrDateTime,
  saveCareUnit,
  saveIndicatorPermission,
} from '../../services/careIndicatorsApi';
import { fetchProfiles } from '../../services/api';

interface Props {
  currentUser: UserProfile;
  indicatorRole: IndicatorRole;
  units: CareUnitConfig[];
  onUnitsChanged: () => Promise<void> | void;
}

const IndicatorsAdminView: React.FC<Props> = ({
  currentUser,
  indicatorRole,
  units,
  onUnitsChanged,
}) => {
  const [tab, setTab] = useState<'units' | 'permissions' | 'audit'>('units');
  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [permissions, setPermissions] = useState<IndicatorPermissionEntry[]>([]);
  const [auditLogs, setAuditLogs] = useState<CareIndicatorAuditLog[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const [editingUnits, setEditingUnits] = useState<Record<string, CareUnitConfig>>({});

  useEffect(() => {
    const map: Record<string, CareUnitConfig> = {};
    units.forEach((u) => {
      map[u.id] = { ...u };
    });
    setEditingUnits(map);
  }, [units]);

  const loadAdminData = async () => {
    setIsLoading(true);
    try {
      const [profs, perms, logs] = await Promise.all([
        fetchProfiles(),
        fetchIndicatorPermissions(),
        fetchIndicatorAuditLogs(),
      ]);
      setProfiles(profs);
      setPermissions(perms);
      setAuditLogs(logs);
    } catch (err: any) {
      toast.error(err?.message || 'Erro ao carregar dados administrativos.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadAdminData();
  }, []);

  const actor = { id: currentUser.id, name: currentUser.full_name, role: indicatorRole };

  const handleSaveUnit = async (u: CareUnitConfig) => {
    try {
      await saveCareUnit(u, actor);
      toast.success(`Posto "${u.name}" atualizado.`);
      await onUnitsChanged();
      await loadAdminData();
    } catch (err: any) {
      toast.error(err?.message || 'Erro ao atualizar posto.');
    }
  };

  const handleChangeUserRole = async (userId: string, role: IndicatorRole) => {
    try {
      await saveIndicatorPermission(userId, role, actor);
      toast.success('Permissão atualizada.');
      await loadAdminData();
    } catch (err: any) {
      toast.error(err?.message || 'Erro ao salvar permissão.');
    }
  };

  const getUserRole = (u: UserProfile): IndicatorRole => {
    const custom = permissions.find((p) => p.user_id === u.id);
    if (custom) return custom.indicator_role;
    return u.role === 'admin' ? 'ADMINISTRADOR' : 'FISIOTERAPEUTA';
  };

  return (
    <div className="space-y-6">
      {/* Navegação Interna de Administração */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-4 shadow-xs">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Gestão dos Postos e Equipe — Fisioterapia UTI
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Os Postos da UTI Pediátrica (Posto A e Posto B) já estão configurados no sistema. Gerencie parâmetros, permissões e auditoria.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { id: 'units', label: 'Postos e Leitos (A e B)', icon: Building2 },
            { id: 'permissions', label: 'Permissões da Equipe', icon: Users },
            { id: 'audit', label: 'Auditoria de Ações', icon: FileClock },
          ].map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as any)}
                className={`h-10 px-4 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors ${
                  active
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                }`}
              >
                <Icon className="w-4 h-4" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab 1: Postos e Leitos (1 a 6) */}
      {tab === 'units' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/50 dark:bg-blue-950/20 p-4 flex items-center justify-between gap-4 text-xs">
            <span className="font-semibold text-blue-800 dark:text-blue-200">
              O sistema possui 6 Postos fixos da UTI (Leitos 01 a 60). Cada posto possui 10 leitos operacionais.
            </span>
            <span className="font-extrabold text-blue-700 dark:text-blue-300 tabular-nums shrink-0">
              {units.length} Postos • 60 Leitos
            </span>
          </div>

          <div className="space-y-3">
            {units.map((u) => {
              const draft = editingUnits[u.id] || u;
              return (
                <div
                  key={u.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end"
                >
                  <div className="lg:col-span-2">
                    <label className="text-xs font-semibold text-slate-500 block mb-1">Posto</label>
                    <input
                      type="text"
                      disabled
                      value={draft.name}
                      className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800 text-sm font-bold text-slate-700 dark:text-slate-300 cursor-not-allowed"
                    />
                  </div>
                  <div className="lg:col-span-2">
                    <label className="text-xs font-semibold text-slate-500 block mb-1">Faixa de Leitos</label>
                    <input
                      type="text"
                      value={draft.bed_range || ''}
                      onChange={(e) =>
                        setEditingUnits((prev) => ({
                          ...prev,
                          [u.id]: { ...draft, bed_range: e.target.value },
                        }))
                      }
                      className="w-full h-11 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold"
                    />
                  </div>
                  <div className="lg:col-span-1">
                    <label className="text-xs font-semibold text-slate-500 block mb-1">Leitos</label>
                    <input
                      type="number"
                      min={0}
                      value={draft.bed_count}
                      onChange={(e) =>
                        setEditingUnits((prev) => ({
                          ...prev,
                          [u.id]: { ...draft, bed_count: Math.max(0, Number(e.target.value) || 0) },
                        }))
                      }
                      className="w-full h-11 px-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-bold tabular-nums"
                    />
                  </div>
                  <div className="lg:col-span-2">
                    <label className="text-xs font-semibold text-slate-500 block mb-1">Turno Ref.</label>
                    <select
                      value={draft.census_reference_shift}
                      onChange={(e) =>
                        setEditingUnits((prev) => ({
                          ...prev,
                          [u.id]: { ...draft, census_reference_shift: e.target.value as any },
                        }))
                      }
                      className="w-full h-11 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                    >
                      <option value="Manhã">Manhã</option>
                      <option value="Noite">Noite</option>
                    </select>
                  </div>
                  <div className="lg:col-span-1">
                    <label className="text-xs font-semibold text-slate-500 block mb-1">Horário</label>
                    <input
                      type="time"
                      value={draft.census_reference_hour || '08:00'}
                      onChange={(e) =>
                        setEditingUnits((prev) => ({
                          ...prev,
                          [u.id]: { ...draft, census_reference_hour: e.target.value },
                        }))
                      }
                      className="w-full h-11 px-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold tabular-nums"
                    />
                  </div>
                  <div className="lg:col-span-2">
                    <label className="text-xs font-semibold text-slate-500 block mb-1">Consolidação</label>
                    <select
                      value={draft.census_consolidation_mode || 'daily_mean'}
                      onChange={(e) =>
                        setEditingUnits((prev) => ({
                          ...prev,
                          [u.id]: { ...draft, census_consolidation_mode: e.target.value as any },
                        }))
                      }
                      className="w-full h-11 px-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold"
                    >
                      <option value="daily_mean">Média Manhã/Noite</option>
                      <option value="reference_shift">Turno de Referência</option>
                    </select>
                  </div>
                  <div className="lg:col-span-2 flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleSaveUnit(draft)}
                      className="w-full h-11 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                    >
                      <Save className="w-4 h-4" />
                      Salvar Posto
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tab 2: Permissões da Equipe */}
      {tab === 'permissions' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Perfis de Acesso ao Módulo de Indicadores
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Fisioterapeuta (coleta e próprios registros) ou Administrador / Coordenador (dashboard, relatórios e auditoria).
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-bold uppercase text-slate-500 bg-slate-50/50 dark:bg-slate-900">
                  <th className="px-5 py-3">Profissional</th>
                  <th className="px-5 py-3">Registro / Email</th>
                  <th className="px-5 py-3">Conta Portal</th>
                  <th className="px-5 py-3">Perfil no Módulo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {profiles.map((u) => {
                  const role = getUserRole(u);
                  return (
                    <tr key={u.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-3 font-semibold text-slate-900 dark:text-white">
                        {u.full_name}
                      </td>
                      <td className="px-5 py-3 text-xs text-slate-500">
                        {u.professional_register ? `CREFITO: ${u.professional_register}` : u.email}
                      </td>
                      <td className="px-5 py-3 text-xs uppercase font-bold text-slate-500">
                        {u.role}
                      </td>
                      <td className="px-5 py-3">
                        <select
                          value={role}
                          onChange={(e) => handleChangeUserRole(u.id, e.target.value as IndicatorRole)}
                          className="h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-bold text-slate-800 dark:text-slate-100"
                        >
                          <option value="FISIOTERAPEUTA">FISIOTERAPEUTA</option>
                          <option value="COORDENADOR">COORDENADOR</option>
                          <option value="ADMINISTRADOR">ADMINISTRADOR</option>
                        </select>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 3: Auditoria */}
      {tab === 'audit' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Histórico de Auditoria ({auditLogs.length})
              </h3>
              <p className="text-xs text-slate-500">
                Rastreabilidade de envios, edições e alterações de parâmetros.
              </p>
            </div>
            <button
              type="button"
              onClick={loadAdminData}
              disabled={isLoading}
              className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              Atualizar
            </button>
          </div>
          {auditLogs.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">
              Nenhum evento de auditoria registrado até o momento.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[540px] overflow-y-auto">
              {auditLogs.map((log) => (
                <div key={log.id} className="p-4 text-xs space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-bold">
                        {log.action.replace(/_/g, ' ')}
                      </span>
                      <span className="font-bold text-slate-800 dark:text-slate-100">
                        {log.actor_name}
                      </span>
                      <span className="text-slate-400">({log.actor_role})</span>
                    </div>
                    <span className="text-slate-500 tabular-nums">{formatBrDateTime(log.created_at)}</span>
                  </div>
                  <p className="text-slate-600 dark:text-slate-300">{log.details}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default IndicatorsAdminView;
