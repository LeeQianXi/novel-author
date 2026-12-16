// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: [
    '@nuxt/eslint',
    '@nuxt/ui',
    '@nuxt/scripts',
    '@element-plus/nuxt',
    '@pinia/nuxt',
    '@pinia/colada-nuxt',
    '@vueuse/nuxt/module'
  ],

  devtools: {
    enabled: true
  },

  css: ['~/assets/css/main.css'],

  ui: {
    // 禁用远程字体元数据拉取，避免离线/受限网络下阻塞 Vite SSR worker。
    fonts: false,
    eslint: {
      // 放行页面与组件内的语义化 BEM 类，原子类仍按 Tailwind 注册表校验。
      ignore: [
        '^(?:app-brand|approval-|aside-|back-link|book-cover|card-|detail-|distribution-|editor|empty-state|intervention|level-card|log-table|member-|metric|modal-|model-test|nav-|node-|overview|page-|project-|scheduling-|section-|settings-|shared-|sidebar-|tab-|task-|volume-)'
      ],
      rules: {
        'no-unknown-classes': 'error',
        'no-conflicting-classes': 'error',
        'no-palette-colors': 'error'
      }
    }
  },

  routeRules: {
    '/': { prerender: true },
    '/api': { prerender: false }
  },

  compatibilityDate: '2026-06-30',

  eslint: {
    config: {
      stylistic: {
        commaDangle: 'never',
        braceStyle: '1tbs'
      }
    }
  }
})
