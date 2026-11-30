const React = globalThis.__IBP_PLUGIN_HOST__?.react;
if (!React) throw new Error('Open this workspace inside an SDK-compatible ImageBrowserPro host.');
const h = React.createElement;
const isCms = __IS_CMS__;
export const pluginConfig = {
  id: '__PLUGIN_ID__', defaultRoute: '/__PLUGIN_ID__',
  routes: [{ path: '/__PLUGIN_ID__', component: 'Workspace', title: 'Custom integration' }],
  sidebarItems: [{ id: 'workspace', label: 'Custom integration', icon: 'plug', action: '/__PLUGIN_ID__' }]
};
export function Workspace() {
  const [busy, setBusy] = React.useState(false);
  const [message, setMessage] = React.useState(isCms ? 'Ready. Configure the media endpoint and token in Plugin Manager.' : 'Ready. Select photographs in the browser.');
  async function run(command) {
    if (busy) return;
    setBusy(true);
    setMessage('Working…');
    try {
      const result = await window.api.pluginExecuteCommand(`__PLUGIN_ID__.${command}`);
      setMessage(typeof result?.message === 'string' ? result.message : 'Command returned without a delivery receipt. Check the destination.');
    } catch { setMessage('Command failed. Check plugin settings and the destination; do not assume delivery succeeded.'); }
    finally { setBusy(false); }
  }
  return h('section', { className: 'plugin-sdk-workspace', 'aria-label': 'Custom integration', 'aria-busy': busy },
    h('h1', null, 'Custom integration'),
    h('p', null, 'Use your organization’s CMS or DAM. Send only editor-approved export copies; keep original media local.'),
    h('p', null, isCms ? 'Test the connection, then choose approved JPEG export copies for delivery.' : 'Review the current selection without modifying or transmitting photographs.'),
    h('div', { role: 'group', 'aria-label': 'Plugin actions' },
      h('button', { type: 'button', disabled: busy, onClick: () => run('run') }, isCms ? 'Deliver export copies' : 'Review selection'),
      isCms ? h('button', { type: 'button', disabled: busy, onClick: () => run('check') }, 'Test CMS / DAM connection') : null),
    h('p', { role: 'status', 'aria-live': 'polite', 'aria-atomic': true }, message));
}
