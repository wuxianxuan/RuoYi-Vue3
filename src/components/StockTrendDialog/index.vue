<template>
  <el-dialog
    v-model="visible"
    :title="title"
    width="1000px"
    top="5vh"
    append-to-body
    destroy-on-close
    @opened="handleOpened"
    @closed="handleClosed"
  >
    <div class="trend-head" v-if="stock">
      <span class="code">{{ stock.stockCode }}</span>
      <span class="name">{{ stock.stockName }}</span>
      <span class="hint">日K近 3 个月 · 分时近 5 个交易日（5 分钟）</span>
    </div>

    <div class="trend-block">
      <div class="trend-title">日 K</div>
      <div v-loading="dayLoading" class="trend-chart">
        <div v-show="!dayLoading && dayBars.length" ref="dayRef" class="chart-inner"></div>
        <el-empty v-if="!dayLoading && !dayBars.length" description="暂无日K数据" :image-size="50" />
      </div>
    </div>

    <div class="trend-block">
      <div class="trend-title">分时 K（5 分钟）</div>
      <div v-loading="minLoading" class="trend-chart">
        <div v-show="!minLoading && minBars.length" ref="minRef" class="chart-inner"></div>
        <el-empty v-if="!minLoading && !minBars.length" description="暂无分时数据" :image-size="50" />
      </div>
    </div>

    <template #footer>
      <el-button @click="visible = false">关 闭</el-button>
    </template>
  </el-dialog>
</template>

<script setup>
import * as echarts from 'echarts'
import { queryKline } from '@/api/stock/kline'

const visible = ref(false)
const stock = ref(null)
const dayLoading = ref(false)
const minLoading = ref(false)
const dayBars = ref([])
const minBars = ref([])
const dayRef = ref(null)
const minRef = ref(null)
let dayChart = null
let minChart = null
let observer = null

const title = computed(() => {
  if (!stock.value) return '趋势'
  return `${stock.value.stockCode} ${stock.value.stockName} · 趋势`
})

function open(row) {
  stock.value = { ...row }
  visible.value = true
  dayBars.value = []
  minBars.value = []
}

function handleOpened() {
  nextTick(() => {
    loadDay()
    loadMin()
  })
}

function handleClosed() {
  disposeAll()
}

function fmt(date) {
  const d = new Date(date)
  const p = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

function loadDay() {
  if (!stock.value) return
  const end = new Date()
  const start = new Date()
  start.setMonth(start.getMonth() - 3)
  dayLoading.value = true
  queryKline({
    stockCode: stock.value.stockCode,
    klineType: 'D',
    startDate: fmt(start),
    endDate: fmt(end)
  }).then(res => {
    dayBars.value = (res.data || [])
      .filter(k => k.tradeTime && k.closePrice != null)
      .sort((a, b) => String(a.tradeTime).localeCompare(String(b.tradeTime)))
    nextTick(() => renderDay())
  }).catch(() => {
    dayBars.value = []
  }).finally(() => {
    dayLoading.value = false
  })
}

function loadMin() {
  if (!stock.value) return
  const end = new Date()
  const start = new Date()
  start.setDate(start.getDate() - 10)
  minLoading.value = true
  queryKline({
    stockCode: stock.value.stockCode,
    klineType: 'm5',
    startDate: fmt(start),
    endDate: fmt(end)
  }).then(res => {
    const all = (res.data || [])
      .filter(k => k.tradeTime && k.closePrice != null)
      .sort((a, b) => String(a.tradeTime).localeCompare(String(b.tradeTime)))
    // 只保留最近 5 个交易日
    const days = [...new Set(all.map(k => String(k.tradeTime).substring(0, 10)))].slice(-5)
    minBars.value = all.filter(k => days.includes(String(k.tradeTime).substring(0, 10)))
    nextTick(() => renderMin())
  }).catch(() => {
    minBars.value = []
  }).finally(() => {
    minLoading.value = false
  })
}

function renderDay() {
  if (!dayRef.value || !dayBars.value.length) return
  if (!dayChart) {
    dayChart = echarts.init(dayRef.value)
    observe(dayRef.value)
  }
  const data = dayBars.value
  const dates = data.map(k => String(k.tradeTime).substring(0, 10))
  const values = data.map(k => [num(k.openPrice), num(k.closePrice), num(k.lowPrice), num(k.highPrice)])
  const closes = data.map(k => num(k.closePrice))
  const volumes = data.map(k => num(k.volume))

  dayChart.setOption({
    animation: false,
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'cross' },
      formatter(params) {
        const i = params && params[0] ? params[0].dataIndex : 0
        const k = data[i]
        if (!k) return ''
        return [
          `<b>${dates[i]}</b>`,
          `开 ${fmtNum(k.openPrice)}　收 ${fmtNum(k.closePrice)}`,
          `高 ${fmtNum(k.highPrice)}　低 ${fmtNum(k.lowPrice)}`,
          `量 ${fmtVolume(k.volume)}`
        ].join('<br/>')
      }
    },
    grid: [
      { left: 55, right: 20, top: 20, height: '62%' },
      { left: 55, right: 20, top: '78%', height: '14%' }
    ],
    xAxis: [
      { type: 'category', data: dates, axisLabel: { show: false }, axisLine: { lineStyle: { color: '#ccc' } } },
      { type: 'category', gridIndex: 1, data: dates, axisLabel: { fontSize: 10, color: '#666' }, axisLine: { lineStyle: { color: '#ccc' } } }
    ],
    yAxis: [
      { scale: true, splitLine: { lineStyle: { color: '#f2f2f2' } }, axisLabel: { fontSize: 10 } },
      { gridIndex: 1, scale: true, splitLine: { show: false }, axisLabel: { show: false } }
    ],
    series: [
      {
        type: 'candlestick',
        data: values,
        barMaxWidth: 12,
        itemStyle: { color: '#ef232a', color0: '#14b143', borderColor: '#ef232a', borderColor0: '#14b143' }
      },
      { type: 'line', data: ma(closes, 5), showSymbol: false, smooth: true, lineStyle: { width: 1, color: '#f0a020' } },
      { type: 'line', data: ma(closes, 10), showSymbol: false, smooth: true, lineStyle: { width: 1, color: '#409eff' } },
      { type: 'line', data: ma(closes, 20), showSymbol: false, smooth: true, lineStyle: { width: 1, color: '#9b59b6' } },
      {
        type: 'bar',
        xAxisIndex: 1,
        yAxisIndex: 1,
        barMaxWidth: 12,
        data: volumes.map((v, i) => ({
          value: v,
          itemStyle: { color: closes[i] >= num(data[i].openPrice) ? '#ef232a' : '#14b143' }
        }))
      }
    ]
  })
}

