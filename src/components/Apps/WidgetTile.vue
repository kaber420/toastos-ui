<template>
  <div class="common-card widget-tile" :class="sizeClass">
    <div class="blur-background" />
    <div class="wuji-content widget-tile__inner is-flex is-flex-direction-column">
      <div class="widget-tile__head is-flex is-align-items-center is-justify-content-space-between is-flex-shrink-0">
        <div class="is-flex is-align-items-center widget-tile__title-wrap">
          <span class="status-dot" :class="`status-dot--${overallStatus}`" />
          <a
            v-if="widget.link_url"
            :href="widget.link_url"
            class="widget-tile__title one-line"
            rel="noopener noreferrer"
            target="_blank"
          >
            {{ widget.title }}
          </a>
          <span v-else class="widget-tile__title one-line">{{ widget.title }}</span>
          <span v-if="widget.linked_app" class="widget-tile__badge ml-2 one-line">
            {{ widget.linked_app }}
          </span>
        </div>

        <b-dropdown aria-role="menu" class="file-dropdown is-flex-shrink-0" position="is-bottom-left">
          <template #trigger>
            <button aria-label="Widget actions" class="widget-tile__menu-btn" type="button">
              <b-icon custom-size="casa-16px" icon="dots-horizontal-outline" pack="casa" />
            </button>
          </template>
          <b-dropdown-item aria-role="menuitem" @click="$emit('edit', widget)">
            {{ $t('Edit') }}
          </b-dropdown-item>
          <b-dropdown-item aria-role="menuitem" class="has-text-danger" @click="$emit('delete', widget)">
            {{ $t('Delete') }}
          </b-dropdown-item>
        </b-dropdown>
      </div>

      <div v-if="data && data.status === 'error' && data.error" class="widget-tile__error is-size-7 mt-1">
        {{ data.error }}
      </div>

      <div class="widget-tile__grid is-flex-grow-1 mt-2">
        <div
          v-for="block in displayBlocks"
          :key="block.id"
          class="widget-block"
          :class="[`widget-block--${block.type}`, block.span === 2 ? 'widget-block--span-2' : '']"
        >
          <!-- Gauge (recycled RadialBar from Cpu.vue) -->
          <div v-if="block.type === 'gauge'" class="widget-block__gauge">
            <RadialBar
              circle-border-width="4px"
              :dot-diameter="isCompactTile ? '4.1rem' : '5rem'"
              extend-content=""
              fluid
              :label="block.label"
              :percent="clampPercent(block.numeric)"
              :stop-color-end="gaugeColors(block.severity).end"
              :stop-color-start="gaugeColors(block.severity).start"
            />
          </div>

          <!-- Progress Bar (recycled b-progress from Disks.vue) -->
          <div v-else-if="block.type === 'bar'" class="widget-block__bar">
            <div class="is-flex is-align-items-center is-justify-content-space-between mb-1">
              <span class="widget-block__label one-line">{{ block.label }}</span>
              <span class="widget-block__val" :class="`sev-text--${block.severity}`">
                {{ formatValue(block) }}
              </span>
            </div>
            <b-progress
              :type="progressType(block.severity)"
              :value="clampPercent(block.numeric)"
              size="is-small"
            />
          </div>

          <!-- Sparkline (recycled lazy vue-apexcharts from Network.vue) -->
          <div v-else-if="block.type === 'sparkline'" class="widget-block__spark">
            <div class="is-flex is-align-items-center is-justify-content-space-between">
              <span class="widget-block__label one-line">{{ block.label }}</span>
              <span class="widget-block__val" :class="`sev-text--${block.severity}`">
                {{ formatValue(block) }}
              </span>
            </div>
            <div v-if="block.history && block.history.length > 1" class="widget-block__spark-chart">
              <VueApexCharts
                height="100%"
                :options="sparkOptions(block.severity)"
                :series="[{ name: block.label, data: block.history }]"
                type="area"
              />
            </div>
            <div v-else class="widget-block__spark-empty">
              —
            </div>
          </div>

          <!-- List (compact array feed from Custom API) -->
          <div v-else-if="block.type === 'list'" class="widget-block__list">
            <div v-if="block.label" class="is-flex is-align-items-center is-justify-content-space-between mb-1">
              <span class="widget-block__label one-line">{{ block.label }}</span>
              <span class="widget-block__label">{{ (block.items || []).length }}</span>
            </div>
            <div v-if="block.items && block.items.length > 0" class="widget-list-scroll">
              <div
                v-for="(item, idx) in block.items"
                :key="`${block.id}-i-${idx}`"
                class="widget-list-row is-flex is-align-items-center is-justify-content-space-between"
              >
                <div class="widget-list-row__text">
                  <div class="widget-list-row__label one-line">
                    {{ item.label }}
                  </div>
                  <div v-if="item.sub" class="widget-list-row__sub one-line">
                    {{ item.sub }}
                  </div>
                </div>
                <span v-if="item.value" class="widget-list-row__val ml-2" :class="`sev-text--${item.severity}`">
                  {{ item.value }}
                </span>
              </div>
            </div>
            <div v-else class="widget-block__empty">
              —
            </div>
          </div>

          <!-- Carousel (rotating array feed from Custom API) -->
          <div
            v-else-if="block.type === 'carousel'"
            class="widget-block__carousel"
            @mouseenter="carouselPaused = true"
            @mouseleave="carouselPaused = false"
          >
            <div class="is-flex is-align-items-center is-justify-content-space-between mb-1">
              <span class="widget-block__label one-line">{{ block.label }}</span>
              <div v-if="block.items && block.items.length > 1" class="widget-pager is-flex is-align-items-center">
                <button
                  aria-label="Previous item"
                  class="widget-pager-btn"
                  type="button"
                  @click="stepCarousel(block, -1)"
                >
                  ‹
                </button>
                <span class="widget-pager-count mx-1">{{ activeCarouselIdx(block) + 1 }}/{{ block.items.length }}</span>
                <button
                  aria-label="Next item"
                  class="widget-pager-btn"
                  type="button"
                  @click="stepCarousel(block, 1)"
                >
                  ›
                </button>
              </div>
            </div>
            <div v-if="activeCarouselItem(block)" class="widget-carousel-item">
              <div class="is-flex is-align-items-center is-justify-content-space-between">
                <span class="widget-list-row__label one-line">{{ activeCarouselItem(block).label }}</span>
                <span
                  v-if="activeCarouselItem(block).value"
                  class="widget-list-row__val ml-2"
                  :class="`sev-text--${activeCarouselItem(block).severity}`"
                >
                  {{ activeCarouselItem(block).value }}
                </span>
              </div>
              <div v-if="activeCarouselItem(block).sub" class="widget-list-row__sub one-line mt-1">
                {{ activeCarouselItem(block).sub }}
              </div>
            </div>
            <div v-else class="widget-block__empty">
              —
            </div>
          </div>

          <!-- Action Button (Docker / Custom API) -->
          <div v-else-if="block.type === 'button'" class="widget-block__button">
            <b-button
              class="widget-action-btn"
              expanded
              :loading="runningBlockId === block.id"
              rounded
              size="is-small"
              @click="onActionClick(block)"
            >
              {{ block.label || 'Run' }}
            </b-button>
          </div>

          <!-- Stat KPI -->
          <div v-else class="widget-block__stat">
            <span class="widget-block__label one-line">{{ block.label }}</span>
            <span class="widget-block__kpi one-line" :class="`sev-text--${block.severity}`">
              {{ formatValue(block) }}
            </span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import RadialBar from '@/components/widgets/RadialBar.vue'

