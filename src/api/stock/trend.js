import request from '@/utils/request'

// 连续收红：最近 days 天每天收盘价都高于前一日收盘
export function listContinuousUp(days) {
  return request({
    url: '/stock/trend/up',
    method: 'get',
    params: { days }
  })
}

// 节点趋势上升：最近 days 天，每 group 条K线聚合为 1 个节点，允许 deviation 个节点偏离
export function listRisingNodes(days, group, deviation) {
  return request({
    url: '/stock/trend/nodes',
    method: 'get',
    params: { days, group, deviation }
  })
}
