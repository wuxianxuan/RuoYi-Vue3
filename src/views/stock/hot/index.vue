<template>
  <div class="app-container">
    <el-tabs v-model="activeTab">
      <el-tab-pane label="板块热度" name="gantt">
        <el-form :inline="true" class="hot-filter">
          <el-form-item label="时间范围">
            <el-select v-model="ganttDays" style="width: 140px">
              <el-option label="最近 20 天" :value="20" />
              <el-option label="最近 30 天" :value="30" />
              <el-option label="最近 60 天" :value="60" />
              <el-option label="最近 90 天" :value="90" />
            </el-select>
          </el-form-item>
        </el-form>
        <StockPlateGantt :days="ganttDays" />
      </el-tab-pane>

      <el-tab-pane label="涨停个股" name="stocks">
    <el-form :inline="true" class="hot-filter">
      <el-form-item label="板块名称">
        <el-autocomplete
          v-model="queryParams.plateName"
          :fetch-suggestions="fetchPlates"
          :debounce="300"
          placeholder="如：机器人 / PCB"
          clearable
          style="width: 220px"
          @keyup.enter="handleQuery"
        >
          <template #default="{ item }">
            <span>{{ item.value }}</span>
            <span class="plate-cnt">{{ item.count }} 次</span>
          </template>
        </el-autocomplete>
      </el-form-item>
      <el-form-item label="涨停时间">
        <el-select v-model="queryParams.days" style="width: 140px" @change="handleQuery">
          <el-option label="最近 3 天" :value="3" />
          <el-option label="最近一周" :value="7" />
          <el-option label="最近半月" :value="15" />
          <el-option label="最近一月" :value="30" />
          <el-option label="最近三月" :value="90" />
        </el-select>
      </el-form-item>
      <el-form-item>
        <el-button type="primary" icon="Search" @click="handleQuery">查询</el-button>
        <el-button icon="Refresh" @click="resetQuery">重置</el-button>
        <el-button type="warning" plain icon="Document" @click="handleExportTxt">导出TXT</el-button>
      </el-form-item>
    </el-form>

    <div class="hot-tip" v-if="total">
      统计口径：财联社涨停数据，板块名称模糊匹配；共 <b>{{ total }}</b> 只股票
    </div>

    <el-table v-loading="loading" :data="rows" border size="small">
      <el-table-column label="代码" prop="stockCode" width="100" align="center" />
      <el-table-column label="名称" prop="stockName" width="120" :show-overflow-tooltip="true" />
      <el-table-column label="板块" prop="plates" min-width="200" :show-overflow-tooltip="true" />
      <el-table-column label="涨停次数" width="90" align="center">
        <template #default="s">
          <el-tag size="small" type="danger" effect="plain">{{ s.row.upCount }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="最近涨停" width="150" align="center">
        <template #default="s">{{ (s.row.lastUpTime || '').substring(0, 16) || '-' }}</template>
      </el-table-column>
      <el-table-column label="现价" width="90" align="center">
        <template #default="s">{{ s.row.currentPrice != null ? Number(s.row.currentPrice).toFixed(2) : '-' }}</template>
      </el-table-column>
      <el-table-column label="涨跌幅" width="100" align="center">
        <template #default="s">
          <span :style="{ color: rateColor(s.row.changeRate) }">{{ rateText(s.row.changeRate) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="90" align="center" fixed="right">
        <template #default="s">
          <el-button link type="primary" @click="openTrend(s.row)">趋势</el-button>
        </template>
      </el-table-column>
    </el-table>

    <pagination
      v-show="total > 0"
      :total="total"
      v-model:page="queryParams.pageNum"
      v-model:limit="queryParams.pageSize"
      @pagination="getList"
    />

    <StockTrendDialog ref="trendRef" />
      </el-tab-pane>
    </el-tabs>
  </div>
</template>

<script setup name="StockHot">
import { listHotStocks, listHotPlates } from '@/api/stock/hot'
import StockTrendDialog from '@/components/StockTrendDialog/index.vue'
import StockPlateGantt from '@/components/StockPlateGantt/index.vue'

const { proxy } = getCurrentInstance()
const activeTab = ref('gantt')
const ganttDays = ref(30)
const trendRef = ref(null)
const loading = ref(false)
const rows = ref([])
const total = ref(0)

const queryParams = reactive({
  pageNum: 1,
  pageSize: 10,
  plateName: '',
  days: 7
})

function getList() {
  loading.value = true
  listHotStocks(queryParams).then(res => {
    rows.value = res.rows || []
    total.value = res.total || 0
  }).finally(() => {
    loading.value = false
  })
}

function handleQuery() {
  queryParams.pageNum = 1
  getList()
}

function resetQuery() {
  queryParams.plateName = ''
  queryParams.days = 7
  queryParams.pageNum = 1
  getList()
}

function fetchPlates(keyword, cb) {
  listHotPlates({ keyword, days: queryParams.days }).then(res => {
    const list = (res.data || []).map(item => ({
      value: item.plateName,
      count: item.cnt
    }))
    cb(list)
  }).catch(() => cb([]))
}

function openTrend(row) {
  trendRef.value.open(row)
}

/** 导出当前筛选条件下的股票代码，一行一个 */
function handleExportTxt() {
  proxy.download('stock/hot/exportTxt', {
    plateName: queryParams.plateName,
    days: queryParams.days
  }, `hot_stocks_${queryParams.days}d_${new Date().getTime()}.txt`)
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

getList()
</script>

<style scoped>
.hot-filter {
  margin-bottom: 4px;
}
.hot-tip {
  color: #909399;
  font-size: 12px;
  margin-bottom: 8px;
}
.plate-cnt {
  float: right;
  color: #909399;
  font-size: 12px;
  margin-left: 16px;
}
</style>
