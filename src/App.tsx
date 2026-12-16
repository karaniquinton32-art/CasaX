import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Calendar,
  Check,
  CheckCircle2,
  Compass,
  Layers,
  Menu,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  X,
} from 'lucide-react';

type InstrumentKey = 'BTC/USD' | 'ETH/USD' | 'ES1!' | 'NVDA';
type TimeframeKey = '15M' | '1H' | '4H' | '1D';
type HeroStrategyKey = 'Momentum Scalp' | 'Mean Reversion' | 'Macro Swing';
type ReplaySpeed = 1 | 5 | 10 | 25;

interface Candle {
  index: number;
  time: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

interface TradeMarker {
  barIndex: number;
  type: 'entry' | 'exit';
  side: 'LONG' | 'SHORT';
  price: number;
  label: string;
  rMultiple?: number;
  pnlDelta?: number;
}

interface InstrumentConfig {
  symbol: InstrumentKey;
  name: string;
  decimals: number;
  basePrice: number;
  stepSize: number;
  seed: number;
  entryBar: number;
  exitBar: number;
  stopOffset: number;
  targetOffset: number;
  side: 'LONG' | 'SHORT';
}

const INSTRUMENTS: Record<InstrumentKey, InstrumentConfig> = {
  'BTC/USD': {
    symbol: 'BTC/USD',
    name: 'Bitcoin Spot Index',
    decimals: 2,
    basePrice: 94280,
    stepSize: 210,
    seed: 17,
    entryBar: 16,
    exitBar: 36,
    stopOffset: -540,
    targetOffset: 1320,
    side: 'LONG',
  },
  'ETH/USD': {
    symbol: 'ETH/USD',
    name: 'Ethereum Spot Index',
    decimals: 2,
    basePrice: 3412,
    stepSize: 14.5,
    seed: 43,
    entryBar: 14,
    exitBar: 34,
    stopOffset: -36,
    targetOffset: 92,
    side: 'LONG',
  },
  'ES1!': {
    symbol: 'ES1!',
    name: 'E-mini S&P 500 Futures',
    decimals: 2,
    basePrice: 6048.5,
    stepSize: 6.25,
    seed: 29,
    entryBar: 18,
    exitBar: 39,
    stopOffset: -14.5,
    targetOffset: 34.0,
    side: 'LONG',
  },
  NVDA: {
    symbol: 'NVDA',
    name: 'NVIDIA Corp · NASDAQ',
    decimals: 2,
    basePrice: 138.4,
    stepSize: 0.72,
    seed: 61,
    entryBar: 15,
    exitBar: 33,
    stopOffset: -1.85,
    targetOffset: 4.4,
    side: 'LONG',
  },
};

const TIMEFRAME_MULTIPLIER: Record<TimeframeKey, { scale: number; prefix: string }> = {
  '15M': { scale: 0.55, prefix: '15m' },
  '1H': { scale: 1.0, prefix: '1h' },
  '4H': { scale: 1.75, prefix: '4h' },
  '1D': { scale: 2.8, prefix: '1d' },
};

const HERO_STRATEGIES: Record<
  HeroStrategyKey,
  {
    expectancy: string;
    profitFactor: string;
    maxDrawdown: string;
    avgSlippage: string;
    sampleSize: string;
    curvePoints: string;
  }
> = {
  'Momentum Scalp': {
    expectancy: '+0.64R',
    profitFactor: '2.38',
    maxDrawdown: '-2.14%',
    avgSlippage: '0.32 bps',
    sampleSize: '412 trades · 90d',
    curvePoints: '0,92 28,88 56,79 84,82 112,68 140,60 168,64 196,46 224,38 252,32 280,18 308,12',
  },
  'Mean Reversion': {
    expectancy: '+0.49R',
    profitFactor: '2.11',
    maxDrawdown: '-1.62%',
    avgSlippage: '0.18 bps',
    sampleSize: '286 trades · 90d',
    curvePoints: '0,95 28,90 56,84 84,76 112,79 140,65 168,55 196,52 224,44 252,36 280,29 308,22',
  },
  'Macro Swing': {
    expectancy: '+1.12R',
    profitFactor: '2.74',
    maxDrawdown: '-3.08%',
    avgSlippage: '0.41 bps',
    sampleSize: '94 trades · 180d',
    curvePoints: '0,96 28,93 56,95 84,78 112,70 140,74 168,52 196,40 224,45 252,24 280,15 308,8',
  },
};

function generateSeries(
  instrument: InstrumentConfig,
  timeframe: TimeframeKey
): { candles: Candle[]; trades: TradeMarker[] } {
  const totalBars = 48;
  const candles: Candle[] = [];
  const tf = TIMEFRAME_MULTIPLIER[timeframe];
  const step = instrument.stepSize * tf.scale;
  let price = instrument.basePrice;

  for (let i = 0; i < totalBars; i++) {
    const wave =
      Math.sin((i + instrument.seed) * 0.42) * 0.65 +
      Math.cos((i * 1.15 + instrument.seed) * 0.78) * 0.45;

    // Shape a realistic pullback before entryBar and rally into exitBar
    let bias = 0.08;
    if (i >= 9 && i < instrument.entryBar) bias = -0.34;
    if (i >= instrument.entryBar && i <= instrument.exitBar) bias = 0.42;
    if (i > instrument.exitBar) bias = -0.12;

    const delta = (wave + bias) * step;
    const open = price;
    const close = Number((open + delta).toFixed(instrument.decimals));
    const wickUp = Math.abs(Math.sin(i * 2.1 + instrument.seed)) * step * 0.95 + step * 0.25;
    const wickDown = Math.abs(Math.cos(i * 1.7 + instrument.seed)) * step * 0.9 + step * 0.25;
    const high = Number((Math.max(open, close) + wickUp).toFixed(instrument.decimals));
    const low = Number((Math.min(open, close) - wickDown).toFixed(instrument.decimals));
    const volume = Math.round(
      (1200 + Math.abs(delta / step) * 1450 + (i === instrument.entryBar ? 1800 : 0)) * tf.scale
    );

    const hour = (9 + Math.floor(i / 2)) % 24;
    const min = i % 2 === 0 ? '00' : '30';
    const time =
      timeframe === '1D'
        ? `Nov ${String((i % 28) + 1).padStart(2, '0')}`
        : `${String(hour).padStart(2, '0')}:${min}`;

    candles.push({ index: i, time, open, high, low, close, volume });
    price = close;
  }

  const entryCandle = candles[instrument.entryBar];
  const exitCandle = candles[instrument.exitBar];
  const secondEntry = candles[Math.min(totalBars - 6, instrument.exitBar + 4)];
  const secondExit = candles[totalBars - 2];

  const trades: TradeMarker[] = [
    {
      barIndex: instrument.entryBar,
      type: 'entry',
      side: instrument.side,
      price: entryCandle.close,
      label: `ENTRY ${instrument.side}`,
    },
    {
      barIndex: instrument.exitBar,
      type: 'exit',
      side: instrument.side,
      price: exitCandle.close,
      label: 'EXIT +2.4R',
      rMultiple: 2.4,
      pnlDelta: 4800,
    },
    {
      barIndex: secondEntry.index,
      type: 'entry',
      side: 'SHORT',
      price: secondEntry.close,
      label: 'ENTRY SHORT',
    },
    {
      barIndex: secondExit.index,
      type: 'exit',
      side: 'SHORT',
      price: secondExit.close,
      label: 'EXIT +1.1R',
      rMultiple: 1.1,
      pnlDelta: 2200,
    },
  ];

  return { candles, trades };
}

function formatPrice(value: number, decimals: number): string {
  return value.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

const SESSION_ATTRIBUTION = [
  { session: 'London Open (08:00–11:00 UTC)', trades: 118, winRate: '61.9%', expectancy: '+0.82R', netR: '+96.8R', barPct: 88 },
  { session: 'NY Cash Open (14:30–17:00 UTC)', trades: 164, winRate: '58.5%', expectancy: '+0.71R', netR: '+116.4R', barPct: 96 },
  { session: 'Midday Consolidation (17:00–19:30 UTC)', trades: 52, winRate: '42.3%', expectancy: '-0.14R', netR: '-7.3R', barPct: 18 },
  { session: 'Power Hour (19:30–21:00 UTC)', trades: 78, winRate: '56.4%', expectancy: '+0.54R', netR: '+42.1R', barPct: 62 },
];

const ROADMAP_PHASES = [
  {
    quarter: 'Q1 2026',
    status: 'Shipped',
    statusIcon: Check,
    statusColor: 'text-[#00f2fe]',
    title: 'Tick Replay & Execution Ingest',
    items: [
      'Sub-second historical bar and L1 tick playback up to 25x speed',
      'Automated trade import from 42+ brokers and standardized CSV schemas',
      'MAE/MFE excursion scatter matrices with zero hindsight leakage',
    ],
  },
  {
    quarter: 'Q2 2026',
    status: 'In Beta',
    statusIcon: Compass,
    statusColor: 'text-slate-100',
    title: 'Pre-Trade Risk Guardrails',
    items: [
      'Automated daily max-drawdown circuit breakers with broker lockouts',
      'Dynamic R-multiple position sizer calibrated to live ATR volatility',
      'Direct Interactive Brokers and cTrader order-routing telemetry',
    ],
  },
  {
    quarter: 'Q3 2026',
    status: 'In Development',
    statusIcon: Layers,
    statusColor: 'text-slate-300',
    title: 'Portfolio Stress & Scripting',
    items: [
      '10,000-path Monte Carlo drawdown and sequence-risk stress simulator',
      'Cross-asset correlation matrix to detect hidden factor concentration',
      'Custom indicator overlay runtime for strategy validation',
    ],
  },
  {
    quarter: 'Q4 2026',
    status: 'Planned',
    statusIcon: Calendar,
    statusColor: 'text-slate-400',
    title: 'Multi-Desk Institutional Suite',
    items: [
      'Prop desk hierarchy with trader-level risk allocation dashboards',
      'FIX 4.4 execution drop-copy ingestion for real-time oversight',
      'Programmatic REST and WebSocket analytics export endpoints',
    ],
  },
];

export default function App() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Hero interactive strategy snapshot state
  const [heroStrategy, setHeroStrategy] = useState<HeroStrategyKey>('Momentum Scalp');

  // Feature 02 interactive position sizer state
  const [accountEquity, setAccountEquity] = useState<number>(100000);
  const [riskPct, setRiskPct] = useState<number>(1.0);
  const [stopDistancePct, setStopDistancePct] = useState<number>(1.5);

  // Interactive Chart Preview & Replay Terminal state
  const [selectedInstrument, setSelectedInstrument] = useState<InstrumentKey>('BTC/USD');
  const [selectedTimeframe, setSelectedTimeframe] = useState<TimeframeKey>('1H');
  const [replayIndex, setReplayIndex] = useState<number>(38);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [replaySpeed, setReplaySpeed] = useState<ReplaySpeed>(5);
  const [showMarkers, setShowMarkers] = useState<boolean>(true);
  const [showRiskBands, setShowRiskBands] = useState<boolean>(true);
  const [showVolume, setShowVolume] = useState<boolean>(true);
  const [hoveredBarIndex, setHoveredBarIndex] = useState<number | null>(null);

  // Contact form state
  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formAsset, setFormAsset] = useState('Equities & Index Futures');
  const [formDeskSize, setFormDeskSize] = useState('Independent Trader');
  const [formNotes, setFormNotes] = useState('');
  const [formErrors, setFormErrors] = useState<{ name?: string; email?: string }>({});
  const [formSubmitted, setFormSubmitted] = useState(false);

