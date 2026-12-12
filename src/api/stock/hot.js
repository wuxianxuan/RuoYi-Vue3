import request from '@/utils/request'

// 涨停热门列表：板块名称 + 最近天数（主线情绪页「涨停股」下钻用）
export function listHotStocks(query) {
  return request({
    url: '/stock/hot/list',
    method: 'get',
    params: query
  })
}
