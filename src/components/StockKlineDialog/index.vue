<template>
  <el-dialog
    v-model="visible"
    :title="title"
    width="980px"
    append-to-body
    destroy-on-close
    @opened="handleOpened"
    @closed="handleClosed"
  >
    <div class="kline-head" v-if="stock">
      <span class="code">{{ stock.stockCode }}</span>
      <span class="name">{{ stock.stockName }}</span>
      <span class="price" v-if="stock.currentPrice != null">{{ stock.currentPrice }}</span>
      <span
        class="change"
        v-if="stock.changeRate != null"
        :style="{ color: stock.changeRate > 0 ? '#e4393c' : stock.changeRate < 0 ? '#1ca01c' : '' }"
      >
        {{ stock.changeRate > 0 ? '+' : '' }}{{ stock.changeRate }}%
      </span>
      <span class="hint">{{ signalDate ? '信号日前30天 ~ 后60天' : '近 3 个月日K' }}</span>
    </div>

    <div v-loading="loading" class="kline-body">
      <div v-show="!loading && bars.length > 0" ref="chartRef" class="kline-chart"></div>
      <el-empty
        v-if="!loading && bars.length === 0"
        :description="emptyText"
        :image-size="60"
      />
    </div>

    <template #footer>
      <el-button @click="visible = false">关 闭</el-button>
    </template>
  </el-dialog>
</template>

<script setup>
import * as echarts from 'echarts'
import { queryKline, queryBreadth } from '@/api/stock/kline'

const visible = ref(false)
const loading = ref(false)
const stock = ref(null)
const bars = ref([])
const breadthMap = ref({})
const emptyText = ref('暂无K线数据')
const signalDate = ref('')
const chartRef = ref(null)
let chart = null
let resizeObserver = null
let requestId = 0

const title = computed(() => {
  if (!stock.value) return '日K走势'
  return `${stock.value.stockCode} ${stock.value.stockName} · 日K走势`
})

function open(row, sigDate) {
  stock.value = { ...row }
  signalDate.value = sigDate || ''
  visible.value = true
  bars.value = []
  breadthMap.value = {}
  emptyText.value = '暂无K线数据'
  nextTick(() => load())
}

function load() {
  if (!stock.value) return
  let start, end
  if (signalDate.value) {
    const d = new Date(signalDate.value + 'T00:00:00')
    end = new Date(d.getTime())
    end.setDate(end.getDate() + 60)
    start = new Date(d.getTime())
    start.setDate(start.getDate() - 30)
  } else {
    end = new Date()
    start = new Date()
    start.setMonth(start.getMonth() - 3)
  }
  const reqId = ++requestId
  const params = {
    stockCode: stock.value.stockCode,
    klineType: 'D',
    startDate: fmt(start),
    endDate: fmt(end)
  }
  loading.value = true
  // 宽度接口失败不影响K线展示
  const breadthReq = queryBreadth({
    startDate: params.startDate,
    endDate: params.endDate
  }).catch(() => ({ data: [] }))
  Promise.all([queryKline(params), breadthReq]).then(([res, breadthRes]) => {
    if (reqId !== requestId) return
    const breadth = {}
    ;(breadthRes.data || []).forEach(item => {
      if (item.tradeDate) {
        breadth[String(item.tradeDate).substring(0, 10)] = item
      }
    })
    breadthMap.value = breadth
    const list = (res.data || [])
      .filter(k => k.tradeTime && k.closePrice != null)
      .sort((a, b) => String(a.tradeTime).localeCompare(String(b.tradeTime)))
    bars.value = list
    if (list.length === 0) {
      emptyText.value = stock.value.market === 'BJ'
        ? '腾讯暂不提供北交所K线'
        : '暂无K线数据'
      disposeChart()
      return
    }
    nextTick(() => renderChart())
  }).catch(() => {
    if (reqId === requestId) {
      bars.value = []
      breadthMap.value = {}
      emptyText.value = 'K线加载失败'
      disposeChart()
    }
  }).finally(() => {
    if (reqId === requestId) loading.value = false
  })
}

