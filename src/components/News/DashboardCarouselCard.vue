<template>
  <div
    class="common-card"
    @mouseenter="paused = true"
    @mouseleave="paused = false"
  >
    <div class="blur-background" />
    <div class="wuji-content _box is-flex is-flex-direction-column">
      <template v-if="currentItem">
        <div class="is-flex is-align-items-center is-justify-content-space-between is-flex-shrink-0">
          <div class="is-flex is-align-items-center carousel-head">
            <img
              v-if="currentItem.icon"
              :alt="currentItem.title"
              :src="currentItem.icon"
              class="carousel-icon mr-2"
            >
            <h6 class="title is-4 mb-0 has-text-white carousel-title">
              {{ currentItem.title }}
            </h6>
            <span
              v-if="currentItem.tag"
              class="ml-2 carousel-tag"
              :class="tagClass(currentItem.tagTone || currentItem.tag)"
            >
              {{ currentItem.tag }}
            </span>
          </div>
        </div>

        <div class="is-flex is-align-items-center is-flex-grow-1 _notice-content-text">
          <transition mode="out-in" name="carousel-fade">
            <div :key="currentItem.id" class="info">
              <div class="des two-line is-size-14px">
                {{ currentItem.summary }}
              </div>
            </div>
          </transition>
        </div>

        <div class="is-flex is-align-items-center is-justify-content-space-between is-flex-shrink-0 carousel-footer">
          <div class="is-flex is-align-items-center">
            <small v-if="currentItem.meta" class="carousel-meta mr-3">{{ currentItem.meta }}</small>
            <div v-if="items.length > 1" class="carousel-pager is-flex is-align-items-center">
              <button
                aria-label="Previous item"
                class="carousel-pager-btn"
                type="button"
                @click="prev"
              >
                ‹
              </button>
              <span class="carousel-pager-count mx-1">{{ currentIndex + 1 }}/{{ items.length }}</span>
              <button
                aria-label="Next item"
                class="carousel-pager-btn"
                type="button"
                @click="next"
              >
                ›
              </button>
            </div>
          </div>
          <div class="buttons is-flex is-flex-direction-row-reverse mb-0">
            <b-button
              v-if="currentItem.url"
              :href="currentItem.url"
              class="mb-0"
              rel="noopener noreferrer"
              rounded
              size="is-small"
              tag="a"
              target="_blank"
              type="is-primary"
            >
              {{ currentItem.actionLabel || $t('Open') }}
            </b-button>
            <b-button
              v-else-if="currentItem.actionLabel"
              class="mb-0"
              rounded
              size="is-small"
              type="is-primary"
              @click="$emit('action', currentItem)"
            >
              {{ currentItem.actionLabel }}
            </b-button>
          </div>
        </div>
      </template>

      <template v-else>
        <div class="is-flex is-align-items-center is-justify-content-space-between is-flex-shrink-0">
          <div class="is-flex is-align-items-center carousel-head">
            <h6 class="title is-4 mb-0 has-text-white carousel-title">
              {{ emptyTitle }}
            </h6>
          </div>
        </div>

        <div class="is-flex is-align-items-center is-flex-grow-1 _notice-content-text">
          <div class="info">
            <div class="des des--muted two-line is-size-14px">
              {{ emptyText }}
            </div>
          </div>
        </div>

        <div class="is-flex is-align-items-center is-justify-content-space-between is-flex-shrink-0 carousel-footer" />
      </template>
    </div>
  </div>
</template>

