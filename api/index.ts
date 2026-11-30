import express from 'express';
import cors from 'cors';
import { GoogleGenAI, Type } from '@google/genai';
import { and, desc, eq, ne } from 'drizzle-orm';
import { db } from '../src/db/index.ts';
import {
  icuCareUnits,
  icuIndicatorAuditLogs,
  icuIndicatorPermissions,
  icuIndicatorShifts,
} from '../src/db/schema.ts';
import { AuthRequest, requireApproved, requireAuth } from '../src/middleware/auth.ts';
import dbRouter from '../src/routes/dbRouter.ts';

const app = express();
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));
app.use(cors({ origin: false }));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.use('/api', dbRouter);

app.post('/api/parse-schedule', requireAuth, requireApproved, async (req: AuthRequest, res: any) => {
  try {
    const { images, month, year, validStaffNames } = req.body;

    if (!images || !Array.isArray(images) || images.length === 0) {
      return res.status(400).json({ error: 'Nenhuma imagem foi recebida para análise.' });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey.trim() === '' || apiKey === 'sua_chave_gemini_aqui' || apiKey === 'PLACEHOLDER_API_KEY') {
      console.error('ERRO: GEMINI_API_KEY não configurada ou com placeholder.');
      return res.status(401).json({
        error: 'A chave de API (GEMINI_API_KEY) não está configurada em seu ambiente. Configure uma chave válida nas variáveis de ambiente para usar a importação por IA.',
      });
    }

    if (!apiKey.startsWith('AIzaSy')) {
      return res.status(401).json({
        error: 'A chave de API (GEMINI_API_KEY) configurada parece estar em formato incorreto.',
      });
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
    const monthName = new Intl.DateTimeFormat('pt-BR', { month: 'long' }).format(new Date(year, month));

    let staffMappingContext = '';
    if (validStaffNames && validStaffNames.length > 0) {
      staffMappingContext = `
      LISTA OFICIAL DE FISIOTERAPEUTAS CADASTRADOS NO SISTEMA:
      ${JSON.stringify(validStaffNames)}

      REGRA CRÍTICA DE ASSOCIAÇÃO:
      Para cada nome identificado na tabela ou imagem da escala do PDF:
      - Se o nome ou o plantão for explicitamente identificado ou anotado como "EXTRA", "PLANTÃO EXTRA", "CONVIDADO":
        * Mantenha a indicação de Extra inserindo o sufixo " [EXTRA]" após o nome dele (ex: "Dr. João Silva [EXTRA]").
        * NÃO associe esse nome extra a nenhum fisioterapeuta da LISTA OFICIAL acima.
      - Se for um profissional regular (não extra):
        * Compare-o e associe-o a um dos nomes da LISTA OFICIAL acima.
        * No JSON final, substitua pelo NOME EXATO contido na lista oficial se houver correspondência viável.
      `;
    }

    const prompt = `
      Você é um assistente de inteligência artificial especializado na extração detalhada de escalas de plantões de UTIs em PDF (representadas como imagens).
      As imagens em anexo são as páginas de um PDF contendo a escala de fisioterapeutas do Hospital Geral de Palmas (HGP) - UTI Pediátrica para o mês de ${monthName} de ${year}.

      Sua missão é realizar uma leitura visual rigorosa, linha por linha e seção por seção (incluindo Posto A, Posto B e quaisquer outros postos/setores presentes na tabela).
      NÃO PULE OU OMITA NENHUM PROFISSIONAL E NENHUM DIA DE TRABALHO.

      REGRAS DAS COLUNAS DE DIAS:
      - IGNORE as letras dos dias da semana (D, S, T, Q, Q, S, S).
      - Baseie-se EXCLUSIVAMENTE nos números das colunas (1, 2, 3... até 31).

      ${staffMappingContext}

      REGRAS DE EXTRAÇÃO E FORMATO COMPACTO:
      1. Transcreva cada linha de profissional ou de EXTRAS como um objeto JSON.
      2. O campo "plantoes" deve conter "dia:codigo" separados por vírgula. Exemplo: "1:M,2:T,5:N,9:MT,15:P"
      3. Dias sem plantões devem ser omitidos.
      4. Linhas "EXTRAS": gere objeto com "nome": "Extra Posto X", "is_extra": true.
      5. Para profissionais regulares, defina "is_extra" como false.
    `;

    const imageParts = images.map((data: string) => ({
      inlineData: {
        data,
        mimeType: 'image/jpeg',
      },
    }));

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: [{ parts: [{ text: prompt }, ...imageParts] }],
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              nome: { type: Type.STRING },
              posto: { type: Type.STRING },
              is_extra: { type: Type.BOOLEAN },
              plantoes: { type: Type.STRING },
            },
            required: ['nome', 'posto', 'is_extra', 'plantoes'],
          },
        },
      },
    });

    let cleanText = response.text || '[]';
    cleanText = cleanText.replace(/```json/g, '').replace(/```/g, '').trim();

    const rawResult = JSON.parse(cleanText);
    if (!Array.isArray(rawResult)) {
      return res.json([]);
    }

    const groupedShifts: { [key: string]: Set<string> } = {};

    function getPeriodsFromCode(code: string): ('Manhã' | 'Tarde' | 'Noite')[] {
      const normalized = code.toUpperCase().trim();
      if (normalized.startsWith('P')) {
        return ['Manhã', 'Tarde', 'Noite'];
      }
      const periods: ('Manhã' | 'Tarde' | 'Noite')[] = [];
      if (normalized.includes('M')) periods.push('Manhã');
      if (normalized.includes('T')) periods.push('Tarde');
      if (normalized.includes('N')) periods.push('Noite');
      return periods;
    }

    for (const row of rawResult) {
      if (!row || !row.plantoes) continue;

      let displayName = row.nome || '';
      if (row.is_extra) {
        const postoLabel = row.posto ? String(row.posto).trim() : 'A';
        displayName = `Extra Posto ${postoLabel} [EXTRA]`;
      } else if (displayName.toLowerCase().includes('extra')) {
        if (!displayName.includes('[EXTRA]')) {
          displayName = `${displayName} [EXTRA]`;
        }
      }

      const shiftParts = row.plantoes.split(',').map((p: string) => p.trim()).filter(Boolean);

      for (const shiftStr of shiftParts) {
        const parts = shiftStr.split(':');
        if (parts.length !== 2) continue;

        const day = parseInt(parts[0].trim(), 10);
        const code = parts[1].trim();

        if (isNaN(day) || day < 1 || day > 31 || !code) continue;

        const resolvedPeriods = getPeriodsFromCode(code);
        const dayStr = day.toString().padStart(2, '0');
        const monthStr = (month + 1).toString().padStart(2, '0');
        const dateStr = `${dayStr}/${monthStr}`;

        for (const prd of resolvedPeriods) {
          const groupKey = `${dateStr}-${prd}`;
          if (!groupedShifts[groupKey]) {
            groupedShifts[groupKey] = new Set<string>();
          }
          groupedShifts[groupKey].add(displayName);
        }
      }
    }

    const dutyShifts: any[] = [];
    let index = 0;
    Object.entries(groupedShifts).forEach(([key, staffSet]) => {
      const [date, period] = key.split('-');
      dutyShifts.push({
        id: `imported-${Date.now()}-${index++}`,
        date,
        period,
        staff: Array.from(staffSet),
      });
    });

    return res.json(dutyShifts);
  } catch (error: any) {
    console.error('Erro interno no server:', error);
    const errStr = typeof error === 'string' ? error : error.message || JSON.stringify(error);
    if (errStr.includes('API_KEY_INVALID') || errStr.includes('API key not valid') || errStr.includes('INVALID_ARGUMENT')) {
      return res.status(401).json({
        error: 'A chave de API do Gemini (GEMINI_API_KEY) configurada é inválida ou expirou.',
      });
    }
    return res.status(500).json({ error: error?.message || 'Ocorreu um erro ao processar a escala via IA.' });
  }
});

