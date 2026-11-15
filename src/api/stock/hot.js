import request from '@/utils/request'

// 涨停热门列表：板块名称 + 最近天数
export function listHotStocks(query) {
  return request({
    url: '/stock/hot/list',
    method: 'get',
    params: query
  })
}

// 板块候选（按区间内涨停次数排序）
export function listHotPlates(query) {
  return request({
    url: '/stock/hot/plates',
    method: 'get',
    params: query
  })
}

// 板块热度甘特图：近 N 天每日涨停家数
export function getHotCalendar(query) {
  return request({
    url: '/stock/hot/calendar',
    method: 'get',
    params: query
  })
}
