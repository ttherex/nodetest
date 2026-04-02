export type FutureValueTiming = 'end' | 'begin'

export type MonthlyCashflowAction = 'invest' | 'withdraw'

export type FutureValueInputs = {
  initialAmount: number
  annualRatePercent: number
  compoundingPerYear: number
  years: number
  // Monthly amount added to the portfolio or withdrawn from it.
  monthlyAmount: number
  monthlyAction: MonthlyCashflowAction
  // Timing relative to monthly growth.
  cashflowTiming: FutureValueTiming
}

export type FutureValuePoint = {
  year: number
  balance: number
  // For `invest`, principal grows with cumulative invested contributions.
  // For `withdraw`, principal stays equal to the initial amount.
  principal: number
  // Cumulative cashflow: contributions invested (invest) or cash taken out (withdraw).
  cashflow: number
  // For invest: balance - principal. For withdraw: balance + cashflow - initial.
  interest: number
}

export type FutureValueResult = {
  series: FutureValuePoint[]
  totalInvested: number
  totalWithdrawn: number
  totalInterest: number
  totalBalance: number
  effectiveAnnualRate: number
  annualRateNominal: number
  monthlyRate: number
  months: number
}

export type CagrInputs = {
  startValue: number
  endValue: number
  years: number
}

export type CagrPoint = { year: number; value: number }

export type CagrResult = {
  cagr: number
  series: CagrPoint[]
}

export function formatCurrency(value: number, currency = 'USD'): string {
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(value)
}

function pow(a: number, b: number) {
  // Math.pow is fine, but centralizing makes it easy to swap if we ever add
  // more numerically stable approximations.
  return Math.pow(a, b)
}

export function computeFutureValue(inputs: FutureValueInputs): FutureValueResult {
  const yearsInt = Math.max(0, Math.floor(inputs.years))
  const freq = Math.max(1, Math.floor(inputs.compoundingPerYear))
  const months = yearsInt * 12

  const initial = Math.max(0, inputs.initialAmount)
  const monthlyAmount = Math.max(0, inputs.monthlyAmount)
  const annualRateNominal = inputs.annualRatePercent / 100

  // Convert the configured compounding schedule into a per-month growth factor.
  // If compounding is `freq` times/year, then 1 month = `freq/12` compounding periods.
  const baseGrowthPerCompPeriod = 1 + annualRateNominal / freq
  const growthFactorMonth = pow(baseGrowthPerCompPeriod, freq / 12)
  const monthlyRate = growthFactorMonth - 1

  const series: FutureValuePoint[] = []

  const snapshot = (year: number, balance: number, principal: number, cashflow: number) => {
    const interest =
      inputs.monthlyAction === 'invest' ? balance - principal : balance + cashflow - initial
    series.push({ year, balance, principal, cashflow, interest })
  }

  let balance = initial
  let cashflow = 0 // contributions invested (invest) or withdrawn cash (withdraw), both as positive totals.

  // Year 0 snapshot
  snapshot(0, balance, initial, 0)

  const applyCashflow = () => {
    if (inputs.monthlyAction === 'invest') {
      balance += monthlyAmount
      cashflow += monthlyAmount
      return
    }

    // withdraw
    const desired = monthlyAmount
    const actual = Math.min(desired, balance)
    balance -= actual
    cashflow += actual
  }

  for (let m = 1; m <= months; m++) {
    if (inputs.cashflowTiming === 'begin') applyCashflow()

    // Growth for the month
    balance *= growthFactorMonth

    if (inputs.cashflowTiming === 'end') applyCashflow()

    if (m % 12 === 0) {
      const year = m / 12
      const principal = inputs.monthlyAction === 'invest' ? initial + cashflow : initial
      snapshot(year, balance, principal, cashflow)
    }
  }

  const totalBalance = series[series.length - 1]?.balance ?? initial
  const totalInvested = inputs.monthlyAction === 'invest' ? initial + cashflow : initial
  const totalWithdrawn = inputs.monthlyAction === 'withdraw' ? cashflow : 0
  const totalInterest =
    inputs.monthlyAction === 'invest' ? totalBalance - totalInvested : totalBalance + cashflow - initial

  const effectiveAnnualRate = annualRateNominal === 0 ? 0 : pow(1 + annualRateNominal / freq, freq) - 1

  return {
    series,
    totalInvested,
    totalWithdrawn,
    totalInterest,
    totalBalance,
    effectiveAnnualRate,
    annualRateNominal,
    monthlyRate,
    months,
  }
}

