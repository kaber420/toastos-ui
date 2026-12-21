import { api } from './service.js'

const PREFIX = '/sys/ssh'

const sshd = {
  getStatus() {
    return api.get(`${PREFIX}/status`)
  },
  updateConfig(data) {
    return api.put(`${PREFIX}/config`, data)
  },
  getUsers() {
    return api.get(`${PREFIX}/users`)
  },
  getKeys(username) {
    return api.get(`${PREFIX}/keys/${encodeURIComponent(username)}`)
  },
  addKey(username, data) {
    return api.post(`${PREFIX}/keys/${encodeURIComponent(username)}`, data)
  },
  deleteKey(username, index) {
    return api.delete(`${PREFIX}/keys/${encodeURIComponent(username)}/${index}`)
  },
  getSessions() {
    return api.get(`${PREFIX}/sessions`)
  },
  terminateSession(pid) {
    return api.delete(`${PREFIX}/sessions/${pid}`)
  },
}

export default sshd
