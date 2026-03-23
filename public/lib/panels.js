import {
  escapeHtml, formatNumber, formatMoney, formatDateTime, relativeTime,
  statusClass, statusLabel, alertClass, alertLabel,
  requestKindLabel, scheduleKindLabel, importanceClass,
} from './format.js';
import { renderMarkdownPreview } from './markdown.js';
import {
  state, getAgent, getCronJobs, getSelectedCron, getSelectedMarkdownFile,
  getPresets, getSelectedPreset, getChosenPresetId,
  isSecretVisible, isAgentPanelExpanded, isProviderPanelExpanded,
  presetChoiceKey,
} from './state.js';

export function renderNotice() {
  if (!state.notice) return '';
  return `<div class="notice ${state.notice.kind === 'ok' ? 'ok' : 'error'}">${escapeHtml(state.notice.text)}</div>`;
}

export function renderUsageCard(title, usage, emphasis = '') {
  return `
    <article class="metric-card ${emphasis}">
      <span>${escapeHtml(title)}</span>
      <strong>${formatNumber(usage?.total)}</strong>
      <small>输入 ${formatNumber(usage?.input)} · 输出 ${formatNumber(usage?.output)}</small>
      <small>成本 ${formatMoney(usage?.cost)}</small>
    </article>
  `;
}

export function renderTrendChart(title, points) {
  const max = Math.max(1, ...points.map((item) => Number(item.total || 0)));
  return `
    <div class="trend-card">
      <div class="panel-subhead">
        <strong>${escapeHtml(title)}</strong>
        <span class="muted">峰值 ${formatNumber(max)}</span>
      </div>
      <div class="trend-bars">
        ${points
          .map((point, index) => {
            const height = Math.max(8, Math.round((Number(point.total || 0) / max) * 100));
            const showLabel = index === 0 || index === points.length - 1 || index % Math.ceil(points.length / 6) === 0;
            const titleText = `${point.label} · ${formatNumber(point.total)} token · ${formatMoney(point.cost)}`;
            return `
              <div class="trend-slot" title="${escapeHtml(titleText)}">
                <div class="trend-column"><span class="trend-bar" style="height:${height}%"></span></div>
                <span class="trend-label">${showLabel ? escapeHtml(point.label) : ''}</span>
              </div>
            `;
          })
          .join('')}
      </div>
    </div>
  `;
}

export function renderRail() {
  const summary = state.overview?.summary ?? {};
  return `
    <aside class="sidebar-shell">
      <div class="sidebar-top">
        <p class="eyebrow">OpenClaw Monitor</p>
        <h1>小龙虾总控台</h1>
        <p class="sidebar-copy">局部滚动、重点优先、直接改配置。这个页面是拿来真的盯盘和动手的，不是展示墙。</p>
        <div class="sidebar-actions">
          <a class="ghost-button" href="/">首页</a>
          <button class="ghost-button" type="button" data-action="refresh">刷新</button>
        </div>
      </div>
      <div class="sidebar-stat-grid">
        <article class="sidebar-stat"><span>活跃</span><strong>${formatNumber(summary.activeCount)}</strong></article>
        <article class="sidebar-stat"><span>提醒</span><strong>${formatNumber((summary.alerts?.critical ?? 0) + (summary.alerts?.warn ?? 0))}</strong></article>
        <article class="sidebar-stat"><span>今日 Token</span><strong>${formatNumber(summary.usage?.today?.total)}</strong></article>
        <article class="sidebar-stat"><span>预设池</span><strong>${formatNumber(summary.providerPresetCount)}</strong></article>
      </div>
      <section class="sidebar-section">
        <div class="section-head compact">
          <strong>全部小龙虾</strong>
          <span>${formatNumber(summary.agentCount)} 只</span>
        </div>
        <div class="sidebar-scroll">
          ${(state.overview?.agents ?? [])
            .map(
              (agent) => `
                <button class="nav-agent ${agent.id === state.selectedAgentId ? 'active' : ''}" type="button" data-action="select-agent" data-agent-id="${escapeHtml(agent.id)}">
                  <div class="nav-agent-top">
                    <strong>${escapeHtml(agent.name)}</strong>
                    <span class="status-dot ${statusClass(agent.status)}"></span>
                  </div>
                  <p>今日 ${formatNumber(agent.tokens.today.total)} token</p>
                  <small>${relativeTime(agent.lastActivityAt)}</small>
                </button>
              `,
            )
            .join('')}
        </div>
      </section>
      <section class="sidebar-section">
        <div class="section-head compact">
          <strong>全局提醒</strong>
          <span>${formatNumber(state.overview?.alerts?.length)}</span>
        </div>
        <div class="sidebar-alerts">
          ${
            state.overview?.alerts?.length
              ? state.overview.alerts
                  .slice(0, 4)
                  .map(
                    (alert) => `
                      <article class="sidebar-alert ${alertClass(alert.severity)}">
                        <strong>${escapeHtml(alert.title)}</strong>
                        <p>${escapeHtml(alert.detail)}</p>
                      </article>
                    `,
                  )
                  .join('')
              : '<p class="empty-state">暂无全局提醒。</p>'
          }
        </div>
      </section>
    </aside>
  `;
}

