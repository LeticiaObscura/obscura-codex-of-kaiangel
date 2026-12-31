import { loadQuartzConfig, loadQuartzLayout } from "./quartz/plugins/loader/config-loader"
import { CodexRightCards } from "./quartz/components"

const config = await loadQuartzConfig()
export default config

const codexRight = [CodexRightCards()]

export const layout = await loadQuartzLayout({
  defaults: {
    right: codexRight,
  },
  byPageType: {
    content: { right: codexRight },
    folder: { right: codexRight },
    tag: { right: codexRight },
  },
})