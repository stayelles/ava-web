'use strict'
{
  const args = new URLSearchParams(location.search)
  history.replaceState(null, '', location.pathname)
  const state = args.get('state')
  if (state && /^[\w-]{43}$/.test(state) && window.top === window.self) {
    const channel = new BroadcastChannel('ops-chatgpt-' + state)
    channel.onmessage = event => {
      if (event.data === 'received') {
        channel.close()
        window.close()
      }
    }
    channel.postMessage({ state, code: args.get('error') ? null : args.get('code') })
  }
}
