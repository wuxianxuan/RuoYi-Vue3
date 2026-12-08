import request from '@/utils/request'

// 板块候选（从涨停热门取）
export function listPlateOptions(keyword) {
  return request({
    url: '/stock/plate-monitor/options',
    method: 'get',
    params: { keyword }
  })
}

// 已选中板块
export function listSelected() {
  return request({
    url: '/stock/plate-monitor/selected',
    method: 'get'
  })
}

// 添加选中板块
export function addPlates(plateNames) {
  return request({
    url: '/stock/plate-monitor/add',
    method: 'post',
    data: plateNames
  })
}

// 移除选中板块
export function removePlates(plateNames) {
  return request({
    url: '/stock/plate-monitor/remove',
    method: 'delete',
    data: plateNames
  })
}

// 各选中板块最新涨幅
export function listGains() {
  return request({
    url: '/stock/plate-monitor/gains',
    method: 'get'
  })
}

// 某板块涨幅历史
export function listHistory(plateName) {
  return request({
    url: '/stock/plate-monitor/history/' + plateName,
    method: 'get'
  })
}

// 手动触发一次涨幅计算
export function calcGains() {
  return request({
    url: '/stock/plate-monitor/calc',
    method: 'post'
  })
}
