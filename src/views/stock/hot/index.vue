<template>
  <div class="app-container">
    <el-card shadow="never" style="margin-bottom: 12px">
      <div class="heat-head">
        <span class="heat-title">今日涨停题材</span>
        <span v-if="heatDate" class="date-tag">数据日 {{ heatDate }}</span>
      </div>
      <div v-loading="heatLoading" class="today-plates">
        <el-tag
          v-for="p in todayPlates"
          :key="p.name"
          type="danger"
          effect="plain"
          class="plate-tag"
          @click="goBase(p.name)"
        >{{ p.name }} · {{ p.today }}家</el-tag>
        <el-empty
          v-if="!heatLoading && todayPlates.length === 0"
          description="今日暂无涨停题材"
          :image-size="60"
        />
      </div>
    </el-card>

    <el-card shadow="never">
      <template #header>
        <div class="card-head">
          <span>近一月题材热度</span>
          <span class="heat-hint">红格 = 当天有涨停（格内数字为涨停家数）· 最右一列为最近交易日 · 点题材名查股票</span>
        </div>
      </template>
      <div v-loading="heatLoading" ref="heatRef" class="heat-chart"></div>
    </el-card>
  </div>
</template>

<script setup name="StockTheme">
import { listPlateTimeline } from '@/api/stock/hot'
import * as echarts from 'echarts'

const { proxy } = getCurrentInstance()
const heatLoading = ref(false)
const heatRef = ref(null)
const heatRows = ref([])
const heatDates = ref([])
const heatDate = ref('')
const todayPlates = computed(() => heatRows.value.filter(r => (r.today || 0) > 0))
let heatChart = null
let heatResizeObserver = null

function loadHeat() {
  heatLoading.value = true
  listPlateTimeline({ days: 30 }).then(res => {
    const tl = res.data || {}
    heatDates.value = tl.dates || []
    heatRows.value = tl.rows || []
    const today = heatRows.value.find(r => (r.today || 0) > 0)
    heatDate.value = today ? today.lastDate : ''
    nextTick(() => renderHeat())
  }).finally(() => {
    heatLoading.value = false
  })
}

function renderHeat() {
  if (!heatRef.value || !heatRows.value.length || !heatDates.value.length) return
  if (!heatChart) {
    heatChart = echarts.init(heatRef.value)
    if (typeof ResizeObserver !== 'undefined') {
      heatResizeObserver = new ResizeObserver(() => heatChart && heatChart.resize())
      heatResizeObserver.observe(heatRef.value)
    }
  }

  const dates = heatDates.value.map(d => d.substring(5))
  const names = heatRows.value.map(r => r.name)
  const cells = []
  heatRows.value.forEach((r, yi) => {
    (r.data || []).forEach((cnt, xi) => {
      if (cnt > 0) cells.push([xi, yi, cnt])
    })
  })
  let maxCnt = 1
  heatRows.value.forEach(r => (r.data || []).forEach(c => { if (c > maxCnt) maxCnt = c }))

  // 行高放大，保证每行题材名 + 格子都舒展
  const h = Math.min(Math.max(names.length * 34 + 96, 420), 2200)
  heatRef.value.style.height = h + 'px'

  const palette = ['#409eff', '#67c23a', '#e6a23c', '#f56c6c', '#8e6cd1', '#20b2aa', '#c78a3b', '#909399']

  heatChart.setOption({
    animation: false,
    tooltip: {
      position: 'top',
      formatter(p) {
        const [xi, yi, cnt] = p.value
        return `${names[yi]}<br/>${dates[xi]}　涨停 <b>${cnt}</b> 家`
      }
    },
    grid: { left: 140, right: 28, top: 34, bottom: 20 },
    xAxis: {
      type: 'category',
      position: 'top',
      data: dates,
      axisLabel: { fontSize: 11, color: '#909399', interval: 1 },
      axisLine: { lineStyle: { color: '#dcdfe6' } },
      axisTick: { show: false },
      splitLine: { show: true, lineStyle: { color: '#eef1f6' } }
    },
    yAxis: {
      type: 'category',
      data: names,
      inverse: true,
      axisLabel: { fontSize: 12, color: '#303133', interval: 0 },
      axisLine: { show: false },
      axisTick: { show: false },
      triggerEvent: true,
      splitLine: { show: true, lineStyle: { color: '#e9edf4' } },
      splitArea: { show: true, areaStyle: { color: ['#ffffff', '#eef3fb'] } }
    },
    // heatmap 必须给 visualMap 才能渲染颜色；连续型、两端同色 → 有涨停统统标红
    visualMap: {
      type: 'continuous',
      show: false,
      seriesIndex: 1,
      dimension: 2,
      min: 0,
      max: Math.max(maxCnt, 2),
      inRange: { color: ['#ef5350', '#ef5350'] }
    },
    series: [
      {
        // 每个题材整行画一个彩色线框，方便从左侧名字对齐到右侧数据
        type: 'custom',
        silent: true,
        z: 3,
        clip: true,
        data: names.map((_, i) => i),
        renderItem: (params, api) => {
          const row = params.dataIndex
          const colW = Math.abs(api.size([1, 0])[0])
          const rh = Math.abs(api.size([0, 1])[1])
          const c0 = api.coord([dates[0], names[row]])
          const c1 = api.coord([dates[dates.length - 1], names[row]])
          const left = c0[0] - colW / 2
          const width = (c1[0] + colW / 2) - left
          const top = c0[1] - rh / 2
          return {
            type: 'rect',
            shape: { x: left, y: top, width: Math.max(width, 0), height: rh, r: 4 },
            style: {
              fill: 'transparent',
              stroke: palette[row % palette.length],
              lineWidth: 1,
              opacity: 0.75
            }
          }
        }
      },
      {
        type: 'heatmap',
        z: 2,
        data: cells,
        label: {
          show: true,
          color: '#fff',
          fontSize: 11,
          fontWeight: 600,
          formatter: p => p.value[2]
        },
        emphasis: { itemStyle: { shadowBlur: 6, shadowColor: 'rgba(0,0,0,0.2)' } },
        itemStyle: { borderWidth: 2, borderColor: '#fff', borderRadius: 3 }
      }
    ]
  }, true)

  heatChart.off('click')
  heatChart.on('click', p => {
    if (p.componentType === 'yAxis' && p.value) goBase(p.value)
  })
  heatChart.resize()
}

/** 点击题材：跳股票基础，历史板块=该题材，涨停时间默认最近 7 天 */
function goBase(name) {
  proxy.$router.push({ path: '/stock/base', query: { historyPlates: name, limitUpDays: 7 } })
}

function disposeHeat() {
  if (heatResizeObserver) { heatResizeObserver.disconnect(); heatResizeObserver = null }
  if (heatChart) { heatChart.dispose(); heatChart = null }
}

loadHeat()
onBeforeUnmount(() => disposeHeat())
</script>

<style scoped>
.heat-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
}
.heat-title {
  font-size: 15px;
  font-weight: 600;
  color: #303133;
}
.today-plates {
  min-height: 36px;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}
.plate-tag {
  cursor: pointer;
  font-size: 13px;
}
.plate-tag:hover {
  opacity: 0.8;
}
.heat-hint {
  color: #909399;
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
.heat-chart {
  width: 100%;
  min-height: 360px;
}
</style>
