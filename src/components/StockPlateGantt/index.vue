<template>
  <el-card shadow="never" class="gantt-card">
    <div class="gantt-head">
      <div class="gantt-legend">
        <span class="lg"><i class="dot red"></i>当前热门</span>
        <span class="lg"><i class="dot orange"></i>近期活跃</span>
        <span class="lg"><i class="dot gray"></i>已结束</span>
      </div>
      <div class="gantt-meta">
        <span v-if="refDate" class="ref">参照日 {{ refDate }}</span>
        <span class="hint">当日涨停 ≥ 2 家记为“热”；鼠标在图内滚动可上下翻看</span>
      </div>
    </div>

    <div v-loading="loading" class="gantt-body">
      <div ref="chartRef" class="gantt-chart" :style="{ height: chartHeight + 'px' }"></div>
      <el-empty
        v-if="!loading && !hasData"
        class="gantt-empty"
        description="暂无板块热点数据"
        :image-size="60"
      />
    </div>
  </el-card>
</template>

<script setup>
import * as echarts from 'echarts'
import { getHotCalendar } from '@/api/stock/hot'

const props = defineProps({
  days: { type: Number, default: 30 }
})

const MIN_HOT = 2
const COLOR = { hot: '#f56c6c', recent: '#f0a020', ended: '#c8c9cc' }

const loading = ref(false)
const hasData = ref(false)
const chartRef = ref(null)
const chartHeight = ref(420)
const refDate = ref('')
let chart = null
let resizeObserver = null
let resizeHandler = null

function fmtDate(v) {
  return String(v).substring(0, 10)
}

/** 把「板块-日-家数」聚合成甘特数据 */
function buildOption(rows) {
  const dateSet = new Set(rows.map(r => fmtDate(r.tradeDate)))
  const dates = [...dateSet].sort()
  const dateIndex = new Map(dates.map((d, i) => [d, i]))

  const plateMap = new Map()
  rows.forEach(r => {
    const idx = dateIndex.get(fmtDate(r.tradeDate))
    if (idx === undefined) return
    let p = plateMap.get(r.plateName)
    if (!p) {
      p = { name: r.plateName, total: 0, days: new Map() }
      plateMap.set(r.plateName, p)
    }
    p.total += r.cnt
    p.days.set(idx, (p.days.get(idx) || 0) + r.cnt)
  })

  const plates = []
  plateMap.forEach(p => {
    const hot = [...p.days.entries()]
      .filter(([, c]) => c >= MIN_HOT)
      .map(([i]) => i)
      .sort((a, b) => a - b)
    if (!hot.length) return
    const runs = []
    let start = hot[0]
    let prev = hot[0]
    for (let k = 1; k < hot.length; k++) {
      const i = hot[k]
      if (i === prev + 1) {
        prev = i
      } else {
        runs.push([start, prev])
        start = i
        prev = i
      }
    }
    runs.push([start, prev])
    plates.push({ name: p.name, days: p.days, total: p.total, runs, last: hot[hot.length - 1] })
  })

  plates.sort((a, b) => b.last - a.last || b.total - a.total)

  // 参照日 = 有数据的最近一天
  const refIdx = dates.length - 1
  refDate.value = refIdx >= 0 ? dates[refIdx] : ''

  const names = plates.map(p => p.name)
  const data = []
  plates.forEach((p, yi) => {
    p.runs.forEach(([s, e]) => {
      let maxCnt = 0
      for (let i = s; i <= e; i++) maxCnt = Math.max(maxCnt, p.days.get(i) || 0)
      let color = COLOR.ended
      if (e === refIdx) color = COLOR.hot
      else if (refIdx - e <= 3) color = COLOR.recent
      data.push({
        value: [yi, s, e, maxCnt],
        color,
        opacity: 0.45 + 0.55 * Math.min(1, maxCnt / 8)
      })
    })
  })

  // 高度封顶到视口，超出部分纵向滚动，保证顶部时间轴不动
  const maxHeight = Math.max(360, (window.innerHeight || 900) - 260)
  chartHeight.value = Math.min(Math.max(360, names.length * 28 + 96), maxHeight)
  const visibleRows = Math.max(4, Math.floor((chartHeight.value - 110) / 28))
  const zoomEnd = Math.min(100, (visibleRows / Math.max(names.length, 1)) * 100)
  hasData.value = data.length > 0
  if (!data.length) return null

  return {
    animation: false,
    dataZoom: [
      {
        type: 'inside',
        yAxisIndex: 0,
        zoomOnMouseWheel: false,
        moveOnMouseWheel: true,
        moveOnMouseMove: false,
        start: 0,
        end: zoomEnd
      },
      {
        type: 'slider',
        yAxisIndex: 0,
        right: 4,
        width: 10,
        showDetail: false,
        brushSelect: false,
        borderColor: 'transparent',
        fillerColor: 'rgba(64,158,255,0.15)',
        handleSize: 0,
        start: 0,
        end: zoomEnd
      }
    ],
    tooltip: {
      backgroundColor: 'rgba(255,255,255,0.96)',
      borderColor: '#e4e7ed',
      textStyle: { color: '#303133', fontSize: 12 },
      extraCssText: 'box-shadow:0 2px 12px rgba(0,0,0,.08);border-radius:6px;',
      trigger: 'item',
      formatter(p) {
        const item = data[p.dataIndex]
        if (!item) return ''
        const [yi, s, e, maxCnt] = item.value
        const range = s === e ? dates[s] : dates[s] + ' ~ ' + dates[e]
        const state = item.color === COLOR.hot ? '当前热门'
          : item.color === COLOR.recent ? '近期活跃' : '已结束'
        return `<b>${names[yi]}</b><br/>${range}<br/>连续 ${e - s + 1} 个交易日有板块效应<br/>单日最高 ${maxCnt} 家涨停<br/>状态：${state}`
      }
    },
    grid: { left: 140, right: 30, top: 74, bottom: 18 },
    xAxis: {
      type: 'category',
      position: 'top',
      data: dates.map(d => d.substring(5)),
      axisLabel: { fontSize: 10, rotate: 45, color: '#909399', margin: 10 },
      axisLine: { lineStyle: { color: '#e4e7ed' } },
      axisTick: { show: false },
      splitLine: { show: true, lineStyle: { color: '#f5f7fa' } }
    },
    yAxis: {
      type: 'category',
      data: names,
      inverse: true,
      axisLabel: {
        fontSize: 12,
        color: '#303133',
        width: 118,
        overflow: 'truncate'
      },
      axisTick: { show: false },
      axisLine: { show: false },
      splitArea: {
        show: true,
        areaStyle: { color: ['#ffffff', '#fafbfc'] }
      }
    },
    series: [{
      type: 'custom',
      clip: true,
      data,
      renderItem(params, api) {
        const y = api.value(0)
        const start = api.value(1)
        const end = api.value(2)
        const band = api.size([1, 0])[0]
        const center = api.coord([start, y])
        const left = center[0] - band / 2
        const right = api.coord([end, y])[0] + band / 2
        const h = Math.min(16, api.size([0, 1])[1] * 0.52)
        const item = data[params.dataIndex] || {}
        return {
          type: 'rect',
          shape: {
            x: left,
            y: center[1] - h / 2,
            width: Math.max(right - left, 4),
            height: h,
            r: 4
          },
          style: {
            fill: item.color || COLOR.ended,
            opacity: item.opacity || 0.8
          },
          emphasis: {
            style: {
              opacity: 1,
              shadowBlur: 8,
              shadowColor: 'rgba(0,0,0,0.18)'
            }
          }
        }
      }
    }]
  }
}

