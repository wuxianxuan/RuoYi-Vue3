import request from '@/utils/request'

// 查询K线数据（日K悬浮窗使用）
export function queryKline(query) {
  return request({
    url: '/stock/kline/query',
    method: 'get',
    params: query
  })
}

// 查询日期区间内的市场涨跌宽度（日K tooltip 使用）
export function queryBreadth(query) {
  return request({
    url: '/stock/kline/breadth',
    method: 'get',
    params: query
  })
}