function renderChart() {
  if (!chartRef.value || bars.value.length === 0) return
  if (!chart) {
    chart = echarts.init(chartRef.value)
    window.addEventListener('resize', handleResize)
    // el-dialog 打开动画期间容器宽度可能还没稳定，用 ResizeObserver 兜底
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        if (chart) chart.resize()
      })
      resizeObserver.observe(chartRef.value)
    }
  }

  const data = bars.value
  const dates = data.map(k => String(k.tradeTime).substring(0, 10))
  const values = data.map(k => [num(k.openPrice), num(k.closePrice), num(k.lowPrice), num(k.highPrice)])
  const closes = data.map(k => num(k.closePrice))
  const opens = data.map(k => num(k.openPrice))
  const volumes = data.map(k => num(k.volume))
  const ma5 = movingAverage(closes, 5)
  const ma10 = movingAverage(closes, 10)
  const ma20 = movingAverage(closes, 20)
  const breadth = breadthMap.value

  chart.setOption({
    animation: false,
    legend: {
      top: 0,
      left: 60,
      itemWidth: 12,
      itemHeight: 8,
      textStyle: { fontSize: 11 },
      data: ['MA5', 'MA10', 'MA20']
    },
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'cross' },
      formatter(params) {
        const idx = params && params[0] ? params[0].dataIndex : 0
        const k = data[idx]
        if (!k) return ''
        const prev = idx > 0 ? num(data[idx - 1].closePrice) : num(k.openPrice)
        const changeValue = prev > 0 ? (num(k.closePrice) - prev) / prev * 100 : null
        const change = changeValue == null ? '-' : changeValue.toFixed(2)
        const changeColor = changeValue > 0 ? '#e4393c' : changeValue < 0 ? '#1ca01c' : '#606266'
        const b = breadth[dates[idx]]
        const breadthLine = formatBreadth(b)
        return [
          `<b>${dates[idx]}</b>`,
          `开 ${fmtNum(k.openPrice)}　收 ${fmtNum(k.closePrice)}`,
          `高 ${fmtNum(k.highPrice)}　低 ${fmtNum(k.lowPrice)}`,
          `<span style="color:${changeColor}">涨跌幅 ${change}%</span>`,
          `成交量 ${fmtVolume(k.volume)}　成交额 ${fmtAmount(k.amount)}`,
          breadthLine
        ].join('<br/>')
      }
    },
    grid: [
      { left: 58, right: 28, top: 30, height: '58%' },
      { left: 58, right: 28, top: '75%', height: '16%' }
    ],
    xAxis: [
      {
        type: 'category',
        data: dates,
        boundaryGap: true,
        axisLine: { lineStyle: { color: '#ccc' } },
        axisLabel: { show: false }
      },
      {
        type: 'category',
        gridIndex: 1,
        data: dates,
        boundaryGap: true,
        axisLabel: { fontSize: 10, color: '#666' },
        axisLine: { lineStyle: { color: '#ccc' } }
      }
    ],
    yAxis: [
      {
        scale: true,
        splitLine: { lineStyle: { color: '#f0f0f0' } },
        axisLabel: { fontSize: 10 }
      },
      {
        gridIndex: 1,
        scale: true,
        splitLine: { show: false },
        axisLabel: { show: false }
      }
    ],
    dataZoom: [
      { type: 'inside', xAxisIndex: [0, 1], start: 0, end: 100 }
    ],
    series: [
      {
        name: '日K',
        type: 'candlestick',
        data: values,
        barMaxWidth: 18,
        markLine: signalDate.value ? {
          symbol: 'none',
          silent: true,
          label: { show: true, formatter: '信号日', position: 'insideEndTop', fontSize: 10, color: '#f0a020' },
          lineStyle: { color: '#f0a020', type: 'dashed', width: 1 },
          data: [{ xAxis: signalDate.value }]
        } : undefined,
        itemStyle: {
          color: '#ef232a',
          color0: '#14b143',
          borderColor: '#ef232a',
          borderColor0: '#14b143'
        }
      },
      {
        name: 'MA5',
        type: 'line',
        data: ma5,
        showSymbol: false,
        smooth: true,
        lineStyle: { width: 1, color: '#f0a020' }
      },
      {
        name: 'MA10',
        type: 'line',
        data: ma10,
        showSymbol: false,
        smooth: true,
        lineStyle: { width: 1, color: '#409eff' }
      },
      {
        name: 'MA20',
        type: 'line',
        data: ma20,
        showSymbol: false,
        smooth: true,
        lineStyle: { width: 1, color: '#9b59b6' }
      },
      {
        name: '成交量',
        type: 'bar',
        xAxisIndex: 1,
        yAxisIndex: 1,
        barMaxWidth: 18,
        data: volumes.map((v, i) => ({
          value: v,
          itemStyle: { color: closes[i] >= opens[i] ? '#ef232a' : '#14b143' }
        }))
      }
    ]
  })
}

