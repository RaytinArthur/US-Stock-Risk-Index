import { RiskLevel, ZoneId } from './types';

export type Lang = 'en' | 'zh';

const LANG_STORAGE_KEY = 'us-stock-risk-index:lang';

export const getInitialLang = (): Lang => {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'en' || saved === 'zh') return saved;
  } catch {
    // Ignore storage errors
  }
  if (typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('zh')) {
    return 'zh';
  }
  return 'en';
};

export const saveLang = (lang: Lang) => {
  try {
    localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    // Ignore storage errors
  }
};

export const formatDateByLang = (isoDate: string, lang: Lang, compact = false): string => {
  if (!isoDate) return '—';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (Number.isNaN(dt.getTime())) return isoDate;

  if (lang === 'zh') {
    return compact ? `${month}/${day}` : `${year}年${month}月${day}日`;
  }

  return dt.toLocaleDateString(
    'en-US',
    compact
      ? { month: 'short', day: 'numeric', timeZone: 'UTC' }
      : { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }
  );
};

export const formatAxisDateByLang = (isoDate: string, lang: Lang, includeYear = false): string => {
  if (!isoDate) return '';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (Number.isNaN(dt.getTime())) return isoDate;

  if (lang === 'zh') {
    return includeYear ? `${String(year).slice(2)}年${month}月` : `${month}/${day}`;
  }
  if (includeYear) {
    return dt.toLocaleDateString('en-US', {
      month: 'short',
      year: '2-digit',
      timeZone: 'UTC'
    });
  }
  return `${month}/${day}`;
};

export const getRiskLevelLabel = (level: RiskLevel, lang: Lang): string => {
  if (lang === 'en') return level;
  const map: Record<RiskLevel, string> = {
    [RiskLevel.EXTREME_FROTH]: '极度过热 · 警惕逃顶',
    [RiskLevel.OVERHEATED]: '市场偏热 · 慎追高',
    [RiskLevel.NORMAL]: '平时常态 · 均衡',
    [RiskLevel.PULLBACK]: '回调区 · 考虑分批',
    [RiskLevel.EXTREME_PANIC]: '极度恐慌 · 核心抄底'
  };
  return map[level];
};

export const getZoneCopy = (id: ZoneId, lang: Lang) => {
  const en: Record<ZoneId, { label: string; short: string; hint: string }> = {
    escape: {
      label: 'Escape Top',
      short: 'Escape Top',
      hint: 'Extreme froth — consider taking profits'
    },
    overheat: {
      label: 'Overheated',
      short: 'Overheated',
      hint: 'Running hot — avoid chasing highs'
    },
    normal: {
      label: 'Normal',
      short: 'Normal',
      hint: 'Everyday range (40–60) — stick to plan'
    },
    pullback: {
      label: 'Start Dip-Buy',
      short: 'Dip Watch',
      hint: 'Pullback — start scaling in gradually'
    },
    panic: {
      label: 'Prime Dip-Buy',
      short: 'Prime Buy',
      hint: '1–2Y panic — heavy dip-buying zone'
    }
  };
  const zh: Record<ZoneId, { label: string; short: string; hint: string }> = {
    escape: {
      label: '警惕逃顶',
      short: '逃顶区',
      hint: '极度狂热，考虑止盈或降仓位'
    },
    overheat: {
      label: '警惕过热',
      short: '偏热',
      hint: '情绪偏热，管住手别盲目追高'
    },
    normal: {
      label: '正常区间',
      short: '正常',
      hint: '平时多在 40–60，按原计划持有'
    },
    pullback: {
      label: '开始抄底',
      short: '试探抄底',
      hint: '中度回调，可开始考虑分批低吸'
    },
    panic: {
      label: '黄金抄底区',
      short: '重仓抄底',
      hint: '1–2 年一遇大恐慌，核心分批加仓'
    }
  };
  return lang === 'zh' ? zh[id] : en[id];
};

