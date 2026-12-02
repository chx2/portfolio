import { onScopeDispose, watch, type Ref } from 'vue'

const STATE_KEY = 'phoneApp'

type HistoryWindow = Pick<Window, 'addEventListener' | 'removeEventListener'> & {
  history: Pick<History, 'pushState' | 'back' | 'state'>
}

/**
 * Lets the phone's own back gesture (or Android's back button) leave an open
 * app for the home screen. Opening an app pushes a history entry; going back
 * pops it and calls `onBack`. Leaving the app any other way pops the entry
 * itself, so history doesn't fill up with dead entries.
 */
export function useAppHistory(open: Ref<boolean>, onBack: () => void, win: HistoryWindow = window) {
  let pushed = false
  /** Pops we caused ourselves, which mustn't close anything */
  let ownPops = 0

  watch(open, (now, before) => {
    if (now && !before) {
      win.history.pushState({ ...(win.history.state ?? {}), [STATE_KEY]: true }, '')
      pushed = true
    } else if (!now && before && pushed) {
      pushed = false
      ownPops++
      win.history.back()
    }
  })

  function onPopState() {
    if (ownPops > 0) {
      ownPops--
      return
    }
    if (!pushed) return
    pushed = false
    onBack()
  }

  win.addEventListener('popstate', onPopState)
  onScopeDispose(() => win.removeEventListener('popstate', onPopState))
}