export default {
  name: 'WidgetTile',
  components: {
    RadialBar,
    VueApexCharts: () => import('vue-apexcharts'),
  },
  props: {
    widget: {
      type: Object,
      required: true,
    },
    data: {
      type: Object,
      default: null,
    },
  },
  data() {
    return {
      carouselIdx: {},
      carouselPaused: false,
      carouselTimer: null,
      runningBlockId: '',
    }
  },
  mounted() {
    this.carouselTimer = setInterval(() => {
      if (this.carouselPaused || document.hidden)
        return
      for (const b of this.displayBlocks) {
        if (b.type === 'carousel' && b.items && b.items.length > 1)
          this.stepCarousel(b, 1)
      }
    }, 5000)
  },
  beforeDestroy() {
    if (this.carouselTimer) {
      clearInterval(this.carouselTimer)
      this.carouselTimer = null
    }
  },
  computed: {
    sizeClass() {
      const sz = this.widget.size || '1x1'
      return `widget-tile--${sz}`
    },
    isCompactTile() {
      return (this.widget?.size || '1x1') === '1x1'
    },
    overallStatus() {
      if (!this.data)
        return 'muted'
      if (this.data.status === 'error')
        return 'crit'
      if (this.data.status === 'warn')
        return 'warn'
      return 'ok'
    },
    displayBlocks() {
      if (this.data && Array.isArray(this.data.blocks) && this.data.blocks.length > 0)
        return this.data.blocks
      return (this.widget.blocks || []).map(b => ({
        id: b.id,
        type: b.type,
        label: b.label,
        unit: b.unit || '',
        span: b.span || 1,
        value: '—',
        numeric: 0,
        severity: 'muted',
        history: [],
        items: [],
        confirm: Boolean(b.confirm),
      }))
    },
  },
  methods: {
    activeCarouselIdx(block) {
      const len = (block.items || []).length
      if (len === 0)
        return 0
      const cur = this.carouselIdx[block.id] || 0
      return ((cur % len) + len) % len
    },
    activeCarouselItem(block) {
      if (!block.items || block.items.length === 0)
        return null
      return block.items[this.activeCarouselIdx(block)]
    },
    stepCarousel(block, delta) {
      const len = (block.items || []).length
      if (len <= 1)
        return
      const next = (this.activeCarouselIdx(block) + delta + len) % len
      this.$set(this.carouselIdx, block.id, next)
    },
    onActionClick(block) {
      if (this.runningBlockId)
        return
      if (block.confirm) {
        this.$buefy.dialog.confirm({
          title: this.widget.title,
          message: block.label || 'Run action?',
          confirmText: this.$t('Confirm'),
          cancelText: this.$t('Cancel'),
          type: 'is-warning',
          onConfirm: () => this.executeAction(block),
        })
      }
      else {
        this.executeAction(block)
      }
    },
    async executeAction(block) {
      this.runningBlockId = block.id
      try {
        const res = await this.$api.widgets.runAction(this.widget.id, block.id)
        this.$buefy.toast.open({
          message: `${block.label || 'Action'}: ${res.data?.data || 'OK'}`,
          type: 'is-success',
        })
        this.$emit('refresh')
      }
      catch (err) {
        this.$buefy.toast.open({
          message: err?.response?.data?.message || 'Action failed',
          type: 'is-danger',
        })
      }
      finally {
        this.runningBlockId = ''
      }
    },
    formatValue(block) {
      if (block.value === undefined || block.value === null || block.value === '')
        return '—'
      if (block.value === '—')
        return '—'
      return block.unit ? `${block.value}${block.unit}` : `${block.value}`
    },
    clampPercent(val) {
      const n = Number(val)
      if (!Number.isFinite(n))
        return 0
      return Math.max(0, Math.min(100, Math.round(n)))
    },
    progressType(sev) {
      if (sev === 'crit')
        return 'is-danger'
      if (sev === 'warn')
        return 'is-warning'
      if (sev === 'ok')
        return 'is-success'
      return 'is-info'
    },
    gaugeColors(sev) {
      if (sev === 'crit')
        return { start: '#f87171', end: '#ef4444' }
      if (sev === 'warn')
        return { start: '#fbbf24', end: '#f59e0b' }
      return { start: '#33FFAA', end: '#60a5fa' }
    },
    sparkOptions(sev) {
      const color = sev === 'crit' ? '#f87171' : sev === 'warn' ? '#fbbf24' : '#34d399'
      return {
        chart: {
          sparkline: { enabled: true },
          animations: { enabled: false },
          toolbar: { show: false },
        },
        stroke: { curve: 'smooth', width: 2 },
        colors: [color],
        fill: {
          type: 'gradient',
          gradient: { shadeIntensity: 1, opacityFrom: 0.35, opacityTo: 0.02, stops: [0, 100] },
        },
        tooltip: { enabled: false },
      }
    },
  },
}
</script>