export function renderFleetPanel() {
  const summary = state.overview?.summary ?? {};
  const usage = summary.usage ?? {};
  return `
    <section class="surface surface-hero">
      <div class="hero-headline">
        <div>
          <p class="eyebrow">控制台</p>
          <h2>把高频操作和实时状态压到同一屏里</h2>
          <p class="hero-copyline">参考了实时仪表盘和复杂控制台的做法，这版把大段文本、列表和编辑器都改成局部滚动，避免一个模块无限拉长整页。</p>
        </div>
        <div class="hero-meta">
          <span class="meta-chip">刷新于 ${formatDateTime(state.overview?.generatedAt)}</span>
          <span class="meta-chip">${escapeHtml(state.overview?.timezone || '')}</span>
          <a class="meta-chip link" href="https://github.com/huxy0822-max/openclaw-lobster-monitor" target="_blank" rel="noreferrer">GitHub</a>
        </div>
      </div>
      <div class="hero-stat-row">
        <article class="hero-stat-card"><span>舰队状态</span><strong>${formatNumber(summary.activeCount)} / ${formatNumber(summary.agentCount)}</strong><small>活跃 / 总数</small></article>
        <article class="hero-stat-card"><span>待处理提醒</span><strong>${formatNumber((summary.alerts?.critical ?? 0) + (summary.alerts?.warn ?? 0))}</strong><small>严重 ${formatNumber(summary.alerts?.critical)} · 提醒 ${formatNumber(summary.alerts?.warn)}</small></article>
        <article class="hero-stat-card"><span>今天</span><strong>${formatNumber(usage.today?.total)}</strong><small>成本 ${formatMoney(usage.today?.cost)}</small></article>
        <article class="hero-stat-card"><span>最近 24 小时</span><strong>${formatNumber(usage.last24h?.total)}</strong><small>成本 ${formatMoney(usage.last24h?.cost)}</small></article>
      </div>
    </section>
  `;
}

export function renderAlertPanel(agent) {
  const alerts = [...(state.overview?.alerts ?? []), ...(agent?.alerts ?? [])];
  return `
    <section class="surface" id="alerts-panel">
      <div class="section-head">
        <div><p class="eyebrow">告警中心</p><h3>只保留需要你动手处理的内容</h3></div>
        <span>${formatNumber(alerts.length)} 条</span>
      </div>
      <div class="surface-scroll alert-stack">
        ${
          alerts.length
            ? alerts
                .map(
                  (alert) => `
                    <article class="alert-card ${alertClass(alert.severity)}">
                      <div class="section-head compact">
                        <strong>${escapeHtml(alert.title)}</strong>
                        <span class="status-chip ${alertClass(alert.severity)}">${alertLabel(alert.severity)}</span>
                      </div>
                      <p>${escapeHtml(alert.detail)}</p>
                      <small>${alert.scope === 'agent' ? `来自 ${escapeHtml(alert.agentId)}` : '全局'}</small>
                    </article>
                  `,
                )
                .join('')
            : '<p class="empty-state">当前没有需要处理的告警。</p>'
        }
      </div>
    </section>
  `;
}