// ============================================================================
// INDICADORES ASSISTENCIAIS — FISIOTERAPIA UTI (Persistência Cloud SQL)
// ============================================================================

const ensureDefaultUnitsInDb = async () => {
  const existing = await db.select().from(icuCareUnits);
  const hasA = existing.some((u) => u.id === 'posto-a');
  const hasB = existing.some((u) => u.id === 'posto-b');
  if (!hasA) {
    await db
      .insert(icuCareUnits)
      .values({
        id: 'posto-a',
        name: 'Posto A',
        bed_range: 'Leitos 01 a 10',
        bed_count: 10,
        census_reference_shift: 'Manhã',
        census_reference_hour: '08:00',
        census_consolidation_mode: 'daily_mean',
        is_active: true,
      })
      .onConflictDoNothing({ target: icuCareUnits.id });
  }
  if (!hasB) {
    await db
      .insert(icuCareUnits)
      .values({
        id: 'posto-b',
        name: 'Posto B',
        bed_range: 'Leitos 11 a 20',
        bed_count: 10,
        census_reference_shift: 'Manhã',
        census_reference_hour: '08:00',
        census_consolidation_mode: 'daily_mean',
        is_active: true,
      })
      .onConflictDoNothing({ target: icuCareUnits.id });
  }
  return db.select().from(icuCareUnits);
};

