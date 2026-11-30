import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

export interface IndicatorsStoreData {
  units: any[];
  shifts: any[];
  auditLogs: any[];
  permissions: Record<string, any>;
}

const buildDefaultPostos = () => {
  const now = new Date().toISOString();
  return [
    {
      id: 'posto-a',
      name: 'Posto A',
      bed_range: 'Leitos 01 a 10',
      bed_count: 10,
      census_reference_shift: 'Manhã',
      census_reference_hour: '08:00',
      census_consolidation_mode: 'daily_mean',
      is_active: true,
      created_at: now,
      updated_at: now,
    },
    {
      id: 'posto-b',
      name: 'Posto B',
      bed_range: 'Leitos 11 a 20',
      bed_count: 10,
      census_reference_shift: 'Manhã',
      census_reference_hour: '08:00',
      census_consolidation_mode: 'daily_mean',
      is_active: true,
      created_at: now,
      updated_at: now,
    },
  ];
};

const DEFAULT_UNITS = buildDefaultPostos();

const resolveStoreFilePath = (): string => {
  const localDir = path.join(process.cwd(), '.data');
  try {
    if (!fs.existsSync(localDir)) {
      fs.mkdirSync(localDir, { recursive: true });
    }
    const testPath = path.join(localDir, 'care_indicators_store.json');
    if (!fs.existsSync(testPath)) {
      fs.writeFileSync(
        testPath,
        JSON.stringify({ units: DEFAULT_UNITS, shifts: [], auditLogs: [], permissions: {} }, null, 2),
        'utf-8'
      );
    }
    return testPath;
  } catch {
    const tmpPath = path.join('/tmp', 'care_indicators_store.json');
    if (!fs.existsSync(tmpPath)) {
      fs.writeFileSync(
        tmpPath,
        JSON.stringify({ units: DEFAULT_UNITS, shifts: [], auditLogs: [], permissions: {} }, null, 2),
        'utf-8'
      );
    }
    return tmpPath;
  }
};

export const readStore = (): IndicatorsStoreData => {
  const filePath = resolveStoreFilePath();
  try {
    const raw = fs.readFileSync(filePath, 'utf-8');
    const parsed = JSON.parse(raw);
    const shifts = Array.isArray(parsed.shifts) ? parsed.shifts : [];
    let units = Array.isArray(parsed.units) && parsed.units.length > 0 ? parsed.units : DEFAULT_UNITS;

    // Garante obrigatoriamente que Posto A e Posto B estejam presentes
    const hasPostoA = units.some((u: any) => u.id === 'posto-a' || u.name === 'Posto A');
    const hasPostoB = units.some((u: any) => u.id === 'posto-b' || u.name === 'Posto B');
    if (!hasPostoA || !hasPostoB) {
      units = DEFAULT_UNITS;
      const migrated = {
        units,
        shifts,
        auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
        permissions: parsed.permissions && typeof parsed.permissions === 'object' ? parsed.permissions : {},
      };
      fs.writeFileSync(filePath, JSON.stringify(migrated, null, 2), 'utf-8');
      return migrated;
    }

    return {
      units,
      shifts,
      auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
      permissions: parsed.permissions && typeof parsed.permissions === 'object' ? parsed.permissions : {},
    };
  } catch {
    return {
      units: DEFAULT_UNITS,
      shifts: [],
      auditLogs: [],
      permissions: {},
    };
  }
};

export const writeStore = (data: IndicatorsStoreData): void => {
  const filePath = resolveStoreFilePath();
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
};

export const generateUuid = (): string => crypto.randomUUID();