export function renderPresetPanel() {
  const presets = getPresets();
  const selectedPreset = getSelectedPreset();
  return `
    <section class="surface" id="presets-panel">
      <div class="section-head">
        <div><p class="eyebrow">Key 预设池</p><h3>先维护预设，再一键切换</h3></div>
        <button class="ghost-button" type="button" data-action="new-preset">新建预设</button>
      </div>
      <div class="preset-shell">
        <div class="preset-column">
          <div class="surface-scroll preset-scroll">
            ${
              presets.length
                ? presets
                    .map(
                      (preset) => `
                        <button class="preset-list-item ${preset.id === state.selectedPresetId ? 'active' : ''}" type="button" data-action="select-preset" data-preset-id="${escapeHtml(preset.id)}">
                          <strong>${escapeHtml(preset.name)}</strong>
                          <p>${escapeHtml(preset.providerId || '未绑定默认通道')}</p>
                          <small>${escapeHtml(preset.modelId || '保留当前模型')}</small>
                        </button>
                      `,
                    )
                    .join('')
                : '<p class="empty-state">还没有预设。先从当前通道抓一份，或者直接新建。</p>'
            }
          </div>
        </div>
        <form class="editor-card" id="preset-form">
          <div class="section-head compact">
            <strong>${escapeHtml(selectedPreset?.name || '新预设')}</strong>
            <span>${state.presetDirty ? '未保存' : '已同步'}</span>
          </div>
          <div class="compact-grid">
            <label>名称<input name="name" value="${escapeHtml(state.presetForm.name)}" autocomplete="off" /></label>
            <label>默认通道<input name="providerId" value="${escapeHtml(state.presetForm.providerId)}" autocomplete="off" /></label>
            <label>协议<input name="api" value="${escapeHtml(state.presetForm.api)}" autocomplete="off" /></label>
            <label>模型 ID<input name="modelId" value="${escapeHtml(state.presetForm.modelId)}" autocomplete="off" /></label>
          </div>
          <label>中转地址<input name="baseUrl" value="${escapeHtml(state.presetForm.baseUrl)}" autocomplete="off" spellcheck="false" /></label>
          <label>API Key
            <div class="input-row">
              <input type="${isSecretVisible('preset') ? 'text' : 'password'}" name="apiKey" value="${escapeHtml(state.presetForm.apiKey)}" autocomplete="off" spellcheck="false" />
              <button class="ghost-button" type="button" data-action="toggle-secret" data-secret-id="preset">${isSecretVisible('preset') ? '隐藏' : '显示'}</button>
            </div>
          </label>
          <label>备注<textarea class="compact-textarea" name="note">${escapeHtml(state.presetForm.note)}</textarea></label>
          <div class="row-actions">
            <span class="muted">空字段不会覆盖当前通道里的原值。</span>
            <div class="button-row">
              ${state.presetForm.id ? '<button class="ghost-button" type="button" data-action="delete-preset">删除</button>' : ''}
              <button type="submit">保存预设</button>
            </div>
          </div>
        </form>
      </div>
    </section>
  `;
}

export function renderAgentCommandPanel(agent) {
  const selectedPreset = getSelectedPreset();
  const panelExpanded = isAgentPanelExpanded(agent.id);
  return `
    <section class="surface" id="agent-panel">
      <div class="section-head">
        <div><p class="eyebrow">当前小龙虾</p><h3>${escapeHtml(agent.name)} 的通道、状态和快速切换</h3></div>
        <div class="inline-meta">
          <span class="status-chip ${statusClass(agent.status)}">${statusLabel(agent.status)}</span>
          <span>${relativeTime(agent.lastActivityAt)}</span>
          <button class="ghost-button" type="button" data-action="toggle-agent-panel" data-agent-id="${escapeHtml(agent.id)}">${panelExpanded ? '收起详情' : '展开详情'}</button>
        </div>
      </div>
      <div class="agent-summary-strip">
        <article class="summary-pill"><span>当前模型</span><strong>${escapeHtml(agent.currentModel.provider || '未知')}</strong><small>${escapeHtml(agent.currentModel.model || '未知')}</small></article>
        <article class="summary-pill"><span>心跳</span><strong>${agent.heartbeat.enabled ? '开启' : '关闭'}</strong><small>${escapeHtml(agent.heartbeat.every || '未设置')}</small></article>
        <article class="summary-pill"><span>Cron</span><strong>${formatNumber(agent.cronSummary?.enabled)}</strong><small>异常 ${formatNumber(agent.cronSummary?.failing)}</small></article>
        <article class="summary-pill"><span>当前预设</span><strong>${escapeHtml(selectedPreset?.name || '未选择')}</strong><small>${escapeHtml(selectedPreset?.providerId || '可直接在下方选择')}</small></article>
      </div>
      ${panelExpanded ? renderProviderWall(agent) : ''}
    </section>
  `;
}