<style lang="scss" scoped>
.widget-tile {
  position: relative;
  overflow: hidden;
  height: 100%;
}

.widget-tile--1x1 {
  aspect-ratio: 1 / 1;
}

.widget-tile--2x1 {
  @include tablet {
    grid-column: span 2;
    aspect-ratio: 2 / 1;
  }
}

.widget-tile--2x2 {
  @include tablet {
    grid-column: span 2;
    grid-row: span 2;
    aspect-ratio: 1 / 1;
  }
}

.widget-tile__inner {
  position: relative;
  z-index: 2;
  height: 100%;
  min-height: 0;
  padding: 0.65rem 0.75rem;
}

.widget-tile__title-wrap {
  min-width: 0;
  flex: 1;
}

.widget-tile__title {
  color: #fff;
  font-weight: 600;
  font-size: 0.9rem;
  text-decoration: none;

  &:hover {
    text-decoration: underline;
  }
}

.widget-tile__badge {
  font-size: 0.65rem;
  padding: 0.1rem 0.45rem;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.12);
  color: rgba(255, 255, 255, 0.8);
  flex-shrink: 0;
}

.widget-tile__menu-btn {
  background: transparent;
  border: none;
  color: rgba(255, 255, 255, 0.65);
  cursor: pointer;
  padding: 0.15rem;
  border-radius: 0.375rem;

  &:hover {
    color: #fff;
    background: rgba(255, 255, 255, 0.12);
  }
}

