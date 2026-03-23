import { api } from './lib/api.js';
import { escapeHtml } from './lib/format.js';
import {
  state, getAgent, getCronJobs, getSelectedCron, getPresets,
  loadPresetIntoForm, setNotice, setChosenPresetId,
  isAgentPanelExpanded, isProviderPanelExpanded,
  getChosenPresetId, providerPanelKey,
} from './lib/state.js';
import {
  renderNotice, renderRail, renderFleetPanel,
  renderAlertPanel, renderPresetPanel, renderAgentCommandPanel,
  renderTrafficPanel, renderHistoryPanel, renderTasksPanel,
  renderMarkdownPanel, renderSkillsPanel, renderServicesPanel,
} from './lib/panels.js';

const root = document.querySelector('#app');

function syncHashScroll(force = false) {
  const hash = window.location.hash;
  const panel = new URLSearchParams(window.location.search).get('panel');
  const targetSelector = hash || (panel ? `#${panel}` : '');
  if (!targetSelector) return;
  if (!force && state.lastHashScrolled === targetSelector) return;
  const target = document.querySelector(targetSelector);
  if (!target) return;
  state.lastHashScrolled = targetSelector;
  window.requestAnimationFrame(() => {
    const scrollRoot = document.documentElement;
    const previousBehavior = scrollRoot.style.scrollBehavior;
    scrollRoot.style.scrollBehavior = 'auto';
    const top = target.getBoundingClientRect().top + window.scrollY - 18;
    window.scrollTo(0, Math.max(0, top));
    window.setTimeout(() => {
      scrollRoot.style.scrollBehavior = previousBehavior;
    }, 0);
  });
}

function render() {
  const agent = getAgent();
  if (!state.overview || !agent) {
    root.innerHTML = '<div class="loading-shell"><p class="loading">正在加载本地 OpenClaw 数据…</p></div>';
    return;
  }

  root.innerHTML = `
    <div class="monitor-shell">
      ${renderRail()}
      <main class="workspace-shell">
        ${renderNotice()}
        ${renderFleetPanel()}
        <div class="workspace-grid top">
          ${renderAlertPanel(agent)}
          ${renderPresetPanel()}
        </div>
        ${renderAgentCommandPanel(agent)}
        <div class="workspace-grid middle">
          ${renderTrafficPanel(agent)}
          ${renderHistoryPanel(agent)}
        </div>
        ${renderTasksPanel(agent)}
        ${renderMarkdownPanel(agent)}
        ${renderSkillsPanel(agent)}
        ${renderServicesPanel()}
      </main>
    </div>
  `;
  syncHashScroll();
}

async function loadFile(agentId, relativePath, shouldRender = true) {
  const data = await api(`/api/agents/${encodeURIComponent(agentId)}/file?path=${encodeURIComponent(relativePath)}`);
  state.selectedFilePath = relativePath;
  state.fileContent = data.content;
  state.fileDirty = false;
  if (shouldRender) render();
}

async function refreshOverview() {
  const overview = await api('/api/overview');
  state.overview = overview;
  const requestedAgentId = new URLSearchParams(window.location.search).get('agent');

  if (requestedAgentId && overview.agents?.some((agent) => agent.id === requestedAgentId)) {
    state.selectedAgentId = requestedAgentId;
  }

  if (!getAgent()) {
    state.selectedAgentId = overview.agents?.[0]?.id || '';
  }

  const presets = getPresets();
  if (state.selectedPresetId && !presets.some((preset) => preset.id === state.selectedPresetId)) {
    state.selectedPresetId = '';
  }
  if (!state.selectedPresetId && presets.length && !state.presetDirty) {
    loadPresetIntoForm(presets[0]);
  }

  const agent = getAgent();
  if (!agent) {
    render();
    return;
  }

  if (!state.selectedFilePath || !agent.markdownFiles.some((file) => file.relativePath === state.selectedFilePath)) {
    if (agent.markdownFiles?.[0]) {
      await loadFile(agent.id, agent.markdownFiles[0].relativePath, false);
    } else {
      state.selectedFilePath = '';
      state.fileContent = '';
      state.fileDirty = false;
    }
  }

  if (!state.selectedCronId || !getCronJobs(agent.id).some((job) => job.id === state.selectedCronId)) {
    state.selectedCronId = '';
  }
  const selectedCron = getSelectedCron(agent.id);
  if (selectedCron && !state.cronDirty) {
    state.cronDraft = JSON.stringify(selectedCron, null, 2);
  }

  render();
}