export function computeCagr(inputs: CagrInputs): { cagr: number; series: CagrPoint[] } {
  const startValue = inputs.startValue
  const endValue = inputs.endValue
  const years = inputs.years

  if (!(years > 0)) {
    return { cagr: Number.NaN, series: [] }
  }
  if (!(startValue > 0) || !(endValue >= 0)) {
    return { cagr: Number.NaN, series: [] }
  }

  const yearsInt = Math.max(0, Math.floor(years))
  const cagr = pow(endValue / startValue, 1 / years) - 1

  const series: CagrPoint[] = []
  for (let y = 0; y <= yearsInt; y++) {
    series.push({ year: y, value: startValue * pow(1 + cagr, y) })
  }

  return { cagr, series }
}

export function computeMonthlyRate(annualRatePercent: number, compoundingPerYear: number): number {
  const freq = Math.max(1, Math.floor(compoundingPerYear))
  const annualRateNominal = annualRatePercent / 100
  const baseGrowthPerCompPeriod = 1 + annualRateNominal / freq
  if (!Number.isFinite(baseGrowthPerCompPeriod) || baseGrowthPerCompPeriod <= 0) return Number.NaN
  const growthFactorMonth = pow(baseGrowthPerCompPeriod, freq / 12)
  return growthFactorMonth - 1
}

export type TargetMonthlyGainInputs = {
  desiredMonthlyGain: number
  annualRatePercent: number
  compoundingPerYear: number
  yearsToReach: number
}

export type TargetMonthlyGainResult = {
  requiredInitialInvestment: number
  balanceAtTarget: number
  expectedMonthlyGainAtTarget: number
  months: number
  monthlyRate: number
}

/**
 * Assumption:
 * - The "desiredMonthlyGain" is treated as the portfolio's monthly interest/gain at the target time.
 * - No withdrawals occur before the target time.
 * - The required balance at target time is: B = gain / monthlyRate
 *   then discounted back to "now" by monthly compounding.
 */
export function computeTargetMonthlyGain(inputs: TargetMonthlyGainInputs): TargetMonthlyGainResult {
  const desiredMonthlyGain = inputs.desiredMonthlyGain
  const yearsToReachInt = Math.max(0, Math.floor(inputs.yearsToReach))
  const months = yearsToReachInt * 12
  const monthlyRate = computeMonthlyRate(inputs.annualRatePercent, inputs.compoundingPerYear)

  if (!Number.isFinite(desiredMonthlyGain) || desiredMonthlyGain < 0) {
    return {
      requiredInitialInvestment: Number.NaN,
      balanceAtTarget: Number.NaN,
      expectedMonthlyGainAtTarget: Number.NaN,
      months,
      monthlyRate,
    }
  }
  if (!Number.isFinite(monthlyRate) || monthlyRate <= 0) {
    return {
      requiredInitialInvestment: Number.NaN,
      balanceAtTarget: Number.NaN,
      expectedMonthlyGainAtTarget: Number.NaN,
      months,
      monthlyRate,
    }
  }

  const balanceAtTarget = desiredMonthlyGain / monthlyRate
  const growthFactorMonth = 1 + monthlyRate
  const requiredInitialInvestment = months === 0 ? balanceAtTarget : balanceAtTarget / pow(growthFactorMonth, months)
  const expectedMonthlyGainAtTarget = monthlyRate * (months === 0 ? requiredInitialInvestment : balanceAtTarget)

  return {
    requiredInitialInvestment,
    balanceAtTarget,
    expectedMonthlyGainAtTarget,
    months,
    monthlyRate,
  }
}

