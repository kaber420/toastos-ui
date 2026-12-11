<script>
import { ValidationObserver, ValidationProvider } from 'vee-validate'
import '@/plugins/vee-validate'
import { Cropper, Preview } from 'vue-advanced-cropper'
import 'vue-advanced-cropper/dist/style.css'
import 'vue-advanced-cropper/dist/theme.compact.css'

function getMimeType(file, fallback = null) {
  const byteArray = (new Uint8Array(file)).subarray(0, 4)
  let header = ''
  for (let i = 0; i < byteArray.length; i++) {
    header += byteArray[i].toString(16)
  }
  switch (header) {
    case '89504e47':
      return 'image/png'
    case '47494638':
      return 'image/gif'
    case 'ffd8ffe0':
    case 'ffd8ffe1':
    case 'ffd8ffe2':
    case 'ffd8ffe3':
    case 'ffd8ffe8':
      return 'image/jpeg'
    default:
      return fallback
  }
}

const avatarUrlPrefix = 'v1/users/avatar?token='

export default {
  name: 'AccountPanel',
  components: {
    ValidationObserver,
    ValidationProvider,
    Cropper,
    Preview,
  },
  data() {
    return {
      isLoading: false,
      activeTab: 'account', // 'account' | 'sessions' | 'users'
      state: 1, // 1: main, 3: password, 4: avatar
      user: this.$store.state.user || {},
      avatarUrl: `${avatarUrlPrefix}${this.$store.state.token || localStorage.getItem('access_token')}`,
      oriPassword: '',
      password: '',
      confirmation: '',
      pwdOtp: '',
      message: '',
      notificationShow: false,
      // 2FA state
      twoFactorEnabled: Boolean(this.$store.state.user?.two_factor_enabled),
      enrollData: null,
      confirmOtp: '',
      disableMode: false,
      disablePassword: '',
      disableOtp: '',
      // Sessions state
      sessions: [],
      // Operators state
      operators: [],
      showCreateUser: false,
      newOp: {
        username: '',
        password: '',
        groups: ['toastadmin'],
      },
      // Cropper state
      image: {
        src: null,
        type: null,
      },
      result: {
        coordinates: null,
        image: null,
        canvas: null,
      },
      stencilProps: {
        aspectRatio: 1,
      },
      canvasProps: {
        height: 160,
        width: 160,
      },
    }
  },
  computed: {
    title() {
      if (this.activeTab === 'sessions') return 'Sessions'
      if (this.activeTab === 'users') return 'Users'
      if (this.state === 3) return this.$t('Change Password')
      if (this.state === 4) return this.$t('Change Avatar')
      return this.$t('Account')
    },
    userInfo() {
      return this.$store.state.user || {}
    },
    userGroups() {
      return this.userInfo.groups || []
    },
    bodyPadding() {
      return this.state === 1 || this.state === 4 ? 'px-40 py-24' : ''
    },
    buttonAlign() {
      return this.state === 1 ? 'is-justify-content-center' : 'is-justify-content-end'
    },
  },
  mounted() {
    this.load2FAStatus()
  },
  destroyed() {
    if (this.image.src) {
      URL.revokeObjectURL(this.image.src)
    }
  },
  methods: {
    switchTab(tab) {
      this.activeTab = tab
      this.state = 1
      this.notificationShow = false
      if (tab === 'account') {
        this.load2FAStatus()
      } else if (tab === 'sessions') {
        this.loadSessions()
      } else if (tab === 'users') {
        this.loadOperators()
      }
    },
    goto(val) {
      this.state = val
      this.notificationShow = false
      if (val === 1) {
        if (this.image.src) {
          URL.revokeObjectURL(this.image.src)
        }
        this.oriPassword = ''
        this.password = ''
        this.confirmation = ''
        this.pwdOtp = ''
      }
    },
    onChange({ coordinates, image, canvas }) {
      this.result = { coordinates, image, canvas }
    },
    loadImage(event) {
      const { files } = event.target
      if (files && files[0]) {
        if (this.image.src) {
          URL.revokeObjectURL(this.image.src)
        }
        const blob = URL.createObjectURL(files[0])
        const reader = new FileReader()
        reader.onload = (e) => {
          this.image = {
            src: blob,
            type: getMimeType(e.target.result, files[0].type),
          }
          this.goto(4)
        }
        reader.readAsArrayBuffer(files[0])
      }
    },
    defaultSize({ imageSize, visibleArea }) {
      return {
        width: (visibleArea || imageSize).width,
        height: (visibleArea || imageSize).height,
      }
    },
    async load2FAStatus() {
      try {
        const res = await this.$api.users.get2FAStatus()
        if (res.data?.success === 200) {
          this.twoFactorEnabled = Boolean(res.data.data?.enabled)
        }
      } catch (e) {}
    },
    async startEnroll2FA() {
      this.isLoading = true
      try {
        const res = await this.$api.users.enroll2FA()
        this.enrollData = res.data.data
        this.confirmOtp = ''
      } catch (err) {
        this.showToast(err?.response?.data?.message || 'Failed to start 2FA', 'is-danger')
      } finally {
        this.isLoading = false
      }
    },
    async confirmEnroll2FA() {
      if (!this.confirmOtp) return
      this.isLoading = true
      try {
        await this.$api.users.confirm2FA(this.confirmOtp)
        this.twoFactorEnabled = true
        this.enrollData = null
        this.confirmOtp = ''
        this.showToast('2FA enabled', 'is-success')
      } catch (err) {
        this.showToast(err?.response?.data?.message || 'Invalid code', 'is-danger')
      } finally {
        this.isLoading = false
      }
    },
    async submitDisable2FA() {
      this.isLoading = true
      try {
        await this.$api.users.disable2FA(this.disablePassword, this.disableOtp)
        this.twoFactorEnabled = false
        this.disableMode = false
        this.disablePassword = ''
        this.disableOtp = ''
        this.showToast('2FA disabled', 'is-success')
      } catch (err) {
        this.showToast(err?.response?.data?.message || 'Failed to disable 2FA', 'is-danger')
      } finally {
        this.isLoading = false
      }
    },
    async savePassword() {
      this.isLoading = true
      try {
        await this.$api.users.changePassword({
          old_password: this.oriPassword,
          password: this.password,
          otp: this.pwdOtp,
        })
        this.oriPassword = ''
        this.password = ''
        this.confirmation = ''
        this.pwdOtp = ''
        this.goto(1)
        this.showToast('Password updated', 'is-success')
      } catch (error) {
        this.notificationShow = true
        this.message = error?.response?.data?.message || 'Password update failed'
      } finally {
        this.isLoading = false
      }
    },
    async saveAvatar() {
      this.isLoading = true
      const imageData = this.result.canvas.toDataURL()
      this.$api.users.saveAvatar({ file: imageData }).then(() => {
        this.showToast(this.$t('Update successful'), 'is-success')
        this.state = 1
      }).catch(() => {
        this.showToast(this.$t('Update failure'), 'is-danger')
      }).finally(() => {
        this.isLoading = false
      })
    },
    async loadSessions() {
      this.isLoading = true
      try {
        const res = await this.$api.users.getSessions()
        this.sessions = res.data?.data || []
      } catch (e) {
        this.sessions = []
      } finally {
        this.isLoading = false
      }
    },
    async revokeSession(id) {
      this.isLoading = true
      try {
        await this.$api.users.revokeSession(id)
        await this.loadSessions()
        this.showToast('Session revoked', 'is-success')
      } catch (err) {
        this.showToast(err?.response?.data?.message || 'Failed to revoke session', 'is-danger')
      } finally {
        this.isLoading = false
      }
    },
    async loadOperators() {
      this.isLoading = true
      try {
        const res = await this.$api.users.getOperators()
        this.operators = res.data?.data || []
      } catch (e) {
        this.operators = []
      } finally {
        this.isLoading = false
      }
    },
    async toggleOperatorGroup(op, group) {
      const current = new Set(op.groups || [])
      if (current.has(group)) {
        current.delete(group)
      } else {
        current.add(group)
      }
      const nextGroups = Array.from(current)
      if (nextGroups.length === 0) {
        this.showToast('Select at least one group', 'is-danger')
        return
      }
      this.isLoading = true
      try {
        await this.$api.users.updateOperator(op.username, { groups: nextGroups })
        await this.loadOperators()
      } catch (err) {
        this.showToast(err?.response?.data?.message || 'Update failed', 'is-danger')
      } finally {
        this.isLoading = false
      }
    },
    async createOperator() {
      this.isLoading = true
      try {
        await this.$api.users.createOperator(this.newOp)
        this.showCreateUser = false
        this.newOp = { username: '', password: '', groups: ['toastadmin'] }
        await this.loadOperators()
        this.showToast('User created', 'is-success')
      } catch (err) {
        this.showToast(err?.response?.data?.message || 'Create failed', 'is-danger')
      } finally {
        this.isLoading = false
      }
    },
    async deleteOperator(username) {
      this.isLoading = true
      try {
        await this.$api.users.deleteOperator(username)
        await this.loadOperators()
        this.showToast('User deleted', 'is-success')
      } catch (err) {
        this.showToast(err?.response?.data?.message || 'Delete failed', 'is-danger')
      } finally {
        this.isLoading = false
      }
    },
    async unlockOperator(username) {
      this.isLoading = true
      try {
        await this.$api.users.unlockOperator(username)
        await this.loadOperators()
        this.showToast('User unlocked', 'is-success')
      } catch (err) {
        this.showToast(err?.response?.data?.message || 'Unlock failed', 'is-danger')
      } finally {
        this.isLoading = false
      }
    },
    formatUA(ua) {
      if (!ua) return 'Unknown client'
      if (ua.includes('Firefox')) return 'Firefox'
      if (ua.includes('Edg')) return 'Edge'
      if (ua.includes('Chrome')) return 'Chrome'
      if (ua.includes('Safari')) return 'Safari'
      if (ua.includes('curl')) return 'curl'
      return ua.slice(0, 28)
    },
    formatTime(ts) {
      if (!ts) return '-'
      return new Date(ts * 1000).toLocaleString()
    },
    showToast(message, type) {
      this.$buefy.toast.open({ message, type })
    },
    logout() {
      this.$messageBus('account_setting_logout')
      this.$store.commit('SET_DEFAULT_WALLPAPER')
      this.$router.push('/logout')
    },
  },
}
</script>

