<template>
  <el-card shadow="never" class="gantt-card">
    <div class="gantt-head">
      <div class="gantt-legend">
        <span class="lg"><i class="dot red"></i>当前热门</span>
        <span class="lg"><i class="dot orange"></i>近期活跃</span>
        <span class="lg"><i class="dot gray"></i>已结束</span>
      </div>
      <div class="gantt-meta">
        <span class="ref-label">参照日</span>
        <el-date-picker
          v-model="refDatePick"
          type="date"
          value-format="YYYY-MM-DD"
          :clearable="false"
          size="small"
          placeholder="选择日期"
          style="width: 140px"
          @change="load"
        />
        <span v-if="refDate && refDate !== refDatePick" class="ref">数据截至 {{ refDate }}</span>
        <span class="hint">当日涨停 ≥ 2 家记为“热”；点板块名看涨停个股，点「生成」按参照日最近6天趋势建分组</span>
      </div>
    </div>

    <div v-loading="loading" class="gantt-body">
      <div class="gantt-layout">
        <div ref="chartRef" class="gantt-chart" :style="{ height: chartHeight + 'px' }"></div>
        <div class="plate-overlay">
          <div
            v-for="r in buttonRows"
            :key="r.name"
            class="plate-row"
            :style="{ top: (r.top - 14) + 'px' }"
          >
            <span class="plate-name" :title="r.name + '（' + r.total + ' 次涨停）'" @click="emit('select-plate', r.name)">{{ r.name }}</span>
            <el-button
              size="small"
              type="primary"
              plain
              :loading="creating === r.name"
              title="生成板块分组"
              @click="handleCreateGroup(r.name)"
            >生成</el-button>
          </div>
        </div>
      </div>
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
import { getHotCalendar, createPlateGroup } from '@/api/stock/hot'
import { ElMessage } from 'element-plus'

const emit = defineEmits(['select-plate'])
const DAYS = 30

const MIN_HOT = 2
const COLOR = { hot: '#f56c6c', recent: '#f0a020', ended: '#c8c9cc' }

const loading = ref(false)
const hasData = ref(false)
const chartRef = ref(null)
const chartHeight = ref(420)
const refDate = ref('')
// 板块列表（甘特图下方用于「生成分组」按钮）
const plateList = ref([])
const creating = ref('')
// 覆盖在甘特图左侧的板块按钮行（按 convertToPixel 定位）
const buttonRows = ref([])
// 参照日（前端可选的日期，默认今天；后端按 [endDate-(days-1), endDate] 取窗口）
const refDatePick = ref(todayStr())
let chart = null
let resizeObserver = null
let resizeHandler = null

function fmtDate(v) {
  return String(v).substring(0, 10)
}

function todayStr() {
  const d = new Date()
  const p = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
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

  // 供下方「生成分组」按钮使用
  plateList.value = plates.map(p => ({ name: p.name, total: p.total }))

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
    grid: { left: 196, right: 30, top: 74, bottom: 18 },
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
      triggerEvent: true,
      axisLabel: { show: false },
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

/** 根据图表的 y 轴像素位置，重排左侧板块按钮行 */
function layoutButtons() {
  if (!chart) {
    buttonRows.value = []
    return
  }
  const rows = []
  for (const p of plateList.value) {
    const y = chart.convertToPixel({ yAxisIndex: 0 }, p.name)
    if (y == null || y < 40 || y > chartHeight.value - 4) continue
    rows.push({ name: p.name, total: p.total, top: y })
  }
  buttonRows.value = rows
}

function render(option) {
  if (!chartRef.value || !option) return
  if (!chart) {
    chart = echarts.init(chartRef.value)
    chart.on('click', params => {
      if (params.componentType === 'yAxis' && params.value) {
        emit('select-plate', params.value)
      }
    })
    chart.on('dataZoom', () => layoutButtons())
    resizeHandler = () => { chart && chart.resize(); layoutButtons() }
    window.addEventListener('resize', resizeHandler)
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => { chart && chart.resize(); layoutButtons() })
      resizeObserver.observe(chartRef.value)
    }
  }
  chart.resize()
  chart.setOption(option, true)
  nextTick(() => layoutButtons())
}

async function load() {
  loading.value = true
  try {
    const res = await getHotCalendar({ days: DAYS, limit: 40, endDate: refDatePick.value })
    const rows = res.data || []
    if (!rows.length) {
      hasData.value = false
      refDate.value = ''
      if (chart) chart.clear()
      return
    }
    const option = buildOption(rows)
    loading.value = false
    await nextTick()
    if (!option) {
      if (chart) chart.clear()
      return
    }
    render(option)
  } catch (e) {
    hasData.value = false
    if (chart) chart.clear()
  } finally {
    loading.value = false
  }
}

async function handleCreateGroup(name) {
  if (!refDate.value) {
    ElMessage.warning('暂无参照日')
    return
  }
  creating.value = name
  try {
    const res = await createPlateGroup({ plateName: name, refDate: refDate.value })
    ElMessage.success(`已生成分组「${name}」，纳入 ${res.data} 只趋势上涨个股`)
  } catch (e) {
    ElMessage.error('生成失败：' + (e?.msg || e?.message || '未知错误'))
  } finally {
    creating.value = ''
  }
}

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
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.gantt-meta .ref-label {
  color: #606266;
  margin-right: 2px;
}
.gantt-meta .ref {
  color: #303133;
  font-weight: 600;
  margin-right: 6px;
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
.gantt-layout {
  position: relative;
}
.plate-overlay {
  position: absolute;
  left: 0;
  top: 0;
  width: 190px;
  pointer-events: none;
  z-index: 2;
}
.plate-row {
  position: absolute;
  left: 0;
  width: 100%;
  height: 28px;
  display: flex;
  align-items: center;
  gap: 4px;
  padding-right: 4px;
  pointer-events: auto;
}
.plate-name {
  flex: 1;
  min-width: 0;
  font-size: 12px;
  color: #303133;
  cursor: pointer;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  text-align: right;
}
.plate-name:hover {
  color: #409eff;
}
</style>
