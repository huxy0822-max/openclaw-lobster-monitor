const NOTICE_DURATION_MS = 3200;

const blankPresetForm = () => ({
  id: '',
  name: '',
  apiKey: '',
  baseUrl: '',
  api: '',
  modelId: '',
  providerId: '',
  note: '',
});

export const state = {
  overview: null,
  selectedAgentId: 'main',
  selectedCronId: '',
  selectedFilePath: '',
  fileContent: '',
  fileDirty: false,
  cronDraft: '',
  cronDirty: false,
  searchNeedle: '',
  replaceNeedle: '',
  notice: null,
  selectedPresetId: '',
  presetForm: blankPresetForm(),
  presetDirty: false,
  providerPresetChoice: {},
  revealedSecrets: {},
  lastHashScrolled: '',
  agentPanelExpanded: { main: true },
  providerPanelExpanded: {},
};

export function getAgent() {
  return state.overview?.agents?.find((agent) => agent.id === state.selectedAgentId) ?? null;
}

export function getCronJobs(agentId) {
  return (state.overview?.cronJobs ?? []).filter((job) => String(job.ownerAgentId ?? 'main') === agentId);
}

export function getSelectedCron(agentId) {
  const jobs = getCronJobs(agentId);
  if (!jobs.length) return null;
  const current = jobs.find((job) => job.id === state.selectedCronId);
  if (current) return current;
  state.selectedCronId = jobs[0].id;
  state.cronDraft = JSON.stringify(jobs[0], null, 2);
  state.cronDirty = false;
  return jobs[0];
}

export function getSelectedMarkdownFile(agent) {
  return agent?.markdownFiles?.find((file) => file.relativePath === state.selectedFilePath) ?? null;
}

export function getPresets() {
  return state.overview?.providerPresets ?? [];
}

export function getSelectedPreset() {
  return getPresets().find((preset) => preset.id === state.selectedPresetId) ?? null;
}

export function presetChoiceKey(agentId, providerId) {
  return `${agentId}:${providerId}`;
}

export function providerPanelKey(agentId, providerId) {
  return `${agentId}:${providerId}`;
}

export function getChosenPresetId(agentId, providerId) {
  return state.providerPresetChoice[presetChoiceKey(agentId, providerId)] || state.selectedPresetId || getPresets()[0]?.id || '';
}

export function setChosenPresetId(agentId, providerId, presetId) {
  state.providerPresetChoice[presetChoiceKey(agentId, providerId)] = presetId;
}

export function isSecretVisible(secretId) {
  return Boolean(state.revealedSecrets[secretId]);
}

export function isAgentPanelExpanded(agentId) {
  return state.agentPanelExpanded[agentId] ?? agentId === 'main';
}

export function isProviderPanelExpanded(agentId, providerId) {
  return Boolean(state.providerPanelExpanded[providerPanelKey(agentId, providerId)]);
}

export function loadPresetIntoForm(preset) {
  state.selectedPresetId = preset?.id ?? '';
  state.presetForm = preset
    ? {
        id: preset.id ?? '',
        name: preset.name ?? '',
        apiKey: preset.apiKey ?? '',
        baseUrl: preset.baseUrl ?? '',
        api: preset.api ?? '',
        modelId: preset.modelId ?? '',
        providerId: preset.providerId ?? '',
        note: preset.note ?? '',
      }
    : blankPresetForm();
  state.presetDirty = false;
}

let noticeTimer = null;

export function setNotice(kind, text, renderFn) {
  state.notice = { kind, text };
  renderFn();
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => {
    state.notice = null;
    renderFn();
  }, NOTICE_DURATION_MS);
}