function renderMin() {
  if (!minRef.value || !minBars.value.length) return
  if (!minChart) {
    minChart = echarts.init(minRef.value)
    observe(minRef.value)
  }
  const data = minBars.value
  const times = data.map(k => String(k.tradeTime))
  const labels = times.map(t => t.substring(11, 16))
  const dates = times.map(t => t.substring(0, 10))
  const values = data.map(k => [num(k.openPrice), num(k.closePrice), num(k.lowPrice), num(k.highPrice)])
  const closes = data.map(k => num(k.closePrice))
  const volumes = data.map(k => num(k.volume))

  minChart.setOption({
    animation: false,
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'cross' },
      formatter(params) {
        const i = params && params[0] ? params[0].dataIndex : 0
        const k = data[i]
        if (!k) return ''
        return [
          `<b>${times[i]}</b>`,
          `开 ${fmtNum(k.openPrice)}　收 ${fmtNum(k.closePrice)}`,
          `高 ${fmtNum(k.highPrice)}　低 ${fmtNum(k.lowPrice)}`,
          `量 ${fmtVolume(k.volume)}`
        ].join('<br/>')
      }
    },
    grid: [
      { left: 55, right: 20, top: 20, height: '62%' },
      { left: 55, right: 20, top: '78%', height: '14%' }
    ],
    xAxis: [
      {
        type: 'category',
        data: labels,
        axisTick: { show: false },
        axisLine: { lineStyle: { color: '#ccc' } },
        axisLabel: {
          fontSize: 10,
          color: '#666',
          formatter(value, index) {
            // 每个交易日的第一根柱子标日期，其余标时间
            if (index === 0 || dates[index] !== dates[index - 1]) return dates[index].substring(5)
            return value
          }
        }
      },
      {
        type: 'category',
        gridIndex: 1,
        data: labels,
        axisLabel: { show: false },
        axisLine: { lineStyle: { color: '#ccc' } }
      }
    ],
    yAxis: [
      { scale: true, splitLine: { lineStyle: { color: '#f2f2f2' } }, axisLabel: { fontSize: 10 } },
      { gridIndex: 1, scale: true, splitLine: { show: false }, axisLabel: { show: false } }
    ],
    series: [
      {
        type: 'candlestick',
        data: values,
        barMaxWidth: 6,
        itemStyle: { color: '#ef232a', color0: '#14b143', borderColor: '#ef232a', borderColor0: '#14b143' }
      },
      {
        type: 'bar',
        xAxisIndex: 1,
        yAxisIndex: 1,
        barMaxWidth: 6,
        data: volumes.map((v, i) => ({
          value: v,
          itemStyle: { color: closes[i] >= num(data[i].openPrice) ? '#ef232a' : '#14b143' }
        }))
      }
    ]
  })
}

function observe(el) {
  if (typeof ResizeObserver === 'undefined') return
  observer = new ResizeObserver(() => {
    if (dayChart) dayChart.resize()
    if (minChart) minChart.resize()
  })
  observer.observe(el)
}

function disposeAll() {
  if (observer) {
    observer.disconnect()
    observer = null
  }
  if (dayChart) {
    dayChart.dispose()
    dayChart = null
  }
  if (minChart) {
    minChart.dispose()
    minChart = null
  }
}

function ma(list, n) {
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

defineExpose({ open })
</script>

<style scoped>
.trend-head {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 6px;
}
.trend-head .code {
  font-weight: 600;
}
.trend-head .name {
  font-size: 15px;
}
.trend-head .hint {
  color: #909399;
  font-size: 12px;
  margin-left: auto;
}
.trend-block {
  margin-top: 8px;
}
.trend-title {
  font-size: 13px;
  color: #606266;
  margin-bottom: 2px;
}
.trend-chart {
  height: 280px;
  position: relative;
}
.chart-inner {
  width: 100%;
  height: 100%;
}
</style>
