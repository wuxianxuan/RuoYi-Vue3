import request from '@/utils/request'

// 最近一个交易日的情绪周期阶段
export function getLatestSentiment() {
  return request({
    url: '/stock/sentiment/latest',
    method: 'get'
  })
}

// 最近一个交易日的环境档位（市场宽度）
export function getLatestRegime() {
  return request({
    url: '/stock/sentiment/regime',
    method: 'get'
  })
}

// 最近一个交易日的风格轮动（大小盘/价值成长）
export function getLatestStyle() {
  return request({
    url: '/stock/sentiment/style',
    method: 'get'
  })
}

// 最近一个交易日的行业景气榜
export function listIndustries() {
  return request({
    url: '/stock/sentiment/industries',
    method: 'get'
  })
}

// 主线题材榜单（不传 date 取最近交易日）
export function listThemeLines(date) {
  return request({
    url: '/stock/sentiment/themes',
    method: 'get',
    params: { date }
  })
}

// 某行业近N天趋势（每日平均涨跌幅 + 累计涨幅）
export function getIndustryTrend(industry, days) {
  return request({
    url: '/stock/sentiment/industry-trend',
    method: 'get',
    params: { industry, days }
  })
}
