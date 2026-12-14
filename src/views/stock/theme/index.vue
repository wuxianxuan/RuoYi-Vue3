<template>
  <div class="app-container">
    <el-form :model="queryParams" ref="queryRef" :inline="true" v-show="showSearch" label-width="68px">
      <el-form-item label="题材名" prop="plateName">
        <el-input v-model="queryParams.plateName" placeholder="如：电力" clearable style="width: 180px" @keyup.enter="handleQuery" />
      </el-form-item>
      <el-form-item label="近N日" prop="days">
        <el-input-number v-model="queryParams.days" :min="1" :max="120" :controls="false" style="width: 100px" />
      </el-form-item>
      <el-form-item>
        <el-button type="primary" icon="Search" @click="handleQuery">查询</el-button>
        <el-button icon="Refresh" @click="resetQuery">重置</el-button>
      </el-form-item>
    </el-form>

    <el-row :gutter="10" class="mb8">
      <el-col :span="1.5">
        <el-button type="warning" plain icon="Download" @click="handleExport">导出</el-button>
      </el-col>
      <right-toolbar v-model:showSearch="showSearch" @queryTable="getList"></right-toolbar>
    </el-row>

    <el-table v-loading="loading" :data="pickList" border size="small">
      <el-table-column label="排名" width="60" align="center">
        <template #default="scope">{{ (queryParams.pageNum - 1) * queryParams.pageSize + scope.$index + 1 }}</template>
      </el-table-column>
      <el-table-column label="代码" prop="secuCode" width="90" align="center" />
      <el-table-column label="名称" prop="secuName" width="110" :show-overflow-tooltip="true" />
      <el-table-column label="分类" width="120" align="center">
        <template #default="scope">
          <el-tag v-if="scope.row.category === 'A类·爆发核心'" size="small" type="danger" effect="plain">A类·爆发核心</el-tag>
          <el-tag v-else-if="scope.row.category === 'B类·回调埋伏'" size="small" type="warning" effect="plain">B类·回调埋伏</el-tag>
          <el-tag v-else size="small" type="info" effect="plain">跟风</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="综合分" prop="score" width="90" align="center" sortable />
      <el-table-column label="涨停次数" prop="limitUpCount" width="90" align="center" sortable />
      <el-table-column label="最高连板" prop="maxBoard" width="90" align="center" />
      <el-table-column label="连板密度" width="90" align="center">
        <template #default="scope">{{ scope.row.maxDensity == null ? '-' : Number(scope.row.maxDensity).toFixed(2) }}</template>
      </el-table-column>
      <el-table-column label="近N日涨停" prop="recentCount" width="100" align="center" />
      <el-table-column label="最近涨停" prop="lastLimitUpDate" width="105" align="center" />
      <el-table-column label="今日涨停" width="90" align="center">
        <template #default="scope">
          <el-tag v-if="scope.row.todayUp > 0" size="small" type="danger">涨停</el-tag>
          <span v-else>-</span>
        </template>
      </el-table-column>
      <el-table-column label="流通市值" width="100" align="center">
        <template #default="scope">{{ scope.row.cmc == null ? '-' : (scope.row.cmc / 100000000).toFixed(0) + '亿' }}</template>
      </el-table-column>
      <el-table-column label="细分方向" prop="upTags" min-width="180" :show-overflow-tooltip="true" />
    </el-table>

    <pagination v-show="total > 0" :total="total" v-model:page="queryParams.pageNum" v-model:limit="queryParams.pageSize" @pagination="getList" />
  </div>
</template>

<script setup name="ThemePick">
import { ref } from 'vue'
import { listThemePick } from '@/api/stock/theme'

const loading = ref(true)
const showSearch = ref(true)
const pickList = ref([])
const total = ref(0)
const queryRef = ref(null)

const queryParams = ref({
  pageNum: 1,
  pageSize: 20,
  plateName: '电力',
  days: 20
})

function getList() {
  loading.value = true
  listThemePick(queryParams.value.plateName, queryParams.value.days).then(response => {
    pickList.value = response.data || []
    total.value = pickList.value.length
  }).finally(() => {
    loading.value = false
  })
}

function handleQuery() {
  queryParams.value.pageNum = 1
  getList()
}

function resetQuery() {
  queryRef.value.resetFields()
  handleQuery()
}

function handleExport() {
  if (!pickList.value.length) return
  const headers = ['排名', '代码', '名称', '分类', '综合分', '涨停次数', '最高连板', '连板密度', '近N日涨停', '最近涨停', '今日涨停', '流通市值(亿)', '细分方向']
  const rows = pickList.value.map((r, i) => [
    i + 1, r.secuCode, r.secuName, r.category, r.score, r.limitUpCount, r.maxBoard,
    r.maxDensity == null ? '-' : Number(r.maxDensity).toFixed(2), r.recentCount, r.lastLimitUpDate,
    r.todayUp > 0 ? '涨停' : '-', r.cmc == null ? '-' : (r.cmc / 100000000).toFixed(0), r.upTags || '-'
  ])
  const csv = [headers, ...rows].map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n')
  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = `题材选股_${queryParams.value.plateName}_${new Date().getTime()}.csv`
  link.click()
  URL.revokeObjectURL(link.href)
}

getList()
</script>
