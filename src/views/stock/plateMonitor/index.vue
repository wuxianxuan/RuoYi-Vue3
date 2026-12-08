<template>
  <div class="app-container">
    <el-card shadow="never">
      <div class="pm-head">
        <div class="pm-meta">
          <el-select v-model="plateOptions" multiple filterable remote placeholder="从涨停热门选择板块" style="width: 320px">
            <el-option v-for="p in options" :key="p.plateName" :label="p.plateName + ' (' + p.cnt + ')'" :value="p.plateName" />
          </el-select>
          <el-button type="primary" plain icon="Plus" :loading="adding" @click="handleAdd">加入监控</el-button>
        </div>
        <div class="pm-btns">
          <el-button icon="Refresh" @click="loadAll">刷新</el-button>
          <el-button type="primary" icon="VideoPlay" :loading="calcing" @click="handleCalc">立即计算</el-button>
        </div>
      </div>
      <p class="pm-tip">板块涨幅 = 该板块最近 15 个自然日涨停股票实时涨跌幅的平均值；开盘期间每半小时自动计算一次。</p>

      <el-table v-if="rows.length" v-loading="loading" :data="rows" size="small" border>
        <el-table-column label="板块" prop="plateName" min-width="140" />
        <el-table-column label="平均涨幅" width="110" align="center">
          <template #default="s">
            <span v-if="s.row.gain != null" :class="s.row.gain >= 0 ? 'gain-up' : 'gain-down'">
              {{ (s.row.gain >= 0 ? '+' : '') + Number(s.row.gain).toFixed(2) + '%' }}
            </span>
            <span v-else>-</span>
          </template>
        </el-table-column>
        <el-table-column label="成分股" prop="stockCount" width="80" align="center" />
        <el-table-column label="计算时间" prop="calcTime" width="160" align="center">
          <template #default="s">{{ s.row.calcTime || '-' }}</template>
        </el-table-column>
        <el-table-column label="操作" width="140" align="center" fixed="right">
          <template #default="s">
            <el-button link type="primary" @click="openHistory(s.row)">历史</el-button>
            <el-button link type="danger" @click="handleRemove(s.row)">移除</el-button>
          </template>
        </el-table-column>
      </el-table>
      <el-empty v-if="!loading && rows.length === 0" description="还没有选中板块，从上方选择加入监控" />
    </el-card>

    <el-dialog v-model="historyOpen" :title="(historyPlate || '') + ' 涨幅历史'" width="700px" append-to-body>
      <el-table :data="historyRows" size="small" border max-height="420">
        <el-table-column label="时间" prop="calcTime" width="170" align="center" />
        <el-table-column label="平均涨幅" width="110" align="center">
          <template #default="s">
            <span v-if="s.row.gain != null" :class="s.row.gain >= 0 ? 'gain-up' : 'gain-down'">
              {{ (s.row.gain >= 0 ? '+' : '') + Number(s.row.gain).toFixed(2) + '%' }}
            </span>
            <span v-else>-</span>
          </template>
        </el-table-column>
        <el-table-column label="成分股" prop="stockCount" width="80" align="center" />
      </el-table>
    </el-dialog>
  </div>
</template>

<script setup name="StockPlateMonitor">
import { listPlateOptions, listSelected, addPlates, removePlates, listGains, listHistory, calcGains } from "@/api/stock/plateMonitor"

const { proxy } = getCurrentInstance()

const loading = ref(false)
const adding = ref(false)
const calcing = ref(false)
const rows = ref([])
const options = ref([])
const plateOptions = ref([])

const historyOpen = ref(false)
const historyPlate = ref('')
const historyRows = ref([])

async function loadOptions() {
  const res = await listPlateOptions('')
  options.value = res.data || []
}

async function loadAll() {
  loading.value = true
  try {
    const [selRes, gainRes] = await Promise.all([listSelected(), listGains()])
    const gainMap = {}
    ;(gainRes.data || []).forEach(g => { gainMap[g.plateName] = g })
    rows.value = (selRes.data || []).map(s => {
      const g = gainMap[s.plateName]
      return { plateName: s.plateName, gain: g ? g.gain : null, stockCount: g ? g.stockCount : 0, calcTime: g && g.calcTime ? g.calcTime.slice(0, 19) : null }
    })
  } finally {
    loading.value = false
  }
}

async function handleAdd() {
  if (!plateOptions.value.length) {
    proxy.$modal.msgWarning('请先选择板块')
    return
  }
  adding.value = true
  try {
    await addPlates(plateOptions.value)
    plateOptions.value = []
    proxy.$modal.msgSuccess('已加入监控')
    loadAll()
  } finally {
    adding.value = false
  }
}

async function handleRemove(row) {
  await removePlates([row.plateName])
  proxy.$modal.msgSuccess('已移除')
  loadAll()
}

async function handleCalc() {
  calcing.value = true
  try {
    await calcGains()
    proxy.$modal.msgSuccess('计算完成')
    loadAll()
  } finally {
    calcing.value = false
  }
}

async function openHistory(row) {
  historyPlate.value = row.plateName
  historyOpen.value = true
  const res = await listHistory(row.plateName)
  historyRows.value = (res.data || []).map(h => ({ ...h, calcTime: h.calcTime ? h.calcTime.slice(0, 19) : '-' }))
}

loadOptions()
loadAll()
</script>

<style scoped>
.pm-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 6px;
}
.pm-meta {
  display: flex;
  align-items: center;
  gap: 8px;
}
.pm-btns {
  display: flex;
  gap: 8px;
}
.pm-tip {
  margin: 4px 0 10px;
  color: #909399;
  font-size: 12px;
}
.gain-up { color: #f56c6c; font-weight: 600; }
.gain-down { color: #67c23a; font-weight: 600; }
</style>
