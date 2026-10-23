<template>
  <div class="app-container">
    <el-form :model="queryParams" ref="queryRef" :inline="true" label-width="68px">
      <el-form-item label="行业名称" prop="plateName">
        <el-input v-model="queryParams.plateName" placeholder="请输入名称" clearable @keyup.enter="handleQuery" />
      </el-form-item>
      <el-form-item label="行业代码" prop="plateCode">
        <el-input v-model="queryParams.plateCode" placeholder="请输入代码" clearable @keyup.enter="handleQuery" />
      </el-form-item>
      <el-form-item label="重点关注" prop="focusFlag">
        <el-select v-model="queryParams.focusFlag" placeholder="请选择" clearable style="width: 120px">
          <el-option label="需要" :value="1" />
          <el-option label="不需要" :value="0" />
        </el-select>
      </el-form-item>
      <el-form-item>
        <el-button type="primary" icon="Search" @click="handleQuery">搜索</el-button>
        <el-button icon="Refresh" @click="resetQuery">重置</el-button>
        <el-button type="warning" plain icon="Download" @click="handleExportFocusCodes">导出关注代码</el-button>
      </el-form-item>
    </el-form>

    <el-tabs v-model="activeTab" @tab-click="handleTabClick">
      <!-- ==================== 行业板块 Tab ==================== -->
      <el-tab-pane label="行业板块" name="industry">
        <el-row :gutter="20">
          <!-- 左侧：行业树 -->
          <el-col :span="10">
            <el-card shadow="never">
              <template #header>
                <div style="display: flex; justify-content: space-between; align-items: center;">
                  <span>行业板块</span>
                  <div>
                    <el-button type="success" size="small" icon="Check" @click="handleBatchFocus('INDUSTRY', 1)">批量设为关注</el-button>
                    <el-button type="warning" size="small" icon="Close" @click="handleBatchFocus('INDUSTRY', 0)">批量取消关注</el-button>
                    <el-button type="primary" size="small" icon="Plus" @click="handleAddPlate('INDUSTRY')">新增</el-button>
                  </div>
                </div>
              </template>
              <el-table
                :data="industryTreeData"
                highlight-current-row
                @row-click="handleIndustryNodeClick"
                @selection-change="handleIndustrySelectionChange"
                max-height="500"
                size="small"
              >
                <el-table-column type="selection" width="45" align="center" />
                <el-table-column label="行业名称" prop="plateName" :show-overflow-tooltip="true" />
                <el-table-column label="行业代码" prop="plateCode" width="100" align="center" :show-overflow-tooltip="true" />
                <el-table-column label="重点关注" width="110" align="center">
                  <template #default="scope">
                    <el-tag :type="scope.row.focusFlag === 1 ? 'warning' : 'info'" size="small">{{ scope.row.focusFlag === 1 ? '需要' : '不需要' }}</el-tag>
                  </template>
                </el-table-column>
                <el-table-column label="备注" prop="remark" min-width="120" :show-overflow-tooltip="true" />
                <el-table-column label="操作" width="100" align="center">
                  <template #default="scope">
                    <el-button link type="primary" size="small" icon="Edit" @click.stop="handleEditPlate(scope.row)" title="编辑" />
                    <el-button link type="danger" size="small" icon="Delete" @click.stop="handleDeletePlate(scope.row)" title="删除" />
                  </template>
                </el-table-column>
              </el-table>
              <pagination
                v-show="industryTotal > 0"
                :total="industryTotal"
                v-model:page="industryQuery.pageNum"
                v-model:limit="industryQuery.pageSize"
                @pagination="loadIndustryList"
              />
            </el-card>
          </el-col>

          <!-- 右侧：板块详情 + 关联股票 -->
          <el-col :span="14">
            <el-card shadow="never" v-if="currentPlate">
              <template #header>
                <span>{{ currentPlate.plateName }} - 详情</span>
              </template>
              <el-descriptions :column="2" border size="small">
                <el-descriptions-item label="板块名称">{{ currentPlate.plateName }}</el-descriptions-item>
                <el-descriptions-item label="板块类型">行业板块</el-descriptions-item>
                <el-descriptions-item label="同花顺代码">{{ currentPlate.plateCode || '-' }}</el-descriptions-item>
                <el-descriptions-item label="排序">{{ currentPlate.sortOrder }}</el-descriptions-item>
                <el-descriptions-item label="重点关注">
                  <el-tag :type="currentPlate.focusFlag === 1 ? 'warning' : 'info'" size="small">{{ currentPlate.focusFlag === 1 ? '需要' : '不需要' }}</el-tag>
                </el-descriptions-item>
                <el-descriptions-item label="备注" :span="2">{{ currentPlate.remark || '-' }}</el-descriptions-item>
              </el-descriptions>

              <div v-loading="trendLoading" style="margin-top: 16px;">
                <div style="font-weight: bold; margin-bottom: 8px;">趋势图</div>
                <div v-show="trendData.length > 0" ref="trendChartIndustryRef" style="width:100%;height:300px;"></div>
                <el-empty v-if="trendData.length === 0" description="暂无趋势数据" :image-size="60" />
              </div>

              <div style="margin-top: 16px; display: flex; justify-content: space-between; align-items: center;">
                <span style="font-weight: bold;">关联股票</span>
                <el-button type="primary" size="small" icon="Plus" @click="handleBatchAddStocks">批量添加</el-button>
              </div>

              <el-table v-loading="plateStockLoading" :data="plateStockList" max-height="400" style="margin-top: 8px;">
                <el-table-column label="股票代码" align="center" prop="stockCode" width="120" />
                <el-table-column label="股票名称" align="center" prop="stockName" width="150" />
                <el-table-column label="市场" align="center" prop="market" width="100" />
                <el-table-column label="操作" align="center" width="100">
                  <template #default="scope">
                    <el-button link type="danger" icon="Delete" @click="handleRemovePlateStock(scope.row)">移除</el-button>
                  </template>
                </el-table-column>
              </el-table>

              <pagination
                v-show="plateStockTotal > 0"
                :total="plateStockTotal"
                v-model:page="plateStockQuery.pageNum"
                v-model:limit="plateStockQuery.pageSize"
                @pagination="loadPlateStocks"
              />
            </el-card>
            <el-card shadow="never" v-else>
              <el-empty description="请在左侧选择一个行业板块" />
            </el-card>
          </el-col>
        </el-row>
      </el-tab-pane>

      <!-- ==================== 概念板块 Tab ==================== -->
      <el-tab-pane label="概念板块" name="concept">
        <el-row :gutter="20">
          <!-- 左侧：概念列表 -->
          <el-col :span="10">
            <el-card shadow="never">
              <template #header>
                <div style="display: flex; justify-content: space-between; align-items: center;">
                  <span>概念板块</span>
                  <div>
                    <el-button type="success" size="small" icon="Check" @click="handleBatchFocus('CONCEPT', 1)">批量设为关注</el-button>
                    <el-button type="warning" size="small" icon="Close" @click="handleBatchFocus('CONCEPT', 0)">批量取消关注</el-button>
                    <el-button type="primary" size="small" icon="Plus" @click="handleAddPlate('CONCEPT')">新增</el-button>
                  </div>
                </div>
              </template>
              <el-table
                :data="conceptList"
                highlight-current-row
                @current-change="handleConceptRowClick"
                @selection-change="handleConceptSelectionChange"
                max-height="500"
                size="small"
              >
                <el-table-column type="selection" width="45" align="center" />
                <el-table-column label="概念名称" prop="plateName" :show-overflow-tooltip="true" />
                <el-table-column label="概念代码" prop="plateCode" width="100" align="center" :show-overflow-tooltip="true" />
                <el-table-column label="重点关注" width="110" align="center">
                  <template #default="scope">
                    <el-tag :type="scope.row.focusFlag === 1 ? 'warning' : 'info'" size="small">{{ scope.row.focusFlag === 1 ? '需要' : '不需要' }}</el-tag>
                  </template>
                </el-table-column>
                <el-table-column label="备注" prop="remark" min-width="120" :show-overflow-tooltip="true" />
                <el-table-column label="操作" width="100" align="center">
                  <template #default="scope">
                    <el-button link type="primary" size="small" icon="Edit" @click.stop="handleEditPlate(scope.row)" />
                    <el-button link type="danger" size="small" icon="Delete" @click.stop="handleDeletePlate(scope.row)" />
                  </template>
                </el-table-column>
              </el-table>
              <pagination
                v-show="conceptTotal > 0"
                :total="conceptTotal"
                v-model:page="conceptQuery.pageNum"
                v-model:limit="conceptQuery.pageSize"
                @pagination="loadConceptList"
              />
            </el-card>
          </el-col>

          <!-- 右侧：板块详情 + 关联股票 -->
          <el-col :span="14">
            <el-card shadow="never" v-if="currentPlate && currentPlate.plateType === 'CONCEPT'">
              <template #header>
                <span>{{ currentPlate.plateName }} - 详情</span>
              </template>
              <el-descriptions :column="2" border size="small">
                <el-descriptions-item label="板块名称">{{ currentPlate.plateName }}</el-descriptions-item>
                <el-descriptions-item label="板块类型">概念板块</el-descriptions-item>
                <el-descriptions-item label="同花顺代码">{{ currentPlate.plateCode || '-' }}</el-descriptions-item>
                <el-descriptions-item label="排序">{{ currentPlate.sortOrder }}</el-descriptions-item>
                <el-descriptions-item label="重点关注">
                  <el-tag :type="currentPlate.focusFlag === 1 ? 'warning' : 'info'" size="small">{{ currentPlate.focusFlag === 1 ? '需要' : '不需要' }}</el-tag>
                </el-descriptions-item>
                <el-descriptions-item label="备注">{{ currentPlate.remark || '-' }}</el-descriptions-item>
              </el-descriptions>

              <div v-loading="trendLoading" style="margin-top: 16px;">
                <div style="font-weight: bold; margin-bottom: 8px;">趋势图</div>
                <div v-show="trendData.length > 0" ref="trendChartConceptRef" style="width:100%;height:300px;"></div>
                <el-empty v-if="trendData.length === 0" description="暂无趋势数据" :image-size="60" />
              </div>

              <div style="margin-top: 16px; display: flex; justify-content: space-between; align-items: center;">
                <span style="font-weight: bold;">关联股票</span>
                <el-button type="primary" size="small" icon="Plus" @click="handleBatchAddStocks">批量添加</el-button>
              </div>

              <el-table v-loading="plateStockLoading" :data="plateStockList" max-height="400" style="margin-top: 8px;">
                <el-table-column label="股票代码" align="center" prop="stockCode" width="120" />
                <el-table-column label="股票名称" align="center" prop="stockName" width="150" />
                <el-table-column label="市场" align="center" prop="market" width="100" />
                <el-table-column label="操作" align="center" width="100">
                  <template #default="scope">
                    <el-button link type="danger" icon="Delete" @click="handleRemovePlateStock(scope.row)">移除</el-button>
                  </template>
                </el-table-column>
              </el-table>

              <pagination
                v-show="plateStockTotal > 0"
                :total="plateStockTotal"
                v-model:page="plateStockQuery.pageNum"
                v-model:limit="plateStockQuery.pageSize"
                @pagination="loadPlateStocks"
              />
            </el-card>
            <el-card shadow="never" v-else>
              <el-empty description="请在左侧选择一个概念板块" />
            </el-card>
          </el-col>
        </el-row>
      </el-tab-pane>
    </el-tabs>

    <!-- ==================== 板块新增/编辑对话框 ==================== -->
    <el-dialog :title="plateDialogTitle" v-model="plateDialogOpen" width="500px" append-to-body>
      <el-form ref="plateFormRef" :model="plateForm" :rules="plateFormRules" label-width="100px">
        <el-form-item label="板块名称" prop="plateName">
          <el-input v-model="plateForm.plateName" placeholder="请输入板块名称" />
        </el-form-item>
        <el-form-item label="同花顺代码" prop="plateCode">
          <el-input v-model="plateForm.plateCode" placeholder="请输入同花顺板块代码" />
        </el-form-item>
        <el-form-item label="排序" prop="sortOrder">
          <el-input-number v-model="plateForm.sortOrder" :min="0" controls-position="right" />
        </el-form-item>
        <el-form-item label="重点关注" prop="focusFlag">
          <el-radio-group v-model="plateForm.focusFlag">
            <el-radio :value="1">需要</el-radio>
            <el-radio :value="0">不需要</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="备注" prop="remark">
          <el-input v-model="plateForm.remark" type="textarea" placeholder="请输入备注" />
        </el-form-item>
      </el-form>
      <template #footer>
        <div class="dialog-footer">
          <el-button type="primary" @click="submitPlateForm">确 定</el-button>
          <el-button @click="plateDialogOpen = false">取 消</el-button>
        </div>
      </template>
    </el-dialog>

    <!-- ==================== 批量添加股票对话框 ==================== -->
    <el-dialog title="批量添加股票" v-model="batchAddOpen" width="700px" append-to-body>
      <el-input
        v-model="batchAddText"
        type="textarea"
        :rows="6"
        placeholder="粘贴股票代码，支持多种格式：&#10;纯代码: 600026&#10;代码+名称: 600026&#9;XX银行&#10;带前缀: sh600026&#10;逗号分隔: 600026,601128,601169"
      />
      <el-button type="primary" style="margin-top: 10px;" @click="handleParseCodes" :loading="parseLoading">解析代码</el-button>

      <div v-if="parsedResult" style="margin-top: 16px;">
        <h4>匹配结果（{{ parsedResult.matched.length }} 只）</h4>
        <el-table :data="parsedResult.matched" max-height="200" size="small" border>
          <el-table-column label="股票代码" prop="stockCode" width="120" />
          <el-table-column label="股票名称" prop="stockName" />
        </el-table>

        <h4 v-if="parsedResult.unmatched.length > 0" style="margin-top: 10px; color: #f56c6c;">未匹配代码（{{ parsedResult.unmatched.length }} 个）</h4>
        <p v-if="parsedResult.unmatched.length > 0" style="color: #909399;">{{ parsedResult.unmatched.join(', ') }}</p>
      </div>

      <template #footer>
        <div class="dialog-footer">
          <el-button type="primary" @click="submitBatchAdd" :disabled="!parsedResult || parsedResult.matched.length === 0">确认添加</el-button>
          <el-button @click="batchAddOpen = false">取 消</el-button>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<script setup name="StockPlate">