<template>
  <div class="modal-card w-560">
    <ValidationObserver v-slot="{ handleSubmit }">
      <header class="modal-card-head">
        <div class="is-flex-grow-1">
          <h3 class="title is-header">
            {{ title }}
          </h3>
        </div>
        <div>
          <b-button :label="$t('Logout')" rounded type="is-danger is-light" @click="logout" />
        </div>
      </header>

      <div class="tabs is-small is-boxed mb-0 px-4 pt-2" v-if="state === 1">
        <ul>
          <li :class="{ 'is-active': activeTab === 'account' }"><a @click="switchTab('account')">Account</a></li>
          <li :class="{ 'is-active': activeTab === 'sessions' }"><a @click="switchTab('sessions')">Sessions</a></li>
          <li :class="{ 'is-active': activeTab === 'users' }"><a @click="switchTab('users')">Users</a></li>
        </ul>
      </div>

      <section class="modal-card-body" :class="bodyPadding">
        <!-- ACCOUNT TAB -->
        <template v-if="activeTab === 'account'">
          <template v-if="state === 1">
            <div class="is-flex is-justify-content-center mb-4">
              <div class="is-relative">
                <div class="edit-avatar is-absolute">
                  <b-icon icon="edit-outline" pack="casa" />
                  <input type="file" class="file-input" accept="image/*" @change="loadImage($event)">
                </div>
                <b-image :src="avatarUrl" :src-fallback="require('@/assets/img/account/default-avatar.svg')" class="is-80x80" rounded />
              </div>
            </div>

            <div class="mb-4">
              <div class="has-text-emphasis-04 has-text-gray-font mb-1">
                {{ $t('Username') }}
              </div>
              <div class="is-flex is-align-items-center account-item">
                <div class="has-text-emphasis-02 is-flex-grow-1">
                  {{ userInfo.username }}
                </div>
                <div class="tags mb-0">
                  <span v-for="g in userGroups" :key="g" class="tag is-info is-light is-rounded mb-0">{{ g }}</span>
                </div>
              </div>
            </div>

            <div class="mb-4">
              <div class="has-text-emphasis-04 has-text-gray-font mb-1">
                {{ $t('Password') }}
              </div>
              <div class="is-flex is-align-items-center account-item">
                <div class="has-text-emphasis-02 is-flex-grow-1 has-text-gray-font">
                  ••••••
                </div>
                <div class="edit-button" @click.stop="goto(3);">
                  <b-icon class="close-button ml-2 has-text-gray-font" icon="edit-outline" pack="casa" />
                </div>
              </div>
            </div>

            <!-- 2FA SECTION -->
            <div class="box is-shadowless p-3" style="border: 1px solid rgba(0,0,0,0.08);">
              <div class="is-flex is-align-items-center is-justify-content-space-between">
                <div>
                  <span class="has-text-weight-semibold is-size-6">2FA (Google Authenticator)</span>
                  <span class="tag ml-2 is-rounded" :class="twoFactorEnabled ? 'is-success is-light' : 'is-light'">
                    {{ twoFactorEnabled ? 'Enabled' : 'Disabled' }}
                  </span>
                </div>
                <b-button v-if="!twoFactorEnabled && !enrollData" size="is-small" type="is-primary" rounded @click="startEnroll2FA">
                  Enable 2FA
                </b-button>
                <b-button v-else-if="twoFactorEnabled && !disableMode" size="is-small" type="is-danger is-light" rounded @click="disableMode = true">
                  Disable 2FA
                </b-button>
              </div>

              <div v-if="enrollData" class="mt-3">
                <div class="columns is-vcentered is-mobile">
                  <div class="column is-narrow">
                    <img :src="enrollData.qr_data_url" alt="2FA QR" class="qr-preview" />
                  </div>
                  <div class="column" style="min-width: 0;">
                    <div class="is-size-7 has-text-grey mb-1">Secret</div>
                    <code class="is-size-7" style="word-break: break-all;">{{ enrollData.secret }}</code>
                    <div class="is-size-7 has-text-grey mt-2 mb-1">Backup codes</div>
                    <div class="is-size-7" style="font-family: monospace; word-break: break-word;">
                      {{ (enrollData.emergency_codes || []).join('  ') }}
                    </div>
                  </div>
                </div>
                <div class="is-flex mt-2" style="gap: 0.5rem;">
                  <b-input v-model="confirmOtp" size="is-small" maxlength="6" placeholder="6-digit code" />
                  <b-button size="is-small" type="is-primary" rounded @click="confirmEnroll2FA">Confirm</b-button>
                  <b-button size="is-small" type="is-light" rounded @click="enrollData = null">Cancel</b-button>
                </div>
              </div>

              <div v-if="disableMode" class="mt-3">
                <b-field class="mb-2">
                  <b-input v-model="disablePassword" size="is-small" type="password" password-reveal placeholder="Current password" />
                </b-field>
                <div class="is-flex" style="gap: 0.5rem;">
                  <b-input v-model="disableOtp" size="is-small" maxlength="8" placeholder="2FA code" />
                  <b-button size="is-small" type="is-danger" rounded @click="submitDisable2FA">Confirm</b-button>
                  <b-button size="is-small" type="is-light" rounded @click="disableMode = false">Cancel</b-button>
                </div>
              </div>
            </div>
          </template>

          <template v-else-if="state === 3">
            <b-notification v-model="notificationShow" aria-close-label="Close notification" auto-close role="alert" type="is-danger">
              {{ message }}
            </b-notification>
            <ValidationProvider v-slot="{ errors, valid }" name="oriPassword" rules="required" vid="oriPassword">
              <b-field :message="$t(errors)" :type="{ 'is-danger': errors[0], 'is-success': valid }" class="mb-4 has-text-light">
                <b-input v-model="oriPassword" :placeholder="$t('Original password')" password-reveal type="password" />
              </b-field>
            </ValidationProvider>
            <ValidationProvider v-slot="{ errors, valid }" name="Password" rules="required|min:6" vid="password">
              <b-field :message="$t(errors)" :type="{ 'is-danger': errors[0], 'is-success': valid }" class="mb-4 has-text-light">
                <b-input v-model="password" :placeholder="$t('New password')" password-reveal type="password" />
              </b-field>
            </ValidationProvider>
            <ValidationProvider v-slot="{ errors, valid }" name="Password Confirmation" rules="required|confirmed:password">
              <b-field :message="$t(errors)" :type="{ 'is-danger': errors[0], 'is-success': valid }" class="mb-4">
                <b-input v-model="confirmation" :placeholder="$t('Confirm the new password again')" password-reveal type="password" />
              </b-field>
            </ValidationProvider>
            <b-field v-if="twoFactorEnabled" class="mb-0">
              <b-input v-model="pwdOtp" maxlength="8" placeholder="2FA code" />
            </b-field>
          </template>

          <template v-else-if="state === 4">
            <div class="is-flex">
              <div class="cropper-wrapper is-flex-grow-0 is-flex-shrink-0">
                <Cropper :src="image.src" :debounce="false" :stencil-props="stencilProps" check-orientation :min-height="80" :min-width="80" :canvas="canvasProps" :default-size="defaultSize" @change="onChange" />
              </div>
              <div class="is-flex is-justify-content-right is-align-items-center is-flex-grow-1">
                <div class="has-text-centered">
                  <Preview :width="80" :height="80" :image="result.image" :coordinates="result.coordinates" class="preview" />
                  <p class="has-text-emphasis-04 has-text-gray-font mt-2">Preview</p>
                </div>
              </div>
            </div>
          </template>
        </template>

        <!-- SESSIONS TAB -->
        <template v-else-if="activeTab === 'sessions'">
          <div v-if="sessions.length === 0" class="has-text-centered has-text-grey py-4">
            No active sessions
          </div>
          <div v-for="s in sessions" :key="s.id" class="is-flex is-align-items-center is-justify-content-space-between py-2" style="border-bottom: 1px solid rgba(0,0,0,0.06);">
            <div>
              <div class="is-size-6 has-text-weight-medium">
                {{ s.username }} · {{ s.ip }}
                <span v-if="s.current" class="tag is-success is-light is-rounded ml-1">Current</span>
              </div>
              <div class="is-size-7 has-text-grey">
                {{ formatUA(s.user_agent) }} · {{ formatTime(s.last_seen_at) }}
              </div>
            </div>
            <b-button v-if="!s.current" size="is-small" type="is-danger is-light" rounded @click="revokeSession(s.id)">
              Revoke
            </b-button>
          </div>
        </template>

        <!-- USERS TAB -->
        <template v-else-if="activeTab === 'users'">
          <div class="is-flex is-justify-content-space-between is-align-items-center mb-3">
            <span class="is-size-7 has-text-grey">Linux operators</span>
            <b-button size="is-small" type="is-primary" rounded @click="showCreateUser = !showCreateUser">
              {{ showCreateUser ? 'Close' : 'Add User' }}
            </b-button>
          </div>

          <div v-if="showCreateUser" class="box is-shadowless p-3 mb-3" style="border: 1px solid rgba(0,0,0,0.08);">
            <b-field class="mb-2">
              <b-input v-model="newOp.username" size="is-small" placeholder="Username" />
            </b-field>
            <b-field class="mb-2">
              <b-input v-model="newOp.password" size="is-small" type="password" password-reveal placeholder="Password (min 6)" />
            </b-field>
            <div class="is-flex is-align-items-center is-justify-content-space-between">
              <div class="is-flex" style="gap: 0.75rem;">
                <b-checkbox v-model="newOp.groups" native-value="toastadmin" size="is-small">admin</b-checkbox>
                <b-checkbox v-model="newOp.groups" native-value="toastssh" size="is-small">ssh</b-checkbox>
                <b-checkbox v-model="newOp.groups" native-value="toastsmb" size="is-small">smb</b-checkbox>
              </div>
              <b-button size="is-small" type="is-primary" rounded @click="createOperator">Create</b-button>
            </div>
          </div>

          <div v-for="op in operators" :key="op.username" class="py-2" style="border-bottom: 1px solid rgba(0,0,0,0.06);">
            <div class="is-flex is-align-items-center is-justify-content-space-between">
              <div>
                <span class="has-text-weight-semibold">{{ op.username }}</span>
                <span class="is-size-7 has-text-grey ml-1">({{ op.uid }})</span>
                <span v-if="op.two_factor_enabled" class="tag is-success is-light is-rounded ml-1">2FA</span>
                <span v-if="op.locked" class="tag is-danger is-light is-rounded ml-1">Locked</span>
              </div>
              <div class="is-flex" style="gap: 0.35rem;">
                <b-button v-if="op.locked" size="is-small" type="is-warning is-light" rounded @click="unlockOperator(op.username)">
                  Unlock
                </b-button>
                <b-button v-if="op.username !== userInfo.username" size="is-small" type="is-danger is-light" rounded @click="deleteOperator(op.username)">
                  Delete
                </b-button>
              </div>
            </div>
            <div class="is-flex mt-1" style="gap: 0.75rem;">
              <b-checkbox :value="(op.groups || []).includes('toastadmin')" size="is-small" @input="toggleOperatorGroup(op, 'toastadmin')">toastadmin</b-checkbox>
              <b-checkbox :value="(op.groups || []).includes('toastssh')" size="is-small" @input="toggleOperatorGroup(op, 'toastssh')">toastssh</b-checkbox>
              <b-checkbox :value="(op.groups || []).includes('toastsmb')" size="is-small" @input="toggleOperatorGroup(op, 'toastsmb')">toastsmb</b-checkbox>
            </div>
          </div>
        </template>
      </section>

      <footer v-if="activeTab === 'account' && state !== 1" class="modal-card-foot is-flex is-align-items-center" :class="buttonAlign">
        <b-button :label="$t('Back')" rounded @click.stop="goto(1)" />
        <b-button v-if="state === 3" :label="$t('Submit')" expaned rounded type="is-dark" @click="handleSubmit(savePassword)" />
        <b-button v-else-if="state === 4" :label="$t('Submit')" expaned rounded type="is-dark" @click="handleSubmit(saveAvatar)" />
      </footer>
    </ValidationObserver>
    <b-loading v-model="isLoading" :is-full-page="false" />
  </div>