function movingAverage(list, n) {
  return list.map((_, i) => {
    if (i < n - 1) return null
    let sum = 0
    for (let j = i - n + 1; j <= i; j++) sum += list[j]
    return Number((sum / n).toFixed(2))
  })
}

function num(v) {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}

function fmtNum(v) {
  const n = Number(v)
  return Number.isFinite(n) ? n.toFixed(2) : '-'
}

function fmtVolume(v) {
  const n = Number(v)
  if (!Number.isFinite(n)) return '-'
  return n >= 100000000 ? (n / 100000000).toFixed(2) + '亿股' : (n / 10000).toFixed(1) + '万股'
}

function fmtAmount(v) {
  const n = Number(v)
  if (!Number.isFinite(n)) return '-'
  return n >= 100000000 ? (n / 100000000).toFixed(2) + '亿' : (n / 10000).toFixed(1) + '万'
}

/** 当天的市场涨跌家数与比值 */
function formatBreadth(b) {
  if (!b || b.upCount == null || b.downCount == null) {
    return '市场 涨跌数据暂无'
  }
  const ratio = b.upDownRatio != null ? Number(b.upDownRatio).toFixed(2) : '-'
  const upRatio = b.upRatio != null ? (Number(b.upRatio) * 100).toFixed(1) + '%' : '-'
  const color = b.upCount >= b.downCount ? '#e4393c' : '#1ca01c'
  return `<span style="color:${color}">市场 涨 ${b.upCount} / 跌 ${b.downCount}，涨跌比 ${ratio}（上涨占比 ${upRatio}）</span>`
}

function fmt(d) {
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

function handleResize() {
  if (chart) chart.resize()
}

function disposeChart() {
  window.removeEventListener('resize', handleResize)
  if (resizeObserver) {
    resizeObserver.disconnect()
    resizeObserver = null
  }
  if (chart) {
    chart.dispose()
    chart = null
  }
}

function handleOpened() {
  // 打开动画结束后再校正一次尺寸，避免图表按半宽初始化
  nextTick(() => {
    if (bars.value.length > 0) {
      if (!chart) {
        renderChart()
      } else {
        chart.resize()
      }
    }
  })
}

function handleClosed() {
  disposeChart()
  bars.value = []
  breadthMap.value = {}
}

onBeforeUnmount(() => {
  disposeChart()
})

defineExpose({ open })
</script>

<style scoped>
.kline-head {
  display: flex;
  align-items: baseline;
  gap: 10px;
  margin-bottom: 8px;
}
.kline-head .code {
  font-weight: 600;
  color: #303133;
}
.kline-head .name {
  color: #303133;
}
.kline-head .price {
  font-size: 18px;
  font-weight: 600;
}
.kline-head .change {
  font-size: 14px;
}
.kline-head .hint {
  margin-left: auto;
  color: #909399;
  font-size: 12px;
}
.kline-body {
  min-height: 460px;
}
.kline-chart {
  width: 100%;
  height: 460px;
}
</style>