export const getSimpleStatusLabel = (score: number, lang: Lang, id?: string): string => {
  if (id === 'cape') {
    if (score >= 70) return lang === 'zh' ? '偏贵' : 'Expensive';
    if (score >= 45) return lang === 'zh' ? '合理' : 'Fair';
    return lang === 'zh' ? '偏低' : 'Cheap';
  }
  if (id === 'spx-drawdown') {
    if (score >= 70) return lang === 'zh' ? '深跌' : 'Deep Dip';
    if (score >= 45) return lang === 'zh' ? '回调' : 'Pullback';
    return lang === 'zh' ? '近高点' : 'Near High';
  }
  if (score >= 65) return lang === 'zh' ? '偏高' : 'High';
  if (score >= 40) return lang === 'zh' ? '关注' : 'Watch';
  return lang === 'zh' ? '平稳' : 'Calm';
};

export const getIndicatorCopy = (
  id: string,
  lang: Lang,
  fallback: { title: string; subtitle: string; oneLiner: string }
) => {
  const map: Record<
    string,
    {
      en: { title: string; subtitle: string; oneLiner: string };
      zh: { title: string; subtitle: string; oneLiner: string };
    }
  > = {
    'spx-drawdown': {
      en: {
        title: 'Price Drawdown',
        subtitle: 'S&P 500 vs. 1Y High',
        oneLiner: 'Deeper real price drops push the dip-buying score higher.'
      },
      zh: {
        title: '标普回撤深度',
        subtitle: '距近1年高点跌幅',
        oneLiner: '股价跌得越深分数越高，避免熊市中期过早见顶。'
      }
    },
    vix: {
      en: {
        title: 'Market Panic',
        subtitle: 'VIX Index',
        oneLiner: 'Tracks near-term stock market fear from options.'
      },
      zh: {
        title: '市场恐慌度',
        subtitle: 'VIX 恐慌指数',
        oneLiner: '反映期权市场对短期急跌的恐慌程度。'
      }
    },
    'vix-term': {
      en: {
        title: 'Panic Term Slope',
        subtitle: 'VIX / VIX3M',
        oneLiner: 'Above 1.0 signals acute hedging — scale in step by step.'
      },
      zh: {
        title: '短期恐慌斜率',
        subtitle: 'VIX / VIX3M',
        oneLiner: '升破 1.0 说明仍在急跌踩踏，建议分批买别一把梭。'
      }
    },
    'ofr-fsi': {
      en: {
        title: 'Financial Stress',
        subtitle: 'U.S. Treasury OFR',
        oneLiner: 'Below 0 means banking and funding stay healthy.'
      },
      zh: {
        title: '金融系统压力',
        subtitle: '美国财政部 OFR',
        oneLiner: '低于 0 代表银行与市场流动性整体健康。'
      }
    },
    cape: {
      en: {
        title: 'Stock Valuations',
        subtitle: 'Shiller CAPE',
        oneLiner: 'Long-term valuation temperature (10Y real earnings).'
      },
      zh: {
        title: '美股长期估值',
        subtitle: '席勒 CAPE 市盈率',
        oneLiner: '衡量长线贵不贵（已独立展示，不干扰短线抄底分）。'
      }
    },
    'yield-curve': {
      en: {
        title: 'Bond Curve',
        subtitle: '10Y–2Y Spread',
        oneLiner: 'Flat or inverted yields warn of macro slowdown risk.'
      },
      zh: {
        title: '美债期限利差',
        subtitle: '10Y–2Y 收益率差',
        oneLiner: '走平或倒挂通常提示宏观经济放缓周期。'
      }
    },
    'real-yield': {
      en: {
        title: 'Real Interest Rate',
        subtitle: '10Y TIPS Yield',
        oneLiner: 'Higher real yields put pressure on stock multiples.'
      },
      zh: {
        title: '实际利率水平',
        subtitle: '10年 TIPS 收益率',
        oneLiner: '实际利率越高，对长线高估值压制越大。'
      }
    },
    'hy-spread': {
      en: {
        title: 'Junk Bond Stress',
        subtitle: 'High Yield OAS',
        oneLiner: 'Wider spreads mean higher corporate default fear.'
      },
      zh: {
        title: '垃圾债风险',
        subtitle: '高收益债利差',
        oneLiner: '利差走阔意味着企业信用违约担忧上升。'
      }
    },
    'ofr-credit': {
      en: {
        title: 'Credit Stress',
        subtitle: 'OFR Credit Index',
        oneLiner: 'Above 0 means tighter corporate borrowing markets.'
      },
      zh: {
        title: '信用市场压力',
        subtitle: 'OFR 信用分项',
        oneLiner: '高于 0 代表企业融资环境趋紧。'
      }
    },
    skew: {
      en: {
        title: 'Tail-Risk Hedging',
        subtitle: 'Cboe SKEW',
        oneLiner: 'High readings show buyers hedging extreme drops.'
      },
      zh: {
        title: '黑天鹅对冲',
        subtitle: 'Cboe SKEW',
        oneLiner: '数值偏高说明机构在提前防范极端大跌。'
      }
    }
  };
  return map[id]?.[lang] ?? fallback;
};