</template>

<style lang="scss" scoped>
.modal-card {
  &.w-560 {
    width: 560px;
  }

  @include mobile {
    margin: 0 !important;

    &.w-560 {
      width: auto !important;
    }
  }
}

.qr-preview {
  display: block;
  width: 144px !important;
  height: 144px !important;
  min-width: 144px;
  min-height: 144px;
  max-width: none !important;
  max-height: none !important;
  aspect-ratio: 1 / 1;
  image-rendering: pixelated;
  background: #fff;
  padding: 6px;
  border-radius: 6px;
}

.edit-avatar {
  cursor: pointer;
  width: 80px;
  height: 80px;
  border-radius: 50%;
  background-color: rgba(0, 0, 0, 0.5);
  transition: all 0.3s;
  z-index: 10;
  display: flex;
  justify-content: center;
  align-items: center;
  opacity: 0;

  .file-input {
    width: 100%;
    height: 100%;
    opacity: 0;
    border-radius: 50%;
    cursor: pointer;
  }

  .icon {
    pointer-events: none;
    color: #fff !important;
  }

  &:hover {
    opacity: 1;
  }
}

.cropper-wrapper {
  width: 220px;
  height: 220px;
  overflow: hidden;
  position: relative;
  background-color: rgba(0, 0, 0, 0.2);
  display: flex;
  justify-content: center;
  align-items: center;
}

.preview {
  border-radius: 50%;
}

.vue-advanced-cropper {
  ::v-deep img {
    max-height: none !important;
  }
}

::v-deep .vue-preview__image {
  max-height: none !important;
}

::v-deep .vue-simple-handler-wrapper {
  width: 18px !important;
  height: 18px !important;
}
</style>
