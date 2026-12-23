import { parseCsv } from './helper.js';
import { SalaryPaycheck, netToGross } from '../index.js';

const input = {
  allowance: false,
  socialSecurity: true,
  older: false,
  hours: 40,
};

const estimate = (income, ruling, allowance = true) =>
  new SalaryPaycheck({ ...input, income, allowance }, 'Year', 2027, ruling);

const normal = (cohort) => ({ checked: true, choice: 'normal', cohort });

test('all 2027 Dutch standard monthly rows match the existing payroll tolerance', async () => {
  const rows = await parseCsv('__tests__/test-tax-2027.csv');
  expect(rows).toHaveLength(2535);
  for (const [older, prefix] of [
    [false, 'younger'],
    [true, 'older'],
  ]) {
    for (const field of ['WithoutPayrollTaxCredit', 'WithPayrollTaxCredit']) {
      const differences = rows.map((row) => {
        const c = new SalaryPaycheck(
          { ...input, income: row.income, older },
          'Month',
          2027,
          { checked: false }
        );
        const actual = Math.abs(
          field.startsWith('Without')
            ? c.taxWithoutCreditMonth
            : c.incomeTaxMonth
        );
        expect(Number.isFinite(row[prefix + field])).toBe(true);
        return Math.abs(actual - row[prefix + field]);
      });
      expect(Math.max(...differences)).toBeLessThan(0.6);
    }
  }
});

test.each([
  ['pre2024', 50400, 21600],
  ['2024', 52560, 19440],
  ['2025Plus', 53887.01, 18112.99],
])('applies the distinct 2027 expat terms for %s', (cohort, taxable, free) => {
  const ruling = normal(cohort);
  const c = estimate(72000, ruling);
  expect(c.taxableYear).toBe(taxable);
  expect(c.taxFreeYear).toBe(free);
  const reverse = netToGross(
    {
      amount: Number(c.netYear.toFixed(2)),
      field: 'netYear',
      holidayAllowanceIncluded: false,
    },
    { ...input, allowance: true, period: 'Year', year: 2027, ruling }
  );
  for (const gross of 'grossLow' in reverse
    ? [reverse.grossLow, reverse.grossHigh]
    : [reverse.grossYear]) {
    expect(estimate(gross, ruling).netYear).toBeCloseTo(c.netYear, 2);
  }
});

test.each([
  ['2024', 37446.01],
  ['2025Plus', 40961.01],
])('uses the correct under-30 wage floor for %s', (cohort, taxable) => {
  const c = estimate(50000, { checked: true, choice: 'young', cohort });
  expect(c.taxableYear).toBe(taxable);
  expect(c.taxFreeYear).toBeCloseTo(50000 - taxable, 2);
});

test('enforces a strict floor and does not inflate ineligible gross', () => {
  const ruling = normal('2025Plus');
  expect(estimate(53887, ruling).taxFreeYear).toBe(0);
  expect(estimate(53887.01, ruling).taxFreeYear).toBe(0);
  expect(estimate(53887.02, ruling).taxFreeYear).toBe(0.01);
  const c = estimate(45000, ruling, false);
  expect(c.grossYear).toBe(45000);
  expect(c.taxFreeYear).toBe(0);
  const inflated = estimate(70000, ruling, false);
  expect(inflated.grossYear).toBe(75600);
  expect(inflated.taxFreeYear).toBe(20412);
});

test('caps the eligible annual gross and leaves qualifying research exempt from the wage floor', () => {
  for (const [cohort, max] of [
    ['pre2024', 81900],
    ['2024', 73710],
    ['2025Plus', 73710],
  ]) {
    for (const gross of [273000, 273001, 300000]) {
      expect(estimate(gross, normal(cohort)).taxFreeYear).toBe(max);
    }
  }
  expect(
    estimate(20000, { checked: true, choice: 'research', cohort: '2025Plus' })
      .taxFreeYear
  ).toBe(5400);
});

test('does not silently select a 2027 cohort or wage-norm category', () => {
  expect(() => estimate(72000, { checked: true, choice: 'normal' })).toThrow(
    /requires cohort/
  );
  expect(() => estimate(72000, normal('other'))).toThrow(/requires cohort/);
  expect(() => estimate(72000, { checked: true, cohort: '2024' })).toThrow(
    /requires choice/
  );
  expect(
    new SalaryPaycheck(
      { ...input, income: 72000, allowance: true },
      'Year',
      2026,
      {
        checked: true,
        choice: 'normal',
      }
    ).taxFreeYear
  ).toBe(21600);
});
