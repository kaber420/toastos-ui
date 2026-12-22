<template>
  <div
    v-if="currentItem"
    class="common-card"
    @mouseenter="paused = true"
    @mouseleave="paused = false"
  >
    <div class="blur-background" />
    <div class="wuji-content _box is-flex is-flex-direction-column" :class="{ '_box--compact': compact }">
      <div class="is-flex is-align-items-center is-justify-content-space-between is-flex-shrink-0">
        <div class="is-flex is-align-items-center news-head">
          <h6 class="title is-4 mb-0 has-text-white news-title">
            {{ currentItem.title }}
          </h6>
          <span
            v-if="currentItem.tag"
            class="ml-2 news-tag"
            :class="tagClass(currentItem.tag)"
          >
            {{ currentItem.tag }}
          </span>
        </div>
        <div v-if="compact" class="is-flex is-align-items-center is-flex-shrink-0 ml-3">
          <small v-if="currentItem.date" class="news-date mr-3">{{ currentItem.date }}</small>
          <div v-if="items.length > 1" class="news-pager is-flex is-align-items-center">
            <button
              aria-label="Previous news"
              class="news-pager-btn"
              type="button"
              @click="prev"
            >
              ‹
            </button>
            <span class="news-pager-count mx-1">{{ currentIndex + 1 }}/{{ items.length }}</span>
            <button
              aria-label="Next news"
              class="news-pager-btn"
              type="button"
              @click="next"
            >
              ›
            </button>
          </div>
          <b-button
            v-if="currentItem.url"
            :href="currentItem.url"
            class="mb-0 ml-3"
            rel="noopener noreferrer"
            rounded
            size="is-small"
            tag="a"
            target="_blank"
            type="is-primary"
          >
            {{ $t('Open') }}
          </b-button>
        </div>
      </div>

      <div class="is-flex is-align-items-center is-flex-grow-1 _notice-content-text">
        <transition mode="out-in" name="news-fade">
          <div :key="currentItem.id" class="info">
            <div class="des two-line is-size-14px">
              {{ currentItem.summary }}
            </div>
          </div>
        </transition>
      </div>

      <div v-if="!compact" class="is-flex is-align-items-center is-justify-content-space-between is-flex-shrink-0">
        <div class="is-flex is-align-items-center">
          <small v-if="currentItem.date" class="news-date mr-3">{{ currentItem.date }}</small>
          <div v-if="items.length > 1" class="news-pager is-flex is-align-items-center">
            <button
              aria-label="Previous news"
              class="news-pager-btn"
              type="button"
              @click="prev"
            >
              ‹
            </button>
            <span class="news-pager-count mx-1">{{ currentIndex + 1 }}/{{ items.length }}</span>
            <button
              aria-label="Next news"
              class="news-pager-btn"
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
            {{ $t('Open') }}
          </b-button>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
const ROTATE_MS = 7000

export default {
  name: 'NewsBanner',
  props: {
    items: {
      type: Array,
      required: true,
    },
    compact: {
      type: Boolean,
      default: false,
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
      if (this.items.length <= 1)
        return
      this.timer = setInterval(() => {
        if (!this.paused && !document.hidden && this.items.length > 1)
          this.currentIndex = (this.currentIndex + 1) % this.items.length
      }, ROTATE_MS)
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
    tagClass(tag) {
      switch ((tag || 'info').toLowerCase()) {
        case 'release':
          return 'news-tag--release'
        case 'security':
          return 'news-tag--security'
        default:
          return 'news-tag--info'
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

._box--compact {
  height: auto;
  min-height: 0;
  padding: 0.875rem 1.25rem;
  gap: 0.45rem;
}

.news-head {
  min-width: 0;
  flex: 1;
}

.news-title {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.news-tag {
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

.news-tag--release {
  background: rgba(56, 139, 253, 0.22);
  color: #93c5fd;
  border: 1px solid rgba(96, 165, 250, 0.35);
}

.news-tag--security {
  background: rgba(248, 113, 113, 0.22);
  color: #fca5a5;
  border: 1px solid rgba(248, 113, 113, 0.35);
}

.news-tag--info {
  background: rgba(255, 255, 255, 0.14);
  color: rgba(255, 255, 255, 0.88);
  border: 1px solid rgba(255, 255, 255, 0.22);
}

.news-date {
  color: rgba(255, 255, 255, 0.6);
}

.news-pager-btn {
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

.news-pager-count {
  font-size: 0.72rem;
  color: rgba(255, 255, 255, 0.72);
  user-select: none;
}

.des {
  color: rgba(255, 255, 255, 0.85);
  line-height: 1.45;
}

.news-fade-enter-active,
.news-fade-leave-active {
  transition: opacity 0.22s ease;
}

.news-fade-enter,
.news-fade-leave-to {
  opacity: 0;
}
</style>
