<template>
  <div class="app-container">
    <!-- 决策建议 -->
    <el-alert :title="decision.text" :type="decision.type" :closable="false" show-icon class="decision-alert" />

    <!-- 参考工具 -->
    <div style="margin-bottom: 12px; font-size: 13px; color: #606266">
      <span style="color: #909399">参考：</span>
      <el-link type="primary" href="https://www.cls.cn/subject" target="_blank" style="margin-right: 16px">财联社·题材挖掘</el-link>
      <el-link type="primary" href="https://www.cls.cn/calendar" target="_blank">财联社·投资日历</el-link>
    </div>

    <!-- 周期层（风格 + 财报季）+ 环境 + 情绪 -->
    <el-row :gutter="12">
      <el-col :span="6">
        <el-card shadow="never" class="metric-card">
          <el-tooltip content="大盘=流通市值排名前300(≈沪深300)，小盘=排名1000名后(≈中证1000)；当天谁的平均涨跌幅高" placement="top">
            <div class="metric-label" style="cursor: help">大小盘风格</div>
          </el-tooltip>
          <div class="metric-value" :style="{ color: sizeColor }">{{ sizeStyle || '-' }}</div>
          <div class="metric-sub">{{ sizeGuide }}</div>
        </el-card>
      </el-col>
      <el-col :span="6">
        <el-card shadow="never" class="metric-card">
          <el-tooltip content="价值=低市盈率前30%，成长=高市盈率后30%（PE>0 参与）；当天谁的平均涨跌幅高" placement="top">
            <div class="metric-label" style="cursor: help">价值成长风格</div>
          </el-tooltip>
          <div class="metric-value" :style="{ color: valueColor }">{{ valueStyle || '-' }}</div>
          <div class="metric-sub">{{ valueGuide }}</div>
        </el-card>
      </el-col>
      <el-col :span="6">
        <el-card shadow="never" class="metric-card">
          <div class="metric-label">财报季（年度周期）</div>
          <div class="metric-value" style="color: #e6a23c">{{ earnings.label }}</div>
          <div class="metric-sub">{{ earnings.guide }}</div>
        </el-card>
      </el-col>
      <el-col :span="6">
        <el-card shadow="never" class="metric-card">
          <div class="metric-label">环境（市场宽度）</div>
          <div class="metric-value" :style="{ color: regimeColor }">{{ regimeLabel || '-' }}</div>
          <div class="metric-sub">{{ positionCap }} · 可开 {{ newOrderLimit }}</div>
          <div class="metric-sub" style="margin-top: 4px; color: #909399" :title="regime && regime.cycleStage">{{ (regime && regime.cycleStage) || '' }}</div>
        </el-card>
      </el-col>
    </el-row>

    <!-- 情绪 + 支持指标 -->
    <el-row :gutter="12" style="margin-top: 12px">
      <el-col :span="6">
        <el-card shadow="never" class="metric-card">
          <div class="metric-label">情绪（5日滚动）</div>
          <div class="metric-value" :style="{ color: stageColor }">{{ stageLabel || '-' }}</div>
          <div class="metric-sub">{{ stageGuide }}</div>
        </el-card>
      </el-col>
      <el-col :span="6">
        <el-card shadow="never" class="metric-card">
          <div class="metric-label">5日最高连板</div>
          <div class="metric-value">{{ maxBoard5d }}</div>
          <div class="metric-sub" v-if="sentiment && sentiment.reason">{{ sentiment.reason }}</div>
        </el-card>
      </el-col>
      <el-col :span="6">
        <el-card shadow="never" class="metric-card">
          <div class="metric-label">5日均赚钱效应</div>
          <div class="metric-value" :style="{ color: perf5dColor }">{{ perf5dText }}</div>
          <div class="metric-sub">近5日「昨日涨停今日表现」</div>
        </el-card>
      </el-col>
      <el-col :span="6">
        <el-card shadow="never" class="metric-card">
          <div class="metric-label">风格相对强弱</div>
          <div class="metric-value" style="font-size: 16px; padding-top: 12px">
            <div>小盘-大盘 {{ rsText(style && style.sizeRs) }}</div>
            <div>成长-价值 {{ rsText(style && style.valueRs) }}</div>
          </div>
        </el-card>
      </el-col>
    </el-row>

    <!-- 行业景气 -->
    <el-card shadow="never" style="margin-top: 12px">
      <template #header>
        <div class="card-head">
          <span>行业景气榜（近20日涨跌幅）</span>
          <span v-if="style && style.tradeDate" class="date-tag">数据日 {{ style.tradeDate }}</span>
        </div>
      </template>
      <el-alert
        v-if="industryIncomplete"
        title="行业数据不完整：请先运行每周股票同步流水线补全申万行业，再重跑任务2（盘后分析）"
        type="warning"
        :closable="false"
        show-icon
        style="margin-bottom: 8px"
      />
      <el-table v-loading="loading" :data="industries" border size="small" max-height="360">
        <el-table-column label="排名" width="60" align="center">
          <template #default="s">
            <el-tag v-if="s.row.rankNo <= 3" size="small" type="danger" effect="plain">{{ s.row.rankNo }}</el-tag>
            <span v-else>{{ s.row.rankNo }}</span>
          </template>
        </el-table-column>
        <el-table-column label="行业" min-width="120">
          <template #default="s">
            <el-link type="primary" @click="openIndustryTrend(s.row)">{{ s.row.industry }}</el-link>
          </template>
        </el-table-column>
        <el-table-column label="景气度(%)" width="130" align="center" sortable>
          <template #default="s">
            <span :style="{ color: strengthColor(s.row.strength) }">{{ strengthText(s.row.strength) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="成分股" prop="stockCount" width="80" align="center" />
        <el-table-column label="周期行业" width="80" align="center">
          <template #default="s">
            <el-tag v-if="s.row.isCyclical === 1" size="small" type="warning" effect="plain">周期</el-tag>
            <span v-else>-</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="90" align="center" fixed="right">
          <template #default="s">
            <el-button link type="primary" @click="goIndustry(s.row)">成分股</el-button>
          </template>
        </el-table-column>
      </el-table>
      <el-empty v-if="!loading && industries.length === 0" description="暂无行业景气数据" />
    </el-card>

    <!-- 主线榜单 -->
    <el-card shadow="never" style="margin-top: 12px">
      <template #header>
        <div class="card-head">
          <span>主线题材榜单</span>
          <span v-if="sentiment && sentiment.tradeDate" class="date-tag">数据日 {{ sentiment.tradeDate }}</span>
        </div>
      </template>
      <el-table v-loading="loading" :data="themes" border size="small">
        <el-table-column label="排名" width="60" align="center">
          <template #default="s">
            <el-tag v-if="s.row.rankNo <= 3" size="small" type="danger" effect="plain">{{ s.row.rankNo }}</el-tag>
            <span v-else>{{ s.row.rankNo }}</span>
          </template>
        </el-table-column>
        <el-table-column label="题材" prop="plateName" min-width="140" :show-overflow-tooltip="true" />
        <el-table-column label="持续天数" width="90" align="center" sortable>
          <template #default="s">
            <el-tag v-if="s.row.sustainDays >= 3" size="small" type="danger" effect="plain">{{ s.row.sustainDays }}天</el-tag>
            <span v-else>{{ s.row.sustainDays }}天</span>
          </template>
        </el-table-column>
        <el-table-column label="强度分" prop="strengthScore" width="90" align="center" sortable />
        <el-table-column label="当日涨停" prop="limitUpCount" width="90" align="center" sortable />
        <el-table-column label="近5日涨停" prop="totalLimitUpCount" width="90" align="center" sortable />
        <el-table-column label="最高连板" prop="maxBoard" width="90" align="center" sortable />
        <el-table-column label="首板" prop="firstBoardCount" width="70" align="center" />
        <el-table-column label="连板" prop="multiBoardCount" width="70" align="center" />
        <el-table-column label="龙头" min-width="160">
          <template #default="s">
            <span>{{ s.row.leaderName || '-' }}</span>
            <span class="code" v-if="s.row.leaderCode">{{ s.row.leaderCode }}</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="100" align="center" fixed="right">
          <template #default="s">
            <el-button link type="primary" @click="openStocks(s.row)">涨停股</el-button>
          </template>
        </el-table-column>
      </el-table>
      <el-empty v-if="!loading && themes.length === 0" description="暂无主线榜单，先跑情绪分析任务" />
    </el-card>

    <!-- 选股推荐（预期层） -->
    <el-card shadow="never" style="margin-top: 12px">
      <template #header>
        <div class="card-head">
          <span>选股推荐（主线内 · 预期层）</span>
          <span v-if="picks.length" class="date-tag">共 {{ picks.length }} 只</span>
        </div>
      </template>
      <el-table :data="picks" border size="small">
        <el-table-column label="排名" width="60" align="center">
          <template #default="s">
            <el-tag v-if="s.row.rankNo <= 3" size="small" type="danger" effect="plain">{{ s.row.rankNo }}</el-tag>
            <span v-else>{{ s.row.rankNo }}</span>
          </template>
        </el-table-column>
        <el-table-column label="代码" prop="stockCode" width="100" align="center" />
        <el-table-column label="名称" prop="stockName" width="120" :show-overflow-tooltip="true" />
        <el-table-column label="主线题材" prop="plateName" min-width="120" :show-overflow-tooltip="true" />
        <el-table-column label="信号" min-width="150">
          <template #default="s">
            <el-tag v-for="sig in (s.row.signalType || '').split(',')" :key="sig" size="small" type="warning" effect="plain" style="margin-right: 4px">{{ sig }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="综合分" prop="strengthScore" width="90" align="center" sortable />
        <el-table-column label="证伪价" prop="stopPrice" width="90" align="center" />
        <el-table-column label="依据" prop="reason" min-width="220" :show-overflow-tooltip="true" />
      </el-table>
      <el-empty v-if="picks.length === 0" description="暂无选股推荐，先跑「盘后选股」任务（环境/情绪不满足时会跳过）" />
    </el-card>

    <!-- 涨停个股抽屉 -->
    <el-drawer v-model="stockOpen" :title="(stockPlate || '') + ' 涨停个股'" size="60%" append-to-body>
      <el-table v-loading="stockLoading" :data="stockRows" border size="small">
        <el-table-column label="代码" prop="stockCode" width="100" align="center" />
        <el-table-column label="名称" prop="stockName" width="120" :show-overflow-tooltip="true" />
        <el-table-column label="涨停次数" width="90" align="center">
          <template #default="s"><el-tag size="small" type="danger" effect="plain">{{ s.row.upCount }}</el-tag></template>
        </el-table-column>
        <el-table-column label="最近涨停" width="150" align="center">
          <template #default="s">{{ (s.row.lastUpTime || '').substring(0, 16) || '-' }}</template>
        </el-table-column>
        <el-table-column label="涨跌幅" width="100" align="center">
          <template #default="s">
            <span :style="{ color: rateColor(s.row.changeRate) }">{{ rateText(s.row.changeRate) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="80" align="center" fixed="right">
          <template #default="s">
            <el-button link type="primary" @click="openTrend(s.row)">趋势</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-drawer>

    <StockKlineDialog ref="trendRef" />

    <!-- 行业趋势弹窗 -->
    <el-dialog v-model="trendOpen" :title="(trendIndustry || '') + ' 近30天趋势'" width="700px" append-to-body @opened="renderTrend">
      <div ref="trendChartRef" style="height: 380px"></div>
    </el-dialog>
  </div>
</template>

<script setup name="StockSentiment">
import { getLatestSentiment, getLatestRegime, getLatestStyle, listIndustries, listThemeLines, getIndustryTrend } from '@/api/stock/sentiment'
import * as echarts from 'echarts'
import { listHotStocks } from '@/api/stock/hot'
import { getLatestPick } from '@/api/stock/pick'
import StockKlineDialog from '@/components/StockKlineDialog/index.vue'

const { proxy } = getCurrentInstance()

const loading = ref(false)
const regime = ref(null)
const sentiment = ref(null)
const style = ref(null)
const industries = ref([])
const themes = ref([])

const stockOpen = ref(false)
const stockPlate = ref('')
const stockLoading = ref(false)
const stockRows = ref([])
const trendRef = ref(null)
const picks = ref([])
const trendOpen = ref(false)
const trendIndustry = ref('')
const trendChartRef = ref(null)
let trendChart = null

const REGIME_MAP = { OFFENSE: '进攻', NEUTRAL: '中性', DEFENSE: '防守', FREEZE: '冰点' }
const STAGE_MAP = { ICE: '冰点', REPAIR: '修复', CLIMAX: '高潮', RECEDE: '退潮' }

const sizeStyle = computed(() => (style.value && style.value.sizeStyle) || '')
const valueStyle = computed(() => (style.value && style.value.valueStyle) || '')
const regimeLabel = computed(() => (regime.value && REGIME_MAP[regime.value.regime]) || '')
const stageLabel = computed(() => (sentiment.value && STAGE_MAP[sentiment.value.stage]) || '')

const sizeGuide = computed(() => {
  if (!style.value || !style.value.sizeStyle) return '任务2 未跑出风格（盘后分析）'
  return style.value.sizeStyle === '小盘' ? '当天小盘跑赢' : '当天大盘跑赢'
})
const valueGuide = computed(() => {
  if (!style.value || !style.value.valueStyle) return ''
  return style.value.valueStyle === '成长' ? '当天成长跑赢' : '当天价值跑赢'
})
const stageGuide = computed(() => {
  const m = { ICE: '情绪冰点，空仓等待', REPAIR: '情绪修复，可小仓试错', CLIMAX: '主线主升期，敢做核心', RECEDE: '情绪退潮，空仓不抄底' }
  return m[sentiment.value && sentiment.value.stage] || ''
})

const earnings = computed(() => {
  const m = new Date().getMonth() + 1
  if (m === 1) return { label: '年报预告期', guide: '规避预减/预亏雷' }
  if (m === 2 || m === 3) return { label: '年报披露期', guide: '关注业绩超预期' }
  if (m === 4) return { label: '一季报+年报期', guide: '业绩验证' }
  if (m === 7) return { label: '中报预告期', guide: '关注中报预告' }
  if (m === 8) return { label: '中报披露期', guide: '关注业绩，8月雷高发' }
  if (m === 10) return { label: '三季报披露期', guide: '关注三季报业绩' }
  return { label: '财报空窗期', guide: '业绩驱动弱，偏主题/情绪' }
})

const industryIncomplete = computed(() => {
  // 行业成分股普遍很少 → 说明行业字段没补全
  const avg = industries.value.length > 0
    ? industries.value.reduce((s, i) => s + (i.stockCount || 0), 0) / industries.value.length
    : 0
  return industries.value.length > 0 && avg < 20
})

const sizeColor = computed(() => ((style.value && style.value.sizeStyle) === '小盘' ? '#f56c6c' : '#409eff'))
const valueColor = computed(() => ((style.value && style.value.valueStyle) === '成长' ? '#f56c6c' : '#409eff'))
const regimeColor = computed(() => {
  const m = { OFFENSE: '#f56c6c', NEUTRAL: '#e6a23c', DEFENSE: '#409eff', FREEZE: '#67c23a' }
  return m[regime.value && regime.value.regime] || '#303133'
})
const stageColor = computed(() => {
  const m = { ICE: '#67c23a', REPAIR: '#e6a23c', CLIMAX: '#f56c6c', RECEDE: '#409eff' }
  return m[sentiment.value && sentiment.value.stage] || '#303133'
})

const positionCap = computed(() => {
  const p = regime.value && regime.value.positionCap
  return p != null ? p + '%' : '-'
})
const newOrderLimit = computed(() => {
  const n = regime.value && regime.value.newOrderLimit
  return n != null ? n + ' 笔' : '-'
})
const maxBoard5d = computed(() => (sentiment.value && sentiment.value.maxBoard5d != null ? sentiment.value.maxBoard5d : '-'))
const perf5dText = computed(() => {
  const p = sentiment.value && sentiment.value.prevPerf5d
  if (p == null) return '-'
  return (Number(p) > 0 ? '+' : '') + Number(p).toFixed(2) + '%'
})
const perf5dColor = computed(() => {
  const p = sentiment.value && sentiment.value.prevPerf5d
  if (p == null) return ''
  return Number(p) >= 0 ? '#f56c6c' : '#67c23a'
})

function rsText(v) {
  if (v == null) return '-'
  return (Number(v) > 0 ? '+' : '') + Number(v).toFixed(2) + '%'
}
function strengthText(v) {
  if (v == null) return '-'
  return (Number(v) > 0 ? '+' : '') + Number(v).toFixed(2) + '%'
}
function strengthColor(v) {
  if (v == null) return ''
  return Number(v) >= 0 ? '#f56c6c' : '#67c23a'
}

const decision = computed(() => {
  const r = regime.value && regime.value.regime
  const s = sentiment.value && sentiment.value.stage
  if (!r || !s) {
    return { text: '数据不足：先运行任务1（数据同步）、任务2（盘后分析）、任务4（情绪分析）', type: 'info' }
  }
  if (r === 'FREEZE' || s === 'RECEDE') {
    return { text: '空仓/清仓：冰点环境或退潮情绪，不做任何新单，不抄底', type: 'error' }
  }
  if (r === 'DEFENSE' || s === 'ICE') {
    return { text: '不开新仓：防守环境或冰点情绪，只处理持仓', type: 'warning' }
  }
  if (r === 'OFFENSE' && s === 'CLIMAX') {
    return { text: '满额开新仓：进攻 + 高潮，集中主线核心题材', type: 'success' }
  }
  return { text: '可开新仓：按主线榜单选股，控制仓位（上限 ' + positionCap.value + '）', type: 'success' }
})

function loadAll() {
  loading.value = true
  Promise.allSettled([getLatestRegime(), getLatestSentiment(), getLatestStyle(), listIndustries(), listThemeLines(), getLatestPick()]).then(([r, s, st, ind, t, p]) => {
    regime.value = r.status === 'fulfilled' ? (r.value.data || null) : null
    sentiment.value = s.status === 'fulfilled' ? (s.value.data || null) : null
    style.value = st.status === 'fulfilled' ? (st.value.data || null) : null
    industries.value = ind.status === 'fulfilled' ? (ind.value.data || []) : []
    themes.value = t.status === 'fulfilled' ? (t.value.data || []) : []
    picks.value = p.status === 'fulfilled' ? (p.value.data || []) : []
  }).finally(() => {
    loading.value = false
  })
}

function openStocks(row) {
  stockPlate.value = row.plateName
  stockOpen.value = true
  stockLoading.value = true
  listHotStocks({ plateName: row.plateName, days: 7, pageNum: 1, pageSize: 50 }).then(res => {
    stockRows.value = res.rows || []
  }).finally(() => {
    stockLoading.value = false
  })
}

function openTrend(row) {
  trendRef.value.open(row)
}

function goIndustry(row) {
  proxy.$router.push({ path: '/stock/base', query: { industry: row.industry } })
}

function openIndustryTrend(row) {
  trendIndustry.value = row.industry
  trendOpen.value = true
}

function renderTrend() {
  if (!trendChartRef.value) return
  getIndustryTrend(trendIndustry.value, 30).then(res => {
    const data = res.data || []
    const dates = data.map(d => d.date)
    const cum = data.map(d => Number(d.cumulative))
    const avg = data.map(d => Number(d.avgChange))
    if (!trendChart) trendChart = echarts.init(trendChartRef.value)
    trendChart.setOption({
      tooltip: { trigger: 'axis' },
      grid: { left: 50, right: 20, top: 40, bottom: 30 },
      legend: { data: ['累计涨幅', '当日涨跌幅'] },
      xAxis: { type: 'category', data: dates },
      yAxis: { type: 'value', axisLabel: { formatter: '{value}%' } },
      series: [
        { name: '累计涨幅', type: 'line', data: cum, smooth: true, areaStyle: { opacity: 0.15 } },
        { name: '当日涨跌幅', type: 'bar', data: avg }
      ]
    })
  })
}

function rateColor(rate) {
  const v = Number(rate)
  if (rate === null || rate === undefined || !Number.isFinite(v) || v === 0) return ''
  return v > 0 ? '#e4393c' : '#1ca01c'
}
function rateText(rate) {
  const v = Number(rate)
  if (rate === null || rate === undefined || !Number.isFinite(v)) return '-'
  return (v > 0 ? '+' : '') + v.toFixed(2) + '%'
}

loadAll()
</script>

<style scoped>
.decision-alert {
  margin-bottom: 12px;
}
.metric-card {
  text-align: center;
}
.metric-label {
  color: #909399;
  font-size: 13px;
}
.metric-value {
  font-size: 24px;
  font-weight: 600;
  margin: 6px 0;
}
.metric-sub {
  color: #606266;
  font-size: 12px;
}
.card-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.date-tag {
  color: #909399;
  font-size: 12px;
}
.code {
  color: #909399;
  font-size: 12px;
  margin-left: 6px;
}
</style>
