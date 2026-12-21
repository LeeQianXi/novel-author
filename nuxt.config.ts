/** 配置项目运行与开发工具。 */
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
    fonts: false
  },

  runtimeConfig: {
    databaseUrl: process.env.DATABASE_URL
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
