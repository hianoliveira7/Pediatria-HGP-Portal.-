import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Announcement, UserProfile } from '../types';
import { fetchRealAnalytics } from '../services/api';
import FisioBot from './FisioBot';

export type HomeNavTarget =
  | 'care_indicators'
  | 'evolution_a'
  | 'evolution_b'
  | 'passagem'
  | 'monitoring'
  | 'admissions'
  | 'roster'
  | 'vmsim'
  | 'admin';

interface HomeLiveCardCarouselProps {
  greeting: string;
  userRole: 'admin' | 'user';
  currentUser: UserProfile | null;
  allProfiles: UserProfile[];
  onlineUserIds: Set<string>;
  latestAnnouncement?: Announcement;
  pendingTasksCount: number;
  nextShift: any;
  isHomeActive: boolean;
  onNavigate: (view: HomeNavTarget) => void;
  onOpenTeam: () => void;
  onOpenAnnouncements: () => void;
  onOpenPendency: () => void;
}

const SLIDE_META = [
  { id: 'principal', label: 'Principal', icon: 'fa-home' },
  { id: 'resumo', label: 'Resumo do Plantão', icon: 'fa-clipboard-check' },
  { id: 'censo', label: 'Censo Respiratório', icon: 'fa-lungs' },
  { id: 'radar', label: 'Radar da Equipe', icon: 'fa-users' },
  { id: 'atalho', label: 'Atalho Inteligente', icon: 'fa-bolt' },
] as const;