function renderProviderWall(agent) {
  return `
    <div class="provider-wall">
      ${(agent.providers ?? []).map((provider) => renderProviderEditor(agent, provider)).join('')}
    </div>
  `;
}

function renderProviderEditor(agent, provider) {
  const chosenPresetId = getChosenPresetId(agent.id, provider.id);
  const providerExpanded = isProviderPanelExpanded(agent.id, provider.id);
  const secretKey = presetChoiceKey(agent.id, provider.id);
  return `
    <form class="provider-editor ${providerExpanded ? 'expanded' : 'collapsed'}" data-provider-form="${escapeHtml(provider.id)}">
      <button class="provider-toggle" type="button" data-action="toggle-provider-panel" data-agent-id="${escapeHtml(agent.id)}" data-provider-id="${escapeHtml(provider.id)}">
        <div>
          <strong>${escapeHtml(provider.id)}</strong>
          <p class="muted">${escapeHtml(provider.modelIds.join('、') || '无模型')}</p>
        </div>
        <div class="provider-toggle-meta">
          <span class="meta-chip subtle">${escapeHtml(provider.api || '未知协议')}</span>
          <span class="meta-chip subtle">预设 ${escapeHtml(getPresets().find((preset) => preset.id === chosenPresetId)?.name || '未选')}</span>
          <span class="meta-chip subtle">${providerExpanded ? '点击收起' : '点击展开'}</span>
        </div>
      </button>
      <div class="provider-collapsed-line">
        <span>当前密钥 ${escapeHtml(provider.apiKeyMasked || '空')}</span>
        <span>${escapeHtml(provider.baseUrl || '无中转地址')}</span>
      </div>
      ${
        providerExpanded
          ? `
            <div class="provider-editor-body">
              <label>API Key
                <div class="input-row">
                  <input type="${isSecretVisible(secretKey) ? 'text' : 'password'}" name="apiKey" value="${escapeHtml(provider.apiKey)}" autocomplete="off" spellcheck="false" />
                  <button class="ghost-button" type="button" data-action="toggle-secret" data-secret-id="${escapeHtml(secretKey)}">${isSecretVisible(secretKey) ? '隐藏' : '显示'}</button>
                </div>
              </label>
              <label>中转地址<input name="baseUrl" value="${escapeHtml(provider.baseUrl)}" autocomplete="off" spellcheck="false" /></label>
              <label>切换用预设
                <select data-provider-preset-select="${escapeHtml(provider.id)}">
                  <option value="">不选择</option>
                  ${getPresets().map((preset) => `<option value="${escapeHtml(preset.id)}" ${preset.id === chosenPresetId ? 'selected' : ''}>${escapeHtml(preset.name)}</option>`).join('')}
                </select>
              </label>
              <div class="row-actions wrap">
                <button class="ghost-button" type="button" data-action="capture-provider" data-provider-id="${escapeHtml(provider.id)}">抓成预设</button>
                <div class="button-row">
                  <button class="ghost-button" type="button" data-action="apply-preset-current" data-provider-id="${escapeHtml(provider.id)}">套给当前</button>
                  <button class="ghost-button" type="button" data-action="apply-preset-all" data-provider-id="${escapeHtml(provider.id)}">同名全量</button>
                  <button type="submit">保存通道</button>
                </div>
              </div>
            </div>
          `
          : ''
      }
    </form>
  `;
}

export function renderTrafficPanel(agent) {
  return `
    <section class="surface" id="traffic-panel">
      <div class="section-head">
        <div><p class="eyebrow">Token 与消耗</p><h3>多时间窗统计</h3></div>
        <span>${relativeTime(agent.lastRequest?.ts)}</span>
      </div>
      <div class="usage-grid">
        ${renderUsageCard('累计', agent.tokens.total, 'accent')}
        ${renderUsageCard('今天', agent.tokens.today)}
        ${renderUsageCard('1 小时', agent.tokens.last1h)}
        ${renderUsageCard('3 小时', agent.tokens.last3h)}
        ${renderUsageCard('6 小时', agent.tokens.last6h)}
        ${renderUsageCard('24 小时', agent.tokens.last24h)}
        ${renderUsageCard('7 天', agent.tokens.last7d)}
      </div>
      <div class="trend-grid">
        ${renderTrendChart('过去 24 小时', agent.tokenTrend24h ?? [])}
        ${renderTrendChart('过去 7 天', agent.tokenTrend7d ?? [])}
      </div>
    </section>
  `;
}