app.get('/api/care-indicators/units', requireAuth, requireApproved, async (_req, res) => {
  try {
    const units = await ensureDefaultUnitsInDb();
    res.json(units);
  } catch (error) {
    console.error('Failed to fetch care units:', error);
    res.status(500).json({ error: 'Erro ao carregar unidades.' });
  }
});

app.post('/api/care-indicators/units', requireAuth, requireApproved, async (req: AuthRequest, res) => {
  try {
    if ((req.profile?.role || '').toLowerCase() !== 'admin') {
      return res.status(403).json({ error: 'Apenas administradores podem configurar postos.' });
    }
    const unit = req.body;
    if (!unit || !unit.name) {
      return res.status(400).json({ error: 'Nome da unidade é obrigatório.' });
    }
    const now = new Date();
    const id =
      unit.id ||
      unit.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') ||
      'posto-a';

    const payload = {
      id,
      name: String(unit.name).trim(),
      bed_range: unit.bed_range ? String(unit.bed_range).trim() : null,
      bed_count: Math.max(0, Number(unit.bed_count ?? 10) || 0),
      census_reference_shift: unit.census_reference_shift === 'Noite' ? 'Noite' : 'Manhã',
      census_reference_hour: String(unit.census_reference_hour || '08:00').trim(),
      census_consolidation_mode:
        unit.census_consolidation_mode === 'reference_shift' ? 'reference_shift' : 'daily_mean',
      is_active: unit.is_active !== false,
      updated_at: now,
    };

    const [saved] = await db
      .insert(icuCareUnits)
      .values(payload)
      .onConflictDoUpdate({
        target: icuCareUnits.id,
        set: {
          name: payload.name,
          bed_range: payload.bed_range,
          bed_count: payload.bed_count,
          census_reference_shift: payload.census_reference_shift,
          census_reference_hour: payload.census_reference_hour,
          census_consolidation_mode: payload.census_consolidation_mode,
          is_active: payload.is_active,
          updated_at: now,
        },
      })
      .returning();

    if (req.body.actor) {
      await db.insert(icuIndicatorAuditLogs).values({
        shift_id: null,
        action: 'UNIDADE_ATUALIZADA',
        actor_id: req.body.actor.id,
        actor_name: req.body.actor.name,
        actor_role: req.body.actor.role,
        details: `Posto "${saved.name}" configurado (${saved.bed_count} leitos operacionais, ref: ${saved.census_reference_shift} ${saved.census_reference_hour}, modo: ${saved.census_consolidation_mode}, ${saved.is_active ? 'Ativo' : 'Inativo'}).`,
      });
    }

    res.json(saved);
  } catch (error) {
    console.error('Failed to save care unit:', error);
    res.status(500).json({ error: 'Erro ao salvar unidade.' });
  }
});

app.get('/api/care-indicators/permissions', requireAuth, requireApproved, async (_req, res) => {
  try {
    const rows = await db.select().from(icuIndicatorPermissions);
    res.json(rows);
  } catch (error) {
    console.error('Failed to fetch permissions:', error);
    res.status(500).json({ error: 'Erro ao carregar permissões.' });
  }
});

