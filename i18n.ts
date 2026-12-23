import { Indicator, RiskLevel } from './types';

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

  return dt.toLocaleDateString('en-US', compact
    ? { month: 'short', day: 'numeric', timeZone: 'UTC' }
    : { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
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
    [RiskLevel.VERY_LOW]: '极低风险',
    [RiskLevel.LOW]: '偏低风险',
    [RiskLevel.MODERATE]: '风险适中',
    [RiskLevel.ELEVATED]: '风险偏高',
    [RiskLevel.EXTREME]: '极端风险'
  };
  return map[level];
};

export const getZoneCopy = (id: 'calm' | 'normal' | 'fear', lang: Lang) => {
  const en = {
    calm: { label: 'Calm', short: 'Calm', hint: 'Low fear — avoid chasing highs' },
    normal: { label: 'Normal', short: 'Normal', hint: 'Balanced — stick to your plan' },
    fear: { label: 'Fear / Dip Zone', short: 'Fear / Dip', hint: 'High stress — look to buy dips' }
  };
  const zh = {
    calm: { label: '冷静偏乐观', short: '冷静', hint: '恐慌很低，注意别盲目追高' },
    normal: { label: '正常均衡', short: '正常', hint: '区间中性，按原计划稳健持有' },
    fear: { label: '恐慌 / 回调区', short: '恐慌/回调', hint: '压力升高，关注分批抄底' }
  };
  return lang === 'zh' ? zh[id] : en[id];
};

export const getSimpleStatusLabel = (score: number, lang: Lang, id?: string): string => {
  if (id === 'cape') {
    if (score >= 70) return lang === 'zh' ? '偏贵' : 'Expensive';
    if (score >= 45) return lang === 'zh' ? '合理' : 'Fair';
    return lang === 'zh' ? '偏低' : 'Cheap';
  }
  if (score >= 65) return lang === 'zh' ? '偏高' : 'High';
  if (score >= 40) return lang === 'zh' ? '关注' : 'Watch';
  return lang === 'zh' ? '平稳' : 'Calm';
};