export function renderHistoryPanel(agent) {
  const lastRequest = agent.lastRequest;
  return `
    <section class="surface history-surface" id="history-panel">
      <div class="section-head">
        <div><p class="eyebrow">请求时间线</p><h3>最后一次请求与最近消息</h3></div>
        <span>${agent.requestHistory?.length || 0} 条</span>
      </div>
      <div class="history-shell">
        <article class="story-card history-focus-card">
          <div class="section-head compact">
            <div>
              <strong>${lastRequest ? requestKindLabel(lastRequest.kind) : '暂无请求'}</strong>
              <p class="muted">${lastRequest?.sessionId ? `会话 ${escapeHtml(lastRequest.sessionId)}` : '当前没有可回看的请求。'}</p>
            </div>
            <span>${formatDateTime(lastRequest?.ts)}</span>
          </div>
          <div class="history-meta-grid">
            <article><span>发送时间</span><strong>${relativeTime(lastRequest?.ts)}</strong></article>
            <article><span>请求类型</span><strong>${lastRequest ? requestKindLabel(lastRequest.kind) : '无'}</strong></article>
            <article><span>最近活动</span><strong>${relativeTime(agent.lastActivityAt)}</strong></article>
          </div>
          <div class="surface-scroll message-scroll">
            <pre class="request-copy">${escapeHtml(lastRequest?.text || '最近没有可展示的请求内容。')}</pre>
          </div>
        </article>
        <article class="editor-card history-feed-card">
          <div class="section-head compact"><strong>最近消息</strong><span>${agent.requestHistory?.length || 0} 条</span></div>
          <div class="surface-scroll timeline-scroll">
            ${
              agent.requestHistory?.length
                ? agent.requestHistory
                    .map(
                      (item) => `
                        <article class="timeline-item">
                          <div class="section-head compact">
                            <span class="meta-chip subtle">${requestKindLabel(item.kind)}</span>
                            <span>${formatDateTime(item.ts)} · ${relativeTime(item.ts)}</span>
                          </div>
                          <div class="surface-scroll timeline-copy"><p>${escapeHtml(item.text)}</p></div>
                          <small>会话 ${escapeHtml(item.sessionId || '未知')}</small>
                        </article>
                      `,
                    )
                    .join('')
                : '<p class="empty-state">最近没有消息记录。</p>'
            }
          </div>
        </article>
      </div>
    </section>
  `;
}

