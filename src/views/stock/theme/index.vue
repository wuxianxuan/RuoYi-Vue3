<template>
  <div class="app-container">
    <el-form :model="queryParams" ref="queryRef" :inline="true" v-show="showSearch" label-width="68px">
      <el-form-item label="题材名" prop="plateName">
        <el-input v-model="queryParams.plateName" placeholder="如：机器人概念" clearable style="width: 180px" @keyup.enter="handleQuery" />
      </el-form-item>
      <el-form-item>
        <el-button type="primary" icon="Search" @click="handleQuery">查询</el-button>
      </el-form-item>
    </el-form>

    <div class="tips">
      统计口径：题材归属按该股最近一次涨停的板块判定（必须是该题材）；上一次涨停日距最新交易日至少隔 3 个交易日；从「上一次涨停日收盘」到「最新交易日收盘」累计涨幅在 -10% ~ +10% 之间，且期间每日涨跌幅（收盘相对前收）均在 ±5% 以内；按上一次涨停日期倒序、区间涨幅升序。
      <span v-if="!loading && total > 0" style="margin-left: 8px;">共 {{ total }} 只</span>
    </div>

    <el-row :gutter="10" class="mb8">
      <el-col :span="1.5">
        <el-button type="warning" plain icon="Download" @click="handleExport">导出TXT</el-button>
      </el-col>
      <right-toolbar v-model:showSearch="showSearch" @queryTable="getList"></right-toolbar>
    </el-row>

    <el-table v-loading="loading" :data="pickList" border size="small">
      <el-table-column label="排名" width="60" align="center">
        <template #default="scope">{{ scope.$index + 1 }}</template>
      </el-table-column>
      <el-table-column label="代码" prop="secuCode" width="90" align="center" />
      <el-table-column label="名称" prop="secuName" width="100" :show-overflow-tooltip="true" />
      <el-table-column label="上一次涨停" prop="lastLimitUpDate" width="105" align="center" sortable />
      <el-table-column label="涨停日收盘" width="95" align="center" sortable>
        <template #default="scope">{{ scope.row.baseClose == null ? '-' : Number(scope.row.baseClose).toFixed(2) }}</template>
      </el-table-column>
      <el-table-column label="当天收盘" width="95" align="center" sortable>
        <template #default="scope">{{ scope.row.todayClose == null ? '-' : Number(scope.row.todayClose).toFixed(2) }}</template>
      </el-table-column>
      <el-table-column label="区间涨幅" width="95" align="center" sortable>
        <template #default="scope">
          <span :style="{ color: scope.row.gainPct > 0 ? '#e4393c' : scope.row.gainPct < 0 ? '#1ca01c' : '' }">
            {{ scope.row.gainPct == null ? '-' : (scope.row.gainPct > 0 ? '+' : '') + Number(scope.row.gainPct).toFixed(2) + '%' }}
          </span>
        </template>
      </el-table-column>
      <el-table-column label="今日涨跌" width="90" align="center" sortable>
        <template #default="scope">
          <span :style="{ color: scope.row.todayChangeRate > 0 ? '#e4393c' : scope.row.todayChangeRate < 0 ? '#1ca01c' : '' }">
            {{ scope.row.todayChangeRate == null ? '-' : (scope.row.todayChangeRate > 0 ? '+' : '') + Number(scope.row.todayChangeRate).toFixed(2) + '%' }}
          </span>
        </template>
      </el-table-column>
      <el-table-column label="题材涨停次数" prop="limitUpCount" width="100" align="center" sortable />
      <el-table-column label="流通市值" width="95" align="center" sortable>
        <template #default="scope">{{ scope.row.cmc == null ? '-' : (scope.row.cmc / 100000000).toFixed(0) + '亿' }}</template>
      </el-table-column>
      <el-table-column label="细分方向" prop="upTags" min-width="160" :show-overflow-tooltip="true" />
      <el-table-column label="操作" width="80" align="center">
        <template #default="scope">
          <el-button link type="primary" icon="TrendCharts" @click="openKline(scope.row)">走势</el-button>
        </template>
      </el-table-column>
    </el-table>

    <StockKlineDialog ref="klineDialogRef" />
  </div>
</template>

<script setup name="ThemePick">
import { ref } from 'vue'
import { listThemePick } from '@/api/stock/theme'
import StockKlineDialog from '@/components/StockKlineDialog/index.vue'

const loading = ref(true)
const showSearch = ref(true)
const pickList = ref([])
const total = ref(0)
const queryRef = ref(null)
const klineDialogRef = ref(null)

const queryParams = ref({
  plateName: '机器人概念'
})

function getList() {
  if (!queryParams.value.plateName || !queryParams.value.plateName.trim()) {
    pickList.value = []
    total.value = 0
    return
  }
  loading.value = true
  listThemePick(queryParams.value.plateName.trim()).then(response => {
    pickList.value = response.data || []
    total.value = pickList.value.length
  }).finally(() => {
    loading.value = false
  })
}

function handleQuery() {
  getList()
}

function openKline(row) {
  klineDialogRef.value.open({
    stockCode: row.secuCode,
    stockName: row.secuName,
    currentPrice: row.todayClose,
    changeRate: row.todayChangeRate
  })
}

function handleExport() {
  if (!pickList.value.length) return
  // 只导出股票代码，一行一个
  const text = pickList.value.map(r => r.secuCode).filter(Boolean).join('\n') + '\n'
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = `题材选股_${queryParams.value.plateName}_${new Date().getTime()}.txt`
  link.click()
  URL.revokeObjectURL(link.href)
}

getList()
</script>

<style scoped>
.tips {
  color: #909399;
  font-size: 12px;
  margin-bottom: 10px;
}
</style>
