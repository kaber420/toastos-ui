import { api } from './service.js'

const PREFIX = '/widgets'

const widgets = {
  list() {
    return api.get(PREFIX)
  },
  create(payload) {
    return api.post(PREFIX, payload)
  },
  update(id, payload) {
    return api.put(`${PREFIX}/${encodeURIComponent(id)}`, payload)
  },
  remove(id) {
    return api.delete(`${PREFIX}/${encodeURIComponent(id)}`)
  },
  test(payload) {
    return api.post(`${PREFIX}/test`, payload)
  },
  getData() {
    return api.get(`${PREFIX}/data`)
  },
  runAction(id, blockId) {
    return api.post(`${PREFIX}/${encodeURIComponent(id)}/action/${encodeURIComponent(blockId)}`)
  },
  listContainers() {
    return api.get(`${PREFIX}/containers`)
  },
}

export default widgets