import * as echarts from 'echarts'
import { addPlate, updatePlate, delPlate, listPlate, getPlateStocks, addPlateStocks, delPlateStocks, parseStockCodes, updatePlateFocus, getPlateTrend } from "@/api/stock/plate"

const { proxy } = getCurrentInstance()

const activeTab = ref('industry')
const industryTreeData = ref([])
const conceptList = ref([])
const currentPlate = ref(null)
const industryRequestId = ref(0)
const conceptRequestId = ref(0)
const plateStockRequestId = ref(0)

// 板块趋势图相关
const trendLoading = ref(false)
const trendData = ref([])
const trendRequestId = ref(0)
const trendChartIndustryRef = ref(null)
const trendChartConceptRef = ref(null)
let trendChart = null

// 关联股票相关
const plateStockLoading = ref(false)
const plateStockList = ref([])
const plateStockTotal = ref(0)
const plateStockQuery = reactive({
  pageNum: 1,
  pageSize: 10,
  plateCode: null
})

// 板块新增/编辑对话框
const plateDialogOpen = ref(false)
const plateDialogTitle = ref('')
const plateForm = ref({})
const plateFormRules = {
  plateName: [{ required: true, message: '板块名称不能为空', trigger: 'blur' }]
}

// 批量添加
const batchAddOpen = ref(false)
const batchAddText = ref('')
const parseLoading = ref(false)
const parsedResult = ref(null)