  // Footer risk disclosure toggle
  const [showRiskDisclosure, setShowRiskDisclosure] = useState(false);

  const instrumentConfig = INSTRUMENTS[selectedInstrument];
  const { candles, trades } = useMemo(
    () => generateSeries(instrumentConfig, selectedTimeframe),
    [instrumentConfig, selectedTimeframe]
  );

  const maxReplayIndex = candles.length - 1;

  // Replay interval loop
  useEffect(() => {
    if (!isPlaying) return;
    const intervalMs = Math.max(90, Math.round(700 / replaySpeed));
    const timer = window.setInterval(() => {
      setReplayIndex((prev) => {
        if (prev >= maxReplayIndex) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [isPlaying, replaySpeed, maxReplayIndex]);

  const handleInstrumentChange = (symbol: InstrumentKey) => {
    setSelectedInstrument(symbol);
    setHoveredBarIndex(null);
    setIsPlaying(false);
    setReplayIndex(38);
  };

  const handleTimeframeChange = (tf: TimeframeKey) => {
    setSelectedTimeframe(tf);
    setHoveredBarIndex(null);
  };

  const handleSelectSpeedFromFeature = (speed: ReplaySpeed) => {
    setReplaySpeed(speed);
    const el = document.getElementById('chart-preview');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  // Visible candles up to replayIndex
  const visibleCandles = useMemo(() => candles.slice(0, replayIndex + 1), [candles, replayIndex]);
  const activeCandle =
    hoveredBarIndex !== null && hoveredBarIndex <= replayIndex
      ? candles[hoveredBarIndex]
      : visibleCandles[visibleCandles.length - 1];

  const triggeredTrades = useMemo(
    () => trades.filter((t) => t.barIndex <= replayIndex),
    [trades, replayIndex]
  );

  // Simulated account telemetry derived from triggered exits
  const baseSimEquity = 100000;
  const realizedPnl = triggeredTrades.reduce((acc, t) => acc + (t.pnlDelta ?? 0), 0);
  const entryTrade = trades[0];
  const exitTrade = trades[1];
  const isInOpenPosition = replayIndex >= entryTrade.barIndex && replayIndex < exitTrade.barIndex;
  const unrealizedPnl = isInOpenPosition
    ? Math.round(((activeCandle.close - entryTrade.price) / Math.abs(instrumentConfig.stopOffset)) * 2000)
    : 0;
  const currentEquity = baseSimEquity + realizedPnl + unrealizedPnl;
  const totalPnlPct = ((currentEquity - baseSimEquity) / baseSimEquity) * 100;

  // Chart SVG coordinate math
  const chartWidth = 920;
  const chartHeight = 400;
  const padLeft = 18;
  const padRight = 84;
  const padTop = 24;
  const padBottom = 36;
  const plotWidth = chartWidth - padLeft - padRight;
  const plotHeight = chartHeight - padTop - padBottom;

  const { minPrice, maxPrice, maxVol } = useMemo(() => {
    const lows = candles.map((c) => c.low);
    const highs = candles.map((c) => c.high);
    const entryP = candles[instrumentConfig.entryBar].close;
    lows.push(entryP + instrumentConfig.stopOffset * TIMEFRAME_MULTIPLIER[selectedTimeframe].scale);
    highs.push(entryP + instrumentConfig.targetOffset * TIMEFRAME_MULTIPLIER[selectedTimeframe].scale);

    const rawMin = Math.min(...lows);
    const rawMax = Math.max(...highs);
    const margin = (rawMax - rawMin) * 0.08;
    const vols = candles.map((c) => c.volume);
    return {
      minPrice: rawMin - margin,
      maxPrice: rawMax + margin,
      maxVol: Math.max(...vols),
    };
  }, [candles, instrumentConfig, selectedTimeframe]);

  const priceToY = (price: number) => {
    const ratio = (price - minPrice) / (maxPrice - minPrice || 1);
    return padTop + plotHeight * (1 - ratio);
  };

  const slotWidth = plotWidth / candles.length;
  const candleBodyWidth = Math.max(6, slotWidth * 0.56);
  const indexToX = (idx: number) => padLeft + idx * slotWidth + slotWidth / 2;

  const entryPrice = candles[instrumentConfig.entryBar].close;
  const stopPrice = entryPrice + instrumentConfig.stopOffset * TIMEFRAME_MULTIPLIER[selectedTimeframe].scale;
  const targetPrice = entryPrice + instrumentConfig.targetOffset * TIMEFRAME_MULTIPLIER[selectedTimeframe].scale;

  // Quick risk sizer calculation
  const maxRiskDollar = Math.round(accountEquity * (riskPct / 100));
  const positionNotional = Math.round(maxRiskDollar / (stopDistancePct / 100));

  const handleChartPointerMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const scaleX = chartWidth / rect.width;
    const x = (e.clientX - rect.left) * scaleX;
    const rawIndex = Math.floor((x - padLeft) / slotWidth);
    if (rawIndex >= 0 && rawIndex <= replayIndex) {
      setHoveredBarIndex(rawIndex);
    } else {
      setHoveredBarIndex(null);
    }
  };

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const errors: { name?: string; email?: string } = {};
    if (!formName.trim()) {
      errors.name = 'Enter your name or trading desk contact.';
    }
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!formEmail.trim() || !emailPattern.test(formEmail.trim())) {
      errors.email = 'Enter a valid work or desk email address.';
    }
    setFormErrors(errors);
    if (Object.keys(errors).length === 0) {
      setFormSubmitted(true);
    }
  };

  const resetContactForm = () => {
    setFormSubmitted(false);
    setFormName('');
    setFormEmail('');
    setFormNotes('');
    setFormErrors({});
  };

  const activeHeroData = HERO_STRATEGIES[heroStrategy];

  return (
    <div id="top" className="min-h-screen bg-[#0a0d14] text-slate-100 flex flex-col">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0a0d14]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1240px] items-center justify-between gap-8 px-6 py-4">
          {/* Zone 1: Single text element wordmark */}
          <a
            href="#top"
            className="text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#00f2fe]"
          >
            Casa<span className="text-[#00f2fe]">X</span>
          </a>

          {/* Zone 2: 4 concise single-line navigation links */}
          <nav
            aria-label="Primary Navigation"
            className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-300"
          >
            <a
              href="#features"
              className="hover:text-white hover:underline underline-offset-8 decoration-[#00f2fe] transition-colors whitespace-nowrap shrink-0"
            >
              Capabilities
            </a>
            <a
              href="#chart-preview"
              className="hover:text-white hover:underline underline-offset-8 decoration-[#00f2fe] transition-colors whitespace-nowrap shrink-0"
            >
              Chart Preview
            </a>
            <a
              href="#roadmap"
              className="hover:text-white hover:underline underline-offset-8 decoration-[#00f2fe] transition-colors whitespace-nowrap shrink-0"
            >
              Roadmap
            </a>
            <a
              href="#contact"
              className="hover:text-white hover:underline underline-offset-8 decoration-[#00f2fe] transition-colors whitespace-nowrap shrink-0"
            >
              Contact
            </a>
          </nav>

          {/* Zone 3: 1 primary action + mobile menu button */}
          <div className="flex items-center gap-3 shrink-0">
            <a
              href="#contact"
              className="hidden sm:inline-flex items-center justify-center rounded-lg bg-[#00f2fe] px-4 py-2 text-xs font-semibold text-[#050910] hover:bg-[#3df5ff] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00f2fe]"
            >
              Request Access
            </a>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileMenuOpen}
              className="inline-flex md:hidden items-center justify-center rounded-lg border border-white/15 p-2.5 text-slate-200 hover:border-white/30 hover:text-white min-w-[44px] min-h-[44px]"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-white/10 bg-[#0d111a] px-6 py-4">
            <nav className="flex flex-col gap-3 text-sm font-medium text-slate-200">
              <a
                href="#features"
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 hover:text-[#00f2fe]"
              >
                Capabilities
              </a>
              <a
                href="#chart-preview"
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 hover:text-[#00f2fe]"
              >
                Chart Preview
              </a>
              <a
                href="#roadmap"
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 hover:text-[#00f2fe]"
              >
                Roadmap
              </a>
              <a
                href="#contact"
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 hover:text-[#00f2fe]"
              >
                Contact
              </a>
              <a
                href="#contact"
                onClick={() => setMobileMenuOpen(false)}
                className="mt-2 inline-flex items-center justify-center rounded-lg bg-[#00f2fe] px-4 py-2.5 text-sm font-semibold text-[#050910]"
              >
                Request Access
              </a>
            </nav>
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* HERO SECTION */}
        <section className="relative overflow-hidden casax-grid-bg border-b border-white/10">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[420px] bg-[radial-gradient(ellipse_60%_50%_at_50%_0%,rgba(0,242,254,0.09),transparent)]"
          />
          <div className="relative mx-auto max-w-[1240px] px-6 pt-16 pb-14 lg:pt-24 lg:pb-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
              {/* Hero Proposition Column */}
              <div className="lg:col-span-7 flex flex-col justify-center">
                <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-400 tracking-wide mb-5">
                  <span>Equities</span>
                  <span aria-hidden="true">·</span>
                  <span>Index Futures</span>
                  <span aria-hidden="true">·</span>
                  <span>Digital Assets</span>
                </div>

                <h1 className="text-balance text-[clamp(2.35rem,4.3vw,3.85rem)] font-bold leading-[1.08] tracking-tight text-white">
                  Trade replay and risk discipline built for active desks.
                </h1>

                <p className="mt-6 max-w-xl text-base sm:text-lg leading-relaxed text-slate-300">
                  CasaX reconstructs historical order books bar-by-bar so you can test entries without
                  hindsight bias, enforce position sizing rules before execution, and audit every basis
                  point of slippage.
                </p>

                <div className="mt-9 flex flex-wrap items-center gap-5">
                  <a
                    href="#chart-preview"
                    className="inline-flex items-center gap-2.5 rounded-lg bg-[#00f2fe] px-6 py-3 text-sm font-semibold text-[#050910] hover:bg-[#3df5ff] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00f2fe]"
                  >
                    <span>Launch Interactive Replay</span>
                    <ArrowRight className="h-4 w-4" />
                  </a>
                  <a
                    href="#features"
                    className="inline-flex items-center gap-1.5 px-2 py-3 text-sm font-medium text-slate-300 hover:text-white transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>Inspect Architecture</span>
                    <ArrowUpRight className="h-4 w-4 text-[#00f2fe]" />
                  </a>
                </div>
              </div>

              {/* Hero Live Strategy Proof Card */}
              <div className="lg:col-span-5 flex">
                <div className="w-full rounded-xl border border-white/10 bg-[#101520] p-6 sm:p-7 flex flex-col justify-between">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10">
                      <div>
                        <h2 className="text-sm font-semibold text-white">Desk Benchmark Profile</h2>
                        <p className="text-xs text-slate-400 mt-0.5 font-mono tabular-nums">
                          {activeHeroData.sampleSize}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 rounded-lg bg-[#0a0d14] p-1 border border-white/10">
                        {(['Momentum Scalp', 'Mean Reversion', 'Macro Swing'] as HeroStrategyKey[]).map(
                          (strategy) => (
                            <button
                              key={strategy}
                              type="button"
                              onClick={() => setHeroStrategy(strategy)}
                              className={`px-2.5 py-1.5 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                                heroStrategy === strategy
                                  ? 'bg-[#00f2fe] text-[#050910] font-semibold'
                                  : 'text-slate-400 hover:text-white'
                              }`}
                            >
                              {strategy.split(' ')[0]}
                            </button>
                          )
                        )}
                      </div>
                    </div>

                    {/* Equity Curve SVG */}
                    <div className="mt-5 rounded-lg border border-white/8 bg-[#0a0d14] p-4">
                      <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                        <span>Net Cumulative R-Curve</span>
                        <span className="font-mono text-[#00f2fe] tabular-nums">
                          {heroStrategy}
                        </span>
                      </div>
                      <svg
                        viewBox="0 0 308 106"
                        className="w-full h-28 overflow-visible"
                        role="img"
                        aria-label={`${heroStrategy} cumulative return curve`}
                      >
                        <defs>
                          <linearGradient id="heroCurveFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#00f2fe" stopOpacity="0.22" />
                            <stop offset="100%" stopColor="#00f2fe" stopOpacity="0.0" />
                          </linearGradient>
                        </defs>
                        <line x1="0" y1="26" x2="308" y2="26" stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" />
                        <line x1="0" y1="62" x2="308" y2="62" stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" />
                        <polygon
                          points={`0,106 ${activeHeroData.curvePoints} 308,106`}
                          fill="url(#heroCurveFill)"
                        />
                        <polyline
                          fill="none"
                          stroke="#00f2fe"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          points={activeHeroData.curvePoints}
                        />
                      </svg>
                    </div>
                  </div>

                  {/* 2x2 Tabular Metrics */}
                  <div className="mt-5 grid grid-cols-2 gap-4 pt-4 border-t border-white/10">
                    <div>
                      <div className="text-xs text-slate-400">Expectancy</div>
                      <div className="mt-1 font-mono text-lg font-semibold text-[#00f2fe] tabular-nums">
                        {activeHeroData.expectancy}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-400">Profit Factor</div>
                      <div className="mt-1 font-mono text-lg font-semibold text-white tabular-nums">
                        {activeHeroData.profitFactor}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-400">Max Drawdown</div>
                      <div className="mt-1 font-mono text-lg font-semibold text-rose-400 tabular-nums">
                        {activeHeroData.maxDrawdown}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-400">Avg Execution Slippage</div>
                      <div className="mt-1 font-mono text-lg font-semibold text-slate-200 tabular-nums">
                        {activeHeroData.avgSlippage}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Full-width 4-column quantitative proof strip below Hero split */}
            <div className="mt-14 grid grid-cols-2 lg:grid-cols-4 gap-6 border-t border-white/10 pt-8">
              <div>
                <div className="font-mono text-2xl sm:text-3xl font-semibold text-white tabular-nums">
                  250 ms
                </div>
                <div className="mt-1 text-xs sm:text-sm text-slate-400">
                  Tick-accurate historical replay resolution
                </div>
              </div>
              <div>
                <div className="font-mono text-2xl sm:text-3xl font-semibold text-white tabular-nums">
                  42+
                </div>
                <div className="mt-1 text-xs sm:text-sm text-slate-400">
                  Direct broker & FIX execution adapters
                </div>
              </div>
              <div>
                <div className="font-mono text-2xl sm:text-3xl font-semibold text-[#00f2fe] tabular-nums">
                  &lt; 0.4 bps
                </div>
                <div className="mt-1 text-xs sm:text-sm text-slate-400">
                  Simulated fill variance vs live tape
                </div>
              </div>
              <div>
                <div className="font-mono text-2xl sm:text-3xl font-semibold text-white tabular-nums">
                  140k+
                </div>
                <div className="mt-1 text-xs sm:text-sm text-slate-400">
                  Historical trading sessions benchmarked
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* CORE CAPABILITIES / FEATURES (Asymmetric Bento Grid) */}
        <section id="features" className="mx-auto max-w-[1240px] px-6 py-20 lg:py-24">
          <div className="max-w-2xl">
            <h2 className="text-balance text-3xl sm:text-4xl font-bold tracking-tight text-white">
              Three analytical engines unified in one execution workspace.
            </h2>
            <p className="mt-4 text-base text-slate-300 leading-relaxed">
              Eliminate disconnected spreadsheets and post-hoc guesswork. Every simulated order, risk
              limit, and session attribution metric shares the same underlying tick log.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* 01. Replay Engine (Marquee 7-col card) */}
            <article className="lg:col-span-7 rounded-xl border border-white/10 bg-[#101520] p-7 sm:p-8 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-4">
                  <h3 className="text-xl font-semibold text-white">01. Replay Engine</h3>
                  <RotateCcw className="h-5 w-5 text-[#00f2fe] shrink-0" aria-hidden="true" />
                </div>
                <p className="mt-3 text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
                  Rewind any trading day across equities, futures, or crypto with zero forward-candle
                  leakage. Step bar-by-bar or stream at variable speed while placing limit, stop, and
                  bracket orders against realistic bid-ask spreads.
                </p>

                <ul className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-slate-300">
                  <li className="flex items-start gap-2.5">
                    <Check className="h-4 w-4 text-[#00f2fe] mt-0.5 shrink-0" />
                    <span>Synchronized multi-timeframe playback (1m, 15m, 1H, 4H)</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="h-4 w-4 text-[#00f2fe] mt-0.5 shrink-0" />
                    <span>Instant session bookmarking at key liquidity sweeps</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="h-4 w-4 text-[#00f2fe] mt-0.5 shrink-0" />
                    <span>Configurable maker/taker fee and spread slippage models</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="h-4 w-4 text-[#00f2fe] mt-0.5 shrink-0" />
                    <span>Keyboard shortcuts for single-bar execution drills</span>
                  </li>
                </ul>
              </div>

              <div className="mt-8 pt-6 border-t border-white/10 flex flex-wrap items-center justify-between gap-4">
                <span className="text-xs font-medium text-slate-400">
                  Preset playback speed in terminal preview:
                </span>
                <div className="flex items-center gap-1.5">
                  {([1, 5, 10, 25] as ReplaySpeed[]).map((spd) => (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => handleSelectSpeedFromFeature(spd)}
                      className={`px-3 py-1.5 rounded-md font-mono text-xs tabular-nums transition-colors whitespace-nowrap shrink-0 border ${
                        replaySpeed === spd
                          ? 'border-[#00f2fe] bg-[#00f2fe]/15 text-[#00f2fe]'
                          : 'border-white/10 bg-[#0a0d14] text-slate-300 hover:border-white/25 hover:text-white'
                      }`}
                    >
                      {spd}x
                    </button>
                  ))}
                </div>
              </div>
            </article>

            {/* 02. Risk Management (5-col card with live interactive position sizer) */}
            <article className="lg:col-span-5 rounded-xl border border-white/10 bg-[#101520] p-7 sm:p-8 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-4">
                  <h3 className="text-xl font-semibold text-white">02. Risk Management</h3>
                  <ShieldCheck className="h-5 w-5 text-[#00f2fe] shrink-0" aria-hidden="true" />
                </div>
                <p className="mt-3 text-sm sm:text-base text-slate-300 leading-relaxed">
                  Calculate exact share or contract sizing before entry. Enforce daily max-drawdown
                  circuit breakers and track correlated portfolio heat in real time.
                </p>
              </div>

              {/* Interactive R-Multiple Position Sizer */}
              <div className="mt-6 rounded-lg border border-white/10 bg-[#0a0d14] p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                  <span className="font-medium text-slate-200">Interactive Position Sizer</span>
                  <div className="flex items-center gap-1">
                    {[50000, 100000, 250000].map((eq) => (
                      <button
                        key={eq}
                        type="button"
                        onClick={() => setAccountEquity(eq)}
                        className={`px-2 py-0.5 rounded font-mono text-[11px] tabular-nums transition-colors ${
                          accountEquity === eq
                            ? 'bg-[#192234] text-[#00f2fe] font-semibold'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        ${eq / 1000}k
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5">
                    <span>Risk Per Trade</span>
                    <span className="font-mono text-[#00f2fe] tabular-nums">{riskPct.toFixed(1)}%</span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[0.5, 1.0, 1.5, 2.0].map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setRiskPct(val)}
                        className={`py-1.5 rounded text-xs font-mono tabular-nums transition-colors ${
                          riskPct === val
                            ? 'bg-[#00f2fe] text-[#050910] font-semibold'
                            : 'bg-[#141b29] text-slate-300 hover:text-white'
                        }`}
                      >
                        {val.toFixed(1)}%
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
                    <label htmlFor="stop-distance-range">Stop-Loss Distance</label>
                    <span className="font-mono text-slate-200 tabular-nums">
                      {stopDistancePct.toFixed(2)}%
                    </span>
                  </div>
                  <input
                    id="stop-distance-range"
                    type="range"
                    min="0.5"
                    max="4"
                    step="0.25"
                    value={stopDistancePct}
                    onChange={(e) => setStopDistancePct(Number(e.target.value))}
                    className="w-full casax-scrubber"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3 pt-3 border-t border-white/10">
                  <div>
                    <div className="text-[11px] text-slate-400">Max Dollar Risk (1R)</div>
                    <div className="font-mono text-base font-semibold text-rose-400 tabular-nums">
                      -${maxRiskDollar.toLocaleString('en-US')}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">Authorized Position</div>
                    <div className="font-mono text-base font-semibold text-[#00f2fe] tabular-nums">
                      ${positionNotional.toLocaleString('en-US')}
                    </div>
                  </div>
                </div>
              </div>
            </article>

            {/* 03. Trade Analytics (Full-width 12-col split card) */}
            <article className="lg:col-span-12 rounded-xl border border-white/10 bg-[#101520] p-7 sm:p-8">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                <div className="lg:col-span-5">
                  <div className="flex items-center gap-3">
                    <BarChart3 className="h-5 w-5 text-[#00f2fe] shrink-0" aria-hidden="true" />
                    <h3 className="text-xl font-semibold text-white">03. Trade Analytics</h3>
                  </div>
                  <p className="mt-3 text-sm sm:text-base text-slate-300 leading-relaxed">
                    Isolate where your edge actually lives. CasaX decomposes every closed position by
                    market session, setup tag, Maximum Adverse Excursion (MAE), and time-in-trade so
                    you cut leaking regimes fast.
                  </p>
                  <div className="mt-6 flex flex-wrap gap-6 pt-5 border-t border-white/10 text-xs text-slate-400">
                    <div>
                      <span className="block font-mono text-base font-semibold text-white tabular-nums">
                        MAE / MFE
                      </span>
                      <span>Excursion Efficiency</span>
                    </div>
                    <div>
                      <span className="block font-mono text-base font-semibold text-white tabular-nums">
                        VWAP Delta
                      </span>
                      <span>Fill Quality Audit</span>
                    </div>
                    <div>
                      <span className="block font-mono text-base font-semibold text-[#00f2fe] tabular-nums">
                        +1.34R
                      </span>
                      <span>Top Decile Capture</span>
                    </div>
                  </div>
                </div>

                {/* Attribution Table */}
                <div className="lg:col-span-7 overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-white/10 text-xs text-slate-400">
                        <th className="py-2.5 pr-4 font-medium">Session Window</th>
                        <th className="py-2.5 px-3 font-medium text-right">Trades</th>
                        <th className="py-2.5 px-3 font-medium text-right">Win Rate</th>
                        <th className="py-2.5 px-3 font-medium text-right">Expectancy</th>
                        <th className="py-2.5 pl-3 font-medium text-right">Net Return</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/8 text-sm">
                      {SESSION_ATTRIBUTION.map((row) => {
                        const positive = !row.netR.startsWith('-');
                        return (
                          <tr key={row.session} className="hover:bg-white/[0.02] transition-colors">
                            <td className="py-3 pr-4">
                              <div className="font-medium text-slate-200">{row.session}</div>
                              <div className="mt-1.5 h-1 w-full max-w-[180px] rounded-full bg-white/10 overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${
                                    positive ? 'bg-[#00f2fe]' : 'bg-rose-400'
                                  }`}
                                  style={{ width: `${row.barPct}%` }}
                                />
                              </div>
                            </td>
                            <td className="py-3 px-3 text-right font-mono text-slate-300 tabular-nums">
                              {row.trades}
                            </td>
                            <td className="py-3 px-3 text-right font-mono text-slate-300 tabular-nums">
                              {row.winRate}
                            </td>
                            <td
                              className={`py-3 px-3 text-right font-mono tabular-nums ${
                                positive ? 'text-slate-100' : 'text-rose-400'
                              }`}
                            >
                              {row.expectancy}
                            </td>
                            <td
                              className={`py-3 pl-3 text-right font-mono font-semibold tabular-nums ${
                                positive ? 'text-[#00f2fe]' : 'text-rose-400'
                              }`}
                            >
                              {row.netR}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </article>
          </div>
        </section>

        {/* INTERACTIVE MOCKUP CHART PREVIEW */}
        <section id="chart-preview" className="border-y border-white/10 bg-[#0d111a] py-20 lg:py-24">
          <div className="mx-auto max-w-[1240px] px-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
              <div className="max-w-2xl">
                <h2 className="text-balance text-3xl sm:text-4xl font-bold tracking-tight text-white">
                  Interactive Market Replay Terminal
                </h2>
                <p className="mt-3 text-base text-slate-300">
                  Switch instruments, inspect candle OHLCV telemetry, toggle risk bands, and scrub
                  through historical execution bar-by-bar.
                </p>
              </div>
              <div className="text-xs font-mono text-slate-400 tabular-nums">
                {instrumentConfig.name} · {selectedTimeframe} Feed
              </div>
            </div>

            {/* Terminal Frame (Single-level elevation) */}
            <div className="rounded-xl border border-white/12 bg-[#0a0d14] overflow-hidden">
              {/* Terminal Top Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 bg-[#101520] px-5 py-3.5">
                {/* Instrument Switcher */}
                <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Select Instrument">
                  {(Object.keys(INSTRUMENTS) as InstrumentKey[]).map((symbol) => (
                    <button
                      key={symbol}
                      type="button"
                      onClick={() => handleInstrumentChange(symbol)}
                      className={`px-3 py-1.5 rounded-md font-mono text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        selectedInstrument === symbol
                          ? 'bg-[#00f2fe] text-[#050910] font-semibold'
                          : 'bg-[#0a0d14] text-slate-300 border border-white/10 hover:text-white'
                      }`}
                    >
                      {symbol}
                    </button>
                  ))}
                </div>

                {/* Timeframe Switcher */}
                <div className="flex items-center gap-1 rounded-lg bg-[#0a0d14] p-1 border border-white/10" role="group" aria-label="Select Timeframe">
                  {(['15M', '1H', '4H', '1D'] as TimeframeKey[]).map((tf) => (
                    <button
                      key={tf}
                      type="button"
                      onClick={() => handleTimeframeChange(tf)}
                      className={`px-2.5 py-1 rounded font-mono text-xs transition-colors whitespace-nowrap shrink-0 ${
                        selectedTimeframe === tf
                          ? 'bg-[#192234] text-[#00f2fe] font-semibold'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {tf}
                    </button>
                  ))}
                </div>

                {/* Overlay Toggles */}
                <div className="flex flex-wrap items-center gap-2">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-slate-400 hidden sm:block" aria-hidden="true" />
                  <button
                    type="button"
                    onClick={() => setShowMarkers((v) => !v)}
                    aria-pressed={showMarkers}
                    className={`px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                      showMarkers
                        ? 'border-[#00f2fe]/60 bg-[#00f2fe]/10 text-[#00f2fe]'
                        : 'border-white/10 text-slate-400 hover:text-white'
                    }`}
                  >
                    Trade Markers
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowRiskBands((v) => !v)}
                    aria-pressed={showRiskBands}
                    className={`px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                      showRiskBands
                        ? 'border-[#00f2fe]/60 bg-[#00f2fe]/10 text-[#00f2fe]'
                        : 'border-white/10 text-slate-400 hover:text-white'
                    }`}
                  >
                    Risk Bands
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowVolume((v) => !v)}
                    aria-pressed={showVolume}
                    className={`px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                      showVolume
                        ? 'border-[#00f2fe]/60 bg-[#00f2fe]/10 text-[#00f2fe]'
                        : 'border-white/10 text-slate-400 hover:text-white'
                    }`}
                  >
                    Volume
                  </button>
                </div>
              </div>

              {/* Terminal Body Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-12">
                {/* Main Candlestick Viewport */}
                <div className="lg:col-span-9 flex flex-col">
                  {/* Live OHLCV Strip */}
                  <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/8 px-5 py-2.5 text-xs font-mono tabular-nums">
                    <div className="flex flex-wrap items-center gap-4">
                      <span className="font-semibold text-white">{selectedInstrument}</span>
                      <span className="text-slate-400">
                        Time <span className="text-slate-200">{activeCandle.time}</span>
                      </span>
                      <span className="text-slate-400">
                        O <span className="text-slate-200">{formatPrice(activeCandle.open, instrumentConfig.decimals)}</span>
                      </span>
                      <span className="text-slate-400">
                        H <span className="text-slate-200">{formatPrice(activeCandle.high, instrumentConfig.decimals)}</span>
                      </span>
                      <span className="text-slate-400">
                        L <span className="text-slate-200">{formatPrice(activeCandle.low, instrumentConfig.decimals)}</span>
                      </span>
                      <span className="text-slate-400">
                        C{' '}
                        <span
                          className={
                            activeCandle.close >= activeCandle.open ? 'text-[#00f2fe]' : 'text-rose-400'
                          }
                        >
                          {formatPrice(activeCandle.close, instrumentConfig.decimals)}
                        </span>
                      </span>
                      <span className="text-slate-400">
                        Vol <span className="text-slate-200">{activeCandle.volume.toLocaleString('en-US')}</span>
                      </span>
                    </div>
                    <div className="text-slate-400">
                      Bar {replayIndex + 1} / {candles.length}
                    </div>
                  </div>

                  {/* Interactive SVG Chart */}
                  <div className="relative bg-[#0a0d14] px-2 pt-2">
                    <svg
                      viewBox={`0 0 ${chartWidth} ${chartHeight}`}
                      className="w-full h-auto select-none cursor-crosshair"
                      onMouseMove={handleChartPointerMove}
                      onMouseLeave={() => setHoveredBarIndex(null)}
                      role="img"
                      aria-label={`Interactive candlestick replay chart for ${selectedInstrument}`}
                    >
                      {/* Horizontal price gridlines + axis labels */}
                      {[0, 0.25, 0.5, 0.75, 1].map((stepRatio) => {
                        const priceVal = maxPrice - (maxPrice - minPrice) * stepRatio;
                        const y = padTop + plotHeight * stepRatio;
                        return (
                          <g key={stepRatio}>
                            <line
                              x1={padLeft}
                              y1={y}
                              x2={chartWidth - padRight}
                              y2={y}
                              stroke="rgba(255,255,255,0.06)"
                              strokeWidth="1"
                            />
                            <text
                              x={chartWidth - padRight + 10}
                              y={y + 4}
                              fill="#64748b"
                              fontSize="11"
                              fontFamily="JetBrains Mono, monospace"
                            >
                              {formatPrice(priceVal, instrumentConfig.decimals)}
                            </text>
                          </g>
                        );
                      })}

                      {/* Risk Bands (Target & Stop zones) */}
                      {showRiskBands && replayIndex >= instrumentConfig.entryBar && (
                        <g>
                          {/* Profit Target Zone */}
                          <rect
                            x={indexToX(instrumentConfig.entryBar)}
                            y={priceToY(targetPrice)}
                            width={Math.max(
                              12,
                              indexToX(Math.min(replayIndex, instrumentConfig.exitBar)) -
                                indexToX(instrumentConfig.entryBar)
                            )}
                            height={Math.max(2, priceToY(entryPrice) - priceToY(targetPrice))}
                            fill="rgba(0, 242, 254, 0.08)"
                          />
                          <line
                            x1={indexToX(instrumentConfig.entryBar)}
                            y1={priceToY(targetPrice)}
                            x2={indexToX(Math.min(replayIndex, instrumentConfig.exitBar))}
                            y2={priceToY(targetPrice)}
                            stroke="#00f2fe"
                            strokeWidth="1"
                            strokeDasharray="4 4"
                          />

                          {/* Stop Loss Zone */}
                          <rect
                            x={indexToX(instrumentConfig.entryBar)}
                            y={priceToY(entryPrice)}
                            width={Math.max(
                              12,
                              indexToX(Math.min(replayIndex, instrumentConfig.exitBar)) -
                                indexToX(instrumentConfig.entryBar)
                            )}
                            height={Math.max(2, priceToY(stopPrice) - priceToY(entryPrice))}
                            fill="rgba(251, 113, 133, 0.09)"
                          />
                          <line
                            x1={indexToX(instrumentConfig.entryBar)}
                            y1={priceToY(stopPrice)}
                            x2={indexToX(Math.min(replayIndex, instrumentConfig.exitBar))}
                            y2={priceToY(stopPrice)}
                            stroke="#fb7185"
                            strokeWidth="1"
                            strokeDasharray="4 4"
                          />
                        </g>
                      )}

                      {/* Volume Histogram */}
                      {showVolume &&
                        visibleCandles.map((c) => {
                          const x = indexToX(c.index);
                          const barH = (c.volume / maxVol) * 56;
                          const isBull = c.close >= c.open;
                          return (
                            <rect
                              key={`vol-${c.index}`}
                              x={x - candleBodyWidth / 2}
                              y={chartHeight - padBottom - barH}
                              width={candleBodyWidth}
                              height={barH}
                              fill={isBull ? 'rgba(0, 242, 254, 0.16)' : 'rgba(251, 113, 133, 0.16)'}
                              rx="1"
                            />
                          );
                        })}

                      {/* Candlesticks */}
                      {visibleCandles.map((c) => {
                        const x = indexToX(c.index);
                        const yHigh = priceToY(c.high);
                        const yLow = priceToY(c.low);
                        const yOpen = priceToY(c.open);
                        const yClose = priceToY(c.close);
                        const isBull = c.close >= c.open;
                        const color = isBull ? '#00f2fe' : '#fb7185';
                        const bodyTop = Math.min(yOpen, yClose);
                        const bodyHeight = Math.max(2.5, Math.abs(yClose - yOpen));

                        return (
                          <g key={`candle-${c.index}`}>
                            <line x1={x} y1={yHigh} x2={x} y2={yLow} stroke={color} strokeWidth="1.5" />
                            <rect
                              x={x - candleBodyWidth / 2}
                              y={bodyTop}
                              width={candleBodyWidth}
                              height={bodyHeight}
                              fill={isBull ? '#00f2fe' : '#fb7185'}
                              fillOpacity={isBull ? 0.9 : 0.85}
                              rx="1"
                            />
                          </g>
                        );
                      })}

                      {/* Trade Entry / Exit Markers */}
                      {showMarkers &&
                        triggeredTrades.map((t) => {
                          const x = indexToX(t.barIndex);
                          const candle = candles[t.barIndex];
                          const isEntry = t.type === 'entry';
                          const y = isEntry ? priceToY(candle.low) + 18 : priceToY(candle.high) - 18;
                          const markerColor = isEntry ? '#00f2fe' : '#f8fafc';

                          return (
                            <g key={`trade-${t.barIndex}-${t.type}`}>
                              <circle cx={x} cy={y} r="4.5" fill={markerColor} />
                              <rect
                                x={x - 38}
                                y={isEntry ? y + 8 : y - 24}
                                width="76"
                                height="18"
                                rx="3"
                                fill="#141b29"
                                stroke={isEntry ? '#00f2fe' : 'rgba(255,255,255,0.28)'}
                                strokeWidth="1"
                              />
                              <text
                                x={x}
                                y={isEntry ? y + 20 : y - 12}
                                textAnchor="middle"
                                fill={isEntry ? '#00f2fe' : '#f1f5f9'}
                                fontSize="9.5"
                                fontFamily="JetBrains Mono, monospace"
                                fontWeight="600"
                              >
                                {t.label}
                              </text>
                            </g>
                          );
                        })}

                      {/* Current Price Line */}
                      <line
                        x1={padLeft}
                        y1={priceToY(visibleCandles[visibleCandles.length - 1].close)}
                        x2={chartWidth - padRight}
                        y2={priceToY(visibleCandles[visibleCandles.length - 1].close)}
                        stroke="rgba(0, 242, 254, 0.45)"
                        strokeWidth="1"
                        strokeDasharray="2 3"
                      />
                      <rect
                        x={chartWidth - padRight + 4}
                        y={priceToY(visibleCandles[visibleCandles.length - 1].close) - 10}
                        width="74"
                        height="20"
                        rx="3"
                        fill="#00f2fe"
                      />
                      <text
                        x={chartWidth - padRight + 41}
                        y={priceToY(visibleCandles[visibleCandles.length - 1].close) + 4}
                        textAnchor="middle"
                        fill="#050910"
                        fontSize="10.5"
                        fontFamily="JetBrains Mono, monospace"
                        fontWeight="600"
                      >
                        {formatPrice(visibleCandles[visibleCandles.length - 1].close, instrumentConfig.decimals)}
                      </text>

                      {/* Interactive Hover Crosshair */}
                      {hoveredBarIndex !== null && hoveredBarIndex <= replayIndex && (
                        <g>
                          <line
                            x1={indexToX(hoveredBarIndex)}
                            y1={padTop}
                            x2={indexToX(hoveredBarIndex)}
                            y2={chartHeight - padBottom}
                            stroke="rgba(255, 255, 255, 0.25)"
                            strokeWidth="1"
                            strokeDasharray="3 3"
                          />
                          <line
                            x1={padLeft}
                            y1={priceToY(candles[hoveredBarIndex].close)}
                            x2={chartWidth - padRight}
                            y2={priceToY(candles[hoveredBarIndex].close)}
                            stroke="rgba(255, 255, 255, 0.2)"
                            strokeWidth="1"
                            strokeDasharray="3 3"
                          />
                        </g>
                      )}

                      {/* Bottom Time Axis Labels */}
                      {candles
                        .filter((_, idx) => idx % 8 === 0)
                        .map((c) => (
                          <text
                            key={`time-${c.index}`}
                            x={indexToX(c.index)}
                            y={chartHeight - 10}
                            textAnchor="middle"
                            fill="#64748b"
                            fontSize="10.5"
                            fontFamily="JetBrains Mono, monospace"
                          >
                            {c.time}
                          </text>
                        ))}
                    </svg>
                  </div>

                  {/* Replay Engine Playback Control Deck */}
                  <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/10 bg-[#101520] px-5 py-3.5">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (replayIndex >= maxReplayIndex) {
                            setReplayIndex(8);
                          }
                          setIsPlaying((p) => !p);
                        }}
                        className="inline-flex items-center gap-2 rounded-md bg-[#00f2fe] px-3.5 py-2 text-xs font-semibold text-[#050910] hover:bg-[#3df5ff] transition-colors whitespace-nowrap shrink-0"
                      >
                        {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                        <span>{isPlaying ? 'Pause' : 'Play Replay'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setIsPlaying(false);
                          setReplayIndex((i) => Math.max(4, i - 1));
                        }}
                        aria-label="Step back one bar"
                        className="inline-flex items-center justify-center rounded-md border border-white/10 bg-[#0a0d14] p-2 text-slate-300 hover:border-white/25 hover:text-white transition-colors"
                      >
                        <SkipBack className="h-4 w-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setIsPlaying(false);
                          setReplayIndex((i) => Math.min(maxReplayIndex, i + 1));
                        }}
                        aria-label="Step forward one bar"
                        className="inline-flex items-center justify-center rounded-md border border-white/10 bg-[#0a0d14] p-2 text-slate-300 hover:border-white/25 hover:text-white transition-colors"
                      >
                        <SkipForward className="h-4 w-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setIsPlaying(false);
                          setReplayIndex(12);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-[#0a0d14] px-3 py-2 text-xs text-slate-300 hover:border-white/25 hover:text-white transition-colors whitespace-nowrap shrink-0"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Reset</span>
                      </button>
                    </div>

                    {/* Timeline Scrubber */}
                    <div className="flex-1 min-w-[180px] max-w-sm flex items-center gap-3">
                      <label htmlFor="replay-scrubber" className="sr-only">
                        Replay bar position
                      </label>
                      <input
                        id="replay-scrubber"
                        type="range"
                        min={4}
                        max={maxReplayIndex}
                        value={replayIndex}
                        onChange={(e) => {
                          setIsPlaying(false);
                          setReplayIndex(Number(e.target.value));
                        }}
                        className="w-full casax-scrubber"
                      />
                    </div>

                    {/* Playback Speed */}
                    <div className="flex items-center gap-1">
                      {([1, 5, 10, 25] as ReplaySpeed[]).map((spd) => (
                        <button
                          key={`term-spd-${spd}`}
                          type="button"
                          onClick={() => setReplaySpeed(spd)}
                          className={`px-2 py-1 rounded font-mono text-xs tabular-nums transition-colors ${
                            replaySpeed === spd
                              ? 'bg-[#00f2fe]/15 text-[#00f2fe] border border-[#00f2fe]/50'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {spd}x
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Terminal Right Telemetry Panel */}
                <aside className="lg:col-span-3 border-t lg:border-t-0 lg:border-l border-white/10 bg-[#0e131d] p-5 flex flex-col justify-between gap-6">
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Session Telemetry
                    </h3>
                    <div className="mt-4 space-y-3.5">
                      <div className="pb-3 border-b border-white/8">
                        <div className="text-xs text-slate-400">Simulated Equity</div>
                        <div className="mt-1 font-mono text-2xl font-semibold text-white tabular-nums">
                          ${currentEquity.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                        </div>
                        <div
                          className={`mt-0.5 font-mono text-xs tabular-nums ${
                            totalPnlPct >= 0 ? 'text-[#00f2fe]' : 'text-rose-400'
                          }`}
                        >
                          {totalPnlPct >= 0 ? '+' : ''}
                          {totalPnlPct.toFixed(2)}% ({realizedPnl + unrealizedPnl >= 0 ? '+' : '-'}$
                          {Math.abs(realizedPnl + unrealizedPnl).toLocaleString('en-US')})
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3 text-xs">
                        <div>
                          <div className="text-slate-400">Open Risk</div>
                          <div className="mt-0.5 font-mono text-sm font-medium text-slate-100 tabular-nums">
                            {isInOpenPosition ? '1.00% (1R)' : '0.00% (Flat)'}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-400">Max Drawdown</div>
                          <div className="mt-0.5 font-mono text-sm font-medium text-rose-400 tabular-nums">
                            -1.42%
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-400">Target R:R</div>
                          <div className="mt-0.5 font-mono text-sm font-medium text-[#00f2fe] tabular-nums">
                            1 : 2.40
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-400">Modeled Slip</div>
                          <div className="mt-0.5 font-mono text-sm font-medium text-slate-100 tabular-nums">
                            0.28 bps
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Execution Tape */}
                  <div className="pt-4 border-t border-white/10">
                    <div className="flex items-center justify-between text-xs text-slate-400 mb-3">
                      <span className="font-semibold text-slate-200">Triggered Executions</span>
                      <span className="font-mono tabular-nums">{triggeredTrades.length} fills</span>
                    </div>

                    {triggeredTrades.length === 0 ? (
                      <p className="text-xs text-slate-400 py-4 border border-dashed border-white/10 rounded-lg px-3 text-center">
                        Advance replay past bar {instrumentConfig.entryBar + 1} to trigger first
                        entry fill.
                      </p>
                    ) : (
                      <ul className="space-y-2">
                        {triggeredTrades.map((t) => (
                          <li
                            key={`log-${t.barIndex}-${t.type}`}
                            className="flex items-center justify-between rounded-md border border-white/8 bg-[#0a0d14] px-3 py-2 text-xs font-mono tabular-nums"
                          >
                            <div>
                              <span
                                className={
                                  t.type === 'entry' ? 'text-[#00f2fe] font-semibold' : 'text-slate-200 font-semibold'
                                }
                              >
                                {t.label}
                              </span>
                              <div className="text-[11px] text-slate-400">
                                {candles[t.barIndex].time} · @{formatPrice(t.price, instrumentConfig.decimals)}
                              </div>
                            </div>
                            {t.pnlDelta !== undefined ? (
                              <span className="text-[#00f2fe] font-semibold">
                                +${t.pnlDelta.toLocaleString('en-US')}
                              </span>
                            ) : (
                              <span className="text-slate-400">FILLED</span>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </aside>
              </div>
            </div>
          </div>
        </section>

        {/* ROADMAP SECTION */}
        <section id="roadmap" className="mx-auto max-w-[1240px] px-6 py-20 lg:py-24">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div className="max-w-2xl">
              <h2 className="text-balance text-3xl sm:text-4xl font-bold tracking-tight text-white">
                Product Roadmap
              </h2>
              <p className="mt-3 text-base text-slate-300">
                Quarterly engineering releases focused on execution fidelity, broker guardrails, and
                institutional desk collaboration.
              </p>
            </div>
            <div className="text-xs font-mono text-slate-400">
              Release Cycle · FY 2026
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {ROADMAP_PHASES.map((phase) => {
              const StatusIcon = phase.statusIcon;
              return (
                <article
                  key={phase.quarter}
                  className="rounded-xl border border-white/10 bg-[#101520] p-6 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 pb-4 border-b border-white/10">
                      <span className="font-mono text-xs font-medium text-slate-400 tabular-nums">
                        {phase.quarter}
                      </span>
                      <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${phase.statusColor}`}>
                        <StatusIcon className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{phase.status}</span>
                      </span>
                    </div>

                    <h3 className="mt-5 text-lg font-semibold text-white">{phase.title}</h3>

                    <ul className="mt-4 space-y-3 text-sm text-slate-300 leading-relaxed">
                      {phase.items.map((item) => (
                        <li key={item} className="flex items-start gap-2.5">
                          <span className="mt-2 h-1 w-1 rounded-full bg-slate-500 shrink-0" aria-hidden="true" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* CONTACT & EARLY ACCESS SECTION */}
        <section id="contact" className="border-t border-white/10 bg-[#0d111a] py-20 lg:py-24">
          <div className="mx-auto max-w-[1240px] px-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
              {/* Left Column: Direct Onboarding Details */}
              <div className="lg:col-span-5 flex flex-col justify-between">
                <div>
                  <h2 className="text-balance text-3xl sm:text-4xl font-bold tracking-tight text-white">
                    Request desk access or a technical walkthrough.
                  </h2>
                  <p className="mt-4 text-base text-slate-300 leading-relaxed">
                    Whether you trade independently or oversee risk across a multi-seat prop desk,
                    our engineering team configures custom broker feeds and historical tick archives.
                  </p>

                  <div className="mt-10 divide-y divide-white/10 border-y border-white/10 text-sm">
                    <div className="py-4 flex items-center justify-between gap-4">
                      <span className="text-slate-400">Direct Desk Inquiry</span>
                      <a
                        href="mailto:desks@casax.io"
                        className="font-mono text-[#00f2fe] hover:underline"
                      >
                        desks@casax.io
                      </a>
                    </div>
                    <div className="py-4 flex items-center justify-between gap-4">
                      <span className="text-slate-400">Onboarding Response</span>
                      <span className="font-mono text-slate-200">Within 24 hours</span>
                    </div>
                    <div className="py-4 flex items-center justify-between gap-4">
                      <span className="text-slate-400">Regional Coverage</span>
                      <span className="text-slate-200">London · New York · Singapore</span>
                    </div>
                  </div>
                </div>

                <p className="mt-8 text-xs text-slate-400 leading-relaxed">
                  All historical replay feeds and broker API connections use read-only execution keys
                  by default unless automated risk-guardrail lockouts are explicitly enabled.
                </p>
              </div>

              {/* Right Column: Validated Lead / Contact Form */}
              <div className="lg:col-span-7">
                <div className="h-full rounded-xl border border-white/10 bg-[#101520] p-7 sm:p-8">
                  {formSubmitted ? (
                    <div className="h-full flex flex-col justify-center py-8">
                      <div className="inline-flex items-center gap-2.5 text-[#00f2fe] text-sm font-semibold">
                        <CheckCircle2 className="h-5 w-5" />
                        <span>Request Confirmed</span>
                      </div>
                      <h3 className="mt-3 text-2xl font-bold text-white">
                        We have queued your CasaX onboarding request.
                      </h3>
                      <p className="mt-3 text-sm text-slate-300 max-w-lg leading-relaxed">
                        A solutions engineer will reach out to{' '}
                        <span className="font-mono text-white">{formEmail}</span> with sandbox
                        credentials configured for{' '}
                        <span className="text-white font-medium">{formAsset}</span>.
                      </p>
                      <div className="mt-8">
                        <button
                          type="button"
                          onClick={resetContactForm}
                          className="rounded-lg border border-white/15 bg-[#0a0d14] px-5 py-2.5 text-sm font-medium text-white hover:border-[#00f2fe] transition-colors"
                        >
                          Submit Another Inquiry
                        </button>
                      </div>
                    </div>
                  ) : (
                    <form onSubmit={handleContactSubmit} noValidate className="space-y-5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                        <div>
                          <label htmlFor="contact-name" className="block text-xs font-medium text-slate-300 mb-2">
                            Full Name
                          </label>
                          <input
                            id="contact-name"
                            type="text"
                            value={formName}
                            onChange={(e) => {
                              setFormName(e.target.value);
                              if (formErrors.name) setFormErrors((err) => ({ ...err, name: undefined }));
                            }}
                            placeholder="Elena Vance"
                            className={`w-full rounded-lg border bg-[#0a0d14] px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#00f2fe] ${
                              formErrors.name ? 'border-rose-400' : 'border-white/12'
                            }`}
                          />
                          {formErrors.name && (
                            <p className="mt-1.5 flex items-center gap-1.5 text-xs text-rose-400">
                              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                              <span>{formErrors.name}</span>
                            </p>
                          )}
                        </div>

                        <div>
                          <label htmlFor="contact-email" className="block text-xs font-medium text-slate-300 mb-2">
                            Work or Desk Email
                          </label>
                          <input
                            id="contact-email"
                            type="email"
                            value={formEmail}
                            onChange={(e) => {
                              setFormEmail(e.target.value);
                              if (formErrors.email) setFormErrors((err) => ({ ...err, email: undefined }));
                            }}
                            placeholder="elena@meridiandesk.com"
                            className={`w-full rounded-lg border bg-[#0a0d14] px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#00f2fe] ${
                              formErrors.email ? 'border-rose-400' : 'border-white/12'
                            }`}
                          />
                          {formErrors.email && (
                            <p className="mt-1.5 flex items-center gap-1.5 text-xs text-rose-400">
                              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                              <span>{formErrors.email}</span>
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                        <div>
                          <label htmlFor="contact-asset" className="block text-xs font-medium text-slate-300 mb-2">
                            Primary Markets
                          </label>
                          <select
                            id="contact-asset"
                            value={formAsset}
                            onChange={(e) => setFormAsset(e.target.value)}
                            className="w-full rounded-lg border border-white/12 bg-[#0a0d14] px-4 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#00f2fe]"
                          >
                            <option>Equities &amp; Index Futures</option>
                            <option>Digital Assets &amp; Perpetuals</option>
                            <option>FX &amp; Rates</option>
                            <option>Multi-Asset Prop Desk</option>
                          </select>
                        </div>

                        <div>
                          <label htmlFor="contact-desk" className="block text-xs font-medium text-slate-300 mb-2">
                            Desk Size
                          </label>
                          <select
                            id="contact-desk"
                            value={formDeskSize}
                            onChange={(e) => setFormDeskSize(e.target.value)}
                            className="w-full rounded-lg border border-white/12 bg-[#0a0d14] px-4 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#00f2fe]"
                          >
                            <option>Independent Trader</option>
                            <option>Small Desk (2–10 seats)</option>
                            <option>Institutional Desk (10+ seats)</option>
                          </select>
                        </div>
                      </div>

                      <div>
                        <label htmlFor="contact-notes" className="block text-xs font-medium text-slate-300 mb-2">
                          Execution Broker &amp; Replay Requirements (Optional)
                        </label>
                        <textarea
                          id="contact-notes"
                          rows={3}
                          value={formNotes}
                          onChange={(e) => setFormNotes(e.target.value)}
                          placeholder="Interactive Brokers, Rithmic, or custom FIX drop-copy integration..."
                          className="w-full rounded-lg border border-white/12 bg-[#0a0d14] px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#00f2fe]"
                        />
                      </div>

                      <div className="pt-2 flex flex-wrap items-center justify-between gap-4">
                        <span className="text-xs text-slate-400">
                          No credit card required for sandbox evaluation.
                        </span>
                        <button
                          type="submit"
                          className="inline-flex items-center gap-2 rounded-lg bg-[#00f2fe] px-6 py-3 text-sm font-semibold text-[#050910] hover:bg-[#3df5ff] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00f2fe]"
                        >
                          <span>Request Early Access</span>
                          <ArrowRight className="h-4 w-4" />
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* QUIET FOOTER */}
      <footer className="border-t border-white/10 bg-[#0a0d14]">
        <div className="mx-auto max-w-[1240px] px-6 py-10">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            <div>
              <span className="text-lg font-bold tracking-tight text-white">
                Casa<span className="text-[#00f2fe]">X</span>
              </span>
              <p className="mt-1 text-xs text-slate-400">
                © 2026 CasaX Analytics Ltd. All market replay figures shown are illustrative historical simulations.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-6 text-xs font-medium text-slate-400">
              <a href="#features" className="hover:text-white transition-colors">
                Capabilities
              </a>
              <a href="#chart-preview" className="hover:text-white transition-colors">
                Chart Preview
              </a>
              <a href="#roadmap" className="hover:text-white transition-colors">
                Roadmap
              </a>
              <a href="#contact" className="hover:text-white transition-colors">
                Contact
              </a>
              <button
                type="button"
                onClick={() => setShowRiskDisclosure((v) => !v)}
                className="text-slate-300 hover:text-[#00f2fe] transition-colors"
              >
                {showRiskDisclosure ? 'Hide Risk Disclosure' : 'Risk Disclosure'}
              </button>
            </div>
          </div>

          {showRiskDisclosure && (
            <div className="mt-6 rounded-lg border border-white/10 bg-[#101520] p-4 text-xs text-slate-400 leading-relaxed">
              Trading equities, futures, foreign exchange, and digital assets involves substantial risk of loss
              and is not suitable for every investor. Historical market replay and simulated performance
              statistics do not guarantee future execution results. CasaX provides analytical software and
              does not issue investment advice.
            </div>
          )}
        </div>
      </footer>
    </div>
  );
}
