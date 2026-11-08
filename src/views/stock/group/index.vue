<template>
  <div class="app-container">
    <el-form :model="queryParams" ref="queryRef" :inline="true" v-show="showSearch" label-width="68px">
      <el-form-item label="分组名称" prop="groupName">
        <el-input v-model="queryParams.groupName" placeholder="请输入分组名称" clearable @keyup.enter="handleQuery"/>
      </el-form-item>
      <el-form-item>
        <el-button type="primary" icon="Search" @click="handleQuery">搜索</el-button>
        <el-button icon="Refresh" @click="resetQuery">重置</el-button>
      </el-form-item>
    </el-form>

    <el-row :gutter="10" class="mb8">
      <el-col :span="1.5">
        <el-button type="primary" plain icon="Plus" @click="handleAdd">新增</el-button>
      </el-col>
      <el-col :span="1.5">
        <el-button type="danger" plain icon="Delete" :disabled="multiple" @click="handleDelete">删除</el-button>
      </el-col>
      <right-toolbar v-model:showSearch="showSearch" @queryTable="getList"></right-toolbar>
    </el-row>

    <el-table v-loading="loading" :data="groupList" @selection-change="handleSelectionChange">
      <el-table-column type="selection" width="55" align="center" />
      <el-table-column label="分组名称" align="center" prop="groupName" :show-overflow-tooltip="true" />
      <el-table-column label="备注" align="center" prop="remark" :show-overflow-tooltip="true" />
      <el-table-column label="更新时间" align="center" prop="updateTime" width="180">
        <template #default="scope">
          <span>{{ parseTime(scope.row.updateTime, '{y}-{m}-{d} {h}:{i}:{s}') || '-' }}</span>
        </template>
      </el-table-column>
      <el-table-column label="操作" align="center" class-name="small-padding fixed-width" width="200">
        <template #default="scope">
          <el-button link type="primary" icon="Edit" @click="handleUpdate(scope.row)">修改</el-button>
          <el-button link type="primary" icon="Delete" @click="handleDelete(scope.row)">删除</el-button>
          <el-button link type="primary" icon="Plus" @click="handleAddStocks(scope.row)">新增股票</el-button>
          <el-button link type="primary" icon="List" @click="handleStockList(scope.row)">股票列表</el-button>
        </template>
      </el-table-column>
    </el-table>

    <pagination
      v-show="total>0"
      :total="total"
      v-model:page="queryParams.pageNum"
      v-model:limit="queryParams.pageSize"
      @pagination="getList"
    />

    <!-- 添加或修改分组对话框 -->
    <el-dialog :title="title" v-model="open" width="500px" append-to-body>
      <el-form ref="groupRef" :model="form" :rules="rules" label-width="80px">
        <el-form-item label="分组名称" prop="groupName">
          <el-input v-model="form.groupName" placeholder="请输入分组名称" />
        </el-form-item>
        <el-form-item label="备注" prop="remark">
          <el-input v-model="form.remark" type="textarea" placeholder="请输入备注" />
        </el-form-item>
      </el-form>
      <template #footer>
        <div class="dialog-footer">
          <el-button type="primary" @click="submitForm">确 定</el-button>
          <el-button @click="cancel">取 消</el-button>
        </div>
      </template>
    </el-dialog>

    <!-- 新增股票弹窗 -->
    <el-dialog :title="'新增股票 - ' + currentGroupName" v-model="addStockOpen" width="900px" append-to-body @opened="loadAddStocks">
      <el-form :model="addStockQuery" :inline="true" label-width="68px">
        <el-form-item label="股票代码" prop="stockCode">
          <el-input v-model="addStockQuery.stockCode" placeholder="请输入股票代码" clearable @keyup.enter="handleAddStockQuery"/>
        </el-form-item>
        <el-form-item label="股票名称" prop="stockName">
          <el-input v-model="addStockQuery.stockName" placeholder="请输入股票名称" clearable @keyup.enter="handleAddStockQuery"/>
        </el-form-item>
        <el-form-item label="市场" prop="market">
          <el-select v-model="addStockQuery.market" placeholder="请选择市场" clearable>
            <el-option v-for="m in marketOptions" :key="m.value" :label="m.label" :value="m.value" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" icon="Search" @click="handleAddStockQuery">搜索</el-button>
          <el-button icon="Refresh" @click="resetAddStockQuery">重置</el-button>
        </el-form-item>
      </el-form>

      <el-table ref="addStockTableRef" v-loading="addStockLoading" :data="addStockList" @selection-change="handleAddStockSelect" max-height="400">
        <el-table-column type="selection" width="55" align="center" />
        <el-table-column label="股票代码" align="center" prop="stockCode" width="120" />
        <el-table-column label="股票名称" align="center" prop="stockName" width="150" />
        <el-table-column label="市场" align="center" prop="market" width="120" />
      </el-table>

      <pagination
        v-show="addStockTotal>0"
        :total="addStockTotal"
        v-model:page="addStockQuery.pageNum"
        v-model:limit="addStockQuery.pageSize"
        @pagination="loadAddStocks"
      />

      <template #footer>
        <div class="dialog-footer">
          <el-button type="primary" @click="submitAddStocks" :disabled="addSelectedIds.length === 0">确 定</el-button>
          <el-button @click="addStockOpen = false">取 消</el-button>
        </div>
      </template>
    </el-dialog>

    <!-- 股票列表弹窗 -->
    <el-dialog :title="currentGroupName + ' - 股票列表' + ((currentGroupName === '观察池' || currentGroupName === '连续上涨观察池' || currentGroupName === '跌停反转') ? '（按入池时间倒序）' : '')" v-model="detailStockOpen" width="1200px" top="6vh" append-to-body @opened="loadDetailStocks">
      <el-table ref="detailStockTableRef" v-loading="detailStockLoading" :data="detailStockList" max-height="460" @selection-change="handleDetailStockSelect">
        <el-table-column type="selection" width="55" align="center" />
        <el-table-column label="股票代码" align="center" prop="stockCode" width="110" />
        <el-table-column label="股票名称" align="center" prop="stockName" min-width="150" :show-overflow-tooltip="true" />
        <el-table-column label="市场" align="center" prop="market" width="80" />
        <el-table-column v-if="currentGroupName === '观察池' || currentGroupName === '连续上涨观察池' || currentGroupName === '跌停反转'" label="入池时间" align="center" prop="groupCreateTime" width="120">
          <template #default="scope">
            <span>{{ parseTime(scope.row.groupCreateTime, '{y}-{m}-{d}') || '-' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="现价" align="center" prop="currentPrice" width="90" />
        <el-table-column label="涨跌幅" align="center" prop="changeRate" width="90">
          <template #default="scope">
            <span :style="{ color: rateColor(scope.row.changeRate) }">{{ rateText(scope.row.changeRate) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" align="center" class-name="small-padding fixed-width" width="160">
          <template #default="scope">
            <el-button link type="primary" icon="TrendCharts" @click="openKline(scope.row)">走势</el-button>
            <el-button link type="danger" icon="Delete" @click="handleRemoveStock(scope.row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>

      <pagination
        v-show="detailStockTotal>0"
        :total="detailStockTotal"
        v-model:page="detailStockQuery.pageNum"
        v-model:limit="detailStockQuery.pageSize"
        @pagination="loadDetailStocks"
      />

      <template #footer>
        <div class="dialog-footer">
          <el-button type="danger" plain icon="Delete" :disabled="detailSelectedCodes.length === 0" @click="handleBatchRemoveStocks">批量删除</el-button>
          <el-button type="warning" plain icon="Download" @click="handleExportGroupStocks">导出TXT</el-button>
          <el-button type="primary" plain icon="Upload" @click="triggerImportGroupStocks">导入TXT/SEL</el-button>
          <input ref="importFileRef" type="file" accept=".txt,.sel" style="display:none" @change="handleImportGroupStocks" />
          <el-button @click="detailStockOpen = false">关 闭</el-button>
        </div>
      </template>
    </el-dialog>

    <StockKlineDialog ref="klineDialogRef" />
  </div>
</template>

<script setup name="StockGroup">
import { listGroup, getGroup, delGroup, addGroup, updateGroup, getGroupStocks, addGroupStocks, delGroupStocks, listExcludeStocks, importGroupStocks } from "@/api/stock/group"
import { MARKET_OPTIONS } from "@/utils/stock/constants"
import StockKlineDialog from "@/components/StockKlineDialog/index.vue"

const { proxy } = getCurrentInstance()
const marketOptions = MARKET_OPTIONS
const klineDialogRef = ref(null)
const importFileRef = ref(null)
const detailStockTableRef = ref(null)

const loading = ref(true)
const listRequestId = ref(0)
const addStockRequestId = ref(0)
const detailStockRequestId = ref(0)
const ids = ref([])
const multiple = ref(true)
const showSearch = ref(true)
const total = ref(0)
const groupList = ref([])
const title = ref("")
const open = ref(false)

// 新增股票相关
const addStockOpen = ref(false)
const addStockLoading = ref(false)
const addStockTotal = ref(0)
const addStockList = ref([])
const addSelectedIds = ref([])
const currentGroupId = ref(null)
const currentGroupName = ref('')

const addStockQuery = reactive({
  pageNum: 1,
  pageSize: 10,
  stockCode: undefined,
  stockName: undefined,
  market: undefined
})

// 详情列表相关
const detailStockOpen = ref(false)
const detailStockLoading = ref(false)
const detailStockTotal = ref(0)
const detailStockList = ref([])
const detailSelectedCodes = ref([])

const detailStockQuery = reactive({
  pageNum: 1,
  pageSize: 10,
  groupId: null
})

const data = reactive({
  queryParams: {
    pageNum: 1,
    pageSize: 10,
    groupName: undefined
  },
  form: {},
  rules: {
    groupName: [{ required: true, message: "分组名称不能为空", trigger: "blur" }]
  }
})

const { queryParams, form, rules } = toRefs(data)

/** 查询分组列表 */
function getList() {
  loading.value = true
  const reqId = ++listRequestId.value
  listGroup(queryParams.value).then(response => {
    if (reqId !== listRequestId.value) return
    groupList.value = response.rows
    total.value = response.total
  }).finally(() => {
    if (reqId === listRequestId.value) loading.value = false
  })
}

/** 取消按钮 */
function cancel() {
  open.value = false
  reset()
}

/** 表单重置 */
function reset() {
  form.value = {
    id: undefined,
    groupName: undefined,
    remark: undefined
  }
  proxy.resetForm("groupRef")
}

/** 搜索按钮操作 */
function handleQuery() {
  queryParams.value.pageNum = 1
  getList()
}

/** 重置按钮操作 */
function resetQuery() {
  proxy.resetForm("queryRef")
  handleQuery()
}

/** 多选框选中数据 */
function handleSelectionChange(selection) {
  ids.value = selection.map(item => item.id)
  multiple.value = !selection.length
}

/** 新增按钮操作 */
function handleAdd() {
  reset()
  open.value = true
  title.value = "添加分组"
}

/** 修改按钮操作 */
function handleUpdate(row) {
  reset()
  const id = row.id || ids.value
  getGroup(id).then(response => {
    form.value = response.data
    open.value = true
    title.value = "修改分组"
  })
}

/** 提交按钮 */
function submitForm() {
  proxy.$refs["groupRef"].validate(valid => {
    if (valid) {
      if (form.value.id != undefined) {
        updateGroup(form.value).then(() => {
          proxy.$modal.msgSuccess("修改成功")
          open.value = false
          getList()
        })
      } else {
        addGroup(form.value).then(() => {
          proxy.$modal.msgSuccess("新增成功")
          open.value = false
          getList()
        })
      }
    }
  })
}

/** 删除按钮操作 */
function handleDelete(row) {
  const _ids = row.id || ids.value
  proxy.$modal.confirm('是否确认删除分组编号为"' + _ids + '"的数据项？').then(function() {
    return delGroup(_ids)
  }).then(() => {
    getList()
    proxy.$modal.msgSuccess("删除成功")
  }).catch(() => {})
}

// ==================== 新增股票 ====================

/** 打开新增股票对话框 */
function handleAddStocks(row) {
  currentGroupId.value = row.id
  currentGroupName.value = row.groupName
  addStockQuery.pageNum = 1
  addStockQuery.stockCode = undefined
  addStockQuery.stockName = undefined
  addStockQuery.market = undefined
  addSelectedIds.value = []
  addStockOpen.value = true
}

/** 加载可选股票列表（排除已添加的） */
function loadAddStocks() {
  addStockLoading.value = true
  const reqId = ++addStockRequestId.value
  listExcludeStocks(currentGroupId.value, addStockQuery).then(response => {
    if (reqId !== addStockRequestId.value) return
    addStockList.value = response.rows
    addStockTotal.value = response.total
  }).finally(() => {
    if (reqId === addStockRequestId.value) addStockLoading.value = false
  })
}

/** 搜索新增股票 */
function handleAddStockQuery() {
  addStockQuery.pageNum = 1
  loadAddStocks()
}

/** 重置新增股票搜索 */
function resetAddStockQuery() {
  addStockQuery.stockCode = undefined
  addStockQuery.stockName = undefined
  addStockQuery.market = undefined
  handleAddStockQuery()
}

/** 新增股票选中 */
function handleAddStockSelect(selection) {
  addSelectedIds.value = selection.map(item => item.stockCode)
}

/** 提交新增 */
function submitAddStocks() {
  if (addSelectedIds.value.length === 0) {
    proxy.$modal.msgWarning("请至少选择一只股票")
    return
  }
  addGroupStocks(currentGroupId.value, addSelectedIds.value).then(() => {
    proxy.$modal.msgSuccess("新增成功")
    addStockOpen.value = false
    getList()
  })
}

// ==================== 股票列表 ====================

/** 打开股票列表对话框 */
function handleStockList(row) {
  currentGroupId.value = row.id
  currentGroupName.value = row.groupName
  detailStockQuery.pageNum = 1
  detailStockQuery.groupId = row.id
  detailStockOpen.value = true
}

/** 导出当前分组的股票代码（TXT，一行一个） */
function handleExportGroupStocks() {
  proxy.download(`stock/group/${currentGroupId.value}/stocks/exportTxt`, {}, `${currentGroupName.value}_股票_${new Date().getTime()}.txt`)
}

/** 触发 TXT 文件选择 */
function triggerImportGroupStocks() {
  if (importFileRef.value) {
    importFileRef.value.click()
  }
}

/** 读取 TXT/SEL，提取 6 位股票代码后导入当前分组 */
function handleImportGroupStocks(event) {
  const file = event.target.files && event.target.files[0]
  if (!file) return
  const reader = new FileReader()
  reader.onload = e => {
    const codes = extractStockCodes(e.target.result)
    if (!codes.length) {
      proxy.$modal.msgWarning('未解析到股票代码（支持 .txt / .sel）')
      return
    }
    importGroupStocks(currentGroupId.value, codes).then(res => {
      proxy.$modal.msgSuccess(res.msg || `导入 ${codes.length} 个代码`)
      detailStockQuery.pageNum = 1
      loadDetailStocks()
      getList()
    }).catch(() => {})
  }
  reader.readAsArrayBuffer(file)
  event.target.value = ''
}

/** 兼容文本/二进制 SEL：UTF-8/GBK/UTF-16、ASCII 代码串、4 字节整数 */
function extractStockCodes(buffer) {
  const textCodes = new Set()
  const codes = new Set()
  const bytes = new Uint8Array(buffer)
  const addCode = code => {
    if (isPlausibleStockCode(code) && codes.size < 10000) {
      codes.add(code)
    }
  }
  const addTextCode = code => {
    if (isPlausibleStockCode(code) && textCodes.size < 10000) {
      textCodes.add(code)
    }
  }
  const addFromText = text => {
    text.split(/[^0-9]+/).forEach(token => {
      if (token.length === 6) {
        addTextCode(token)
      } else if (token.length === 7 && (token[0] === '0' || token[0] === '1')) {
        // 兼容“市场位 0/1 + 6位代码”的 7 位格式（如 1600000）
        addTextCode(token.slice(1))
      }
    })
  }

  // 1) 按单字节转 Latin-1，可保留 ASCII 数字串
  let latin = ''
  for (let i = 0; i < bytes.length; i++) {
    latin += String.fromCharCode(bytes[i])
  }
  addFromText(latin)

  // 2) 常见文本编码
  for (const encoding of ['utf-8', 'gbk', 'utf-16le', 'utf-16be']) {
    try {
      addFromText(new TextDecoder(encoding).decode(bytes))
    } catch (e) {
      // 浏览器不支持该编码时忽略
    }
  }

  // 文本里已经解析到代码，直接返回，避免二进制扫描引入误判
  if (textCodes.size > 0) {
    return [...textCodes]
  }

  // 3) 部分二进制 SEL 直接用 4 字节整数存代码，按小端/大端各扫一遍
  const view = new DataView(buffer)
  for (let i = 0; i + 4 <= bytes.length; i++) {
    const le = view.getUint32(i, true)
    const be = view.getUint32(i, false)
    addCode(String(le).padStart(6, '0'))
    addCode(String(be).padStart(6, '0'))
  }
  return [...codes]
}

/** 过滤明显不像 A 股代码的数字，减少二进制误判 */
function isPlausibleStockCode(code) {
  if (!/^\d{6}$/.test(code)) return false
  const n = Number(code)
  return (n >= 1 && n <= 3999)
    || (n >= 300000 && n <= 301999)
    || (n >= 600000 && n <= 605999)
    || (n >= 688000 && n <= 689999)
    || (n >= 430000 && n <= 439999)
    || (n >= 830000 && n <= 839999)
    || (n >= 870000 && n <= 879999)
    || (n >= 920000 && n <= 920999)
}

/** 加载分组下的股票列表 */
function loadDetailStocks() {
  detailStockLoading.value = true
  const reqId = ++detailStockRequestId.value
  getGroupStocks(detailStockQuery).then(response => {
    if (reqId !== detailStockRequestId.value) return
    detailStockList.value = response.rows || []
    detailStockTotal.value = response.total || 0
    detailSelectedCodes.value = []
    nextTick(() => detailStockTableRef.value?.clearSelection())
  }).finally(() => {
    if (reqId === detailStockRequestId.value) detailStockLoading.value = false
  })
}

/** 在新标签页打开K线查询 */
function openKline(row) {
  klineDialogRef.value.open(row)
}

/** 涨跌幅颜色：红涨绿跌 */
function rateColor(rate) {
  const v = Number(rate)
  if (rate === null || rate === undefined || isNaN(v) || v === 0) return ''
  return v > 0 ? '#f56c6c' : '#67c23a'
}

/** 涨跌幅文本，空值显示 - */
function rateText(rate) {
  const v = Number(rate)
  if (rate === null || rate === undefined || isNaN(v)) return '-'
  return (v > 0 ? '+' : '') + v.toFixed(2) + '%'
}

/** 详情列表勾选 */
function handleDetailStockSelect(selection) {
  detailSelectedCodes.value = selection.map(item => item.stockCode)
}

/** 批量移除股票 */
function handleBatchRemoveStocks() {
  const codes = [...detailSelectedCodes.value]
  if (codes.length === 0) return
  proxy.$modal.confirm('是否确认将选中的 ' + codes.length + ' 只股票从该分组中移除？').then(function() {
    return delGroupStocks(currentGroupId.value, codes)
  }).then(() => {
    proxy.$modal.msgSuccess('已移除 ' + codes.length + ' 只股票')
    detailSelectedCodes.value = []
    loadDetailStocks()
    getList()
  }).catch(() => {})
}

/** 移除股票 */
function handleRemoveStock(row) {
  proxy.$modal.confirm('是否确认将股票"' + row.stockName + '(' + row.stockCode + ')' + '"从该分组中移除？').then(function() {
    return delGroupStocks(currentGroupId.value, [row.stockCode])
  }).then(() => {
    proxy.$modal.msgSuccess("移除成功")
    loadDetailStocks()
    getList()
  }).catch(() => {})
}

getList()
</script>

<style scoped>
</style>

