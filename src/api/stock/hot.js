import request from '@/utils/request'

// 板块热度题材时间线：近 N 天各题材每日涨停家数（热力图）
export function listPlateTimeline(query) {
  return request({
    url: '/stock/hot/plateTimeline',
    method: 'get',
    params: query
  })
}
