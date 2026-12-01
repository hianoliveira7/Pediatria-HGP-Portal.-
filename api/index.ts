import express from 'express';
import cors from 'cors';
import { GoogleGenAI, Type } from '@google/genai';
import { AuthRequest, requireAuth } from '../src/middleware/auth.ts';

const app = express();
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));
app.use(cors({ origin: false }));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', database: 'firestore' });
});

app.post('/api/parse-schedule', requireAuth, async (req: AuthRequest, res: any) => {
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

export default app;