app.post('/api/care-indicators/permissions', requireAuth, requireApproved, async (req: AuthRequest, res) => {
  try {
    if ((req.profile?.role || '').toLowerCase() !== 'admin') {
      return res.status(403).json({ error: 'Apenas administradores podem alterar permissões.' });
    }
    const { user_id, indicator_role, actor } = req.body || {};
    if (!user_id || !['FISIOTERAPEUTA', 'COORDENADOR', 'ADMINISTRADOR'].includes(indicator_role)) {
      return res.status(400).json({ error: 'Parâmetros de permissão inválidos.' });
    }
    const now = new Date();
    const [entry] = await db
      .insert(icuIndicatorPermissions)
      .values({
        user_id,
        indicator_role,
        updated_by_id: actor?.id || req.profile!.id,
        updated_by_name: actor?.name || req.profile!.full_name,
        updated_at: now,
      })
      .onConflictDoUpdate({
        target: icuIndicatorPermissions.user_id,
        set: {
          indicator_role,
          updated_by_id: actor?.id || req.profile!.id,
          updated_by_name: actor?.name || req.profile!.full_name,
          updated_at: now,
        },
      })
      .returning();

    if (actor) {
      await db.insert(icuIndicatorAuditLogs).values({
        shift_id: null,
        action: 'PERMISSAO_ATUALIZADA',
        actor_id: actor.id,
        actor_name: actor.name,
        actor_role: actor.role,
        details: `Perfil de acesso no módulo alterado para ${indicator_role} (Usuário ID: ${user_id}).`,
      });
    }
    res.json(entry);
  } catch (error) {
    console.error('Failed to update permission:', error);
    res.status(500).json({ error: 'Erro ao salvar permissão.' });
  }
});

app.get('/api/care-indicators/shifts', requireAuth, requireApproved, async (req, res) => {
  try {
    const { professional_id } = req.query;
    const rows =
      professional_id && typeof professional_id === 'string'
        ? await db
            .select()
            .from(icuIndicatorShifts)
            .where(eq(icuIndicatorShifts.professional_id, professional_id))
            .orderBy(desc(icuIndicatorShifts.shift_date), desc(icuIndicatorShifts.updated_at))
        : await db
            .select()
            .from(icuIndicatorShifts)
            .orderBy(desc(icuIndicatorShifts.shift_date), desc(icuIndicatorShifts.updated_at));
    res.json(rows);
  } catch (error) {
    console.error('Failed to fetch indicator shifts:', error);
    res.status(500).json({ error: 'Erro ao carregar plantões.' });
  }
});

app.post('/api/care-indicators/shifts', requireAuth, requireApproved, async (req, res) => {
  try {
    const { shift, audit } = req.body || {};
    if (!shift || !shift.professional_id || !shift.unit_id || !shift.shift_date || !shift.shift_type) {
      return res.status(400).json({ error: 'Dados obrigatórios do plantão não informados.' });
    }

    await ensureDefaultUnitsInDb();

    const dupConditions = [
      eq(icuIndicatorShifts.professional_id, shift.professional_id),
      eq(icuIndicatorShifts.unit_id, shift.unit_id),
      eq(icuIndicatorShifts.shift_date, shift.shift_date),
      eq(icuIndicatorShifts.shift_type, shift.shift_type),
    ];
    if (shift.id) {
      dupConditions.push(ne(icuIndicatorShifts.id, shift.id));
    }

    const duplicates = await db
      .select()
      .from(icuIndicatorShifts)
      .where(and(...dupConditions))
      .limit(1);

    if (duplicates.length > 0) {
      return res.status(409).json({
        error: `Já existe um registro para este profissional, unidade, data (${shift.shift_date}) e turno (${shift.shift_type}).`,
        existingId: duplicates[0].id,
      });
    }

    const now = new Date();
    if (shift.id) {
      const [current] = await db
        .select()
        .from(icuIndicatorShifts)
        .where(eq(icuIndicatorShifts.id, shift.id))
        .limit(1);

      if (!current) {
        return res.status(404).json({ error: 'Registro não encontrado.' });
      }

      const isWorkflowAction = ['APROVADO', 'DEVOLVIDO_PARA_CORRECAO', 'SOLICITACAO_CORRECAO'].includes(
        audit?.action
      );
      if (!isWorkflowAction && !['RASCUNHO', 'DEVOLVIDO_CORRECAO'].includes(current.status)) {
        return res.status(403).json({
          error: 'Registro já enviado/aprovado não pode ser alterado diretamente. Utilize o fluxo controlado de correção.',
        });
      }

      const { id: _id, created_at: _ca, updated_at: _ua, ...updateData } = shift;
      const [updated] = await db
        .update(icuIndicatorShifts)
        .set({ ...updateData, updated_at: now })
        .where(eq(icuIndicatorShifts.id, shift.id))
        .returning();

      if (audit) {
        await db.insert(icuIndicatorAuditLogs).values({
          shift_id: updated.id,
          action: audit.action,
          actor_id: audit.actor_id,
          actor_name: audit.actor_name,
          actor_role: audit.actor_role,
          previous_status: current.status,
          new_status: updated.status,
          details: audit.details,
          justification: audit.justification || null,
          snapshot_json: updated as any,
        });
      }
      return res.json(updated);
    }

    const { id: _id, created_at: _ca, updated_at: _ua, ...insertData } = shift;
    const [created] = await db
      .insert(icuIndicatorShifts)
      .values({ ...insertData, created_at: now, updated_at: now })
      .returning();

    if (audit) {
      await db.insert(icuIndicatorAuditLogs).values({
        shift_id: created.id,
        action: audit.action,
        actor_id: audit.actor_id,
        actor_name: audit.actor_name,
        actor_role: audit.actor_role,
        previous_status: null,
        new_status: created.status,
        details: audit.details,
        justification: audit.justification || null,
        snapshot_json: created as any,
      });
    }

    return res.json(created);
  } catch (error) {
    console.error('Failed to save indicator shift:', error);
    return res.status(500).json({ error: 'Erro ao salvar registro de plantão.' });
  }
});

