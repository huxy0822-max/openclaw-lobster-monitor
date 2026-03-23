export function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

export function formatNumber(value) {
  return new Intl.NumberFormat('zh-CN', {
    notation: Math.abs(Number(value || 0)) > 9999 ? 'compact' : 'standard',
    maximumFractionDigits: 1,
  }).format(Number(value || 0));
}

export function formatMoney(value) {
  return new Intl.NumberFormat('zh-CN', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  }).format(Number(value || 0));
}

export function formatDateTime(value) {
  if (!value) return '无';
  return new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
}

export function relativeTime(value) {
  if (!value) return '无';
  const delta = Date.now() - Number(value);
  const minutes = Math.round(delta / 60000);
  if (Math.abs(minutes) < 1) return '刚刚';
  if (Math.abs(minutes) < 60) return `${minutes} 分钟前`;
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return `${hours} 小时前`;
  const days = Math.round(hours / 24);
  return `${days} 天前`;
}

export function statusClass(status) {
  return status === 'active' ? 'ok' : status === 'stale' ? 'warn' : status === 'offline' ? 'offline' : 'idle';
}

export function statusLabel(status) {
  return status === 'active' ? '活跃' : status === 'stale' ? '异常' : status === 'offline' ? '离线' : '空闲';
}

export function alertClass(severity) {
  return severity === 'critical' ? 'critical' : severity === 'warn' ? 'warn' : 'info';
}

export function alertLabel(severity) {
  return severity === 'critical' ? '严重' : severity === 'warn' ? '提醒' : '信息';
}

export function requestKindLabel(kind) {
  return kind === 'heartbeat' ? '心跳' : kind === 'cron' ? '定时' : '对话';
}

export function scheduleKindLabel(kind) {
  return kind === 'every' ? '循环' : kind === 'at' ? '单次' : kind === 'cron' ? 'Cron' : '未知';
}

export function importanceClass(importance) {
  return importance === '核心' ? 'core' : importance === '重点' ? 'high' : importance === '常用' ? 'mid' : 'low';
}
