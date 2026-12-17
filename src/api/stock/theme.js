import request from '@/utils/request'

// 题材选股：题材内上一次涨停到当天累计涨幅在 -10% ~ +10% 的股票
export function listThemePick(plateName) {
  return request({
    url: '/stock/theme/pick',
    method: 'get',
    params: { plateName }
  })
}