<script>
export default {
  name: 'DashboardCarouselCard',
  props: {
    items: {
      type: Array,
      required: true,
    },
    emptyTitle: {
      type: String,
      default: '',
    },
    emptyText: {
      type: String,
      default: '',
    },
    rotateMs: {
      type: Number,
      default: 7000,
    },
  },
  data() {
    return {
      currentIndex: 0,
      paused: false,
      timer: null,
    }
  },
  computed: {
    currentItem() {
      if (!this.items || this.items.length === 0)
        return null
      const idx = this.currentIndex % this.items.length
      return this.items[idx]
    },
  },
  watch: {
    'items.length': function (len) {
      if (len === 0) {
        this.currentIndex = 0
        this.stopTimer()
        return
      }
      if (this.currentIndex >= len)
        this.currentIndex = 0
      this.startTimer()
    },
    rotateMs() {
      this.startTimer()
    },
  },
  mounted() {
    this.startTimer()
  },
  beforeDestroy() {
    this.stopTimer()
  },
  methods: {
    startTimer() {
      this.stopTimer()
      if (this.items.length <= 1 || this.rotateMs <= 0)
        return
      this.timer = setInterval(() => {
        if (!this.paused && !document.hidden && this.items.length > 1)
          this.currentIndex = (this.currentIndex + 1) % this.items.length
      }, this.rotateMs)
    },
    stopTimer() {
      if (this.timer) {
        clearInterval(this.timer)
        this.timer = null
      }
    },
    prev() {
      if (this.items.length <= 1)
        return
      this.currentIndex = (this.currentIndex - 1 + this.items.length) % this.items.length
    },
    next() {
      if (this.items.length <= 1)
        return
      this.currentIndex = (this.currentIndex + 1) % this.items.length
    },
    tagClass(tone) {
      switch ((tone || 'info').toLowerCase()) {
        case 'release':
          return 'carousel-tag--release'
        case 'security':
          return 'carousel-tag--security'
        default:
          return 'carousel-tag--info'
      }
    },
  },
}
</script>

<style lang="scss" scoped>
._box {
  height: 10rem;
  padding: 1rem 1.25rem;
  margin-bottom: 1rem;
}

.carousel-head {
  min-width: 0;
  flex: 1;
}

.carousel-icon {
  width: 2.25rem;
  height: 2.25rem;
  border-radius: 0.5rem;
  object-fit: contain;
  flex-shrink: 0;
}

.carousel-title {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.carousel-footer {
  min-height: 1.875rem;
}

.carousel-tag {
  display: inline-flex;
  align-items: center;
  padding: 0.125rem 0.5rem;
  border-radius: 999px;
  text-transform: uppercase;
  font-size: 0.65rem;
  font-weight: 700;
  letter-spacing: 0.05em;
  line-height: 1.2;
  flex-shrink: 0;
}

.carousel-tag--release {
  background: rgba(56, 139, 253, 0.22);
  color: #93c5fd;
  border: 1px solid rgba(96, 165, 250, 0.35);
}

.carousel-tag--security {
  background: rgba(248, 113, 113, 0.22);
  color: #fca5a5;
  border: 1px solid rgba(248, 113, 113, 0.35);
}

.carousel-tag--info {
  background: rgba(255, 255, 255, 0.14);
  color: rgba(255, 255, 255, 0.88);
  border: 1px solid rgba(255, 255, 255, 0.22);
}

.carousel-meta {
  color: rgba(255, 255, 255, 0.6);
  white-space: nowrap;
}

.carousel-pager-btn {
  background: rgba(255, 255, 255, 0.14);
  border: none;
  border-radius: 999px;
  color: #fff;
  cursor: pointer;
  width: 1.25rem;
  height: 1.25rem;
  line-height: 1.1rem;
  font-size: 0.9rem;
  padding: 0;

  &:hover {
    background: rgba(255, 255, 255, 0.28);
  }
}

.carousel-pager-count {
  font-size: 0.72rem;
  color: rgba(255, 255, 255, 0.72);
  user-select: none;
}

.des {
  color: rgba(255, 255, 255, 0.85);
  line-height: 1.45;
}

.des--muted {
  color: rgba(255, 255, 255, 0.65);
}

.carousel-fade-enter-active,
.carousel-fade-leave-active {
  transition: opacity 0.22s ease;
}

.carousel-fade-enter,
.carousel-fade-leave-to {
  opacity: 0;
}
</style>