export const getIndicatorCopy = (id: string, lang: Lang, fallback: { title: string; subtitle: string; oneLiner: string }) => {
  const map: Record<string, { en: { title: string; subtitle: string; oneLiner: string }; zh: { title: string; subtitle: string; oneLiner: string } }> = {
    vix: {
      en: {
        title: 'Market Panic',
        subtitle: 'VIX Index',
        oneLiner: 'Tracks near-term stock market fear from options.'
      },
      zh: {
        title: '市场恐慌度',
        subtitle: 'VIX 恐慌指数',
        oneLiner: '反映期权市场对短期暴跌的担忧程度。'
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
        oneLiner: '低于 0 代表银行与融资环境整体健康。'
      }
    },
    'yield-curve': {
      en: {
        title: 'Bond Curve',
        subtitle: '10Y–2Y Spread',
        oneLiner: 'Flat or negative rates often signal slower growth.'
      },
      zh: {
        title: '美债期限利差',
        subtitle: '10Y–2Y 收益率差',
        oneLiner: '走平或倒挂通常预示经济增长放缓压力。'
      }
    },
    cape: {
      en: {
        title: 'Stock Valuations',
        subtitle: 'Shiller CAPE',
        oneLiner: 'Measures how expensive stocks are vs. 10Y earnings.'
      },
      zh: {
        title: '美股估值水平',
        subtitle: '席勒 CAPE 市盈率',
        oneLiner: '衡量股价相对过去 10 年盈利是否偏贵。'
      }
    },
    'vix-term': {
      en: {
        title: 'Short-Term Fear',
        subtitle: 'VIX / VIX3M',
        oneLiner: 'Above 1.0 signals urgent demand for crash hedges.'
      },
      zh: {
        title: '短期恐慌斜率',
        subtitle: 'VIX / VIX3M',
        oneLiner: '升破 1.0 代表市场急于对冲近期下跌。'
      }
    },
    skew: {
      en: {
        title: 'Tail-Risk Hedging',
        subtitle: 'Cboe SKEW',
        oneLiner: 'High readings show buyers hedging big drops.'
      },
      zh: {
        title: '黑天鹅对冲',
        subtitle: 'Cboe SKEW',
        oneLiner: '数值偏高说明资金在提前防范极端大跌。'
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
        oneLiner: '利差走阔意味着企业违约担忧上升。'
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
    'real-yield': {
      en: {
        title: 'Real Interest Rate',
        subtitle: '10Y TIPS Yield',
        oneLiner: 'Higher real yields put pressure on stock prices.'
      },
      zh: {
        title: '实际利率水平',
        subtitle: '10年 TIPS 收益率',
        oneLiner: '实际利率越高，对高估值股市压制越大。'
      }
    }
  };
  return map[id]?.[lang] ?? fallback;
};

export const buildLocalizedSummary = (
  totalScore: number,
  indicators: Indicator[],
  lang: Lang
): string => {
  const vixInd = indicators.find((i) => i.id === 'vix');
  const capeInd = indicators.find((i) => i.id === 'cape');
  const fsiInd = indicators.find((i) => i.id === 'ofr-fsi');
  const panicLow = (vixInd ? vixInd.value < 20 : true) && (fsiInd ? fsiInd.value < 0 : true);
  const pricey = capeInd ? capeInd.value >= 30 : false;

  if (lang === 'zh') {
    if (totalScore < 35) {
      return '市场恐慌很低，情绪偏向拥挤。历史上冷静期追高的回报相对有限，注意别盲目追高。';
    }
    if (totalScore < 50) {
      if (panicLow && pricey) {
        return '当前恐慌不高，但美股估值偏贵。既不是明显的抄底区，也不算极端狂热，按原计划稳健应对即可。';
      }
      return '市场目前比较均衡，还没有明显的恐慌信号。继续保持节奏，重点观察指数是否升破 50。';
    }
    if (totalScore < 60) {
      return '市场压力已升破 50。历史上该区间常伴随美股回调，往往是更值得关注的长期分批布局窗口。';
    }
    return '市场恐慌明显升温。历史上超过 60 多发生在急跌阶段，随后 12 个月反弹概率较高，可考虑分批低吸。';
  }

  if (totalScore < 35) {
    return 'Fear is very low and markets feel crowded. Historically, buying aggressively in calm zones has meant lower forward returns — avoid chasing highs.';
  }
  if (totalScore < 50) {
    if (panicLow && pricey) {
      return 'Panic is low, though stock valuations are pricey. Stick to your plan — neither a clear dip-buying zone nor extreme calm.';
    }
    return 'Conditions look fairly balanced right now. No major panic signal yet — stay invested and keep watching the 50 level.';
  }
  if (totalScore < 60) {
    return 'Market stress has moved above 50. Historically, spikes into this zone have lined up with pullbacks and better long-term entry points.';
  }
  return 'Market fear is elevated. Historically, scores above 60 have appeared near sharp sell-offs with stronger 12-month rebound odds — consider scaling in gradually.';
};

export const UI_TEXT = {
  en: {
    appTitle: 'US Stock Risk Index',
    live: 'Live',
    refresh: 'Refresh',
    loading: 'Loading live market data...',
    unavailableTitle: 'Live Data Unavailable',
    unavailableFallback: 'Could not reach the official market data endpoints.',
    retry: 'Retry',
    outOf100: 'OUT OF 100',
    pts: 'pts',
    delta1w: '1W',
    delta1m: '1M',
    pulseTitle: 'Market Risk Pulse',
    howToRead: 'How to read this score',
    now: 'Now',
    sp500: 'S&P 500',
    today: 'today',
    from1yHigh: 'from 1Y high',
    chartTitle: 'Risk Index vs. S&P 500',
    chartSubPrefix: 'Higher score means more fear. Spikes above',
    chartSubSuffix: 'have often lined up with pullbacks.',
    riskIndexLabel: 'Risk Index',
    spxRightAxis: 'S&P 500 (right axis)',
    dipZoneLine: '50+ Dip / High-Fear Zone',
    granularityDaily: 'Daily',
    granularityWeekly: 'Weekly',
    zoneStatsTitle: 'Historical S&P 500 return after each score zone',
    sincePrefix: 'Since',
    dailyOfficial: 'daily official data',
    avg12m: 'avg 12M',
    upPct: 'up',
    keyDrivers: 'Key Drivers',
    feedsLive: 'official feeds live',
    showMore: 'Show more details & data sources',
    hideMore: 'Hide more details & data sources',
    moreSub: 'Other 4 indicators, Treasury yield curve, OFR stress breakdown, and official source links',
    supportingIndicators: 'Supporting Indicators',
    scoreLabel: 'Score',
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
    sourcesSub: 'Every score pulls directly from free official public archives.',
    daily: 'Daily',
    monthly: 'Monthly',
    methodTitle: 'How the score is calculated',
    methodBody:
      'Live headline score (0–100) blends 8 real indicators across Volatility (30%: VIX 15%, VIX/VIX3M 10%, SKEW 5%), Credit (15%: High Yield OAS), Macro (25%: 10Y–2Y spread 15%, 10Y real yield 10%), Valuation (15%: Shiller CAPE), and Systemic Stress (15%: OFR FSI). The historical chart uses the 6 continuous daily/monthly series available since 2010 for apples-to-apples comparisons.',
    disclaimer:
      'For research and reference only — not financial advice. Past patterns do not guarantee future returns.',
    footerRight: 'Official public market data',
    ranges: { '3M': '3M', '1Y': '1Y', '3Y': '3Y', '5Y': '5Y' }
  },
  zh: {
    appTitle: '美股风险指数',
    live: '实时',
    refresh: '刷新',
    loading: '正在加载实时市场数据...',
    unavailableTitle: '暂无法获取实时数据',
    unavailableFallback: '暂时无法连接官方数据源接口，请稍后重试。',
    retry: '重试',
    outOf100: '满分 100',
    pts: '分',
    delta1w: '近1周',
    delta1m: '近1月',
    pulseTitle: '市场风险脉搏',
    howToRead: '怎么看这个分数',
    now: '当前',
    sp500: '标普 500',
    today: '今日',
    from1yHigh: '距近1年高点',
    chartTitle: '风险指数 vs. 标普 500',
    chartSubPrefix: '分数越高代表市场越恐慌。升破',
    chartSubSuffix: '时，历史往往对应标普阶段性回调。',
    riskIndexLabel: '风险指数',
    spxRightAxis: '标普 500（右轴）',
    dipZoneLine: '50+ 恐慌 / 回调区',
    granularityDaily: '日频',
    granularityWeekly: '周频',
    zoneStatsTitle: '处于各分数区间后，标普 500 的历史平均回报',
    sincePrefix: '统计自',
    dailyOfficial: '官方日频数据',
    avg12m: '后12个月均值',
    upPct: '上涨',
    keyDrivers: '核心驱动指标',
    feedsLive: '官方数据源实时在线',
    showMore: '展开更多指标与数据来源',
    hideMore: '收起更多指标与数据来源',
    moreSub: '其余 4 项辅助指标、美债收益率曲线、OFR 压力拆解及官方来源链接',
    supportingIndicators: '辅助指标',
    scoreLabel: '子分',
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
    sourcesSub: '所有分数均直连免费官方公开历史档案，无模拟兜底数据。',
    daily: '日频',
    monthly: '月频',
    methodTitle: '评分计算方式',
    methodBody:
      '实时总分（0–100）综合了 8 项真实指标：波动率（30%：VIX 15%、VIX/VIX3M 10%、SKEW 5%）、信用风险（15%：高收益债利差）、宏观利率（25%：10Y–2Y 利差 15%、10年实际利率 10%）、估值（15%：席勒 CAPE）及系统性压力（15%：OFR FSI）。上方历史曲线使用 2010 年至今连续完整的 6 项日/月频序列合成，确保前后口径一致。',
    disclaimer: '仅供参考与研究，不构成投资建议。历史规律不代表未来表现。',
    footerRight: '官方公开市场数据',
    ranges: { '3M': '3月', '1Y': '1年', '3Y': '3年', '5Y': '5年' }
  }
} as const;