app.delete('/api/care-indicators/shifts/:id', requireAuth, requireApproved, async (req: AuthRequest, res) => {
  try {
    const id = String(req.params.id || '');
    if (!id) {
      return res.status(400).json({ error: 'ID do plantão inválido.' });
    }
    const { justification } = req.body || {};
    const callerId = req.profile!.id;
    const isAdmin = (req.profile?.role || '').toLowerCase() === 'admin';

    const [existingShift] = await db
      .select()
      .from(icuIndicatorShifts)
      .where(eq(icuIndicatorShifts.id, id))
      .limit(1);

    if (!existingShift) {
      return res.status(404).json({ error: 'Registro de plantão não encontrado.' });
    }

    if (!isAdmin && existingShift.professional_id !== callerId) {
      const [perm] = await db
        .select()
        .from(icuIndicatorPermissions)
        .where(eq(icuIndicatorPermissions.user_id, callerId))
        .limit(1);
      const indRole = perm?.indicator_role || 'FISIOTERAPEUTA';
      if (indRole !== 'COORDENADOR' && indRole !== 'ADMINISTRADOR') {
        return res.status(403).json({ error: 'Sem permissão para excluir registro de outro profissional.' });
      }
    }

    const [deletedShift] = await db
      .delete(icuIndicatorShifts)
      .where(eq(icuIndicatorShifts.id, id))
      .returning();

    if (!deletedShift) {
      return res.status(404).json({ error: 'Registro de plantão não encontrado.' });
    }

    const actorName = req.profile!.full_name || 'Usuário';
    const actorRole = isAdmin ? 'ADMINISTRADOR' : 'FISIOTERAPEUTA';

    await db.insert(icuIndicatorAuditLogs).values({
      shift_id: null,
      action: 'REGISTRO_EXCLUIDO',
      actor_id: callerId,
      actor_name: actorName,
      actor_role: actorRole,
      previous_status: deletedShift.status,
      new_status: 'EXCLUIDO',
      details: `Registro do plantão de ${deletedShift.shift_date} (${deletedShift.shift_type} - ${deletedShift.unit_name}) do profissional ${deletedShift.professional_name} foi excluído por ${actorName}.`,
      justification: justification || null,
      snapshot_json: deletedShift as any,
    });

    return res.json({ success: true, deletedId: id });
  } catch (error) {
    console.error('Failed to delete indicator shift:', error);
    return res.status(500).json({ error: 'Erro ao excluir registro de plantão.' });
  }
});

app.get('/api/care-indicators/audit', requireAuth, requireApproved, async (req, res) => {
  try {
    const { shift_id } = req.query;
    const logs =
      shift_id && typeof shift_id === 'string'
        ? await db
            .select()
            .from(icuIndicatorAuditLogs)
            .where(eq(icuIndicatorAuditLogs.shift_id, shift_id))
            .orderBy(desc(icuIndicatorAuditLogs.created_at))
        : await db
            .select()
            .from(icuIndicatorAuditLogs)
            .orderBy(desc(icuIndicatorAuditLogs.created_at));
    res.json(logs);
  } catch (error) {
    console.error('Failed to fetch indicator audit logs:', error);
    res.status(500).json({ error: 'Erro ao carregar histórico de auditoria.' });
  }
});

export default app;