export const buildLocalizedSummary = (
  totalScore: number,
  termInverted: boolean,
  lang: Lang
): string => {
  if (lang === 'zh') {
    if (totalScore < 20) {
      return 'ANIX 跌入 20 分以下极度过热区！股价大幅偏离均线且期权极度乐观，历史上常对应阶段性大顶，建议警惕风险、考虑分批止盈或降杠杆。';
    }
    if (totalScore < 40) {
      return 'ANIX 处于 40 分以下偏热区，恐慌偏低、股价偏强。此时追高性价比不高，建议管住手，耐心等待回调。';
    }
    if (totalScore < 70) {
      return 'ANIX 当前处于平时正常的 40–70 分区间，既没有过热狂热，也未到恐慌打折。按原定计划稳健持有即可。';
    }
    if (totalScore < 80) {
      return termInverted
        ? 'ANIX 已进入 70+ 回调关注区，但期权仍在倒挂（>1.0），建议开始小步分批低吸，不要一次性打光子弹。'
        : 'ANIX 已进入 70+ 中度回调区，市场恐慌与跌幅已释放一部分，可以开始考虑分批抄底。';
    }
    return termInverted
      ? 'ANIX 冲上 80+ 重度恐慌区（约 1–2 年一遇的黄金坑）！当前期权仍在倒挂踩踏中，建议按计划分批重仓布局。'
      : 'ANIX 冲上 80+ 重度恐慌区（约 1–2 年一遇的黄金坑）！历史上 22 年熊市底（83）、18 年加息底（86）、25 年关税底（90）、20 年疫情底（98）均在此区间。';
  }

  if (totalScore < 20) {
    return 'ANIX is in extreme froth (<20). Stocks are stretched far above trend with ultra-low fear — historically near major tops where taking profits or trimming risk makes sense.';
  }
  if (totalScore < 40) {
    return 'ANIX is running hot (<40) with low volatility. Avoid chasing highs here and wait for better pullbacks.';
  }
  if (totalScore < 70) {
    return 'ANIX sits in its normal 40–70 everyday range — neither overheated euphoria nor panic discount. Stick to your plan.';
  }
  if (totalScore < 80) {
    return termInverted
      ? 'A solid pullback has pushed ANIX into the 70+ dip-watch zone. Options remain inverted (>1.0), so start scaling in gradually.'
      : 'A solid pullback has pushed ANIX into the 70+ dip-watch zone — consider starting to scale into dips.';
  }
  return termInverted
    ? 'ANIX surged above 80 into extreme panic — a rare once-every-1–2-years dip-buying zone! Options are still inverted, so deploy heavy tranches step by step.'
    : 'ANIX surged above 80 into extreme panic — a rare once-every-1–2-years golden zone (Oct 2022 hit 83, Dec 2018 hit 86, Apr 2025 hit 90, Mar 2020 hit 98).';
};

