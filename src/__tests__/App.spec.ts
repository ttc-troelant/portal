import { afterEach, describe, it, expect } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import PrimeVue from 'primevue/config'
import App from '../App.vue'
import { a11yViolations, describeViolations } from './helpers/axe'

let wrapper: ReturnType<typeof mount> | undefined

async function mountApp() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/', component: { template: '<p>Pagina-inhoud</p>' } }],
  })
  await router.push('/')
  await router.isReady()

  wrapper = mount(App, {
    attachTo: document.body,
    global: { plugins: [createPinia(), router, PrimeVue] },
  })
  await flushPromises()
  return wrapper
}

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
})

describe('App', () => {
  it('renders the menu bar and the routed page inside a main landmark', async () => {
    const app = await mountApp()

    expect(app.text()).toContain('TTC Troelant Admin')
    expect(app.find('main').text()).toContain('Pagina-inhoud')
  })

  it('has no WCAG A/AA violations (axe)', async () => {
    const app = await mountApp()

    expect(describeViolations(await a11yViolations(app.element))).toBe('')
  })
})