export function renderTasksPanel(agent) {
  const selectedCron = getSelectedCron(agent.id);
  const cronJobs = getCronJobs(agent.id);
  return `
    <section class="surface" id="tasks-panel">
      <div class="section-head">
        <div><p class="eyebrow">长期任务</p><h3>心跳与 Cron</h3></div>
        <div class="inline-meta">
          <span class="meta-chip">最近心跳 ${relativeTime(agent.lastHeartbeatAt)}</span>
          <span class="meta-chip">运行中 Cron ${formatNumber(agent.cronSummary?.enabled)}</span>
        </div>
      </div>
      <div class="task-overview">
        <article class="overview-card"><span>心跳目标</span><strong>${escapeHtml(agent.heartbeat.target || 'last')}</strong><small>${escapeHtml(agent.heartbeat.model || '沿用当前模型')}</small></article>
        <article class="overview-card"><span>最近 Cron</span><strong>${relativeTime(agent.cronSummary?.lastRunAt)}</strong><small>异常 ${formatNumber(agent.cronSummary?.failing)}</small></article>
      </div>
      <div class="task-grid">
        <form id="heartbeat-form" class="editor-card">
          <div class="section-head compact">
            <strong>心跳任务</strong>
            <button class="ghost-button" type="button" data-action="toggle-heartbeat" data-enabled="${agent.heartbeat.enabled ? 'false' : 'true'}">${agent.heartbeat.enabled ? '关闭' : '开启'}</button>
          </div>
          <div class="compact-grid">
            <label>间隔<input name="every" value="${escapeHtml(agent.heartbeat.every || '')}" /></label>
            <label>投递目标<input name="target" value="${escapeHtml(agent.heartbeat.target || '')}" /></label>
            <label>模型覆盖<input name="model" value="${escapeHtml(agent.heartbeat.model || '')}" /></label>
            <label>指定去向<input name="to" value="${escapeHtml(agent.heartbeat.to || '')}" /></label>
          </div>
          <label>心跳提示词<textarea class="compact-textarea" name="prompt">${escapeHtml(agent.heartbeat.prompt || '')}</textarea></label>
          <div class="row-actions">
            <span class="muted">${agent.heartbeat.enabled ? '当前为启用状态' : '当前为停用状态'}</span>
            <button type="submit">保存心跳</button>
          </div>
        </form>
        <div class="editor-card">
          <div class="section-head compact"><strong>Cron 列表</strong><span>${cronJobs.length} 个</span></div>
          <div class="surface-scroll cron-scroll">
            ${
              cronJobs.length
                ? cronJobs
                    .map((job) => {
                      const lastRun = job.recentRuns?.[0] ?? null;
                      return `
                        <article class="cron-row ${job.id === state.selectedCronId ? 'selected' : ''}">
                          <button class="cron-select" type="button" data-action="select-cron" data-cron-id="${escapeHtml(job.id)}">
                            <strong>${escapeHtml(job.name || job.id)}</strong>
                            <p>${escapeHtml(job.state?.lastError || lastRun?.summary || job.payload?.message || job.payload?.systemEvent || '暂无摘要')}</p>
                            <small>${scheduleKindLabel(job.schedule?.kind)} · ${job.enabled ? '启用' : '停用'}</small>
                          </button>
                          <div class="button-row">
                            <button class="ghost-button" type="button" data-action="toggle-cron" data-cron-id="${escapeHtml(job.id)}" data-enabled="${job.enabled ? 'false' : 'true'}">${job.enabled ? '停用' : '启用'}</button>
                            <button class="ghost-button danger" type="button" data-action="delete-cron" data-cron-id="${escapeHtml(job.id)}">删除</button>
                          </div>
                        </article>
                      `;
                    })
                    .join('')
                : '<p class="empty-state">当前没有 Cron。</p>'
            }
          </div>
        </div>
        <div class="editor-card">
          <div class="section-head compact">
            <strong>${selectedCron ? escapeHtml(selectedCron.name || selectedCron.id) : '无任务可编辑'}</strong>
            ${selectedCron ? '<span>原始 JSON</span>' : ''}
          </div>
          ${
            selectedCron
              ? `
                <textarea class="cron-textarea" id="cron-draft">${escapeHtml(state.cronDraft)}</textarea>
                <div class="row-actions">
                  <span class="muted">保存会直接写回 jobs.json</span>
                  <div class="button-row">
                    <button class="ghost-button danger" type="button" data-action="delete-cron" data-cron-id="${escapeHtml(selectedCron.id)}">删除任务</button>
                    <button id="save-cron" type="button" data-action="save-cron">保存任务</button>
                  </div>
                </div>
                <div class="surface-scroll run-scroll">
                  ${(selectedCron.recentRuns ?? [])
                    .map(
                      (run) => `
                        <article class="run-card ${escapeHtml(String(run.status || 'unknown'))}">
                          <div class="section-head compact">
                            <strong>${escapeHtml(String(run.status || 'unknown'))}</strong>
                            <span>${formatDateTime(run.ts)} · ${relativeTime(run.ts)}</span>
                          </div>
                          <p>${escapeHtml(run.summary || '无摘要')}</p>
                          <small>Token ${formatNumber(run.usage?.total)} · 成本 ${formatMoney(run.usage?.cost)}</small>
                        </article>
                      `,
                    )
                    .join('')}
                </div>
              `
              : '<p class="empty-state">选择一个 Cron 开始编辑。</p>'
          }
        </div>
      </div>
    </section>
  `;
}

function splitMarkdownFiles(files) {
  return {
    important: files.filter((file) => file.importance === '核心' || file.importance === '重点'),
    secondary: files.filter((file) => file.importance === '常用'),
    trailing: files.filter((file) => file.importance === '其他'),
  };
}