export const UI_TEXT = {
  en: {
    appTitle: 'Anchor Needle Index',
    ticker: 'ANIX',
    live: 'Live',
    liveIntraday: 'Live Intraday',
    todayTag: 'Intraday',
    eodTag: 'Latest Close',
    intraday: 'Intraday',
    refresh: 'Refresh',
    loading: 'Loading live market data...',
    unavailableTitle: 'Live Data Unavailable',
    unavailableFallback: 'Could not reach the official market data endpoints.',
    retry: 'Retry',
    outOf100: '0 FROTH · 100 PANIC',
    pts: 'pts',
    delta1w: '1W',
    delta1m: '1M',
    pulseTitle: 'Anchor Needle Index',
    howToRead: 'ANIX 0–100 Action Scale',
    now: 'Now',
    termWarning: 'VIX/VIX3M inverted (>1.0): acute selling still active — scale in gradually, avoid going all-in on one day.',
    sp500: 'S&P 500',
    today: 'today',
    from1yHigh: 'from 1Y high',
    chartTitle: 'Anchor Needle Index (ANIX) vs. S&P 500',
    chartSub:
      'Below 40 warns of overheating (<20 escape top); 40–60 is normal; 70+ starts dip-buying and 80+ marks rare 1–2Y bottoms.',
    riskIndexLabel: 'ANIX Index',
    spxRightAxis: 'S&P 500 (right axis)',
    dipZoneLine: '80+ Prime Dip-Buy',
    escapeZoneLine: '<20 Escape Top',
    granularityDaily: 'Daily',
    granularityWeekly: 'Weekly',
    zoneStatsTitle: 'S&P 500 average 12-month return after each ANIX zone',
    sincePrefix: 'Since',
    dailyOfficial: 'daily official data',
    avg12m: '12M',
    upPct: 'up',
    keyDrivers: 'ANIX Core Timing Drivers',
    feedsLive: 'official feeds live',
    showMore: 'Show long-term valuation, yield curve & data sources',
    hideMore: 'Hide long-term valuation, yield curve & data sources',
    moreSub:
      'Shiller CAPE, Treasury yield curve, High Yield OAS, OFR stress breakdown, and 10 official source links',
    supportingIndicators: 'Long-Term Valuation & Macro Context (Reference Only)',
    scoreLabel: 'Score',
    contextOnly: 'Macro Ref',
    yieldCurveTitle: 'U.S. Treasury Yield Curve',
    yieldCurveSub: 'Nominal par curve',
    asOf: 'as of',
    currentCurve: 'Current curve',
    oneMonthPrior: '~1M prior',
    realTipsLabel: '10Y Real TIPS',
    current: 'Current',
    oneMonthAgo: '1M Ago',
    tipsReal: 'TIPS Real',
    ofrTitle: 'OFR Systemic Stress Breakdown',
    ofrSub: '0.0 = historical average · negative = calm',
    pillars: {
      credit: 'Credit Markets',
      volatility: 'Volatility',
      equityValuation: 'Equity Valuation',
      safeAssets: 'Safe Assets',
      funding: 'Funding Liquidity'
    },
    sofrRate: 'SOFR Rate',
    fedFunds: 'Fed Funds',
    vs200d: 'vs 200D MA',
    drawdown1y: '1Y Drawdown',
    overnightRepo: 'Overnight repo',
    unsecured: 'Unsecured',
    spreadLabel: 'SOFR–EFFR',
    dispersionLabel: 'p99–p1',
    maLabel: 'MA',
    hiLabel: 'Hi',
    sourcesTitle: 'Verified Data Sources',
    sourcesSub: 'Every metric pulls directly from free official public archives.',
    daily: 'Daily',
    monthly: 'Monthly',
    methodTitle: 'How the Anchor Needle Index (ANIX) works (v3.0)',
    methodBody:
      'ANIX combines three fast real-time dimensions: S&P 500 Price Stretch & Oversold (48%: 1Y drawdown 22%, 50D MA distance 15%, 14D RSI 11%), Options Panic (40%: VIX 22%, VIX/VIX3M term slope 18%), and U.S. Treasury OFR Financial Stress (12%). Slow valuation metrics like Shiller CAPE are separated into Macro Context so they do not distort tactical bottom/top timing. Historical landmarks: Jan 2018 top = 12, Nov 2021 top = 27, Oct 2023 dip = 70, Mar 2026 dip = 76, Oct 2022 bear bottom = 83, Dec 2018 bottom = 86, Apr 2025 tariff bottom = 90, Mar 2020 COVID bottom = 98.',
    disclaimer:
      'For research and reference only — not financial advice. Past patterns do not guarantee future returns.',
    footerRight: 'Anchor Needle Index (ANIX) · Official public market data',
    ranges: { '3M': '3M', '1Y': '1Y', '3Y': '3Y', '5Y': '5Y' }
  },
  zh: {
    appTitle: '定海神针指数',
    ticker: 'ANIX',
    live: '实时',
    liveIntraday: '盘中实时',
    todayTag: '盘中',
    eodTag: '最新收盘',
    intraday: '盘中实时',
    refresh: '刷新',
    loading: '正在加载实时市场数据...',
    unavailableTitle: '暂无法获取实时数据',
    unavailableFallback: '暂时无法连接官方数据源接口，请稍后重试。',
    retry: '重试',
    outOf100: '0 过热 · 100 恐慌',
    pts: '分',
    delta1w: '近1周',
    delta1m: '近1月',
    pulseTitle: '定海神针指数',
    howToRead: 'ANIX 0–100 择时区间指南',
    now: '当前',
    termWarning: '当前 VIX/VIX3M 处于期权倒挂（>1.0）：短线急跌踩踏尚未退潮，建议分批买入、切勿单日一把梭哈。',
    sp500: '标普 500',
    today: '今日',
    from1yHigh: '距近1年高点',
    chartTitle: '定海神针指数 (ANIX) vs. 标普 500',
    chartSub:
      '40 以下警惕过热（<20 逃顶），平时多在 40–60；70+ 开始考虑抄底，80+ 为 1–2 年一遇重度恐慌底。',
    riskIndexLabel: '定海神针 ANIX',
    spxRightAxis: '标普 500（右轴）',
    dipZoneLine: '80+ 核心抄底区',
    escapeZoneLine: '<20 极度过热逃顶区',
    granularityDaily: '日频',
    granularityWeekly: '周频',
    zoneStatsTitle: 'ANIX 处于各区间后，标普 500 后 12 个月历史平均涨幅',
    sincePrefix: '统计自',
    dailyOfficial: '官方日频数据',
    avg12m: '后1年',
    upPct: '上涨',
    keyDrivers: 'ANIX 核心驱动因子（三维合成）',
    feedsLive: '官方数据源实时在线',
    showMore: '展开长期估值、美债曲线与官方数据源',
    hideMore: '收起长期估值、美债曲线与官方数据源',
    moreSub: '席勒 CAPE 市盈率、美债收益率曲线、高收益债利差、OFR 压力拆解及 10 项官方来源链接',
    supportingIndicators: '长期估值与宏观参考（独立展示，不掺入短线抄底分）',
    scoreLabel: '子分',
    contextOnly: '宏观参考',
    yieldCurveTitle: '美国国债收益率曲线',
    yieldCurveSub: '名义国债曲线',
    asOf: '更新至',
    currentCurve: '当前曲线',
    oneMonthPrior: '约1个月前',
    realTipsLabel: '10年实际利率',
    current: '当前',
    oneMonthAgo: '1个月前',
    tipsReal: '实际利率',
    ofrTitle: 'OFR 系统性压力拆解',
    ofrSub: '0.0 为历史均值 · 负值代表平稳',
    pillars: {
      credit: '信用市场',
      volatility: '波动率',
      equityValuation: '股票估值',
      safeAssets: '避险资产',
      funding: '资金流动性'
    },
    sofrRate: 'SOFR 利率',
    fedFunds: '联邦基金利率',
    vs200d: '较200日均线',
    drawdown1y: '近1年回撤',
    overnightRepo: '隔夜回购',
    unsecured: '无担保拆借',
    spreadLabel: '利差',
    dispersionLabel: '分位差',
    maLabel: '均线',
    hiLabel: '高点',
    sourcesTitle: '已验证官方数据源',
    sourcesSub: '所有指标均直连免费官方公开历史档案，无模拟兜底数据。',
    daily: '日频',
    monthly: '月频',
    methodTitle: '定海神针指数（ANIX）评分说明（v3.0）',
    methodBody:
      '定海神针指数（ANIX）由三大实时维度合成：标普真实跌幅与超卖度（48%：近1年高点回撤 22%、50日均线偏离 15%、14日 RSI 11%）、期权恐慌度（40%：VIX 22%、VIX/VIX3M 期限斜率 18%）与美国财政部 OFR 金融压力（12%），把席勒 CAPE 等慢变量独立为长期估值参考，避免钝化短期买点。历史坐标验证：18年1月疯牛顶 12 分、21年11月大顶 27 分；23年10月回调底 70 分、26年3月回调底 76 分；22年10月熊市大底 83 分、18年12月加息底 86 分、25年4月关税底 90 分、20年3月疫情大底 98 分。',
    disclaimer: '仅供参考与研究，不构成投资建议。历史规律不代表未来表现。',
    footerRight: '定海神针指数 ANIX · 官方公开市场数据',
    ranges: { '3M': '3月', '1Y': '1年', '3Y': '3年', '5Y': '5年' }
  }
} as const;