.status-dot {
  width: 0.45rem;
  height: 0.45rem;
  border-radius: 999px;
  margin-right: 0.45rem;
  flex-shrink: 0;
}

.status-dot--ok {
  background: #34d399;
}

.status-dot--warn {
  background: #fbbf24;
}

.status-dot--crit {
  background: #f87171;
}

.status-dot--muted {
  background: rgba(255, 255, 255, 0.4);
}

.widget-tile__error {
  color: #fca5a5;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.widget-tile__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.35rem 0.5rem;
  align-content: space-between;
  min-height: 0;
}

.widget-block--span-2 {
  grid-column: span 2;
}

.widget-block__gauge {
  width: 100%;
  display: flex;
  justify-content: center;
  align-items: center;
}

.widget-block__label {
  font-size: 0.72rem;
  color: rgba(255, 255, 255, 0.68);
}

.widget-block__val {
  font-size: 0.75rem;
  font-weight: 600;
  color: #fff;
}

.widget-block__stat {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.3rem;
  min-height: 1.65rem;
  padding: 0.15rem 0.5rem;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.08);
}

.widget-block__kpi {
  font-size: 0.74rem;
  font-weight: 600;
  color: #fff;
}

.widget-action-btn {
  background: rgba(255, 255, 255, 0.14) !important;
  color: #fff !important;
  border: none !important;
  height: 1.65rem !important;
  font-size: 0.72rem !important;
  font-weight: 500;
  transition: background 0.2s ease;

  &:hover {
    background: rgba(255, 255, 255, 0.24) !important;
  }
}

.widget-block__spark-chart {
  width: 100%;
  min-height: 2.25rem;
  height: 2.75rem;
}

.widget-block__spark-empty {
  height: 2.75rem;
  display: flex;
  align-items: center;
  justify-content: center;
  color: rgba(255, 255, 255, 0.35);
  font-size: 0.75rem;
}

.sev-text--ok {
  color: #6ee7b7;
}

.sev-text--warn {
  color: #fcd34d;
}

.sev-text--crit {
  color: #fca5a5;
}

.sev-text--muted {
  color: rgba(255, 255, 255, 0.65);
}

.widget-list-scroll {
  max-height: 8.5rem;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.widget-list-row {
  padding: 0.25rem 0.4rem;
  border-radius: 0.45rem;
  background: rgba(255, 255, 255, 0.05);
  min-width: 0;
}

.widget-list-row__text {
  min-width: 0;
  flex: 1;
}

.widget-list-row__label {
  font-size: 0.78rem;
  font-weight: 500;
  color: #fff;
}

.widget-list-row__sub {
  font-size: 0.68rem;
  color: rgba(255, 255, 255, 0.58);
}

.widget-list-row__val {
  font-size: 0.72rem;
  font-weight: 600;
  flex-shrink: 0;
}

.widget-carousel-item {
  padding: 0.4rem 0.5rem;
  border-radius: 0.5rem;
  background: rgba(255, 255, 255, 0.06);
}

.widget-pager-btn {
  background: rgba(255, 255, 255, 0.14);
  border: none;
  border-radius: 999px;
  color: #fff;
  cursor: pointer;
  width: 1.15rem;
  height: 1.15rem;
  line-height: 1rem;
  font-size: 0.85rem;
  padding: 0;

  &:hover {
    background: rgba(255, 255, 255, 0.28);
  }
}

.widget-pager-count {
  font-size: 0.68rem;
  color: rgba(255, 255, 255, 0.65);
  user-select: none;
}

.widget-block__empty {
  color: rgba(255, 255, 255, 0.35);
  font-size: 0.75rem;
  text-align: center;
  padding: 0.25rem 0;
}
</style>
