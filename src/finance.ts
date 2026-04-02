export type FutureValueTiming = 'end' | 'begin'

export type FutureValueInputs = {
  initialAmount: number
  annualRatePercent: number
  compoundingPerYear: number
  years: number
  periodicContribution: number
  contributionTiming: FutureValueTiming
}

export type FutureValuePoint = {
  year: number
  balance: number
  principal: number
  interest: number
}

export type FutureValueResult = {
  series: FutureValuePoint[]
  totalInvested: number
  totalInterest: number
  totalBalance: number
  effectiveAnnualRate: number
  periodicRate: number
  periods: number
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
  const years = Math.max(0, Math.floor(inputs.years))
  const freq = Math.max(1, Math.floor(inputs.compoundingPerYear))
  const periods = years * freq

  const initial = Math.max(0, inputs.initialAmount)
  const payment = inputs.periodicContribution
  const annualRate = inputs.annualRatePercent / 100
  const periodicRate = annualRate / freq

  const valueAtPeriods = (kPeriods: number) => {
    const principal = initial + payment * kPeriods
    if (kPeriods === 0) return { principal, balance: initial, interest: 0 }

    if (periodicRate === 0) {
      return { principal, balance: initial + payment * kPeriods, interest: payment * kPeriods }
    }

    const growth = pow(1 + periodicRate, kPeriods)
    const fvInitial = initial * growth

    // Ordinary annuity: contribution at end of period.
    const ordinary = payment * ((growth - 1) / periodicRate)

    // Annuity due: contribution at beginning of period.
    const due = ordinary * (1 + periodicRate)

    const fvContrib = inputs.contributionTiming === 'begin' ? due : ordinary
    const balance = fvInitial + fvContrib
    return { principal, balance, interest: balance - principal }
  }

  const series: FutureValuePoint[] = []
  for (let y = 0; y <= years; y++) {
    const k = y * freq
    const { principal, balance, interest } = valueAtPeriods(k)
    series.push({ year: y, principal, balance, interest })
  }

  const totalInvested = initial + payment * periods
  const totalBalance = series[series.length - 1]?.balance ?? initial
  const totalInterest = totalBalance - totalInvested

  const effectiveAnnualRate = periodicRate === 0 ? annualRate : pow(1 + periodicRate, freq) - 1

  return {
    series,
    totalInvested,
    totalInterest,
    totalBalance,
    effectiveAnnualRate,
    periodicRate,
    periods,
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

