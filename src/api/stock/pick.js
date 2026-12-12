import request from '@/utils/request'

// 最近一次盘后选股推荐
export function getLatestPick() {
  return request({
    url: '/stock/pick/latest',
    method: 'get'
  })
}