// 批量重点关注选中行
const selectedIndustryRows = ref([])
const selectedConceptRows = ref([])

// 查询条件
const queryParams = reactive({
  plateName: undefined,
  plateCode: undefined,
  focusFlag: undefined,
})

// 分页
const industryQuery = reactive({ pageNum: 1, pageSize: 10 })
const conceptQuery = reactive({ pageNum: 1, pageSize: 10 })
const industryTotal = ref(0)
const conceptTotal = ref(0)

// ==================== 数据加载 ====================

function loadIndustryList() {
  const reqId = ++industryRequestId.value
  listPlate({ ...queryParams, plateType: 'INDUSTRY', pageNum: industryQuery.pageNum, pageSize: industryQuery.pageSize }).then(response => {
    if (reqId !== industryRequestId.value) return
    industryTreeData.value = response.rows || []
    industryTotal.value = response.total || 0
  })
}

function loadConceptList() {
  const reqId = ++conceptRequestId.value
  listPlate({ ...queryParams, plateType: 'CONCEPT', pageNum: conceptQuery.pageNum, pageSize: conceptQuery.pageSize }).then(response => {
    if (reqId !== conceptRequestId.value) return
    conceptList.value = response.rows || []
    conceptTotal.value = response.total || 0
  })
}

function loadPlateStocks() {
  if (!currentPlate.value) return
  plateStockLoading.value = true
  plateStockQuery.plateCode = currentPlate.value.plateCode
  const reqId = ++plateStockRequestId.value
  getPlateStocks(plateStockQuery).then(response => {
    if (reqId !== plateStockRequestId.value) return
    plateStockList.value = response.rows || []
    plateStockTotal.value = response.total || 0
  }).finally(() => {
    if (reqId === plateStockRequestId.value) plateStockLoading.value = false
  })
}

