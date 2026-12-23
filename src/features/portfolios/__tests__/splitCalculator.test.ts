import { describe, expect, it } from 'vitest';
import {
  calculateEqualSplitPreview,
  isSupportedPortfolioFile,
} from '@/features/portfolios/utils/splitCalculator';

describe('Portfolio equal-split calculator & file type guard', () => {
  it('divides accounts equally distributing remainders fairly (103 across 4 -> 26, 26, 26, 25)', () => {
    const collectors = [1, 2, 3, 4].map((id) => ({
      id,
      fullName: `Gestor ${id}`,
      username: `gestor${id}`,
      email: `g${id}@creditflow.do`,
      activeAssignedAccounts: 10,
      activeAssignedBalance: 100000,
    }));

    const rows = calculateEqualSplitPreview(103, 1_030_000, collectors);
    expect(rows.map((r) => r.willReceiveAccounts)).toEqual([26, 26, 26, 25]);
    expect(rows.reduce((sum, r) => sum + r.willReceiveAccounts, 0)).toBe(103);
    expect(rows[0]?.projectedTotalLoad).toBe(36);
    expect(rows[3]?.projectedTotalLoad).toBe(35);
  });

  it('accepts CSV, Excel (.xlsx/.xls), TXT, and PDF files and rejects unsupported extensions', () => {
    expect(isSupportedPortfolioFile('data_banco.csv')).toBe(true);
    expect(isSupportedPortfolioFile('tarjetas.xlsx')).toBe(true);
    expect(isSupportedPortfolioFile('legacy.xls')).toBe(true);
    expect(isSupportedPortfolioFile('lote.txt')).toBe(true);
    expect(isSupportedPortfolioFile('estado_cartera.PDF')).toBe(true);
    expect(isSupportedPortfolioFile('malware.exe')).toBe(false);
    expect(isSupportedPortfolioFile('imagen.png')).toBe(false);
  });
});