function render(option) {
  if (!chartRef.value || !option) return
  if (!chart) {
    chart = echarts.init(chartRef.value)
    resizeHandler = () => chart && chart.resize()
    window.addEventListener('resize', resizeHandler)
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => chart && chart.resize())
      resizeObserver.observe(chartRef.value)
    }
  }
  chart.resize()
  chart.setOption(option, true)
}

async function load() {
  loading.value = true
  try {
    const res = await getHotCalendar({ days: props.days, limit: 40 })
    const rows = res.data || []
    hasData.value = rows.length > 0
    if (!rows.length) {
      if (chart) chart.clear()
      return
    }
    const option = buildOption(rows)
    loading.value = false
    await nextTick()
    render(option)
  } catch (e) {
    hasData.value = false
    if (chart) chart.clear()
  } finally {
    loading.value = false
  }
}

watch(() => props.days, () => load())

onMounted(() => load())

onBeforeUnmount(() => {
  if (resizeHandler) window.removeEventListener('resize', resizeHandler)
  if (resizeObserver) {
    resizeObserver.disconnect()
    resizeObserver = null
  }
  if (chart) {
    chart.dispose()
    chart = null
  }
})
</script>

<style scoped>
.gantt-card {
  border-radius: 8px;
}
.gantt-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  padding-bottom: 10px;
  border-bottom: 1px solid #f0f2f5;
  margin-bottom: 6px;
}
.gantt-legend .lg {
  font-size: 12px;
  color: #606266;
  margin-right: 16px;
}
.gantt-legend .dot {
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 3px;
  margin-right: 5px;
  vertical-align: middle;
}
.dot.red {
  background: #f56c6c;
}
.dot.orange {
  background: #f0a020;
}
.dot.gray {
  background: #c8c9cc;
}
.gantt-meta {
  font-size: 12px;
  color: #909399;
}
.gantt-meta .ref {
  color: #303133;
  font-weight: 600;
  margin-right: 14px;
}
.gantt-body {
  position: relative;
}
.gantt-chart {
  width: 100%;
}
.gantt-empty {
  position: absolute;
  inset: 0;
  background: #fff;
}
</style>
