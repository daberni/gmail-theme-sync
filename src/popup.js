const enabledInput = document.getElementById('enabled');
const status = document.getElementById('status');
const extensionApi = globalThis.browser ?? globalThis.chrome;

function render(enabled) {
  enabledInput.checked = enabled;
  status.textContent = enabled ? 'Active' : 'Inactive';
}

enabledInput.addEventListener('change', async () => {
  const enabled = enabledInput.checked;
  await extensionApi.storage.local.set({ enabled });
  render(enabled);
});

extensionApi.storage.local.get('enabled').then(data => render(data.enabled !== false));