// ==================== 板块趋势图 ====================

function loadPlateTrend() {
  const plate = currentPlate.value
  if (!plate || !plate.plateName) return
  trendLoading.value = true
  const reqId = ++trendRequestId.value
  getPlateTrend({ plateType: plate.plateType, plateName: plate.plateName }).then(response => {
    if (reqId !== trendRequestId.value) return
    trendData.value = response.data || []
    nextTick(() => {
      if (trendData.value.length === 0) {
        disposeTrendChart()
        return
      }
      renderTrendChart()
    })
  }).finally(() => {
    if (reqId === trendRequestId.value) trendLoading.value = false
  })
}

function disposeTrendChart() {
  if (trendChart) {
    trendChart.dispose()
    trendChart = null
  }
}

function renderTrendChart() {
  const el = currentPlate.value && currentPlate.value.plateType === 'CONCEPT'
    ? trendChartConceptRef.value
    : trendChartIndustryRef.value
  if (!el) return
  disposeTrendChart()
  trendChart = echarts.init(el)

  const data = trendData.value
  const dates = data.map(d => (d.tradeDate || '').slice(0, 10))
  // 每点 [x=索引, y=指数, 涨跌幅] —— 涨跌幅作为 visualMap 的着色维度
  const values = data.map((d, i) => [i, d.price, d.tradeZdf])

  trendChart.setOption({
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'cross' },
      formatter: (params) => {
        const p = Array.isArray(params) ? params[0] : params
        if (!p) return ''
        const i = p.dataIndex
        const d = data[i]
        if (!d) return ''
        const zdf = d.tradeZdf == null ? '—' : d.tradeZdf + '%'
        return `${dates[i]}<br/>板块指数：${d.price == null ? '—' : d.price}<br/>涨跌幅：${zdf}`
      }
    },
    grid: { left: '6%', right: '5%', top: '10%', bottom: '15%' },
    xAxis: {
      type: 'value',
      minInterval: 1,
      axisLabel: { formatter: val => dates[Math.round(val)] || '' }
    },
    yAxis: { type: 'value', name: '板块指数', scale: true },
    visualMap: {
      show: false,
      dimension: 2,
      pieces: [
        { lt: 0, color: '#14b143' },
        { gte: 0, color: '#ef232a' }
      ]
    },
    dataZoom: [
      { type: 'inside', start: 0, end: 100 },
      { type: 'slider', start: 0, end: 100, bottom: 5 }
    ],
    series: [{
      name: '板块指数',
      type: 'line',
      data: values,
      showSymbol: false,
      lineStyle: { width: 2 }
    }]
  })
}