function renderMarkdownGroup(title, files) {
  if (!files.length) return '';
  return `
    <div class="doc-group">
      <div class="section-head compact"><strong>${escapeHtml(title)}</strong><span>${files.length}</span></div>
      <div class="doc-group-list">
        ${files
          .map(
            (file) => `
              <button class="doc-item ${file.relativePath === state.selectedFilePath ? 'selected' : ''}" type="button" data-action="select-file" data-file-path="${escapeHtml(file.relativePath)}">
                <div class="doc-item-top">
                  <strong>${escapeHtml(file.relativePath)}</strong>
                  <span class="priority-chip ${importanceClass(file.importance)}">${escapeHtml(file.importance)}</span>
                </div>
                <small>${formatDateTime(file.mtimeMs)} · ${formatNumber(file.size)} B · 分值 ${formatNumber(file.score)}</small>
              </button>
            `,
          )
          .join('')}
      </div>
    </div>
  `;
}

export function renderMarkdownPanel(agent) {
  const files = agent.markdownFiles ?? [];
  const grouped = splitMarkdownFiles(files);
  const selectedFile = getSelectedMarkdownFile(agent);
  return `
    <section class="surface doc-surface" id="markdown-panel">
      <div class="section-head">
        <div><p class="eyebrow">Markdown 档案</p><h3>重要文档优先，其他文档按权重顺排</h3></div>
        <span>${files.length} 个</span>
      </div>
      <details class="score-guide">
        <summary>分值怎么来的</summary>
        <div class="score-guide-body">
          <p>起始分固定是 40，然后按文件名、路径、更新时间和体积叠加或扣减。</p>
          <ul>
            <li><code>AGENTS.md</code> +180，<code>HEARTBEAT.md</code> +160，<code>README.md</code> +120。</li>
            <li><code>MEMORY.md</code>、<code>SYSTEM.md</code>、<code>MISSION.md</code>、<code>PROMPT.md</code> 这类核心说明文件 +110。</li>
            <li>名字里带 <code>todo / task / plan / rule / guide / manual / policy</code> 这类规划或规则词，+90。</li>
            <li>路径命中 <code>/skills/</code> +60，命中 <code>/agent/</code> 或 <code>/openclaw/</code> +20。</li>
            <li>路径像 <code>daily / journal / chat / conversation / report / notes</code> 这类日常记录，-35。</li>
            <li>路径像 <code>archive / bak / backup / tmp / draft / old / history</code> 这类归档或临时文件，-40。</li>
            <li>文件路径里带日期，再 -24。</li>
            <li>3 天内改过 +16，14 天内改过 +8；超过 120 KB -8，超过 400 KB -18。</li>
            <li>最后按阈值分组：150 以上是"核心"，95 以上是"重点"，55 以上是"常用"，其余是"其他"。</li>
          </ul>
        </div>
      </details>
      <div class="doc-shell">
        <div class="editor-card">
          <div class="surface-scroll doc-list-scroll">
            ${renderMarkdownGroup('核心与重点', grouped.important)}
            ${renderMarkdownGroup('常用', grouped.secondary)}
            ${renderMarkdownGroup('其他', grouped.trailing)}
            ${!files.length ? '<p class="empty-state">当前 workspace 没有 Markdown。</p>' : ''}
          </div>
        </div>
        <div class="editor-card">
          ${
            state.selectedFilePath
              ? `
                <div class="section-head compact">
                  <div>
                    <strong>${escapeHtml(state.selectedFilePath)}</strong>
                    <p class="muted">${selectedFile ? `最近修改 ${formatDateTime(selectedFile.mtimeMs)} · 分值 ${formatNumber(selectedFile.score)}` : '当前文件信息缺失'}</p>
                  </div>
                  <div class="inline-meta">
                    ${selectedFile ? `<span class="priority-chip ${importanceClass(selectedFile.importance)}">${escapeHtml(selectedFile.importance)}</span>` : ''}
                    <span>${state.fileDirty ? '未保存' : '已同步'}</span>
                  </div>
                </div>
                <div class="replace-row">
                  <input id="search-needle" placeholder="查找文本" value="${escapeHtml(state.searchNeedle)}" />
                  <input id="replace-needle" placeholder="替换为" value="${escapeHtml(state.replaceNeedle)}" />
                  <button class="ghost-button" type="button" data-action="replace-all">全部替换</button>
                </div>
                <div class="markdown-split">
                  <div class="markdown-column">
                    <div class="section-head compact"><strong>本地预览</strong><span>${selectedFile ? `${formatNumber(selectedFile.size)} B` : 'Markdown'}</span></div>
                    <div class="surface-scroll markdown-preview-scroll">
                      <article class="markdown-preview">${renderMarkdownPreview(state.fileContent)}</article>
                    </div>
                  </div>
                  <div class="markdown-column">
                    <div class="section-head compact"><strong>原文编辑</strong><span>${state.fileDirty ? '存在未保存修改' : '磁盘已同步'}</span></div>
                    <textarea class="markdown-textarea" id="markdown-content">${escapeHtml(state.fileContent)}</textarea>
                  </div>
                </div>
                <div class="row-actions">
                  <span class="muted">只在本地文本里查找和替换，不会调用模型。</span>
                  <button id="save-markdown" type="button" data-action="save-markdown">保存文件</button>
                </div>
              `
              : '<p class="empty-state">从左边挑一个 Markdown 文件开始查看或编辑。</p>'
          }
        </div>
      </div>
    </section>
  `;
}

