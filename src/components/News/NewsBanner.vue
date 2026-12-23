<template>
  <DashboardCarouselCard
    :empty-text="$t('No new news')"
    :empty-title="$t('ToastOS News')"
    :items="normalizedItems"
  />
</template>

<script>
import DashboardCarouselCard from './DashboardCarouselCard.vue'

export default {
  name: 'NewsBanner',
  components: {
    DashboardCarouselCard,
  },
  props: {
    items: {
      type: Array,
      required: true,
    },
  },
  computed: {
    normalizedItems() {
      return (this.items || []).map(item => ({
        id: item.id,
        title: item.title,
        summary: item.summary,
        tag: item.tag,
        tagTone: item.tag,
        meta: item.date,
        url: item.url,
        actionLabel: item.url ? this.$t('Open') : '',
      }))
    },
  },
}
</script>
