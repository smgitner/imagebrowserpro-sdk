'use strict';
/** @param {import('./ibp-api').PluginApi} api */
exports.activate = async function activate(api) {
  api.commands.register('run', async () => {
    if (!api.images) throw new Error('This workflow requires images:read.');
    const paths = await api.images.getSelected();
    // Replace this bounded read-only action with the organization's workflow.
    // Selection paths may be originals. Never upload or modify them implicitly.
    return { message: paths.length ? `${paths.length} selected photographs available for review.` : 'Select photographs in the browser first.' };
  }, { rendererCallable: true });
};
exports.deactivate = async function deactivate() {};
