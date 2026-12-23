# dutch-tax-income-calculator-npm
NPM package with functionality to calculate Dutch Tax Income

## Installation

```bash
npm install --save dutch-tax-income-calculator
```

## Usage

The package exports three members: `SalaryPaycheck` (gross → net), `netToGross` (net → gross), and `constants` (the underlying tax tables).

### Gross to net (`SalaryPaycheck`)

```javascript
import { SalaryPaycheck } from 'dutch-tax-income-calculator';

const paycheck = new SalaryPaycheck(
  {
    income: 36000,
    allowance: false,
    socialSecurity: true,
    older: false,
    hours: 40,
  },
  'Year',
  2026,
  { checked: false }
);
console.log(paycheck);
/* OUTPUT:
{
  grossHour: 17.31,
  grossDay: 141.18,
  grossWeek: 692.31,
  grossMonth: 3000,
  grossYear: 36000,
  inputGrossYear: 36000,
  taxFreeYear: 0,
  grossAllowance: 0,
  taxableYear: 36000,
  taxFree: 0,
  payrollTax: -2916,
  payrollTaxMonth: -243,
  socialTax: -9954,
  socialTaxMonth: -829.5,
  taxWithoutCredit: -12870,
  taxWithoutCreditMonth: -1072.5,
  labourCredit: 5498.04,
  labourCreditMonth: 458.17,
  generalCredit: 2714.29,
  generalCreditMonth: 226.19,
  taxCredit: 8212.33,
  taxCreditMonth: 684.36,
  incomeTax: -4657.67,
  incomeTaxMonth: -388.14,
  netYear: 31342.33,
  netAllowance: 0,
  netMonth: 2611.86,
  netWeek: 602.74,
  netDay: 122.91,
  netHour: 15.07
}
*/
```

`new SalaryPaycheck(salaryInput, startFrom, year, ruling)`:

- `salaryInput.income`: gross amount, denominated in whatever unit `startFrom` specifies
- `salaryInput.allowance`: whether `income` already includes the 8% holiday allowance (vakantiegeld)
- `salaryInput.socialSecurity`: whether social security contributions apply
- `salaryInput.older`: whether the person has reached retirement (AOW) age
- `salaryInput.hours`: contracted hours per week
- `startFrom`: `'Year' | 'Month' | 'Week' | 'Day' | 'Hour'` — which unit `income` is expressed in
- `year`: tax year to calculate for (see `constants.years` for supported years)
- `ruling`: `{ checked: boolean, choice?: 'normal' | 'young' | 'research' }` — the 30% ruling (30%-regeling)

#### Expat ruling in 2027

When using the ruling in 2027, pass `checked: true`, a `choice` and an explicit
`cohort` rather than guessing from the application date:

| Cohort | Eligible continuous use | Maximum on eligible gross | Wage norm |
| --- | --- | --- | --- |
| `pre2024` | Ruling used in the final 2023 payroll period | 30% | Indexed former norm |
| `2024` | Ruling first used in 2024 | 27% | Indexed former norm |
| `2025Plus` | Ruling first used in 2025 or later | 27% | Indexed new norm |

The calculation assumes full-year, continuing eligibility and limits the
reimbursement to keep qualifying taxable pay strictly above the applicable
norm. It does not decide eligibility or prorate partial-year entitlements.
`netToGross` takes the same ruling object. Existing years keep their prior
behavior. The AOW switch continues to use the standard bracket for people
born in 1946 or later; the earlier birth cohort's distinct bracket is not
modeled.

Sources: [2027 payroll annex (tables 1, 2 and 12)](https://download.belastingdienst.nl/belastingdienst/docs/bijlage-nieuwsbrief-loonheffingen-2027-lh2091b71fd.pdf),
[transitional decree, Article XIV](https://zoek.officielebekendmakingen.nl/stb-2026-437.html),
and [indexed 2027 amounts, Article IX B](https://zoek.officielebekendmakingen.nl/stcrt-2026-43889.html).
The official monthly table is a regression reference; the core estimates
annual tax and does not reproduce every monthly table rounding rule.

### Net to gross (`netToGross`)

Given a target net income, finds the gross salary that produces it:

```javascript
import { netToGross } from 'dutch-tax-income-calculator';

const result = netToGross(
  {
    amount: 31342.33,
    field: 'netYear',
    holidayAllowanceIncluded: false,
  },
  {
    period: 'Year',
    year: 2026,
    allowance: false,
    socialSecurity: true,
    older: false,
    hours: 40,
    ruling: { checked: false },
  }
);
console.log(result.grossYear); // 36000
```

`netToGross(target, options)`:

- `target.amount`: the net figure to solve for
- `target.field`: `'netYear' | 'netMonth'` — which net field `amount` refers to
- `target.holidayAllowanceIncluded`: whether `amount` already includes the holiday allowance payout (`netAllowance`)
- `options`: the same shape `SalaryPaycheck` accepts, except `period` replaces `startFrom` and must match `target.field` (`'Year'` for `netYear`, `'Month'` for `netMonth`)

`netToGross` returns the full `SalaryPaycheck` result computed at the solved gross — the same shape as the forward calculation above. Because every internal amount is rounded to 2 decimals, more than one gross value can occasionally round to the identical net; in that case `netToGross` returns `{ grossLow, grossHigh }` (the plateau bounds) instead of guessing a single number. If no gross produces the target net, it throws an error naming the nearest achievable net.

### Constants

```javascript
import { constants } from 'dutch-tax-income-calculator';
```

Exposes the underlying tax tables and thresholds used for the calculation — `years`, `rulingThreshold`, `rulingMaxSalary`, `lowWageThreshold`, `payrollTax`, `socialPercent`, `generalCredit`, `labourCredit`, and more (see `data.json`).