export function renderSkillsPanel(agent) {
  const sharedSkills = state.overview?.sharedSkills ?? [];
  return `
    <section class="surface" id="skills-panel">
      <div class="section-head">
        <div><p class="eyebrow">技能</p><h3>共享、独享和生效中的技能</h3></div>
        <span>共享 ${sharedSkills.length} · 独享 ${agent.skills.private.length}</span>
      </div>
      <div class="skill-columns">
        <div class="editor-card skill-panel">
          <strong>全局共享</strong>
          <div class="surface-scroll skill-scroll">
            ${sharedSkills.length ? sharedSkills.map((skill) => `<div class="skill-tag">${escapeHtml(skill.name)}</div>`).join('') : '<p class="empty-state">没有共享技能。</p>'}
          </div>
        </div>
        <div class="editor-card skill-panel">
          <strong>当前独享</strong>
          <div class="surface-scroll skill-scroll">
            ${agent.skills.private.length ? agent.skills.private.map((skill) => `<div class="skill-tag private">${escapeHtml(skill.name)}</div>`).join('') : '<p class="empty-state">没有私有技能。</p>'}
          </div>
        </div>
        <div class="editor-card skill-panel">
          <strong>当前生效</strong>
          <div class="surface-scroll skill-scroll">
            ${
              agent.skills.effective.length
                ? agent.skills.effective
                    .map((skill) => {
                      const label = skill.category === 'private' ? '独享' : skill.category === 'shared-managed' ? '共享' : skill.category === 'bundled' ? '内置' : '外部';
                      return `<div class="skill-row"><strong>${escapeHtml(skill.name)}</strong><span class="meta-chip subtle">${label}</span></div>`;
                    })
                    .join('')
                : '<p class="empty-state">暂无技能快照。</p>'
            }
          </div>
        </div>
      </div>
    </section>
  `;
}

export function renderServicesPanel() {
  const gateway = state.overview?.gateway;
  const services = state.overview?.services ?? [];
  return `
    <section class="surface" id="services-panel">
      <div class="section-head">
        <div><p class="eyebrow">系统层</p><h3>网关与常驻服务</h3></div>
        <div class="inline-meta">
          <span class="status-chip ${gateway?.online ? 'ok' : 'offline'}">${gateway?.online ? '网关在线' : '网关离线'}</span>
          <span>${relativeTime(gateway?.lastHeartbeatRunnerAt)}</span>
        </div>
      </div>
      <div class="service-board">
        ${services
          .map(
            (service) => `
              <article class="service-tile">
                <div class="section-head compact">
                  <strong>${escapeHtml(service.label)}</strong>
                  <span class="status-chip ${service.loaded ? 'ok' : 'idle'}">${service.loaded ? '已加载' : '未加载'}</span>
                </div>
                <p>${escapeHtml(service.programArguments?.join(' ') || service.program || '无命令信息')}</p>
                <div class="row-actions">
                  <span class="muted">${service.pid ? `PID ${service.pid}` : '无活动 PID'}</span>
                  <button class="ghost-button" type="button" data-action="toggle-service" data-service-label="${escapeHtml(service.label)}" data-enabled="${service.loaded ? 'false' : 'true'}">${service.loaded ? '停用' : '拉起'}</button>
                </div>
              </article>
            `,
          )
          .join('')}
      </div>
    </section>
  `;
}
