import request from '@/utils/request'

// 查询某分组最近一次排雷结果
export function getLatestRisk(groupName) {
  return request({
    url: '/stock/risk/latest',
    method: 'get',
    params: { groupName }
  })
}

// 立即重跑排雷（不等定时任务，同步等待完成，不设超时）
export function runRiskCheck(groupName) {
  return request({
    url: '/stock/risk/run',
    method: 'post',
    params: { groupName },
    timeout: 0
  })
}

// TXT 导入排雷：按股票代码列表逐只检查（不写入分组结果）
export function checkRiskTxt(codes) {
  return request({
    url: '/stock/risk/checkTxt',
    method: 'post',
    data: codes,
    timeout: 0
  })
}

// 周度复盘：新增/解除/近失
export function getRiskReview(groupName) {
  return request({
    url: '/stock/risk/review',
    method: 'get',
    params: { groupName }
  })
}

// 排雷进度（轮询展示进度条）
export function getRiskProgress() {
  return request({
    url: '/stock/risk/progress',
    method: 'get'
  })
}