export const HomeLiveCardCarousel: React.FC<HomeLiveCardCarouselProps> = ({
  greeting,
  userRole,
  currentUser,
  allProfiles,
  onlineUserIds,
  latestAnnouncement,
  pendingTasksCount,
  nextShift,
  isHomeActive,
  onNavigate,
  onOpenTeam,
  onOpenAnnouncements,
  onOpenPendency,
}) => {
  const [activeSlide, setActiveSlide] = useState(0);
  const [isAutoPlay, setIsAutoPlay] = useState(true);
  const [isHovered, setIsHovered] = useState(false);
  const [portalAnalytics, setPortalAnalytics] = useState<any>(null);
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);

  const loadPortalIndicators = useCallback(async () => {
    setLoadingAnalytics(true);
    try {
      const now = new Date();
      const data = await fetchRealAnalytics(now.getMonth(), now.getFullYear(), 'todos');
      setPortalAnalytics(data);
    } catch (err) {
      console.error('Erro ao carregar indicadores da gestão do portal:', err);
    } finally {
      setLoadingAnalytics(false);
    }
  }, []);

  useEffect(() => {
    if (isHomeActive) {
      loadPortalIndicators();
    }
  }, [isHomeActive, loadPortalIndicators]);

  useEffect(() => {
    if (!isAutoPlay || isHovered || !isHomeActive) return;
    const timer = window.setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % SLIDE_META.length);
    }, 7000);
    return () => clearInterval(timer);
  }, [isAutoPlay, isHovered, isHomeActive, activeSlide]);

  const goPrev = () => {
    setActiveSlide((prev) => (prev - 1 + SLIDE_META.length) % SLIDE_META.length);
  };

  const goNext = () => {
    setActiveSlide((prev) => (prev + 1) % SLIDE_META.length);
  };

  const currentHour = new Date().getHours();
  const currentShiftPeriod: 'Manhã' | 'Tarde' | 'Noite' =
    currentHour >= 7 && currentHour < 13
      ? 'Manhã'
      : currentHour >= 13 && currentHour < 19
      ? 'Tarde'
      : 'Noite';

  const portalSummary = useMemo(() => {
    const todayStats = portalAnalytics?.todayStats || null;
    const general = portalAnalytics?.general || null;
    const breakdown = portalAnalytics?.breakdownByPosto || {};

    const activeTotal =
      typeof general?.currentlyActive === 'number'
        ? general.currentlyActive
        : todayStats?.patients ?? 0;

    const admissionsToday = todayStats?.admissionsCount ?? 0;
    const outcomesToday = todayStats?.outcomes
      ? (Object.values(todayStats.outcomes) as number[]).reduce((acc, v) => acc + (Number(v) || 0), 0)
      : 0;
    const treToday = todayStats?.trePerformedCount ?? 0;
    const extubationsToday = todayStats?.extubationsCount ?? 0;

    const onMv = todayStats?.intubatedDetails?.length ?? 0;
    const tot = todayStats?.totDetails?.length ?? 0;
    const tqt = todayStats?.tqtDetails?.length ?? 0;
    const tqtVm = todayStats?.tqtVmCount ?? 0;
    const tqtOffVm = todayStats?.tqtOutsideVmCount ?? 0;
    const o2 = todayStats?.o2Details?.length ?? 0;
    const vni = todayStats?.vniDetails?.length ?? 0;
    const arAmbiente = todayStats?.arAmbienteCount ?? 0;

    const postosOccupancy = ['A', 'B'].map((code) => {
      const pData =
        breakdown[code] ||
        breakdown[`POSTO ${code}`] ||
        breakdown[`Posto ${code}`] ||
        {};
      return {
        id: code,
        name: `Posto ${code}`,
        activePatients: Number(pData.activePatients ?? 0),
        admissionsMonth: Number(pData.admissions ?? 0),
      };
    });

    const occupiedPostosCount = postosOccupancy.filter((p) => p.activePatients > 0).length;

    return {
      activeTotal,
      admissionsToday,
      outcomesToday,
      treToday,
      extubationsToday,
      onMv,
      tot,
      tqt,
      tqtVm,
      tqtOffVm,
      o2,
      vni,
      arAmbiente,
      postosOccupancy,
      occupiedPostosCount,
    };
  }, [portalAnalytics]);

  const teamStats = useMemo(() => {
    const onlineMembers = allProfiles.filter((p) => onlineUserIds.has(p.id));
    const availableCount = onlineMembers.filter(
      (p) => p.status === 'Disponível' || p.status === 'No Posto'
    ).length;
    const attendingCount = onlineMembers.filter(
      (p) =>
        p.status === 'Em Atendimento' || p.status === 'Condução de Paciente'
    ).length;

    const displayMembers = onlineMembers.slice(0, 6);

    return {
      onlineCount: onlineMembers.length,
      totalCount: allProfiles.length,
      availableCount,
      attendingCount,
      displayMembers,
    };
  }, [allProfiles, onlineUserIds]);

  const smartShortcut = useMemo(() => {
    if ((currentHour >= 6 && currentHour < 10) || (currentHour >= 18 && currentHour < 21)) {
      return {
        phase: 'Troca de Plantão',
        badge: `Início ${currentShiftPeriod}`,
        title: 'Passagem de Plantão & Evoluções',
        subtitle:
          pendingTasksCount > 0
            ? `Você tem ${pendingTasksCount} pendência(s) aguardando atenção e ${portalSummary.activeTotal} paciente(s) ativos na UTI Pediátrica.`
            : `Revise as evoluções dos ${portalSummary.activeTotal} paciente(s) ativos e alinhe as prioridades na passagem.`,
        primaryLabel: 'Abrir Passagem',
        primaryTarget: 'passagem' as HomeNavTarget,
        secondaryLabel: 'Evolução Posto A',
        secondaryTarget: 'evolution_a' as HomeNavTarget,
        icon: 'fa-exchange-alt',
        accent: 'from-indigo-500 to-purple-600',
      };
    }

    if ((currentHour >= 16 && currentHour < 18) || (currentHour >= 4 && currentHour < 6)) {
      return {
        phase: 'Fechamento de Turno',
        badge: `Turno ${currentShiftPeriod}`,
        title: 'Conferência de Evoluções & Indicadores',
        subtitle: `Atualmente há ${portalSummary.activeTotal} paciente(s) internados na UTI Pediátrica (${portalSummary.onMv} em VM). Confira os registros antes do fechamento.`,
        primaryLabel: 'Lançar Indicadores',
        primaryTarget: 'care_indicators' as HomeNavTarget,
        secondaryLabel: 'Monitorização',
        secondaryTarget: 'monitoring' as HomeNavTarget,
        icon: 'fa-check-double',
        accent: 'from-amber-500 to-orange-600',
      };
    }

    return {
      phase: 'Rotina do Turno',
      badge: `Plantão ${currentShiftPeriod}`,
      title: 'Acompanhamento Assistencial',
      subtitle: `${portalSummary.activeTotal} paciente(s) ativos distribuídos em ${portalSummary.occupiedPostosCount}/2 postos, com ${portalSummary.onMv} em VM hoje.`,
      primaryLabel: 'Evolução Posto A',
      primaryTarget: 'evolution_a' as HomeNavTarget,
      secondaryLabel: 'Indicadores UTI',
      secondaryTarget: 'care_indicators' as HomeNavTarget,
      icon: 'fa-stethoscope',
      accent: 'from-indigo-600 to-purple-600',
    };
  }, [currentHour, currentShiftPeriod, pendingTasksCount, portalSummary]);

  return (
    <div
      className="relative"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div className="relative rounded-[2.5rem] p-8 sm:p-10 lg:p-12 overflow-hidden border border-white/40 dark:border-slate-700 shadow-2xl bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white transition-all duration-500 min-h-[390px] flex flex-col justify-between">
        <div className="absolute top-0 right-0 w-2/3 h-full bg-gradient-to-l from-indigo-500/10 to-transparent pointer-events-none"></div>
        <div className="absolute -bottom-24 -left-24 w-64 h-64 bg-purple-500/10 rounded-full blur-[100px] pointer-events-none"></div>

        {/* Barra superior de controle do quadro */}
        <div className="relative z-20 flex items-center justify-between gap-4 mb-6">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-white/10 text-indigo-200 rounded-2xl text-[10px] font-black uppercase tracking-[0.15em] backdrop-blur-md border border-white/10">
            <i className="fas fa-shield-alt text-indigo-300"></i>
            <span>
              UTI Pediátrica HGP • Equipe{' '}
              {userRole === 'admin' ? 'Administrativa' : 'Assistencial'}
            </span>
          </div>

          <div className="flex items-center gap-1.5 bg-white/10 backdrop-blur-md p-1 rounded-2xl border border-white/10">
            <button
              type="button"
              onClick={() => setIsAutoPlay((prev) => !prev)}
              title={isAutoPlay ? 'Pausar troca automática' : 'Ativar troca automática'}
              className="w-7 h-7 rounded-xl text-indigo-200 hover:text-white hover:bg-white/10 flex items-center justify-center text-[10px] transition-all"
            >
              <i className={`fas ${isAutoPlay ? 'fa-pause' : 'fa-play'}`}></i>
            </button>
            <button
              type="button"
              onClick={goPrev}
              title="Página anterior"
              className="w-7 h-7 rounded-xl text-indigo-200 hover:bg-indigo-500 hover:text-white flex items-center justify-center text-[11px] transition-all active:scale-90"
            >
              <i className="fas fa-chevron-left"></i>
            </button>
            <span className="hidden sm:inline-block px-2 text-[10px] font-black uppercase tracking-wider text-indigo-200">
              {activeSlide + 1}/{SLIDE_META.length}
            </span>
            <button
              type="button"
              onClick={goNext}
              title="Próxima página"
              className="w-7 h-7 rounded-xl text-indigo-200 hover:bg-indigo-500 hover:text-white flex items-center justify-center text-[11px] transition-all active:scale-90"
            >
              <i className="fas fa-chevron-right"></i>
            </button>
          </div>
        </div>

        {/* Conteúdo da página ativa */}
        <div className="relative z-10 flex-1 flex items-center">
          {/* PÁGINA 1: PRINCIPAL com Mascote Pulmi / FisioBot */}
          {activeSlide === 0 && (
            <div className="w-full flex flex-col md:flex-row items-center justify-between gap-10 animate-fadeIn">
              <div className="flex-1 text-center md:text-left">
                <h2 className="text-4xl lg:text-5xl font-display font-bold text-white mb-4 leading-[1.1] tracking-tight">
                  {greeting}, <br />
                  <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-300 via-purple-300 to-pink-300">
                    {currentUser?.full_name?.split(' ')[0] || 'Fisioterapeuta'}
                  </span>
                </h2>

                <p className="text-slate-300 text-base mb-8 max-w-xl mx-auto md:mx-0 font-medium leading-relaxed opacity-90">
                  {userRole === 'admin'
                    ? 'Painel estratégico da fisioterapia pediátrica. Gerencie equipe, analise indicadores globais e acompanhe os postos A e B em tempo real.'
                    : 'Gestão e suporte assistencial para a fisioterapia pediátrica do HGP. Registre admissões, evolua pacientes e acesse calculadoras rapidamente.'}
                </p>

                <div className="flex flex-wrap gap-4 justify-center md:justify-start">
                  <button
                    type="button"
                    onClick={() => onNavigate('admissions')}
                    className="px-8 py-4 bg-indigo-500 hover:bg-indigo-600 text-white rounded-2xl font-bold text-sm transition-all shadow-lg flex items-center gap-3 active:scale-95"
                  >
                    <i className="fas fa-baby-carriage"></i> Nova Admissão
                  </button>
                  <button
                    type="button"
                    onClick={onOpenPendency}
                    className="px-8 py-4 bg-white/10 hover:bg-white/20 text-white border border-white/20 rounded-2xl font-bold text-sm transition-all backdrop-blur-md flex items-center gap-3 active:scale-95"
                  >
                    <i className="fas fa-hand-holding-medical"></i> Criar Pendência
                  </button>
                </div>
              </div>

              <div className="hidden md:flex shrink-0 items-center justify-end pr-2 lg:pr-4">
                <FisioBot greeting={greeting} inHero={true} bubblePosition="left" />
              </div>
            </div>
          )}

          {/* PÁGINA 2: RESUMO DO PLANTÃO HOJE */}
          {activeSlide === 1 && (
            <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-center animate-fadeIn">
              <div className="lg:col-span-5 space-y-5">
                <div>
                  <span className="text-[11px] font-black uppercase tracking-[0.2em] text-indigo-300">
                    {userRole === 'admin'
                      ? `Gestão do Portal • Turno ${currentShiftPeriod}`
                      : `Dados da Unidade • Turno ${currentShiftPeriod}`}
                  </span>
                  <h2 className="text-3xl lg:text-4xl font-display font-bold text-white mt-2 leading-tight">
                    Resumo do Plantão Hoje
                  </h2>
                  <p className="text-slate-300 text-sm lg:text-base mt-3 leading-relaxed">
                    Números em tempo real consolidados a partir das admissões ativas e evoluções registradas na UTI Pediátrica.
                  </p>
                </div>

                {userRole === 'admin' && (
                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => onNavigate('admin')}
                      className="px-7 py-3.5 bg-indigo-500 hover:bg-indigo-600 text-white rounded-2xl font-bold text-xs uppercase tracking-widest transition-all shadow-lg flex items-center gap-2"
                    >
                      <span>Abrir Painel Admin</span>
                      <i className="fas fa-arrow-right"></i>
                    </button>
                  </div>
                )}
              </div>

              <div className="lg:col-span-7 space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-4 rounded-2xl bg-white/10 backdrop-blur-md border border-white/10">
                    <p className="text-[10px] font-black uppercase text-indigo-200 tracking-wider">Ativos na UTI</p>
                    <p className="text-3xl font-black text-white mt-1">
                      {loadingAnalytics ? '—' : portalSummary.activeTotal}
                    </p>
                    <p className="text-[10px] text-slate-300 mt-1">Em unidade</p>
                  </div>
                  <div className="p-4 rounded-2xl bg-white/10 backdrop-blur-md border border-white/10">
                    <p className="text-[10px] font-black uppercase text-indigo-200 tracking-wider">Admissões Hoje</p>
                    <p className="text-3xl font-black text-emerald-300 mt-1">
                      {loadingAnalytics ? '—' : portalSummary.admissionsToday}
                    </p>
                    <p className="text-[10px] text-slate-300 mt-1">Novas entradas</p>
                  </div>
                  <div className="p-4 rounded-2xl bg-white/10 backdrop-blur-md border border-white/10">
                    <p className="text-[10px] font-black uppercase text-indigo-200 tracking-wider">TRE Hoje</p>
                    <p className="text-3xl font-black text-sky-300 mt-1">
                      {loadingAnalytics ? '—' : portalSummary.treToday}
                    </p>
                    <p className="text-[10px] text-slate-300 mt-1">
                      {portalSummary.extubationsToday} extubação(ões)
                    </p>
                  </div>
                  <div className="p-4 rounded-2xl bg-white/10 backdrop-blur-md border border-white/10">
                    <p className="text-[10px] font-black uppercase text-indigo-200 tracking-wider">Desfechos Hoje</p>
                    <p className="text-3xl font-black text-purple-300 mt-1">
                      {loadingAnalytics ? '—' : portalSummary.outcomesToday}
                    </p>
                    <p className="text-[10px] text-slate-300 mt-1">Altas / Óbitos</p>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-white/5 backdrop-blur-md border border-white/10">
                  <div className="flex items-center justify-between mb-2.5">
                    <span className="text-[10px] font-black uppercase tracking-widest text-indigo-200">
                      Pacientes Ativos por Posto
                    </span>
                    <span className="text-[10px] font-bold text-slate-300">
                      Ocupação em tempo real (Postos A e B)
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    {portalSummary.postosOccupancy.map((u) => (
                      <div
                        key={u.id}
                        className={`py-2.5 px-4 rounded-xl text-center border transition-colors ${
                          u.activePatients > 0
                            ? 'bg-indigo-500/25 border-indigo-400/50 text-white'
                            : 'bg-white/5 border-white/10 text-slate-300'
                        }`}
                      >
                        <p className="text-[10px] font-black uppercase">{u.name}</p>
                        <p className="text-lg font-black mt-0.5">
                          {loadingAnalytics ? '—' : u.activePatients} <span className="text-[10px] font-normal opacity-75">ativos</span>
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* PÁGINA 3: CENSO RESPIRATÓRIO RÁPIDO */}
          {activeSlide === 2 && (
            <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-center animate-fadeIn">
              <div className="lg:col-span-5 space-y-5">
                <div>
                  <span className="text-[11px] font-black uppercase tracking-[0.2em] text-sky-300">
                    {userRole === 'admin'
                      ? 'Gestão do Portal • Suporte Ventilatório Hoje'
                      : 'Censo do Dia • Suporte Ventilatório'}
                  </span>
                  <h2 className="text-3xl lg:text-4xl font-display font-bold text-white mt-2 leading-tight">
                    Censo Respiratório Rápido
                  </h2>
                  <p className="text-slate-300 text-sm lg:text-base mt-3 leading-relaxed">
                    Distribuição atual dos pacientes ativos por via aérea e suporte ventilatório nas evoluções de hoje.
                  </p>
                </div>

                {userRole === 'admin' && (
                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => onNavigate('admin')}
                      className="px-7 py-3.5 bg-sky-500 hover:bg-sky-600 text-white rounded-2xl font-bold text-xs uppercase tracking-widest transition-all shadow-lg flex items-center gap-2"
                    >
                      <span>Abrir Painel Admin</span>
                      <i className="fas fa-chart-bar"></i>
                    </button>
                  </div>
                )}
              </div>

              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {[
                  {
                    label: 'Em Ventilação Mecânica',
                    sub: `${portalSummary.treToday} TRE realizado(s) hoje`,
                    value: portalSummary.onMv,
                    color: 'bg-sky-400',
                    text: 'text-sky-300',
                  },
                  {
                    label: 'Intubados (TOT)',
                    sub: 'Via aérea orotraqueal em VM',
                    value: portalSummary.tot,
                    color: 'bg-indigo-400',
                    text: 'text-indigo-300',
                  },
                  {
                    label: 'Traqueostomizados (TQT)',
                    sub: `${portalSummary.tqtVm} em VM • ${portalSummary.tqtOffVm} fora VM`,
                    value: portalSummary.tqt,
                    color: 'bg-amber-400',
                    text: 'text-amber-300',
                  },
                  {
                    label: 'Oxigenoterapia & VNI',
                    sub: `${portalSummary.vni} em VNI • ${portalSummary.arAmbiente} Ar Amb.`,
                    value: portalSummary.o2,
                    color: 'bg-emerald-400',
                    text: 'text-emerald-300',
                  },
                ].map((item) => {
                  const denom = Math.max(
                    1,
                    portalSummary.activeTotal,
                    portalSummary.onMv,
                    portalSummary.o2
                  );
                  const pct = Math.min(100, Math.round((item.value / denom) * 100));
                  return (
                    <div
                      key={item.label}
                      className="p-4 rounded-2xl bg-white/10 backdrop-blur-md border border-white/10 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-xs font-extrabold text-white">{item.label}</p>
                          <p className="text-[10px] font-medium text-slate-300 mt-0.5">{item.sub}</p>
                        </div>
                        <span className={`text-2xl font-black ${item.text}`}>
                          {loadingAnalytics ? '—' : item.value}
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${item.color} transition-all duration-500`}
                          style={{ width: `${item.value > 0 ? Math.max(10, pct) : 0}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* PÁGINA 4: RADAR DA EQUIPE NA UTI */}
          {activeSlide === 3 && (
            <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-center animate-fadeIn">
              <div className="lg:col-span-6 space-y-5">
                <div>
                  <span className="text-[11px] font-black uppercase tracking-[0.2em] text-indigo-300">
                    Colaboração em Tempo Real
                  </span>
                  <h2 className="text-3xl lg:text-4xl font-display font-bold text-white mt-2 leading-tight">
                    Radar da Equipe na UTI
                  </h2>
                  <p className="text-slate-300 text-sm lg:text-base mt-3 leading-relaxed">
                    Veja colegas online no plantão, acompanhe o status de atendimento e acesse comunicados importantes do mural.
                  </p>
                </div>

                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={onOpenTeam}
                    className="px-7 py-3.5 bg-indigo-500 hover:bg-indigo-600 text-white rounded-2xl font-bold text-xs uppercase tracking-widest transition-all shadow-lg flex items-center gap-2"
                  >
                    <span>Abrir Chat & Equipe</span>
                    <i className="fas fa-comments"></i>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenAnnouncements}
                    className="px-6 py-3.5 bg-white/10 hover:bg-white/20 text-white border border-white/15 rounded-2xl font-bold text-xs uppercase tracking-widest transition-all"
                  >
                    Ver Mural
                  </button>
                </div>
              </div>

              <div className="lg:col-span-6 space-y-4">
                <div className="p-5 rounded-3xl bg-white/10 backdrop-blur-md border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center -space-x-2.5 min-h-[2.75rem]">
                    {teamStats.displayMembers.length === 0 ? (
                      <span className="text-xs font-bold text-slate-300">
                        Nenhum colega online
                      </span>
                    ) : (
                      teamStats.displayMembers.map((member) => (
                        <div
                          key={member.id}
                          title={`${member.full_name} • ${member.status || 'Online'}`}
                          className="relative w-11 h-11 rounded-2xl bg-indigo-500 text-white border-2 border-indigo-950 flex items-center justify-center text-xs font-black overflow-hidden shadow-sm"
                        >
                          {member.avatar_url ? (
                            <img
                              src={member.avatar_url}
                              alt={member.full_name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            (member.full_name || 'US').substring(0, 2).toUpperCase()
                          )}
                          <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-400 border-2 border-indigo-950"></span>
                        </div>
                      ))
                    )}
                  </div>
                  <div className="flex items-center gap-5">
                    <div>
                      <p className="text-2xl font-black text-white leading-none">{teamStats.onlineCount}</p>
                      <p className="text-[10px] font-bold uppercase text-emerald-300 mt-1">Online agora</p>
                    </div>
                    <div className="h-8 w-px bg-white/15"></div>
                    <div>
                      <p className="text-2xl font-black text-white leading-none">{teamStats.attendingCount}</p>
                      <p className="text-[10px] font-bold uppercase text-indigo-300 mt-1">Em atend.</p>
                    </div>
                    <div className="h-8 w-px bg-white/15"></div>
                    <div>
                      <p className="text-2xl font-black text-white leading-none">{teamStats.availableCount}</p>
                      <p className="text-[10px] font-bold uppercase text-slate-300 mt-1">Disp./Posto</p>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onOpenAnnouncements}
                  className="w-full text-left p-5 rounded-3xl bg-amber-500/15 border border-amber-400/30 hover:border-amber-400/60 transition-colors"
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[10px] font-black uppercase tracking-widest text-amber-300 flex items-center gap-2">
                      <i className="fas fa-bullhorn"></i> Último Comunicado do Mural
                    </span>
                    {latestAnnouncement?.data && (
                      <span className="text-[10px] font-bold text-slate-300">{latestAnnouncement.data}</span>
                    )}
                  </div>
                  <p className="text-sm font-extrabold text-white truncate">
                    {latestAnnouncement ? latestAnnouncement.titulo : 'Nenhum aviso ativo no mural no momento'}
                  </p>
                  {latestAnnouncement?.mensagem && (
                    <p className="text-xs text-slate-200 line-clamp-1 mt-1 opacity-85">
                      {latestAnnouncement.mensagem}
                    </p>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* PÁGINA 5: ATALHO INTELIGENTE POR HORÁRIO */}
          {activeSlide === 4 && (
            <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-center animate-fadeIn">
              <div className="lg:col-span-6 space-y-5">
                <div>
                  <span className="text-[11px] font-black uppercase tracking-[0.2em] text-amber-300">
                    {smartShortcut.phase} • {smartShortcut.badge}
                  </span>
                  <h2 className="text-3xl lg:text-4xl font-display font-bold text-white mt-2 leading-tight">
                    {smartShortcut.title}
                  </h2>
                  <p className="text-slate-300 text-sm lg:text-base mt-3 leading-relaxed">
                    {smartShortcut.subtitle}
                  </p>
                </div>

                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => onNavigate(smartShortcut.primaryTarget)}
                    className="px-7 py-3.5 bg-indigo-500 hover:bg-indigo-600 text-white rounded-2xl font-bold text-xs uppercase tracking-widest transition-all shadow-lg flex items-center gap-2"
                  >
                    <span>{smartShortcut.primaryLabel}</span>
                    <i className="fas fa-arrow-right"></i>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate(smartShortcut.secondaryTarget)}
                    className="px-6 py-3.5 bg-white/10 hover:bg-white/20 text-white border border-white/15 rounded-2xl font-bold text-xs uppercase tracking-widest transition-all"
                  >
                    {smartShortcut.secondaryLabel}
                  </button>
                </div>
              </div>

              <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={onOpenPendency}
                  className="text-left p-5 rounded-3xl bg-white/10 backdrop-blur-md border border-white/10 hover:border-indigo-400/50 transition-all group"
                >
                  <div className="w-10 h-10 rounded-2xl bg-indigo-500/30 text-indigo-200 flex items-center justify-center text-base mb-3 group-hover:scale-110 transition-transform">
                    <i className="fas fa-tasks"></i>
                  </div>
                  <p className="text-[10px] font-black uppercase tracking-widest text-slate-300">Suas Pendências</p>
                  <p className="text-2xl font-black text-white mt-1">{pendingTasksCount} aberta(s)</p>
                  <p className="text-[11px] font-bold text-indigo-300 mt-1">Clique para enviar nova pendência</p>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('roster')}
                  className="text-left p-5 rounded-3xl bg-white/10 backdrop-blur-md border border-white/10 hover:border-purple-400/50 transition-all group"
                >
                  <div className={`w-10 h-10 rounded-2xl bg-gradient-to-br ${smartShortcut.accent} text-white flex items-center justify-center text-base mb-3 shadow-md group-hover:scale-110 transition-transform`}>
                    <i className={`fas ${smartShortcut.icon}`}></i>
                  </div>
                  <p className="text-[10px] font-black uppercase tracking-widest text-slate-300">Próximo Plantão</p>
                  <p className="text-xl font-black text-white mt-1 truncate">
                    {nextShift?.date ? `${nextShift.date}` : 'Consultar Escala'}
                  </p>
                  <p className="text-[11px] font-bold text-slate-300 mt-1">
                    {nextShift?.period ? `Período: ${nextShift.period}` : 'Ver escala completa'}
                  </p>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Indicadores minimalistas de página */}
        <div className="relative z-20 flex items-center justify-center gap-1.5 mt-6">
          {SLIDE_META.map((slide, idx) => (
            <button
              key={slide.id}
              type="button"
              onClick={() => setActiveSlide(idx)}
              aria-label={slide.label}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                activeSlide === idx
                  ? 'w-6 bg-indigo-400'
                  : 'w-1.5 bg-white/25 hover:bg-white/45'
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

export default HomeLiveCardCarousel;
