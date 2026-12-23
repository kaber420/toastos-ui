<template>
  <DashboardCarouselCard
    :empty-text="$t('No recommended apps')"
    :empty-title="$t('Recommended Apps')"
    :items="normalizedItems"
    @action="onAction"
  />
</template>

<script>
import DashboardCarouselCard from './DashboardCarouselCard.vue'
import events from '@/events/events'

export default {
  name: 'SuggestedAppsBanner',
  components: {
    DashboardCarouselCard,
  },
  props: {
    apps: {
      type: Array,
      required: true,
    },
  },
  computed: {
    normalizedItems() {
      return (this.apps || []).map(app => ({
        id: app.id,
        title: app.title,
        summary: app.summary || app.tagline,
        tag: app.badge || app.category,
        tagTone: app.badge ? 'release' : 'info',
        meta: app.rating ? `★ ${app.rating}` : '',
        icon: app.icon,
        actionLabel: this.$t('Install'),
      }))
    },
  },
  methods: {
    onAction(item) {
      if (item && item.id)
        this.$EventBus.$emit(events.OPEN_APP_STORE_APP, item.id)
    },
  },
}
</script>
