import request from '@/utils/request'

// 查询股票基础列表
export function listStock(query) {
  return request({
    url: '/stock/base/list',
    method: 'get',
    params: query
  })
}

// 查询股票基础详细
export function getStock(id) {
  return request({
    url: '/stock/base/' + id,
    method: 'get'
  })
}

// 受限编辑：只修改备注和所属分组
export function updateStockProfile(data) {
  return request({
    url: '/stock/base/profile',
    method: 'put',
    data: data
  })
}

// 获取股票所属分组
export function getStockGroups(stockCode) {
  return request({
    url: '/stock/base/' + stockCode + '/groups',
    method: 'get'
  })
}

// 关联股票到分组
export function bindStockGroups(stockCode, groupIds) {
  return request({
    url: '/stock/base/' + stockCode + '/groups',
    method: 'post',
    data: groupIds
  })
}