function handleTrendResize() {
  if (trendChart) trendChart.resize()
}

onMounted(() => {
  window.addEventListener('resize', handleTrendResize)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', handleTrendResize)
  disposeTrendChart()
})

// ==================== Tab 切换 ====================

function handleTabClick() {
  currentPlate.value = null
  plateStockList.value = []
  plateStockTotal.value = 0
  trendData.value = []
  disposeTrendChart()
}

// ==================== 查询过滤 ====================

function handleQuery() {
  industryQuery.pageNum = 1
  conceptQuery.pageNum = 1
  loadIndustryList()
  loadConceptList()
}

function resetQuery() {
  proxy.resetForm("queryRef")
  industryQuery.pageNum = 1
  conceptQuery.pageNum = 1
  loadIndustryList()
  loadConceptList()
}

/** 导出重点关注板块代码（TXT，行业+概念） */
function handleExportFocusCodes() {
  proxy.download('stock/plate/exportFocusCodes', {}, `focus_plate_codes_${new Date().getTime()}.txt`)
}

// ==================== 行业树点击 ====================

function handleIndustryNodeClick(data) {
  currentPlate.value = data
  plateStockQuery.pageNum = 1
  loadPlateStocks()
  loadPlateTrend()
}

// ==================== 概念行点击 ====================

