import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  CareIndicatorShift,
  ComputedIndicatorSummary,
  INDICATOR_FIELDS,
  NATURE_BADGE_LABELS,
} from '../types/careIndicators';
import { formatBrDate, formatBrDateTime, formatDecimal, formatRate } from './careIndicatorsApi';

export interface ReportMetadata {
  reportTitle: string;
  reportTypeLabel: string;
  unitLabel: string;
  periodLabel: string;
  totalRecords: number;
  generatedAt: string;
  generatedBy: string;
}

const STATUS_LABEL_MAP: Record<CareIndicatorShift['status'], string> = {
  RASCUNHO: 'Rascunho',
  AGUARDANDO_VALIDACAO: 'Registrado',
  APROVADO: 'Registrado',
  DEVOLVIDO_CORRECAO: 'Registrado',
};

const CATEGORY_LABEL_MAP: Record<string, string> = {
  CENSO: 'Censo Assistencial',
  DESMAME: 'Ventilação Mecânica — Desmame',
  EVENTOS_VM: 'Ventilação Mecânica — Eventos',
  MOBILIZACAO: 'Mobilização e Funcionalidade',
};

export const exportIndicatorsToExcel = (
  shifts: CareIndicatorShift[],
  summary: ComputedIndicatorSummary,
  meta: ReportMetadata
) => {
  const wb = XLSX.utils.book_new();

  // Aba 1: Resumo Gerencial, Médias Diárias e Taxas com Numerador/Denominador
  const summaryRows: any[][] = [
    ['INDICADORES ASSISTENCIAIS — FISIOTERAPIA UTI'],
    [meta.reportTitle],
    ['Tipo de Relatório', meta.reportTypeLabel],
    ['Posto(s) / Setor', meta.unitLabel],
    ['Período', meta.periodLabel],
    ['Registros Consolidados (Oficiais)', meta.totalRecords],
    ['Data de Geração', meta.generatedAt],
    ['Responsável pela Geração', meta.generatedBy],
    [],
    ['1. CENSO ASSISTENCIAL (MÉDIAS DIÁRIAS ÚNICAS — MANHÃ E NOITE CONSOLIDADOS NO DIA)'],
    ['Indicador', 'Valor', 'Natureza / Base Metodológica'],
    ['Total de plantões registrados / esperados', `${summary.totalShiftsRecorded} / ${summary.expectedShifts}`, 'Plantões no período'],
    ['Média diária de pacientes internados', summary.avgDailyHospitalized !== null ? Number(summary.avgDailyHospitalized.toFixed(1)) : 'Não aplicável', `Pacientes-dia (${summary.censusDaysCount} dia(s) válidos)`],
    ['Média diária de pacientes em VM', summary.avgDailyMv !== null ? Number(summary.avgDailyMv.toFixed(1)) : 'Não aplicável', 'Pacientes-dia em VM'],
    ['Média diária de pacientes intubados (TOT)', summary.avgDailyIntubatedTot !== null ? Number(summary.avgDailyIntubatedTot.toFixed(1)) : 'Não aplicável', 'Pacientes-dia em TOT'],
    ['Média diária de pacientes traqueostomizados (TQT)', summary.avgDailyTracheostomized !== null ? Number(summary.avgDailyTracheostomized.toFixed(1)) : 'Não aplicável', 'Pacientes-dia em TQT'],
    ['Média diária de TQT fora da VM', summary.avgDailyTqtOffVm !== null ? Number(summary.avgDailyTqtOffVm.toFixed(1)) : 'Não aplicável', 'Pacientes-dia em TQT fora da VM'],
    ['Média diária de oxigenoterapia', summary.avgDailyOxygenTherapy !== null ? Number(summary.avgDailyOxygenTherapy.toFixed(1)) : 'Não aplicável', 'Pacientes-dia em oxigenoterapia'],
    [],
    ['2. PROCEDIMENTOS E ATENDIMENTOS'],
    ['Total de condutas respiratórias', summary.totalRespiratoryConducts, 'Procedimentos realizados'],
    ['Total de pacientes em VNI por plantão', summary.totalNivPatientsByShift, 'Pacientes por plantão'],
    ['Total de atendimentos (plantões consolidados)', summary.totalShiftAttendances, 'Atendimentos registrados no período'],
    ['Total de exercícios terapêuticos registrados', summary.totalTherapeuticExercises, 'Procedimentos (halteres/caneleiras/cicloergômetro)'],
    [],
    ['3. TAXAS ASSISTENCIAIS (%) — NUMERADOR / DENOMINADOR'],
    ['Taxa', 'Resultado', 'Numerador / Denominador', 'Fórmula'],
    ['Taxa de ocupação', formatRate(summary.occupancyRate), `${summary.denominators.occupancy.num} / ${summary.denominators.occupancy.den} leitos-dia`, summary.denominators.occupancy.formula],
    ['Taxa de utilização da VM', formatRate(summary.mvUtilizationRate), `${summary.denominators.mvUtilization.num} / ${summary.denominators.mvUtilization.den} pacientes-dia`, summary.denominators.mvUtilization.formula],
    ['Taxa de sucesso do TRE', formatRate(summary.sbtSuccessRate), `${summary.denominators.sbtSuccess.num} / ${summary.denominators.sbtSuccess.den} TRE realizados`, summary.denominators.sbtSuccess.formula],
    ['Taxa de falha do TRE', formatRate(summary.sbtFailureRate), `${summary.denominators.sbtFailure.num} / ${summary.denominators.sbtFailure.den} TRE realizados`, summary.denominators.sbtFailure.formula],
    ['Taxa de reintubação (< 48h)', formatRate(summary.reintubationRate), `${summary.denominators.reintubation.num} / ${summary.denominators.reintubation.den} extubações 48h concluídas`, summary.denominators.reintubation.formula],
    ['Taxa de retorno à VM em TQT (< 72h)', formatRate(summary.tqtReturnMvRate), `${summary.denominators.tqtReturnMv.num} / ${summary.denominators.tqtReturnMv.den} retiradas TQT 72h concluídas`, summary.denominators.tqtReturnMv.formula],
    ['Cobertura de mobilização fora do leito', formatRate(summary.mobilizationCoverageRate), `${summary.denominators.mobilizationCoverage.num} / ${summary.denominators.mobilizationCoverage.den} indicações`, summary.denominators.mobilizationCoverage.formula],
    ['Percentual de sedestação na poltrona (sobre indicados)', formatRate(summary.armchairRate), `${summary.denominators.armchair.num} / ${summary.denominators.armchair.den} indicações`, summary.denominators.armchair.formula],
    ['Percentual de deambulação (sobre indicados)', formatRate(summary.ambulationRate), `${summary.denominators.ambulation.num} / ${summary.denominators.ambulation.den} indicações`, summary.denominators.ambulation.formula],
    ['Percentual de passeio terapêutico (sobre indicados)', formatRate(summary.therapeuticWalkRate), `${summary.denominators.therapeuticWalk.num} / ${summary.denominators.therapeuticWalk.den} indicações`, summary.denominators.therapeuticWalk.formula],
    ['Indicados que não foram mobilizados', summary.mobilizationIndicatedNotMobilized, 'Indicação - Mobilizados fora do leito', 'Não soma modalidades sobrepostas'],
  ];

  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  wsSummary['!cols'] = [{ wch: 46 }, { wch: 18 }, { wch: 42 }, { wch: 56 }];
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Resumo Gerencial');

  // Aba 2: Comparativo entre Postos
  if (summary.postoComparison.length > 0) {
    const postoRows: any[][] = [
      ['COMPARATIVO ENTRE POSTOS — FISIOTERAPIA UTI'],
      [`Período: ${meta.periodLabel}`],
      [],
      [
        'Posto',
        'Leitos Oper.',
        'Plantões (Reg/Esp)',
        'Média Internados/dia',
        'Média VM/dia',
        'Taxa Ocupação',
        'Utilização VM',
        'Condutas Resp.',
        'Sucesso TRE',
        'Reintub. < 48h',
        'Retorno TQT < 72h',
        'Cobertura Mobilização',
      ],
      ...summary.postoComparison.map((p) => [
        p.unitName,
        p.bedCount,
        `${p.shiftsRecorded} / ${p.expectedShifts}`,
        p.avgDailyHospitalized !== null ? Number(p.avgDailyHospitalized.toFixed(1)) : 'Não aplicável',
        p.avgDailyMv !== null ? Number(p.avgDailyMv.toFixed(1)) : 'Não aplicável',
        formatRate(p.occupancyRate),
        formatRate(p.mvUtilizationRate),
        p.totalRespiratoryConducts,
        formatRate(p.sbtSuccessRate),
        formatRate(p.reintubationRate),
        formatRate(p.tqtReturnMvRate),
        formatRate(p.mobilizationCoverageRate),
      ]),
    ];
    const wsPosto = XLSX.utils.aoa_to_sheet(postoRows);
    wsPosto['!cols'] = [
      { wch: 18 },
      { wch: 12 },
      { wch: 18 },
      { wch: 18 },
      { wch: 14 },
      { wch: 15 },
      { wch: 15 },
      { wch: 15 },
      { wch: 14 },
      { wch: 16 },
      { wch: 18 },
      { wch: 20 },
    ];
    XLSX.utils.book_append_sheet(wb, wsPosto, 'Comparativo por Posto');
  }

  // Aba 3: Consolidação Diária (Manhã | Noite | Consolidado do Dia)
  const dailyRows: any[][] = [
    ['CONSOLIDAÇÃO DIÁRIA (MANHÃ, NOITE E CONSOLIDADO DO DIA SEM DUPLA CONTAGEM)'],
    [],
    ['Data', 'Posto', 'Manhã Internados', 'Noite Internados', 'Censo Consolidado Internados', 'Censo Consolidado VM', 'Condutas Dia', 'Extubações Dia', 'Mobilizados Dia'],
    ...summary.dailyConsolidation.map((d) => [
      formatBrDate(d.date),
      d.unitName,
      d.morning?.patients_hospitalized ?? 'Sem registro',
      d.night?.patients_hospitalized ?? 'Sem registro',
      d.consolidatedHospitalized !== null ? Number(d.consolidatedHospitalized.toFixed(1)) : 'Não aplicável',
      d.consolidatedMv !== null ? Number(d.consolidatedMv.toFixed(1)) : 'Não aplicável',
      d.dayRespiratoryConducts,
      d.dayExtubationsTotal,
      d.dayMobilizedOutOfBed,
    ]),
  ];
  const wsDaily = XLSX.utils.aoa_to_sheet(dailyRows);
  wsDaily['!cols'] = [{ wch: 14 }, { wch: 22 }, { wch: 18 }, { wch: 18 }, { wch: 24 }, { wch: 20 }, { wch: 14 }, { wch: 14 }, { wch: 16 }];
  XLSX.utils.book_append_sheet(wb, wsDaily, 'Consolidado Diário');

  // Aba 4: Indicadores por Categoria
  const categoryRows: any[][] = [
    ['CONSOLIDADO POR CATEGORIA DA PLANILHA ASSISTENCIAL'],
    [`Posto: ${meta.unitLabel} | Período: ${meta.periodLabel}`],
    [],
    ['Categoria', 'Indicador', 'Natureza', 'Soma nos Plantões Filtrados', 'Média por Plantão'],
  ];

  INDICATOR_FIELDS.forEach((f) => {
    const total = summary.totals[f.key] || 0;
    const avg = summary.totalShiftsRecorded > 0 ? Number((total / summary.totalShiftsRecorded).toFixed(2)) : 'Não aplicável';
    categoryRows.push([
      CATEGORY_LABEL_MAP[f.category],
      f.label,
      NATURE_BADGE_LABELS[f.nature],
      total,
      avg,
    ]);
  });

  const wsCategories = XLSX.utils.aoa_to_sheet(categoryRows);
  wsCategories['!cols'] = [{ wch: 30 }, { wch: 62 }, { wch: 26 }, { wch: 24 }, { wch: 18 }];
  XLSX.utils.book_append_sheet(wb, wsCategories, 'Indicadores por Categoria');

  // Regra de continuação Manhã -> Noite no mesmo Posto e mesmo Dia para indicadores de Censo
  const CENSUS_CONTINUATION_KEYS = new Set<string>([
    'patients_hospitalized',
    'patients_on_mv',
    'patients_intubated_tot',
    'patients_tracheostomized',
    'patients_tqt_off_mv',
    'patients_oxygen_therapy',
  ]);

  const computeConsolidatedSum = (
    subset: CareIndicatorShift[],
    fieldKey: keyof CareIndicatorShift
  ): number => {
    if (!CENSUS_CONTINUATION_KEYS.has(fieldKey as string)) {
      return subset.reduce(
        (acc, s) => acc + (typeof s[fieldKey] === 'number' ? Number(s[fieldKey]) : 0),
        0
      );
    }
    const byPostoDay = new Map<string, number[]>();
    subset.forEach((s) => {
      const val = s[fieldKey];
      if (typeof val === 'number' && Number.isFinite(val)) {
        const k = `${s.unit_id}::${s.shift_date}`;
        if (!byPostoDay.has(k)) byPostoDay.set(k, []);
        byPostoDay.get(k)!.push(Number(val));
      }
    });
    let total = 0;
    byPostoDay.forEach((vals) => {
      if (vals.length > 0) total += Math.max(...vals);
    });
    return total;
  };

  // Aba: Soma dos Indicadores por Posto (Posto A e B + Soma Geral)
  const postosNames = ['Posto A', 'Posto B'];
  const postosIds = ['posto-a', 'posto-b'];
  const sumByPostoHeader = ['Categoria', 'Indicador', ...postosNames, 'Soma Geral'];
  const sumByPostoRows: any[][] = [
    ['SOMA DOS INDICADORES POR POSTO (POSTO A E B) — NOITE COMO CONTINUAÇÃO DA MANHÃ NO CENSO'],
    [`Período: ${meta.periodLabel}`],
    [],
    sumByPostoHeader,
  ];
  INDICATOR_FIELDS.forEach((f) => {
    let rowTotal = 0;
    const postoVals = postosIds.map((pid, idx) => {
      const pName = postosNames[idx];
      const subset = shifts.filter((s) => s.unit_id === pid || s.unit_name === pName);
      const val = computeConsolidatedSum(subset, f.key);
      rowTotal += val;
      return val;
    });
    sumByPostoRows.push([CATEGORY_LABEL_MAP[f.category], f.label, ...postoVals, rowTotal]);
  });
  const wsSumPosto = XLSX.utils.aoa_to_sheet(sumByPostoRows);
  wsSumPosto['!cols'] = [{ wch: 28 }, { wch: 52 }, ...postosNames.map(() => ({ wch: 12 })), { wch: 14 }];
  XLSX.utils.book_append_sheet(wb, wsSumPosto, 'Soma por Posto');

  // Aba: Soma dos Indicadores por Dia
  const uniqueDates = Array.from(new Set(shifts.map((s) => s.shift_date))).sort();
  const sumByDayHeader = ['Categoria', 'Indicador', ...uniqueDates.map((d) => formatBrDate(d)), 'Soma do Período'];
  const sumByDayRows: any[][] = [
    ['SOMA DOS INDICADORES POR DIA — NOITE COMO CONTINUAÇÃO DA MANHÃ NO CENSO'],
    [`Posto: ${meta.unitLabel} | Período: ${meta.periodLabel}`],
    [],
    sumByDayHeader,
  ];
  INDICATOR_FIELDS.forEach((f) => {
    let rowTotal = 0;
    const dayVals = uniqueDates.map((d) => {
      const subset = shifts.filter((s) => s.shift_date === d);
      const val = computeConsolidatedSum(subset, f.key);
      rowTotal += val;
      return val;
    });
    sumByDayRows.push([CATEGORY_LABEL_MAP[f.category], f.label, ...dayVals, rowTotal]);
  });
  const wsSumDay = XLSX.utils.aoa_to_sheet(sumByDayRows);
  wsSumDay['!cols'] = [{ wch: 28 }, { wch: 52 }, ...uniqueDates.map(() => ({ wch: 12 })), { wch: 16 }];
  XLSX.utils.book_append_sheet(wb, wsSumDay, 'Soma por Dia');

  // Aba: Soma dos Indicadores por Mês
  const monthLabels = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  const sumByMonthHeader = ['Categoria', 'Indicador', ...monthLabels, 'Soma Total'];
  const sumByMonthRows: any[][] = [
    ['SOMA DOS INDICADORES POR MÊS — NOITE COMO CONTINUAÇÃO DA MANHÃ NO CENSO'],
    [`Posto: ${meta.unitLabel}`],
    [],
    sumByMonthHeader,
  ];
  INDICATOR_FIELDS.forEach((f) => {
    let rowTotal = 0;
    const mVals = monthLabels.map((_, mIdx) => {
      const subset = shifts.filter((s) => Number(s.shift_date.split('-')[1]) - 1 === mIdx);
      const val = computeConsolidatedSum(subset, f.key);
      rowTotal += val;
      return val;
    });
    sumByMonthRows.push([CATEGORY_LABEL_MAP[f.category], f.label, ...mVals, rowTotal]);
  });
  const wsSumMonth = XLSX.utils.aoa_to_sheet(sumByMonthRows);
  wsSumMonth['!cols'] = [{ wch: 28 }, { wch: 52 }, ...monthLabels.map(() => ({ wch: 10 })), { wch: 14 }];
  XLSX.utils.book_append_sheet(wb, wsSumMonth, 'Soma por Mês');

  // Aba: Planilha Completa de Plantões (preservando null sem converter em 0!)
  const headerCols = [
    'Data',
    'Turno',
    'Posto',
    'Profissional',
    'Situação',
    'Horário de Envio',
    ...INDICATOR_FIELDS.map((f) => f.shortLabel),
  ];

  const shiftRows = shifts
    .slice()
    .sort((a, b) => a.shift_date.localeCompare(b.shift_date) || a.shift_type.localeCompare(b.shift_type))
    .map((s) => [
      formatBrDate(s.shift_date),
      s.shift_type,
      s.unit_name,
      s.professional_name,
      STATUS_LABEL_MAP[s.status],
      formatBrDateTime(s.submitted_at),
      ...INDICATOR_FIELDS.map((f) =>
        s[f.key] !== null && s[f.key] !== undefined ? Number(s[f.key]) : 'Não preenchido'
      ),
    ]);

  const wsDetail = XLSX.utils.aoa_to_sheet([headerCols, ...shiftRows]);
  wsDetail['!cols'] = headerCols.map((h, i) => ({ wch: i < 6 ? 20 : Math.max(15, h.length + 2) }));
  XLSX.utils.book_append_sheet(wb, wsDetail, 'Planilha de Plantões');

  const safePeriod = meta.periodLabel.replace(/[^a-zA-Z0-9_-]+/g, '_');
  XLSX.writeFile(wb, `Indicadores_Fisioterapia_UTI_${safePeriod}.xlsx`);
};

