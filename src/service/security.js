import { api } from './service.js'

const PREFIX = '/sys/security'

const security = {
  getFaillock() {
    return api.get(`${PREFIX}/faillock`)
  },
  resetFaillock(username) {
    return api.post(`${PREFIX}/faillock/${encodeURIComponent(username)}/reset`)
  },
  getAuthEvents(limit = 50) {
    return api.get(`${PREFIX}/auth-events`, { limit })
  },
  getFirewall() {
    return api.get(`${PREFIX}/firewall`)
  },
  updateFirewall(data) {
    return api.put(`${PREFIX}/firewall`, data)
  },
  confirmFirewall() {
    return api.post(`${PREFIX}/firewall/confirm`)
  },
  rollbackFirewall() {
    return api.post(`${PREFIX}/firewall/rollback`)
  },
}

export default security
