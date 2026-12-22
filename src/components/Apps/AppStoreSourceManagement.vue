<script setup>
import { computed, getCurrentInstance, onBeforeUnmount, onMounted, ref } from 'vue'
import AppStoreSourcesPanel from '@/components/settings/AppStoreSourcesPanel.vue'

const emit = defineEmits(['refreshAppStore', 'refreshSize', 'close', 'selectStore'])
const props = defineProps(['totalApps'])

const app = getCurrentInstance().proxy
const subscribe = app.$socket.$subscribe
const unsubscribe = app.$socket.$unsubscribe
const sourceDropRef = ref(null)
const storeList = ref([])
const selectedStoreUrl = ref('')

const PRESET_LABELS = [
  {
    label: 'CasaOS Official',
    match: u => /icewhaletech\/(casaos-appstore|_appstore)/i.test(u) || /casaos\.app\/store/i.test(u),
  },
  {
    label: 'BigBearCasaOS',
    match: u => /bigbeartechworld\/big-bear-casaos/i.test(u),
  },
]

const triggerLabel = computed(() => {
  const active = storeList.value.find(s => s.url === selectedStoreUrl.value)
  if (active) {
    return `${active.name} (${props.totalApps})`
  }
  return `${props.totalApps} apps`
})

function extractSourceName(rawUrl) {
  const preset = PRESET_LABELS.find(p => p.match(rawUrl))
  if (preset) {
    return preset.label
  }
  if (rawUrl.includes('http')) {
    try {
      const parts = new URL(rawUrl).pathname.split('/').filter(Boolean)
      if (parts[0] === 'gh' && parts.length >= 2) {
        return parts[1]
      }
      return parts[0] || rawUrl
    }
    catch (e) {
      return rawUrl
    }
  }
  const parts = rawUrl.split('/')
  return parts[parts.length - 1].split('.').slice(0, -1).join('.') || rawUrl
}

function selectStore(url) {
  selectedStoreUrl.value = url || ''
  emit('selectStore', selectedStoreUrl.value)
  if (sourceDropRef.value && sourceDropRef.value.isActive) {
    sourceDropRef.value.toggle()
  }
}

function openSourcesPanel() {
  if (sourceDropRef.value && sourceDropRef.value.isActive) {
    sourceDropRef.value.toggle()
  }
  app.$buefy.modal.open({
    parent: app,
    component: AppStoreSourcesPanel,
    hasModalCard: true,
    customClass: 'account-modal',
    trapFocus: true,
    canCancel: ['escape'],
    scroll: 'keep',
    animation: 'zoom-in',
    events: {
      close: () => {
        getSourceList()
        emit('refreshAppStore')
      },
    },
  })
}

function getSourceList() {
  app.$openAPI.appManagement.appStore.appStoreList().then((res) => {
    if (res.status === 200) {
      storeList.value = (res.data.data || []).map(item => ({
        id: item.id,
        url: item.url,
        name: extractSourceName(item.url),
      }))
      if (selectedStoreUrl.value && !storeList.value.some(s => s.url === selectedStoreUrl.value)) {
        selectedStoreUrl.value = ''
        emit('selectStore', '')
      }
    }
  })
}

onMounted(() => {
  getSourceList()
  subscribe('app-store:register-end', () => {
    getSourceList()
    emit('refreshAppStore')
  })
})

onBeforeUnmount(() => {
  unsubscribe('app-store:register-end')
})
</script>

<template>
  <div>
    <b-dropdown
      ref="sourceDropRef"
      aria-role="menu"
      position="is-bottom-left"
      class="file-dropdown source-dropdown"
      animation="fade1"
      :close-on-click="true"
    >
      <template #trigger="{ active }">
        <b-button icon-pack="casa" :icon-right="active ? 'up-outline' : 'down-outline'">
          {{ triggerLabel }}
        </b-button>
      </template>

      <template v-if="storeList.length > 1">
        <b-dropdown-item
          :class="{ 'is-active': selectedStoreUrl === '' }"
          aria-role="menu-item"
          @click="selectStore('')"
        >
          <span class="one-line">{{ $t("All") }}</span>
        </b-dropdown-item>
        <b-dropdown-item
          v-for="item in storeList"
          :key="item.url"
          :class="{ 'is-active': selectedStoreUrl === item.url }"
          aria-role="menu-item"
          @click="selectStore(item.url)"
        >
          <span class="one-line" :title="item.url">{{ item.name }}</span>
        </b-dropdown-item>
      </template>
      <template v-else-if="storeList.length === 1">
        <b-dropdown-item custom aria-role="menu-item">
          <span class="has-text-full-04 one-line" :title="storeList[0].url">{{ storeList[0].name }}</span>
        </b-dropdown-item>
      </template>

      <hr class="dropdown-divider">
      <b-dropdown-item @click="openSourcesPanel">
        <span class="one-line">{{ $t("Manage") }}</span>
      </b-dropdown-item>
    </b-dropdown>
  </div>
</template>

<style lang="scss" scoped>
.source-dropdown {
  ::v-deep .dropdown-menu {
    min-width: 14rem !important;
  }
}
</style>
