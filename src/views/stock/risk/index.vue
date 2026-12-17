<template>
  <div class="app-container">
    <el-card shadow="never" class="rk-card">
      <!-- 排雷进度条 -->
      <el-progress v-if="running || txtRunning" class="rk-progress" :percentage="progressPercent" :stroke-width="16" text-inside :format="progressFormat" />

      <!-- 顶部 -->
      <div class="rk-head">
        <div class="rk-meta">
          <el-tag v-if="checkDate" type="info" size="small">检查日 {{ checkDate }}</el-tag>
          <el-tag v-if="countA" type="danger" size="small">A {{ countA }}</el-tag>
          <el-tag v-if="countB" type="warning" size="small">B {{ countB }}</el-tag>
          <el-tag v-if="countPass" type="success" size="small">通过 {{ countPass }}</el-tag>
          <span class="rk-tip">检查分组：{{ GROUP_NAME }}</span>
        </div>
        <div class="rk-btns">
          <el-button icon="Setting" @click="goAdjustStocks">调整监控股票</el-button>
          <el-button icon="Upload" :loading="txtRunning" @click="triggerTxtImport">TXT排雷</el-button>
          <el-button type="primary" icon="VideoPlay" :loading="running" @click="handleRun">立即重跑</el-button>
          <input ref="txtFileRef" type="file" accept=".txt" style="display:none" @change="handleTxtFile" />
        </div>
      </div>

      <!-- 周度复盘提示条 -->
      <el-alert
        v-if="review && (review.newRisks.length || review.cleared.length || review.nearMiss.length)"
        class="rk-review-bar"
        :type="reviewAlertType"
        :closable="false"
        show-icon
      >
        <template #title>
          <span v-if="review.firstRun" class="rk-review-text">
            首次检查 {{ review.checkDate }}：当前 A <b>{{ review.countA }}</b> 只 / B <b>{{ review.countB }}</b> 只
          </span>
          <span v-else class="rk-review-text">
            排雷复盘 {{ review.checkDate }}：新增 <b>{{ review.newRisks.length }}</b> 只 ·
            解除 {{ review.cleared.length }} 只 ·
            近失 {{ review.nearMiss.length }} 条
          </span>
          <el-button link type="primary" @click="reviewOpen = true">查看</el-button>
        </template>
      </el-alert>

      <!-- 筛选 -->
      <el-form :inline="true" class="rk-filter">
        <el-form-item label="级别">
          <el-select v-model="filter.level" placeholder="全部" clearable style="width: 120px">
            <el-option label="A" value="A" />
            <el-option label="B" value="B" />
            <el-option label="通过" value="N" />
          </el-select>
        </el-form-item>
        <el-form-item label="代码/名称">
          <el-input v-model="filter.kw" placeholder="模糊匹配" clearable style="width: 180px" />
        </el-form-item>
      </el-form>

      <el-table v-if="rows.length" v-loading="loading" :data="filteredRows" size="small" border>
        <el-table-column label="代码" prop="stockCode" width="110" />
        <el-table-column label="名称" prop="stockName" width="150" :show-overflow-tooltip="true" />
        <el-table-column label="级别" width="90" align="center">
          <template #default="s">
            <el-tag size="small" :type="levelType(s.row.riskLevel)" :effect="s.row.riskLevel === 'N' ? 'plain' : 'dark'">
              {{ s.row.riskLevel }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="动作" prop="action" width="120" align="center" />
        <el-table-column label="结论" prop="summary" min-width="360" :show-overflow-tooltip="true" />
        <el-table-column label="操作" width="90" align="center" fixed="right">
          <template #default="s">
            <el-button link type="primary" @click="openDetail(s.row)">明细</el-button>
          </template>
        </el-table-column>
      </el-table>

      <el-empty v-if="!loading && rows.length === 0" description="还没有排雷结果，点右上角「立即重跑」" />
    </el-card>

    <!-- 单票明细 -->
    <el-dialog v-model="detailOpen" :title="(detailRow.stockName || '') + ' 排雷明细'" width="760px" append-to-body>
      <el-alert
        :title="'结论：' + (detailRow.action || '-')"
        :type="detailRow.riskLevel === 'A' ? 'error' : detailRow.riskLevel === 'B' ? 'warning' : 'success'"
        :closable="false"
        show-icon
      >
        <template #default>{{ detailRow.summary }}</template>
      </el-alert>
      <el-table :data="detailChecks" size="small" border style="margin-top: 12px">
        <el-table-column label="检查项" prop="checkLabel" width="120" />
        <el-table-column label="级别" align="center" width="80">
          <template #default="s">
            <el-tag size="small" :type="hitTagType(s.row.level)">{{ s.row.level }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="日期" prop="date" width="110" align="center" />
        <el-table-column label="说明" prop="text" />
        <el-table-column label="公告" width="70" align="center">
          <template #default="s">
            <el-link v-if="s.row.url" :href="s.row.url" target="_blank" type="primary">原文</el-link>
            <span v-else>-</span>
          </template>
        </el-table-column>
      </el-table>
      <p class="rk-dialog-tip">「无」只代表公开数据里没扫到，不等于没有雷；重大事项以公告原文为准。</p>
    </el-dialog>

    <!-- 周度复盘 -->
    <el-dialog v-model="reviewOpen" title="排雷复盘" width="860px" append-to-body>
      <el-divider content-position="left">本周新增风险（{{ review?.newRisks?.length || 0 }}）</el-divider>
      <el-table :data="review?.newRisks || []" size="small" border>
        <el-table-column label="代码" prop="code" width="100" />
        <el-table-column label="名称" prop="name" width="120" />
        <el-table-column label="级别" prop="level" width="70" align="center" />
        <el-table-column label="动作" prop="action" width="100" align="center" />
        <el-table-column label="原因" prop="summary" :show-overflow-tooltip="true" />
      </el-table>

      <el-divider content-position="left">已解除（{{ review?.cleared?.length || 0 }}）</el-divider>
      <el-table :data="review?.cleared || []" size="small" border>
        <el-table-column label="代码" prop="code" width="100" />
        <el-table-column label="名称" prop="name" width="120" />
        <el-table-column label="原级别" prop="level" width="70" align="center" />
        <el-table-column label="原动作" prop="action" width="100" align="center" />
        <el-table-column label="原因" prop="summary" :show-overflow-tooltip="true" />
      </el-table>

      <el-divider content-position="left">近失：命中强词但没算雷（{{ review?.nearMiss?.length || 0 }}）</el-divider>
      <el-table :data="review?.nearMiss || []" size="small" border max-height="240">
        <el-table-column label="代码" prop="code" width="100" />
        <el-table-column label="名称" prop="name" width="120" />
        <el-table-column label="日期" prop="date" width="110" align="center" />
        <el-table-column label="内容" prop="text" :show-overflow-tooltip="true" />
      </el-table>
      <p class="rk-dialog-tip">
        近失名单是复核用的：出现「立案、终止、预亏」这类词但最终没算雷，可能是旧闻，也可能是规则漏了。
      </p>
    </el-dialog>

    <!-- TXT 导入排雷结果 -->
    <el-dialog v-model="txtResultOpen" title="TXT排雷结果" width="900px" append-to-body>
      <div class="rk-txt-summary">
        <el-tag type="info" size="small">导入 {{ txtResult.total }}</el-tag>
        <el-tag type="success" size="small">通过 {{ txtPassCount }}</el-tag>
        <el-tag v-if="txtCountA" type="danger" size="small">A {{ txtCountA }}</el-tag>
        <el-tag v-if="txtCountB" type="warning" size="small">B {{ txtCountB }}</el-tag>
        <el-tag v-if="txtResult.unknown.length" type="info" size="small">未找到 {{ txtResult.unknown.length }}</el-tag>
      </div>
      <el-alert
        v-if="txtResult.unknown.length"
        type="warning"
        :closable="false"
        show-icon
        class="rk-txt-alert"
        :title="'以下代码在股票基础表中不存在：' + txtResult.unknown.join('、')"
      />
      <el-table :data="txtResult.rows" size="small" border max-height="420">
        <el-table-column label="代码" prop="stockCode" width="100" />
        <el-table-column label="名称" prop="stockName" width="130" :show-overflow-tooltip="true" />
        <el-table-column label="级别" width="80" align="center">
          <template #default="s">
            <el-tag size="small" :type="levelType(s.row.riskLevel)" :effect="s.row.riskLevel === 'N' ? 'plain' : 'dark'">
              {{ s.row.riskLevel }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="动作" prop="action" width="110" align="center" />
        <el-table-column label="结论" prop="summary" min-width="320" :show-overflow-tooltip="true" />
        <el-table-column label="操作" width="80" align="center">
          <template #default="s">
            <el-button link type="primary" @click="openDetail(s.row)">明细</el-button>
          </template>
        </el-table-column>
      </el-table>
      <p class="rk-dialog-tip">通过 = 5 项排雷检查均未触发；导出的 TXT 只包含这些股票的代码，一行一个。</p>
      <template #footer>
        <el-button type="primary" icon="Download" :disabled="!txtPassCount" @click="exportTxtPassed">导出通过TXT</el-button>
        <el-button @click="txtResultOpen = false">关闭</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup name="StockRisk">
import { getLatestRisk, runRiskCheck, getRiskReview, getRiskProgress, checkRiskTxt } from "@/api/stock/risk"

// 与任务7（股票排雷）配置 stock.risk.group 保持一致
const GROUP_NAME = '预购股'

const { proxy } = getCurrentInstance()

const loading = ref(false)
const running = ref(false)
const rows = ref([])
const review = ref(null)
const reviewOpen = ref(false)
const detailOpen = ref(false)
const detailRow = ref({})

// TXT 导入排雷
const txtFileRef = ref(null)
const txtRunning = ref(false)
const txtResultOpen = ref(false)
const txtResult = reactive({ total: 0, rows: [], unknown: [] })

const filter = reactive({ level: undefined, kw: '' })

// 排雷进度（轮询）
const progress = reactive({ total: 0, checked: 0, current: '' })
let progressTimer = null

const CHECK_LABELS = { 1: '①财报/预告', 2: '②并购重组', 3: '③解禁/减持', 4: '④监管/诉讼', 5: '⑤其他利空' }

const checkDate = computed(() => {
  if (rows.value.length && rows.value[0].checkDate) return String(rows.value[0].checkDate).slice(0, 10)
  return review.value && review.value.checkDate ? review.value.checkDate : ''
})

const countA = computed(() => rows.value.filter(r => r.riskLevel === 'A').length)
const countB = computed(() => rows.value.filter(r => r.riskLevel === 'B').length)
const countPass = computed(() => rows.value.filter(r => r.riskLevel === 'N').length)

const filteredRows = computed(() => {
  const kw = (filter.kw || '').trim().toLowerCase()
  return rows.value.filter(r => {
    if (filter.level && r.riskLevel !== filter.level) return false
    if (!kw) return true
    return (r.stockCode || '').toLowerCase().includes(kw) || (r.stockName || '').toLowerCase().includes(kw)
  })
})

const reviewAlertType = computed(() => {
  const r = review.value
  if (!r) return 'info'
  if (r.countA > 0) return 'error'
  if (r.countB > 0) return 'warning'
  return 'info'
})

const detailChecks = computed(() => {
  const hits = detailRow.value.hits || []
  return [1, 2, 3, 4, 5].map(k => {
    const hit = hits.find(h => String(h.check) === String(k))
    return {
      checkLabel: CHECK_LABELS[k],
      level: hit ? hit.level : '无',
      date: hit ? hit.date : '',
      text: hit ? hit.text : '无',
      url: hit ? hit.url : ''
    }
  })
})

function levelType(level) {
  if (level === 'A') return 'danger'
  if (level === 'B') return 'warning'
  if (level === 'N') return 'success'
  return 'info'
}

function hitTagType(level) {
  if (level === 'A') return 'danger'
  if (level === 'B') return 'warning'
  return 'info'
}

async function loadAll() {
  loading.value = true
  try {
    const [listRes, reviewRes] = await Promise.all([
      getLatestRisk(GROUP_NAME),
      getRiskReview(GROUP_NAME)
    ])
    rows.value = listRes.data || []
    const d = reviewRes.data || null
    review.value = d && !d.empty ? d : null
  } finally {
    loading.value = false
  }
}

function goAdjustStocks() {
  proxy.$router.push({ path: '/stock/group', query: { openPrebuy: '1' } })
}

const progressPercent = computed(() => {
  if (!progress.total) return 0
  return Math.min(100, Math.round(progress.checked * 100 / progress.total))
})

function progressFormat() {
  if (!progress.total) return '准备中...'
  return progress.checked + '/' + progress.total + ' ' + progress.current
}

function startProgressPolling() {
  stopProgressPolling()
  progressTimer = setInterval(pollProgress, 800)
}

function stopProgressPolling() {
  if (progressTimer) {
    clearInterval(progressTimer)
    progressTimer = null
  }
}

async function pollProgress() {
  try {
    const res = await getRiskProgress()
    const d = res.data || {}
    progress.total = d.total || 0
    progress.checked = d.checked || 0
    progress.current = d.currentStock || ''
  } catch (e) {
    // 忽略轮询错误
  }
}

function handleRun() {
  proxy.$modal.confirm(`将对「${GROUP_NAME}」立即执行一次排雷，是否继续？`).then(function() {
    running.value = true
    progress.total = 0
    progress.checked = 0
    progress.current = ''
    startProgressPolling()
    return runRiskCheck(GROUP_NAME)
  }).then(res => {
    proxy.$modal.msgSuccess((res && res.msg) || '排雷完成')
    loadAll()
  }).catch(() => {}).finally(() => {
    running.value = false
    stopProgressPolling()
    pollProgress()
  })
}

function triggerTxtImport() {
  if (txtFileRef.value) txtFileRef.value.click()
}

function parseStockCodes(text) {
  const set = new Set()
  const re = /\b(?:SH|SZ|BJ)?(\d{6})\b/gi
  let m
  while ((m = re.exec(text)) !== null) {
    set.add(m[1])
  }
  return Array.from(set)
}

async function handleTxtFile(e) {
  const file = e.target.files && e.target.files[0]
  e.target.value = ''
  if (!file) return
  let text = ''
  try {
    text = await file.text()
  } catch (err) {
    proxy.$modal.msgError('读取文件失败')
    return
  }
  const codes = parseStockCodes(text)
  if (!codes.length) {
    proxy.$modal.msgWarning('未解析到 6 位股票代码')
    return
  }
  txtRunning.value = true
  progress.total = codes.length
  progress.checked = 0
  progress.current = ''
  startProgressPolling()
  try {
    const res = await checkRiskTxt(codes)
    const d = res.data || {}
    txtResult.total = d.total || codes.length
    txtResult.rows = d.rows || []
    txtResult.unknown = d.unknown || []
    txtResultOpen.value = true
  } catch (err) {
    proxy.$modal.msgError('TXT排雷失败，请稍后重试')
  } finally {
    txtRunning.value = false
    stopProgressPolling()
    pollProgress()
  }
}

const txtPassRows = computed(() => txtResult.rows.filter(r => r.riskLevel === 'N' && r.action === '通过'))
const txtPassCount = computed(() => txtPassRows.value.length)
const txtCountA = computed(() => txtResult.rows.filter(r => r.riskLevel === 'A').length)
const txtCountB = computed(() => txtResult.rows.filter(r => r.riskLevel === 'B').length)

function exportTxtPassed() {
  const passed = txtPassRows.value
  if (!passed.length) return
  const text = passed.map(r => r.stockCode).join('\n') + '\n'
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = `排雷通过_${new Date().getTime()}.txt`
  link.click()
  URL.revokeObjectURL(link.href)
}

function openDetail(row) {
  detailRow.value = row
  detailOpen.value = true
}

loadAll()
</script>

<style scoped>
.rk-card {
  border: none;
}
.rk-progress {
  margin-bottom: 10px;
}
.rk-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 8px;
}
.rk-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.rk-tip {
  color: #909399;
  font-size: 12px;
}
.rk-btns {
  display: flex;
  gap: 8px;
}
.rk-filter {
  margin-top: 4px;
}
.rk-review-bar {
  margin-bottom: 10px;
}
.rk-review-text {
  margin-right: 6px;
}
.rk-dialog-tip {
  margin: 10px 0 0;
  color: #909399;
  font-size: 12px;
}
.rk-txt-summary {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 10px;
}
.rk-txt-alert {
  margin-bottom: 10px;
}
</style>