async function handleAction(action, element) {
  const agent = getAgent();
  if (!agent && action !== 'refresh') return;

  try {
    if (action === 'refresh') {
      await refreshOverview();
      return;
    }

    if (action === 'select-agent') {
      state.selectedAgentId = element.dataset.agentId;
      state.agentPanelExpanded = {
        ...state.agentPanelExpanded,
        [state.selectedAgentId]: state.selectedAgentId === 'main',
      };
      state.providerPanelExpanded = Object.fromEntries(
        Object.entries(state.providerPanelExpanded).filter(([key]) => !key.startsWith(`${state.selectedAgentId}:`)),
      );
      state.selectedCronId = '';
      state.selectedFilePath = '';
      state.fileContent = '';
      state.fileDirty = false;
      await refreshOverview();
      return;
    }

    if (action === 'toggle-agent-panel') {
      const agentId = element.dataset.agentId || agent.id;
      state.agentPanelExpanded = { ...state.agentPanelExpanded, [agentId]: !isAgentPanelExpanded(agentId) };
      render();
      return;
    }

    if (action === 'select-preset') {
      const preset = getPresets().find((item) => item.id === element.dataset.presetId);
      loadPresetIntoForm(preset);
      render();
      return;
    }

    if (action === 'new-preset') {
      loadPresetIntoForm(null);
      render();
      return;
    }

    if (action === 'delete-preset') {
      if (!state.presetForm.id) return;
      if (!window.confirm(`确认删除预设 ${state.presetForm.name || state.presetForm.id}？`)) return;
      await api(`/api/presets/${encodeURIComponent(state.presetForm.id)}`, { method: 'DELETE' });
      loadPresetIntoForm(null);
      setNotice('ok', '预设已删除', render);
      await refreshOverview();
      return;
    }

    if (action === 'toggle-secret') {
      const secretId = element.dataset.secretId;
      state.revealedSecrets = { ...state.revealedSecrets, [secretId]: !state.revealedSecrets[secretId] };
      render();
      return;
    }

    if (action === 'capture-provider') {
      const provider = agent.providers.find((item) => item.id === element.dataset.providerId);
      if (!provider) return;
      state.presetForm = {
        id: state.selectedPresetId || '',
        name: state.presetForm.name || `${agent.name}-${provider.id}`,
        apiKey: provider.apiKey || '',
        baseUrl: provider.baseUrl || '',
        api: provider.api || '',
        modelId: provider.modelIds?.[0] || '',
        providerId: provider.id,
        note: state.presetForm.note || `从 ${agent.name}/${provider.id} 抓取`,
      };
      state.presetDirty = true;
      render();
      return;
    }

    if (action === 'apply-preset-current' || action === 'apply-preset-all') {
      const providerId = element.dataset.providerId;
      const presetId = getChosenPresetId(agent.id, providerId);
      if (!presetId) throw new Error('先给这个通道选择一个预设。');
      const result = await api(`/api/presets/${encodeURIComponent(presetId)}/apply`, {
        method: 'POST',
        body: JSON.stringify({ providerId, agentId: agent.id, scope: action === 'apply-preset-all' ? 'all' : 'current' }),
      });
      const skipped = result.skipped?.length ? `，跳过 ${result.skipped.length} 个` : '';
      setNotice('ok', `预设已套用到 ${result.applied?.length || 0} 个通道${skipped}`, render);
      await refreshOverview();
      return;
    }

    if (action === 'toggle-heartbeat') {
      await api(`/api/agents/${encodeURIComponent(agent.id)}/heartbeat`, {
        method: 'PATCH',
        body: JSON.stringify({ enabled: element.dataset.enabled === 'true' }),
      });
      setNotice('ok', `${agent.id} 的心跳开关已切换`, render);
      await refreshOverview();
      return;
    }

    if (action === 'select-cron') {
      state.selectedCronId = element.dataset.cronId;
      const cron = getSelectedCron(agent.id);
      if (cron) {
        state.cronDraft = JSON.stringify(cron, null, 2);
        state.cronDirty = false;
      }
      render();
      return;
    }

    if (action === 'toggle-cron') {
      await api(`/api/cron/${encodeURIComponent(element.dataset.cronId)}`, {
        method: 'PATCH',
        body: JSON.stringify({ enabled: element.dataset.enabled === 'true' }),
      });
      setNotice('ok', 'Cron 开关已切换', render);
      await refreshOverview();
      return;
    }

    if (action === 'toggle-provider-panel') {
      const agentId = element.dataset.agentId || agent.id;
      const providerId = element.dataset.providerId;
      const key = providerPanelKey(agentId, providerId);
      state.providerPanelExpanded = { ...state.providerPanelExpanded, [key]: !isProviderPanelExpanded(agentId, providerId) };
      render();
      return;
    }

    if (action === 'delete-cron') {
      const cronId = element.dataset.cronId;
      const cron = getCronJobs(agent.id).find((item) => item.id === cronId);
      if (!window.confirm(`确认删除 Cron ${cron?.name || cronId}？`)) return;
      await api(`/api/cron/${encodeURIComponent(cronId)}`, { method: 'DELETE' });
      if (state.selectedCronId === cronId) {
        state.selectedCronId = '';
        state.cronDraft = '';
        state.cronDirty = false;
      }
      setNotice('ok', 'Cron 已删除', render);
      await refreshOverview();
      return;
    }

    if (action === 'save-cron') {
      const parsed = JSON.parse(state.cronDraft);
      await api(`/api/cron/${encodeURIComponent(parsed.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ job: parsed }),
      });
      state.cronDirty = false;
      setNotice('ok', 'Cron 已保存', render);
      await refreshOverview();
      return;
    }

    if (action === 'select-file') {
      await loadFile(agent.id, element.dataset.filePath);
      return;
    }

    if (action === 'replace-all') {
      const needle = state.searchNeedle;
      if (!needle) throw new Error('先输入要查找的文本。');
      state.fileContent = state.fileContent.split(needle).join(state.replaceNeedle);
      state.fileDirty = true;
      render();
      return;
    }

    if (action === 'save-markdown') {
      await api(`/api/agents/${encodeURIComponent(agent.id)}/file`, {
        method: 'PUT',
        body: JSON.stringify({ path: state.selectedFilePath, content: state.fileContent }),
      });
      state.fileDirty = false;
      setNotice('ok', `${state.selectedFilePath} 已保存`, render);
      await refreshOverview();
      return;
    }

    if (action === 'toggle-service') {
      await api(`/api/services/${encodeURIComponent(element.dataset.serviceLabel)}`, {
        method: 'PATCH',
        body: JSON.stringify({ enabled: element.dataset.enabled === 'true' }),
      });
      setNotice('ok', `${element.dataset.serviceLabel} 已切换`, render);
      await refreshOverview();
    }
  } catch (error) {
    setNotice('error', error.message, render);
  }
}

async function handleSubmit(form) {
  const agent = getAgent();
  try {
    if (form.matches('[data-provider-form]')) {
      const providerId = form.dataset.providerForm;
      const formData = new FormData(form);
      await api(`/api/agents/${encodeURIComponent(agent.id)}/providers/${encodeURIComponent(providerId)}`, {
        method: 'PATCH',
        body: JSON.stringify({ apiKey: formData.get('apiKey'), baseUrl: formData.get('baseUrl') }),
      });
      setNotice('ok', `${agent.id}/${providerId} 已保存`, render);
      await refreshOverview();
      return;
    }

    if (form.id === 'heartbeat-form') {
      const formData = new FormData(form);
      await api(`/api/agents/${encodeURIComponent(agent.id)}/heartbeat`, {
        method: 'PATCH',
        body: JSON.stringify({
          every: formData.get('every'),
          target: formData.get('target'),
          model: formData.get('model'),
          to: formData.get('to'),
          prompt: formData.get('prompt'),
        }),
      });
      setNotice('ok', `${agent.id} 的心跳配置已更新`, render);
      await refreshOverview();
      return;
    }

    if (form.id === 'preset-form') {
      const result = await api('/api/presets', {
        method: 'POST',
        body: JSON.stringify({ ...state.presetForm }),
      });
      loadPresetIntoForm(result.preset);
      setNotice('ok', `预设 ${result.preset.name} 已保存`, render);
      await refreshOverview();
    }
  } catch (error) {
    setNotice('error', error.message, render);
  }
}

function handleInput(event) {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;

  if (target.id === 'cron-draft') { state.cronDraft = target.value; state.cronDirty = true; return; }
  if (target.id === 'markdown-content') { state.fileContent = target.value; state.fileDirty = true; return; }
  if (target.id === 'search-needle') { state.searchNeedle = target.value; return; }
  if (target.id === 'replace-needle') { state.replaceNeedle = target.value; return; }

  const presetForm = target.closest('#preset-form');
  if (presetForm && target.getAttribute('name')) {
    state.presetForm = { ...state.presetForm, [target.getAttribute('name')]: target.value };
    state.presetDirty = true;
  }
}

function handleChange(event) {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;
  if (target.matches('[data-provider-preset-select]')) {
    const agent = getAgent();
    setChosenPresetId(agent.id, target.dataset.providerPresetSelect, target.value);
  }
}

root.addEventListener('click', async (event) => {
  const actionEl = event.target.closest('[data-action]');
  if (actionEl) await handleAction(actionEl.dataset.action, actionEl);
});

root.addEventListener('submit', async (event) => {
  const form = event.target.closest('form');
  if (!form) return;
  event.preventDefault();
  await handleSubmit(form);
});

root.addEventListener('input', handleInput);
root.addEventListener('change', handleChange);
window.addEventListener('hashchange', () => {
  state.lastHashScrolled = '';
  syncHashScroll(true);
});

refreshOverview().catch((error) => {
  root.innerHTML = `<div class="loading-shell"><p class="loading">加载失败：${escapeHtml(error.message)}</p></div>`;
});
