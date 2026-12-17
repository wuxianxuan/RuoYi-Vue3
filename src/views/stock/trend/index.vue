<template>
  <div class="app-container">
    <el-tabs v-model="activeTab">
      <el-tab-pane label="连续收红" name="up">
        <el-form :inline="true" class="toolbar">
          <el-form-item label="最近天数">
            <el-input-number v-model="upDays" :min="2" :max="60" :controls="false" style="width: 100px" />
          </el-form-item>
          <el-form-item>
            <el-button type="primary" icon="Search" @click="loadUp">查询</el-button>
          </el-form-item>
        </el-form>
        <div class="tip" v-if="upRows.length">共 {{ upRows.length }} 只（沪深、剔除 ST；按区间累计涨幅降序）</div>
        <el-table v-loading="upLoading" :data="upPaged" border size="small" max-height="620">
          <el-table-column label="代码" prop="stockCode" width="100" align="center" />
          <el-table-column label="名称" prop="stockName" width="120" :show-overflow-tooltip="true" />
          <el-table-column label="现价" width="90" align="center">
            <template #default="s">{{ s.row.currentPrice != null ? Number(s.row.currentPrice).toFixed(2) : '-' }}</template>
          </el-table-column>
          <el-table-column label="今日涨跌" width="100" align="center">
            <template #default="s">
              <span :style="{ color: rateColor(s.row.changeRate) }">{{ rateText(s.row.changeRate) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="区间累计涨幅" width="120" align="center">
            <template #default="s">
              <span :style="{ color: rateColor(s.row.totalGain) }">{{ rateText(s.row.totalGain) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="连续收红天数" prop="days" width="110" align="center" />
          <el-table-column label="操作" width="90" align="center" fixed="right">
            <template #default="s">
              <el-button link type="primary" @click="openTrend(s.row)">走势</el-button>
            </template>
          </el-table-column>
        </el-table>
        <pagination
          v-show="upRows.length > 0"
          :total="upRows.length"
          v-model:page="upPage.pageNum"
          v-model:limit="upPage.pageSize"
        />
      </el-tab-pane>

      <el-tab-pane label="节点趋势" name="nodes">
        <el-form :inline="true" class="toolbar">
          <el-form-item label="最近天数">
            <el-input-number v-model="nodeDays" :min="2" :max="120" :controls="false" style="width: 100px" />
          </el-form-item>
          <el-form-item label="每N条K线聚合">
            <el-input-number v-model="nodeGroup" :min="1" :max="30" :controls="false" style="width: 100px" />
          </el-form-item>
          <el-form-item label="允许偏离节点">
            <el-input-number v-model="nodeDeviation" :min="0" :max="30" :controls="false" style="width: 100px" />
          </el-form-item>
          <el-form-item>
            <el-button type="primary" icon="Search" @click="loadNodes">查询</el-button>
          </el-form-item>
        </el-form>
        <div class="tip" v-if="nodeRows.length">共 {{ nodeRows.length }} 只（沪深、剔除 ST；节点值=每N条K线平均收盘价）</div>
        <el-table v-loading="nodeLoading" :data="nodePaged" border size="small" max-height="620">
          <el-table-column label="代码" prop="stockCode" width="100" align="center" />
          <el-table-column label="名称" prop="stockName" width="120" :show-overflow-tooltip="true" />
          <el-table-column label="现价" width="90" align="center">
            <template #default="s">{{ s.row.currentPrice != null ? Number(s.row.currentPrice).toFixed(2) : '-' }}</template>
          </el-table-column>
          <el-table-column label="今日涨跌" width="100" align="center">
            <template #default="s">
              <span :style="{ color: rateColor(s.row.changeRate) }">{{ rateText(s.row.changeRate) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="节点数" prop="nodeCount" width="80" align="center" />
          <el-table-column label="偏离节点" prop="deviations" width="90" align="center" />
          <el-table-column label="节点值" min-width="240" :show-overflow-tooltip="true">
            <template #default="s">{{ (s.row.nodes || []).join(' / ') }}</template>
          </el-table-column>
          <el-table-column label="操作" width="90" align="center" fixed="right">
            <template #default="s">
              <el-button link type="primary" @click="openTrend(s.row)">走势</el-button>
            </template>
          </el-table-column>
        </el-table>
        <pagination
          v-show="nodeRows.length > 0"
          :total="nodeRows.length"
          v-model:page="nodePage.pageNum"
          v-model:limit="nodePage.pageSize"
        />
      </el-tab-pane>
    </el-tabs>

    <StockKlineDialog ref="trendRef" />
  </div>
</template>

<script setup name="StockTrend">
import { listContinuousUp, listRisingNodes } from '@/api/stock/trend'
import StockKlineDialog from '@/components/StockKlineDialog/index.vue'

const activeTab = ref('up')
const trendRef = ref(null)

// ---- 连续收红 ----
const upDays = ref(9)
const upLoading = ref(false)
const upRows = ref([])
const upPage = reactive({ pageNum: 1, pageSize: 10 })
const upPaged = computed(() => upRows.value.slice((upPage.pageNum - 1) * upPage.pageSize, upPage.pageNum * upPage.pageSize))

// ---- 节点趋势 ----
const nodeDays = ref(30)
const nodeGroup = ref(3)
const nodeDeviation = ref(1)
const nodeLoading = ref(false)
const nodeRows = ref([])
const nodePage = reactive({ pageNum: 1, pageSize: 10 })
const nodePaged = computed(() => nodeRows.value.slice((nodePage.pageNum - 1) * nodePage.pageSize, nodePage.pageNum * nodePage.pageSize))

function loadUp() {
  upLoading.value = true
  upPage.pageNum = 1
  listContinuousUp(upDays.value).then(res => {
    upRows.value = res.data || []
  }).finally(() => {
    upLoading.value = false
  })
}

function loadNodes() {
  nodeLoading.value = true
  nodePage.pageNum = 1
  listRisingNodes(nodeDays.value, nodeGroup.value, nodeDeviation.value).then(res => {
    nodeRows.value = res.data || []
  }).finally(() => {
    nodeLoading.value = false
  })
}

function openTrend(row) {
  trendRef.value.open(row)
}

function rateColor(v) {
  const n = Number(v)
  if (v === null || v === undefined || !Number.isFinite(n) || n === 0) return ''
  return n > 0 ? '#e4393c' : '#1ca01c'
}
function rateText(v) {
  const n = Number(v)
  if (v === null || v === undefined || !Number.isFinite(n)) return '-'
  return (n > 0 ? '+' : '') + n.toFixed(2) + '%'
}
</script>

<style scoped>
.toolbar {
  margin-bottom: 4px;
}
.tip {
  color: #909399;
  font-size: 12px;
  margin-bottom: 8px;
}
</style>