function handleConceptRowClick(row) {
  if (row) {
    currentPlate.value = row
    plateStockQuery.pageNum = 1
    loadPlateStocks()
    loadPlateTrend()
  }
}

// ==================== 板块新增/编辑 ====================

function handleAddPlate(plateType) {
  plateForm.value = {
    id: undefined,
    plateName: undefined,
    plateType: plateType,
    plateCode: undefined,
    sortOrder: 0,
    focusFlag: 0,
    remark: undefined
  }
  plateDialogTitle.value = plateType === 'INDUSTRY' ? '新增行业板块' : '新增概念板块'
  plateDialogOpen.value = true
}

function handleEditPlate(data) {
  plateForm.value = {
    id: data.id,
    plateName: data.plateName,
    plateType: data.plateType,
    plateCode: data.plateCode,
    sortOrder: data.sortOrder,
    focusFlag: data.focusFlag,
    remark: data.remark
  }
  plateDialogTitle.value = '编辑板块'
  plateDialogOpen.value = true
}

function submitPlateForm() {
  proxy.$refs["plateFormRef"].validate(valid => {
    if (valid) {
      if (plateForm.value.id != undefined) {
        updatePlate(plateForm.value).then(() => {
          proxy.$modal.msgSuccess("修改成功")
          plateDialogOpen.value = false
          refreshData()
        })
      } else {
        addPlate(plateForm.value).then(() => {
          proxy.$modal.msgSuccess("新增成功")
          plateDialogOpen.value = false
          refreshData()
        })
      }
    }
  })
}

function handleDeletePlate(data) {
  proxy.$modal.confirm('是否确认删除板块"' + data.plateName + '"？').then(function() {
    return delPlate(data.id)
  }).then(() => {
    proxy.$modal.msgSuccess("删除成功")
    currentPlate.value = null
    refreshData()
  }).catch(() => {})
}

// ==================== 关联股票管理 ====================

function handleBatchAddStocks() {
  batchAddText.value = ''
  parsedResult.value = null
  batchAddOpen.value = true
}

function handleParseCodes() {
  if (!batchAddText.value.trim()) {
    proxy.$modal.msgWarning("请输入股票代码")
    return
  }
  parseLoading.value = true
  parseStockCodes(batchAddText.value).then(response => {
    parsedResult.value = response.data
    parseLoading.value = false
  }).catch(() => {
    parseLoading.value = false
  })
}

function submitBatchAdd() {
  if (!parsedResult.value || parsedResult.value.matched.length === 0) return
  const stockCodes = parsedResult.value.matched.map(s => s.stockCode)
  addPlateStocks(currentPlate.value.plateCode, stockCodes).then(() => {
    proxy.$modal.msgSuccess("添加成功")
    batchAddOpen.value = false
    loadPlateStocks()
  })
}

function handleRemovePlateStock(row) {
  proxy.$modal.confirm('是否确认将股票"' + row.stockName + '(' + row.stockCode + ')"从该板块中移除？').then(function() {
    return delPlateStocks(currentPlate.value.plateCode, [row.stockCode])
  }).then(() => {
    proxy.$modal.msgSuccess("移除成功")
    loadPlateStocks()
  }).catch(() => {})
}

// ==================== 重点关注批量操作 ====================

function handleIndustrySelectionChange(selection) {
  selectedIndustryRows.value = selection
}

function handleConceptSelectionChange(selection) {
  selectedConceptRows.value = selection
}

function handleBatchFocus(plateType, focusFlag) {
  const selected = plateType === 'INDUSTRY' ? selectedIndustryRows.value : selectedConceptRows.value
  if (!selected || selected.length === 0) {
    proxy.$modal.msgWarning("请先勾选要操作的板块")
    return
  }
  const ids = selected.map(r => r.id)
  const actionText = focusFlag === 1 ? '设为关注' : '取消关注'
  proxy.$modal.confirm(`是否确认将选中的 ${selected.length} 个板块${actionText}？`).then(function() {
    return updatePlateFocus(ids, focusFlag)
  }).then(() => {
    proxy.$modal.msgSuccess(`${actionText}成功`)
    selectedIndustryRows.value = []
    selectedConceptRows.value = []
    refreshData()
  }).catch(() => {})
}

// ==================== 刷新数据 ====================

function refreshData() {
  loadIndustryList()
  loadConceptList()
  if (currentPlate.value) {
    loadPlateStocks()
  }
}

// 初始化
loadIndustryList()
loadConceptList()
</script>
