import { useMemo, useState } from 'react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { computeCagr, computeFutureValue, formatCurrency } from './finance'
import type { FutureValueTiming, MonthlyCashflowAction } from './finance'
import './App.css'

type Mode = 'futureValue' | 'cagr'

function safeNumber(n: number) {
  return Number.isFinite(n) ? n : 0
}

function NumberField(props: {
  label: string
  value: number
  onChange: (v: number) => void
  step?: number
  min?: number
  help?: string
  prefix?: string
}) {
  return (
    <label className="field">
      <span className="fieldLabel">
        {props.label}
        {props.help ? <span className="fieldHelp">{props.help}</span> : null}
      </span>
      <div className="inputWrap">
        {props.prefix ? <span className="inputPrefix">{props.prefix}</span> : null}
        <input
          className="input"
          type="number"
          inputMode="decimal"
          step={props.step ?? 'any'}
          min={props.min}
          value={props.value}
          onChange={(e) => props.onChange(Number(e.target.value))}
        />
      </div>
    </label>
  )
}

function SelectField(props: {
  label: string
  value: string
  onChange: (v: string) => void
  options: Array<{ value: string; label: string }>
  help?: string
}) {
  return (
    <label className="field">
      <span className="fieldLabel">
        {props.label}
        {props.help ? <span className="fieldHelp">{props.help}</span> : null}
      </span>
      <select className="input select" value={props.value} onChange={(e) => props.onChange(e.target.value)}>
        {props.options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  )
}

export default function App() {
  const [mode, setMode] = useState<Mode>('futureValue')
  const [currency, setCurrency] = useState('USD')

  // Future value inputs
  const [initialAmount, setInitialAmount] = useState(10000)
  const [annualRatePercent, setAnnualRatePercent] = useState(8)
  const [compoundingPerYear, setCompoundingPerYear] = useState(12)
  const [years, setYears] = useState(10)
  const [monthlyAmount, setMonthlyAmount] = useState(200)
  const [monthlyAction, setMonthlyAction] = useState<MonthlyCashflowAction>('invest')
  const [cashflowTiming, setCashflowTiming] = useState<FutureValueTiming>('end')

  // CAGR inputs
  const [startValue, setStartValue] = useState(10000)
  const [endValue, setEndValue] = useState(20000)
  const [cagrYears, setCagrYears] = useState(5)

  const futureValue = useMemo(() => {
    if (mode !== 'futureValue') return null
    return computeFutureValue({
      initialAmount: safeNumber(initialAmount),
      annualRatePercent: safeNumber(annualRatePercent),
      compoundingPerYear: safeNumber(compoundingPerYear),
      years: safeNumber(years),
      monthlyAmount: safeNumber(monthlyAmount),
      monthlyAction,
      cashflowTiming,
    })
  }, [
    annualRatePercent,
    compoundingPerYear,
    initialAmount,
    mode,
    cashflowTiming,
    monthlyAction,
    monthlyAmount,
    years,
  ])

  const cagr = useMemo(() => {
    if (mode !== 'cagr') return null
    return computeCagr({
      startValue: safeNumber(startValue),
      endValue: safeNumber(endValue),
      years: safeNumber(cagrYears),
    })
  }, [cagrYears, endValue, mode, startValue])

  const series = mode === 'futureValue' ? futureValue?.series ?? [] : []
  const cagrSeries = mode === 'cagr' ? cagr?.series ?? [] : []

  const primaryColor = 'var(--accent)'
  const isInvest = monthlyAction === 'invest'

  return (
    <div className="app">
      <header className="header">
        <div>
          <div className="eyebrow">Compound Calculator</div>
          <h1 className="appTitle">Compound investment growth & rate</h1>
          <p className="subtitle">Compute future value with monthly reinvestments or withdrawals, or implied CAGR. Graph updates instantly.</p>
        </div>

        <div className="headerActions">
          <div className="segmented">
            <button
              type="button"
              className={mode === 'futureValue' ? 'segButton active' : 'segButton'}
              onClick={() => setMode('futureValue')}
            >
              Future value
            </button>
            <button
              type="button"
              className={mode === 'cagr' ? 'segButton active' : 'segButton'}
              onClick={() => setMode('cagr')}
            >
              CAGR
            </button>
          </div>

          <div className="currency">
            <SelectField
              label="Currency"
              value={currency}
              onChange={setCurrency}
              options={[
                { value: 'USD', label: 'USD ($)' },
                { value: 'EUR', label: 'EUR (€)' },
                { value: 'GBP', label: 'GBP (£)' },
                { value: 'CAD', label: 'CAD ($)' },
                { value: 'AUD', label: 'AUD ($)' },
                { value: 'JPY', label: 'JPY (¥)' },
              ]}
            />
          </div>
        </div>
      </header>

      <div className="layout">
        <aside className="card sidebar">
          {mode === 'futureValue' ? (
            <>
              <h2 className="cardTitle">Inputs</h2>

              <NumberField
                label="Initial investment"
                value={initialAmount}
                onChange={setInitialAmount}
                min={0}
                step={100}
                help="Starting balance"
                prefix={currency === 'USD' ? '$' : undefined}
              />

              <NumberField
                label="Annual interest rate"
                value={annualRatePercent}
                onChange={setAnnualRatePercent}
                step={0.1}
                help="Example: 8 for 8%"
                prefix="%"
              />

              <SelectField
                label="Compounding frequency"
                value={String(compoundingPerYear)}
                onChange={(v) => setCompoundingPerYear(Number(v))}
                options={[
                  { value: '1', label: 'Annually (1x)' },
                  { value: '2', label: 'Semi-annually (2x)' },
                  { value: '4', label: 'Quarterly (4x)' },
                  { value: '12', label: 'Monthly (12x)' },
                ]}
                help="How often interest is compounded"
              />

              <NumberField
                label="Time (years)"
                value={years}
                onChange={setYears}
                min={0}
                step={1}
                help="Whole years"
              />

              <NumberField
                label="Monthly amount"
                value={monthlyAmount}
                onChange={setMonthlyAmount}
                min={0}
                step={10}
                help={`Added (or withdrawn) every month`}
              />

              <SelectField
                label="What happens monthly?"
                value={monthlyAction}
                onChange={(v) => setMonthlyAction(v as MonthlyCashflowAction)}
                options={[
                  { value: 'invest', label: 'Reinvest into portfolio' },
                  { value: 'withdraw', label: 'Withdraw fixed amount' },
                ]}
                help="Reinvest adds to the portfolio; withdraw reduces it"
              />

              <SelectField
                label="Cashflow timing"
                value={cashflowTiming}
                onChange={(v) => setCashflowTiming(v as FutureValueTiming)}
                options={[
                  { value: 'end', label: 'End of month (ordinary)' },
                  { value: 'begin', label: 'Beginning of month (annuity due)' },
                ]}
                help="When the monthly add/withdraw is applied"
              />
            </>
          ) : (
            <>
              <h2 className="cardTitle">Inputs</h2>

              <NumberField
                label="Start value"
                value={startValue}
                onChange={setStartValue}
                min={0}
                step={100}
                help="Your starting balance"
              />
              <NumberField
                label="End value"
                value={endValue}
                onChange={setEndValue}
                min={0}
                step={100}
                help="Balance after the time period"
              />
              <NumberField
                label="Time (years)"
                value={cagrYears}
                onChange={setCagrYears}
                min={0}
                step={1}
                help="Used for the CAGR exponent"
              />
            </>
          )}
        </aside>

        <main className="card main">
          {mode === 'futureValue' ? (
            <>
              <div className="kpis">
                <div className="kpi">
                  <div className="kpiLabel">Total balance</div>
                  <div className="kpiValue">
                    {futureValue ? formatCurrency(futureValue.totalBalance, currency) : '—'}
                  </div>
                </div>
                {isInvest ? (
                  <div className="kpi">
                    <div className="kpiLabel">Total invested</div>
                    <div className="kpiValue">
                      {futureValue ? formatCurrency(futureValue.totalInvested, currency) : '—'}
                    </div>
                  </div>
                ) : (
                  <div className="kpi">
                    <div className="kpiLabel">Total withdrawn</div>
                    <div className="kpiValue">
                      {futureValue ? formatCurrency(futureValue.totalWithdrawn, currency) : '—'}
                    </div>
                  </div>
                )}
                <div className="kpi">
                  <div className="kpiLabel">{isInvest ? 'Total interest' : 'Estimated interest earned'}</div>
                  <div className="kpiValue">
                    {futureValue ? formatCurrency(futureValue.totalInterest, currency) : '—'}
                  </div>
                </div>
                <div className="kpi">
                  <div className="kpiLabel">Effective annual rate</div>
                  <div className="kpiValue">
                    {futureValue ? `${(futureValue.effectiveAnnualRate * 100).toFixed(2)}%` : '—'}
                  </div>
                </div>
              </div>

              <div className="chartWrap">
                <div className="chartHeader">
                  <div className="chartTitle">Balance over time</div>
                  <div className="chartHint">
                    {compoundingPerYear}x/year compounding ·{' '}
                    {cashflowTiming === 'begin' ? 'Beginning of month' : 'End of month'} ·{' '}
                    {isInvest ? 'Reinvest monthly' : 'Withdraw monthly'}
                  </div>
                </div>

                <ResponsiveContainer width="100%" height={320}>
                  <AreaChart data={series} margin={{ top: 10, right: 12, bottom: 0, left: 0 }}>
                    <defs>
                      <linearGradient id="balanceGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={primaryColor} stopOpacity={0.35} />
                        <stop offset="100%" stopColor={primaryColor} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="rgba(127,127,127,0.18)" strokeDasharray="4 6" />
                    <XAxis dataKey="year" tick={{ fill: 'rgba(127,127,127,0.9)' }} />
                    <YAxis tick={{ fill: 'rgba(127,127,127,0.9)' }} width={110} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
                    <Tooltip
                      formatter={(value: unknown) => {
                        const n = typeof value === 'number' ? value : Number(value)
                        if (!Number.isFinite(n)) return String(value)
                        return formatCurrency(n, currency)
                      }}
                      labelFormatter={(label: unknown) => `Year ${label}`}
                    />
                    <Area
                      type="monotone"
                      dataKey="balance"
                      name="Balance"
                      stroke={primaryColor}
                      fill="url(#balanceGrad)"
                      strokeWidth={2.2}
                      dot={false}
                      activeDot={{ r: 4 }}
                    />
                    {isInvest ? (
                      <Line
                        type="monotone"
                        dataKey="principal"
                        name="Invested principal"
                        stroke="rgba(127,127,127,0.95)"
                        strokeWidth={1.6}
                        dot={false}
                      />
                    ) : (
                      <Line
                        type="monotone"
                        dataKey="cashflow"
                        name="Cumulative withdrawn"
                        stroke="rgba(127,127,127,0.95)"
                        strokeWidth={1.6}
                        dot={false}
                      />
                    )}
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              <div className="tableLike">
                <div className="row rowHeader">
                  <div>Year</div>
                  <div>Balance</div>
                  <div>{isInvest ? 'Invested' : 'Withdrawn'}</div>
                  <div>{isInvest ? 'Interest' : 'Interest earned'}</div>
                </div>
                {series.slice(-7).reverse().map((p) => (
                  <div key={p.year} className="row">
                    <div>{p.year}</div>
                    <div>{formatCurrency(p.balance, currency)}</div>
                    <div>
                      {isInvest ? formatCurrency(p.principal, currency) : formatCurrency(p.cashflow, currency)}
                    </div>
                    <div>{formatCurrency(p.interest, currency)}</div>
                  </div>
                ))}
                {series.length > 7 ? (
                  <div className="row rowMuted">
                    Showing last 7 years (out of {series.length - 1}).
                  </div>
                ) : null}
              </div>
            </>
          ) : (
            <>
              {cagr && Number.isFinite(cagr.cagr) && !Number.isNaN(cagr.cagr) ? (
                <div className="kpis">
                  <div className="kpi">
                    <div className="kpiLabel">Implied CAGR</div>
                    <div className="kpiValue">{`${(cagr.cagr * 100).toFixed(4)}%`}</div>
                  </div>
                  <div className="kpi">
                    <div className="kpiLabel">Start</div>
                    <div className="kpiValue">{formatCurrency(startValue, currency)}</div>
                  </div>
                  <div className="kpi">
                    <div className="kpiLabel">End</div>
                    <div className="kpiValue">{formatCurrency(endValue, currency)}</div>
                  </div>
                  <div className="kpi">
                    <div className="kpiLabel">Time</div>
                    <div className="kpiValue">{`${Math.floor(cagrYears)} years`}</div>
                  </div>
                </div>
              ) : (
                <div className="errorBox">
                  Please enter a positive start value and a time greater than 0.
                </div>
              )}

              <div className="chartWrap">
                <div className="chartHeader">
                  <div className="chartTitle">Growth path (implied)</div>
                  <div className="chartHint">Value_t = start × (1 + CAGR)^t</div>
                </div>

                <ResponsiveContainer width="100%" height={320}>
                  <AreaChart data={cagrSeries} margin={{ top: 10, right: 12, bottom: 0, left: 0 }}>
                    <defs>
                      <linearGradient id="cagrGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={primaryColor} stopOpacity={0.32} />
                        <stop offset="100%" stopColor={primaryColor} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="rgba(127,127,127,0.18)" strokeDasharray="4 6" />
                    <XAxis dataKey="year" tick={{ fill: 'rgba(127,127,127,0.9)' }} />
                    <YAxis tick={{ fill: 'rgba(127,127,127,0.9)' }} width={110} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
                    <Tooltip
                      formatter={(value: unknown) => {
                        const n = typeof value === 'number' ? value : Number(value)
                        if (!Number.isFinite(n)) return String(value)
                        return formatCurrency(n, currency)
                      }}
                      labelFormatter={(label: unknown) => `Year ${label}`}
                    />
                    <Area
                      type="monotone"
                      dataKey="value"
                      name="Value"
                      stroke={primaryColor}
                      fill="url(#cagrGrad)"
                      strokeWidth={2.2}
                      dot={false}
                      activeDot={{ r: 4 }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  )
}