export const exportIndicatorsToPdf = (
  shifts: CareIndicatorShift[],
  summary: ComputedIndicatorSummary,
  meta: ReportMetadata
) => {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });

  // Cabeçalho institucional
  doc.setFillColor(37, 99, 235);
  doc.rect(0, 0, 297, 24, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('INDICADORES ASSISTENCIAIS — FISIOTERAPIA UTI', 14, 11);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(`${meta.reportTitle} | ${meta.reportTypeLabel}`, 14, 18);

  // Metadados
  doc.setTextColor(30, 41, 59);
  doc.setFontSize(9);
  doc.text(`Posto: ${meta.unitLabel}`, 14, 31);
  doc.text(`Período: ${meta.periodLabel}`, 115, 31);
  doc.text(`Registros consolidados: ${meta.totalRecords}`, 215, 31);
  doc.text(`Gerado em: ${meta.generatedAt}`, 14, 36.5);
  doc.text(`Responsável: ${meta.generatedBy}`, 115, 36.5);

  // Tabela 1: Médias Diárias do Censo e Taxas com Numerador/Denominador
  autoTable(doc, {
    startY: 42,
    head: [['Indicador Assistencial / Taxa', 'Resultado', 'Numerador / Denominador ou Base']],
    body: [
      ['Plantões Registrados / Esperados', `${summary.totalShiftsRecorded} / ${summary.expectedShifts}`, 'Turnos Manhã e Noite'],
      ['Média Diária de Pacientes Internados', formatDecimal(summary.avgDailyHospitalized), `${summary.censusDaysCount} dia(s) válidos (censo diário único)`],
      ['Média Diária de Pacientes em VM', formatDecimal(summary.avgDailyMv), 'Pacientes-dia em VM'],
      ['Média Diária Intubados (TOT) / TQT', `${formatDecimal(summary.avgDailyIntubatedTot)} / ${formatDecimal(summary.avgDailyTracheostomized)}`, 'Pacientes-dia (TOT / TQT)'],
      ['Média Diária TQT fora da VM / O2', `${formatDecimal(summary.avgDailyTqtOffVm)} / ${formatDecimal(summary.avgDailyOxygenTherapy)}`, 'Pacientes-dia (TQT fora VM / Oxigenoterapia)'],
      ['Condutas Respiratórias / VNI (plantão)', `${summary.totalRespiratoryConducts} / ${summary.totalNivPatientsByShift}`, 'Procedimentos / Pacientes por plantão'],
      ['Taxa de Ocupação', formatRate(summary.occupancyRate), `${summary.denominators.occupancy.num} / ${summary.denominators.occupancy.den} leitos-dia`],
      ['Taxa de Utilização da VM', formatRate(summary.mvUtilizationRate), `${summary.denominators.mvUtilization.num} / ${summary.denominators.mvUtilization.den} pacientes-dia`],
      ['Taxa de Sucesso do TRE', formatRate(summary.sbtSuccessRate), `${summary.denominators.sbtSuccess.num} / ${summary.denominators.sbtSuccess.den} TRE realizados`],
      ['Taxa de Falha do TRE', formatRate(summary.sbtFailureRate), `${summary.denominators.sbtFailure.num} / ${summary.denominators.sbtFailure.den} TRE realizados`],
      ['Taxa de Reintubação (< 48h)', formatRate(summary.reintubationRate), `${summary.denominators.reintubation.num} / ${summary.denominators.reintubation.den} extubações 48h concluídas`],
      ['Retorno à VM em TQT (< 72h)', formatRate(summary.tqtReturnMvRate), `${summary.denominators.tqtReturnMv.num} / ${summary.denominators.tqtReturnMv.den} retiradas TQT 72h concluídas`],
      ['Cobertura de Mobilização (Não mob.)', `${formatRate(summary.mobilizationCoverageRate)} (${summary.mobilizationIndicatedNotMobilized} não mob.)`, `${summary.denominators.mobilizationCoverage.num} / ${summary.denominators.mobilizationCoverage.den} indicações`],
      ['Poltrona / Deambulação / Passeio (% sobre indicados)', `${formatRate(summary.armchairRate)} / ${formatRate(summary.ambulationRate)} / ${formatRate(summary.therapeuticWalkRate)}`, `Denominador: ${summary.denominators.mobilizationCoverage.den} indicações (sem soma entre si)`],
    ],
    theme: 'grid',
    headStyles: { fillColor: [37, 99, 235], fontSize: 8.5, fontStyle: 'bold' },
    styles: { fontSize: 7.8, cellPadding: 1.8 },
    columnStyles: { 1: { halign: 'center', fontStyle: 'bold', cellWidth: 42 } },
  });

  if (summary.postoComparison.length > 1) {
    doc.addPage('a4', 'landscape');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(30, 41, 59);
    doc.text('Comparativo entre Postos — Fisioterapia UTI', 14, 14);

    autoTable(doc, {
      startY: 18,
      head: [[
        'Posto',
        'Leitos',
        'Plantões',
        'Média Int.',
        'Média VM',
        'Ocupação',
        'Sucesso TRE',
        'Reintub. <48h',
        'Cobertura Mob.',
        'Condutas Resp.',
      ]],
      body: summary.postoComparison.map((p) => [
        p.unitName,
        String(p.bedCount),
        `${p.shiftsRecorded}/${p.expectedShifts}`,
        formatDecimal(p.avgDailyHospitalized),
        formatDecimal(p.avgDailyMv),
        formatRate(p.occupancyRate),
        formatRate(p.sbtSuccessRate),
        formatRate(p.reintubationRate),
        formatRate(p.mobilizationCoverageRate),
        String(p.totalRespiratoryConducts),
      ]),
      theme: 'grid',
      headStyles: { fillColor: [37, 99, 235], fontSize: 8 },
      styles: { fontSize: 7.8, cellPadding: 1.8 },
    });
  }

  // Nova página: Consolidado por Categoria
  doc.addPage('a4', 'landscape');
  autoTable(doc, {
    startY: 16,
    head: [['Categoria', 'Indicador Assistencial', 'Natureza', 'Total no Período', 'Média / Plantão']],
    body: INDICATOR_FIELDS.map((f) => {
      const total = summary.totals[f.key] || 0;
      const avg = summary.totalShiftsRecorded > 0 ? (total / summary.totalShiftsRecorded).toFixed(1).replace('.', ',') : 'Não aplicável';
      return [CATEGORY_LABEL_MAP[f.category], f.label, NATURE_BADGE_LABELS[f.nature], String(total), avg];
    }),
    theme: 'striped',
    headStyles: { fillColor: [15, 23, 42], fontSize: 8 },
    styles: { fontSize: 7.3, cellPadding: 1.6 },
    columnStyles: { 3: { halign: 'center', cellWidth: 26 }, 4: { halign: 'center', cellWidth: 26 } },
  });

  // Detalhamento por Plantão sem transformar null em 0
  if (shifts.length > 0) {
    const sorted = shifts
      .slice()
      .sort((a, b) => a.shift_date.localeCompare(b.shift_date) || a.shift_type.localeCompare(b.shift_type));

    const censoFields = INDICATOR_FIELDS.filter((f) => f.category === 'CENSO');
    const vmAndMobFields = INDICATOR_FIELDS.filter((f) => f.category !== 'CENSO');

    doc.addPage('a4', 'landscape');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(30, 41, 59);
    doc.text('Detalhamento por Plantão — Bloco 1: Censo Assistencial', 14, 14);

    autoTable(doc, {
      startY: 18,
      head: [['Data', 'Turno', 'Profissional', 'Status', ...censoFields.map((f) => f.shortLabel)]],
      body: sorted.map((s) => [
        formatBrDate(s.shift_date),
        s.shift_type,
        s.professional_name,
        STATUS_LABEL_MAP[s.status],
        ...censoFields.map((f) => (s[f.key] !== null && s[f.key] !== undefined ? String(s[f.key]) : '—')),
      ]),
      theme: 'grid',
      headStyles: { fillColor: [37, 99, 235], fontSize: 7 },
      styles: { fontSize: 7, cellPadding: 1.5 },
    });

    doc.addPage('a4', 'landscape');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('Detalhamento por Plantão — Bloco 2: Desmame, Eventos VM (48h/72h) e Mobilização', 14, 14);

    autoTable(doc, {
      startY: 18,
      head: [['Data', 'Turno', ...vmAndMobFields.map((f) => f.shortLabel)]],
      body: sorted.map((s) => [
        formatBrDate(s.shift_date),
        s.shift_type,
        ...vmAndMobFields.map((f) => (s[f.key] !== null && s[f.key] !== undefined ? String(s[f.key]) : '—')),
      ]),
      theme: 'grid',
      headStyles: { fillColor: [37, 99, 235], fontSize: 6 },
      styles: { fontSize: 6.3, cellPadding: 1.2 },
    });
  }

  const safePeriod = meta.periodLabel.replace(/[^a-zA-Z0-9_-]+/g, '_');
  doc.save(`Indicadores_Fisioterapia_UTI_${safePeriod}.pdf`);
};
