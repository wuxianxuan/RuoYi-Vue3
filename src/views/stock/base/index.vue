<template>
  <div class="app-container">
    <el-form :model="queryParams" ref="queryRef" :inline="true" v-show="showSearch" label-width="68px">
      <el-form-item label="股票代码" prop="stockCode">
        <el-input v-model="queryParams.stockCode" placeholder="请输入股票代码" clearable @keyup.enter="handleQuery" />
      </el-form-item>
      <el-form-item label="股票名称" prop="stockName">
        <el-input v-model="queryParams.stockName" placeholder="请输入股票名称" clearable @keyup.enter="handleQuery" />
      </el-form-item>
      <el-form-item label="市场" prop="market">
        <el-select v-model="queryParams.market" placeholder="请选择市场" clearable>
          <el-option v-for="m in marketOptions" :key="m.value" :label="m.label" :value="m.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="所属分组" prop="groupIds">
        <el-select v-model="queryParams.groupIds" multiple filterable placeholder="请选择分组" clearable style="width: 200px">
          <el-option v-for="g in groupOptions" :key="g.id" :label="g.groupName" :value="g.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="板块" prop="remark">
        <el-input v-model="queryParams.remark" placeholder="如：机器人概念" clearable style="width: 160px" @keyup.enter="handleQuery" />
      </el-form-item>
      <el-form-item label="历史板块" prop="historyPlates">
        <el-input v-model="queryParams.historyPlates" placeholder="如：光通信" clearable style="width: 160px" @keyup.enter="handleQuery" />
      </el-form-item>
      <el-form-item label="现价">
        <el-input-number v-model="queryParams.minCurrentPrice" :controls="false" placeholder="最低" style="width: 90px" />
        <span style="margin: 0 4px">~</span>
        <el-input-number v-model="queryParams.maxCurrentPrice" :controls="false" placeholder="最高" style="width: 90px" />
      </el-form-item>
      <el-form-item label="涨跌幅">
        <el-input-number v-model="queryParams.minChangeRate" :controls="false" placeholder="最低%" style="width: 90px" />
        <span style="margin: 0 4px">~</span>
        <el-input-number v-model="queryParams.maxChangeRate" :controls="false" placeholder="最高%" style="width: 90px" />
      </el-form-item>
      <el-form-item label="换手">
        <el-input-number v-model="queryParams.minTurnoverRate" :controls="false" placeholder="最低%" style="width: 90px" />
        <span style="margin: 0 4px">~</span>
        <el-input-number v-model="queryParams.maxTurnoverRate" :controls="false" placeholder="最高%" style="width: 90px" />
      </el-form-item>
      <el-form-item label="量比">
        <el-input-number v-model="queryParams.minVolumeRatio" :controls="false" placeholder="最低" style="width: 90px" />
        <span style="margin: 0 4px">~</span>
        <el-input-number v-model="queryParams.maxVolumeRatio" :controls="false" placeholder="最高" style="width: 90px" />
      </el-form-item>
      <el-form-item label="成交额">
        <el-input-number v-model="queryParams.minTurnoverAmount" :controls="false" placeholder="最低(元)" style="width: 110px" />
        <span style="margin: 0 4px">~</span>
        <el-input-number v-model="queryParams.maxTurnoverAmount" :controls="false" placeholder="最高(元)" style="width: 110px" />
      </el-form-item>
      <el-form-item label="涨停时间">
        <el-date-picker v-model="queryParams.lastLimitUpStartDate" type="date" value-format="YYYY-MM-DD" placeholder="开始日期" style="width: 135px" />
        <span style="margin: 0 4px">~</span>
        <el-date-picker v-model="queryParams.lastLimitUpEndDate" type="date" value-format="YYYY-MM-DD" placeholder="结束日期" style="width: 135px" />
      </el-form-item>
      <el-form-item prop="mainBoardOnly">
        <el-switch v-model="queryParams.mainBoardOnly" active-text="仅沪深主板" inactive-text="全市场" @change="handleQuery" />
      </el-form-item>
      <el-form-item>
        <el-button type="primary" icon="Search" @click="handleQuery">搜索</el-button>
        <el-button icon="Refresh" @click="resetQuery">重置</el-button>
      </el-form-item>
    </el-form>

    <el-row :gutter="10" class="mb8">
      <el-col :span="1.5">
        <el-button type="primary" plain icon="Connection" :disabled="multiple" @click="handleGroupAssign">关联分组</el-button>
      </el-col>
      <el-col :span="1.5">
        <el-button type="warning" plain icon="Download" @click="handleExport">导出</el-button>
      </el-col>
      <el-col :span="1.5">
        <el-button type="warning" plain icon="Document" @click="handleExportTxt">导出TXT</el-button>
      </el-col>
      <right-toolbar v-model:showSearch="showSearch" @queryTable="getList"></right-toolbar>
    </el-row>

    <el-table v-loading="loading" :data="stockList" @selection-change="handleSelectionChange">
      <el-table-column type="selection" width="55" align="center" />
      <el-table-column label="股票代码" align="center" prop="stockCode" width="90" />
      <el-table-column label="股票名称" align="center" prop="stockName" width="100" />
      <el-table-column label="市场" align="center" width="70">
        <template #default="scope">{{ marketName(scope.row.market) }}</template>
      </el-table-column>
      <el-table-column label="所属分组" align="center" :show-overflow-tooltip="true" min-width="140">
        <template #default="scope">
          <span v-if="scope.row.groupNames && scope.row.groupNames.length">{{ scope.row.groupNames.join('、') }}</span>
          <span v-else>-</span>
        </template>
      </el-table-column>
      <el-table-column label="板块" align="center" prop="remark" min-width="120" :show-overflow-tooltip="true">
        <template #default="scope">{{ scope.row.remark || '-' }}</template>
      </el-table-column>
      <el-table-column label="历史板块" align="center" prop="historyPlates" min-width="220" :show-overflow-tooltip="true">
        <template #default="scope">{{ scope.row.historyPlates || '-' }}</template>
      </el-table-column>
      <el-table-column label="现价" align="center" prop="currentPrice" width="80">
        <template #default="scope">{{ fmtPrice(scope.row.currentPrice) }}</template>
      </el-table-column>
      <el-table-column label="涨跌幅" align="center" prop="changeRate" width="90">
        <template #default="scope">
          <span :style="{ color: rateColor(scope.row.changeRate) }">{{ rateText(scope.row.changeRate) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="换手" align="center" prop="turnoverRate" width="80">
        <template #default="scope">{{ fmtPercent(scope.row.turnoverRate) }}</template>
      </el-table-column>
      <el-table-column label="量比" align="center" prop="volumeRatio" width="70">
        <template #default="scope">{{ fmtPrice(scope.row.volumeRatio) }}</template>
      </el-table-column>
      <el-table-column label="振幅" align="center" prop="amplitude" width="80">
        <template #default="scope">{{ fmtPercent(scope.row.amplitude) }}</template>
      </el-table-column>
      <el-table-column label="成交额" align="center" prop="turnoverAmount" width="90">
        <template #default="scope">{{ fmtAmount(scope.row.turnoverAmount) }}</template>
      </el-table-column>
      <el-table-column label="流通市值" align="center" prop="circMarketCap" width="90">
        <template #default="scope">{{ fmtAmount(scope.row.circMarketCap) }}</template>
      </el-table-column>
      <el-table-column label="市盈率" align="center" prop="peRatio" width="80">
        <template #default="scope">{{ fmtPrice(scope.row.peRatio) }}</template>
      </el-table-column>
      <el-table-column label="操作" align="center" class-name="small-padding fixed-width" width="150">
        <template #default="scope">
          <el-button link type="primary" icon="TrendCharts" @click="openKline(scope.row)">走势</el-button>
          <el-button link type="primary" icon="Edit" @click="handleUpdate(scope.row)">修改</el-button>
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

    <!-- 修改：只允许修改所属分组 -->
    <el-dialog title="修改股票" v-model="open" width="560px" append-to-body>
      <el-descriptions :column="2" border size="small" class="stock-summary">
        <el-descriptions-item label="股票代码">{{ form.stockCode || '-' }}</el-descriptions-item>
        <el-descriptions-item label="股票名称">{{ form.stockName || '-' }}</el-descriptions-item>
        <el-descriptions-item label="市场">{{ marketName(form.market) }}</el-descriptions-item>
        <el-descriptions-item label="现价">{{ fmtPrice(form.currentPrice) }}</el-descriptions-item>
      </el-descriptions>
      <el-form ref="stockRef" :model="form" label-width="90px" style="margin-top: 16px">
        <el-form-item label="所属分组" prop="groupIds">
          <el-select v-model="form.groupIds" multiple filterable placeholder="请选择所属分组" style="width: 100%">
            <el-option v-for="g in groupOptions" :key="g.id" :label="g.groupName" :value="g.id" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <div class="dialog-footer">
          <el-button type="primary" @click="submitForm">确 定</el-button>
          <el-button @click="open = false">取 消</el-button>
        </div>
      </template>
    </el-dialog>

    <!-- 批量关联分组 -->
    <el-dialog title="关联分组" v-model="groupOpen" width="400px" append-to-body>
      <el-form ref="groupFormRef" :model="groupForm" label-width="80px">
        <el-form-item label="选择分组">
          <el-select v-model="groupForm.groupId" placeholder="请选择要关联的分组" style="width: 100%">
            <el-option v-for="g in groupOptions" :key="g.id" :label="g.groupName" :value="g.id" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <div class="dialog-footer">
          <el-button type="primary" @click="submitGroupAssign">确 定</el-button>
          <el-button @click="groupOpen = false">取 消</el-button>
        </div>
      </template>
    </el-dialog>

    <StockKlineDialog ref="klineDialogRef" />
  </div>
</template>

<script setup name="Stock">
import { listStock, getStock, updateStockProfile, getStockGroups, bindStockGroups } from "@/api/stock/base"
import { listGroupAll } from "@/api/stock/group"
import { MARKET_OPTIONS } from "@/utils/stock/constants"
import StockKlineDialog from "@/components/StockKlineDialog/index.vue"

const { proxy } = getCurrentInstance()

const stockList = ref([])
const open = ref(false)
const groupOpen = ref(false)
const loading = ref(true)
const listRequestId = ref(0)
const showSearch = ref(true)
const selectedStockCodes = ref([])
const multiple = ref(true)
const total = ref(0)
const groupOptions = ref([])
const marketOptions = MARKET_OPTIONS
const klineDialogRef = ref(null)

function defaultQueryParams() {
  return {
    pageNum: 1,
    pageSize: 10,
    stockCode: undefined,
    stockName: undefined,
    market: undefined,
    groupIds: [],
    remark: undefined,
    historyPlates: undefined,
    minCurrentPrice: undefined,
    maxCurrentPrice: undefined,
    minChangeRate: undefined,
    maxChangeRate: undefined,
    minTurnoverRate: undefined,
    maxTurnoverRate: undefined,
    minVolumeRatio: undefined,
    maxVolumeRatio: undefined,
    minTurnoverAmount: undefined,
    maxTurnoverAmount: undefined,
    lastLimitUpStartDate: undefined,
    lastLimitUpEndDate: undefined,
    mainBoardOnly: false
  }
}

const data = reactive({
  form: {},
  queryParams: defaultQueryParams(),
  groupForm: {
    groupId: undefined
  }
})

const { queryParams, form, groupForm } = toRefs(data)

function loadGroups() {
  listGroupAll().then(response => {
    groupOptions.value = response.data || []
  })
}

function getList() {
  loading.value = true
  const reqId = ++listRequestId.value
  listStock(queryParams.value).then(response => {
    if (reqId !== listRequestId.value) return
    stockList.value = response.rows
    total.value = response.total
  }).finally(() => {
    if (reqId === listRequestId.value) loading.value = false
  })
}

function handleQuery() {
  queryParams.value.pageNum = 1
  getList()
}

function resetQuery() {
  proxy.resetForm("queryRef")
  // resetForm 只重置带 prop 的表单项，这里显式把全部查询条件（含区间/日期字段）恢复默认
  Object.assign(queryParams.value, defaultQueryParams())
  handleQuery()
}

function handleSelectionChange(selection) {
  selectedStockCodes.value = selection.map(item => item.stockCode)
  multiple.value = !selection.length
}

function handleUpdate(row) {
  form.value = {
    id: row.id,
    stockCode: row.stockCode,
    stockName: row.stockName,
    market: row.market,
    currentPrice: row.currentPrice,
    groupIds: []
  }
  getStock(row.id).then(response => {
    const stock = response.data || {}
    form.value = {
      id: stock.id,
      stockCode: stock.stockCode,
      stockName: stock.stockName,
      market: stock.market,
      currentPrice: stock.currentPrice,
      groupIds: []
    }
    getStockGroups(stock.stockCode).then(res => {
      form.value.groupIds = res.data || []
    })
  })
  open.value = true
}

function submitForm() {
  updateStockProfile({
    id: form.value.id,
    groupIds: form.value.groupIds || []
  }).then(() => {
    proxy.$modal.msgSuccess("修改成功")
    open.value = false
    getList()
  })
}

function handleGroupAssign() {
  groupForm.value.groupId = undefined
  groupOpen.value = true
}

function submitGroupAssign() {
  if (!groupForm.value.groupId) {
    proxy.$modal.msgError("请选择分组")
    return
  }
  const promises = selectedStockCodes.value.map(stockCode =>
    getStockGroups(stockCode).then(res => {
      const existing = res.data || []
      if (!existing.includes(groupForm.value.groupId)) {
        existing.push(groupForm.value.groupId)
      }
      return bindStockGroups(stockCode, existing)
    })
  )
  Promise.all(promises).then(() => {
    proxy.$modal.msgSuccess("关联成功")
    groupOpen.value = false
    getList()
  })
}

function handleExport() {
  proxy.download('stock/base/export', { ...queryParams.value }, `stock_${new Date().getTime()}.xlsx`)
}

function handleExportTxt() {
  proxy.download('stock/base/exportTxt', { ...queryParams.value }, `stock_codes_${new Date().getTime()}.txt`)
}

function openKline(row) {
  klineDialogRef.value.open(row)
}

function rateColor(rate) {
  const v = Number(rate)
  if (rate === null || rate === undefined || isNaN(v) || v === 0) return ''
  return v > 0 ? '#e4393c' : '#1ca01c'
}

function rateText(rate) {
  const v = Number(rate)
  if (rate === null || rate === undefined || isNaN(v)) return '-'
  return (v > 0 ? '+' : '') + v.toFixed(2) + '%'
}

function marketName(market) {
  const m = { SH: '上证', SZ: '深证', BJ: '北证' }
  return m[market] || market || '-'
}

function fmtPrice(v) {
  const n = Number(v)
  return v === null || v === undefined || isNaN(n) ? '-' : n.toFixed(2)
}

function fmtPercent(v) {
  const n = Number(v)
  return v === null || v === undefined || isNaN(n) ? '-' : n.toFixed(2) + '%'
}

function fmtAmount(v) {
  const n = Number(v)
  if (v === null || v === undefined || isNaN(n)) return '-'
  return n >= 100000000 ? (n / 100000000).toFixed(2) + '亿' : (n / 10000).toFixed(1) + '万'
}

loadGroups()
if (proxy.$route.query.historyPlates) {
  queryParams.value.historyPlates = proxy.$route.query.historyPlates
}
if (proxy.$route.query.limitUpDays) {
  const days = Number(proxy.$route.query.limitUpDays) || 7
  const end = new Date()
  const start = new Date()
  start.setDate(start.getDate() - (days - 1))
  queryParams.value.lastLimitUpEndDate = fmtDate(end)
  queryParams.value.lastLimitUpStartDate = fmtDate(start)
}
getList()

function fmtDate(d) {
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}
</script>

<style scoped>
.stock-summary {
  margin-bottom: 8px;
}
</style>
