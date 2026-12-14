import request from '@/utils/request'

// 题材选股：按财联社历史涨停数据统计维度打分
export function listThemePick(plateName, days) {
  return request({
    url: '/stock/theme/pick',
    method: 'get',
    params: { plateName, days }
  })
}
