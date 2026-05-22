// phone-sms/providers/otp-url-pool.js — fixed phone OTP URL pool provider
(function attachOtpUrlPoolProvider(root, factory) {
  root.PhoneSmsOtpUrlPoolProvider = factory();
})(typeof self !== 'undefined' ? self : globalThis, function createOtpUrlPoolProviderModule() {
  const PROVIDER_ID = 'otp-url-pool';
  const MAX_USES_PER_PHONE = 3;
  const DEFAULT_REQUEST_TIMEOUT_MS = 20000;

  function normalizePhoneNumber(value = '') {
    return String(value || '').trim().replace(/\s+/g, '');
  }

  function getPhoneDigits(value = '') {
    return String(value || '').replace(/\D+/g, '');
  }

  function normalizeUsedCount(value = 0) {
    const numeric = Math.floor(Number(value) || 0);
    return Math.max(0, Math.min(MAX_USES_PER_PHONE, numeric));
  }

  function parseOtpToken(value = '') {
    const raw = String(value || '').trim();
    if (!raw) return '';
    try {
      const parsed = new URL(raw);
      return String(parsed.searchParams.get('token') || parsed.searchParams.get('t') || '').trim() || raw;
    } catch {
      return raw;
    }
  }

  function resolveTokenRoute(token = '') {
    const rawToken = String(token || '').trim();
    const routes = [
      { prefix: 'p2020smsx', platform: 'json2020' },
      { prefix: 'p985smsx', platform: 'text985' },
      { prefix: 'p668smsx', platform: 'text668' },
    ];
    const route = routes.find((item) => rawToken.startsWith(item.prefix));
    if (!route) {
      return { platform: 'jsonDefault', credential: rawToken, token: rawToken };
    }
    return {
      platform: route.platform,
      credential: rawToken.slice(route.prefix.length),
      token: rawToken,
    };
  }

  function buildApiUrl(token = '') {
    const route = resolveTokenRoute(token);
    if (route.platform === 'json2020') {
      return `https://sms.985008.xyz/api/sms2020?token=${encodeURIComponent(route.credential)}`;
    }
    if (route.platform === 'text985') {
      return `https://sms.985008.xyz/api/get_sms?key=${encodeURIComponent(route.credential)}`;
    }
    if (route.platform === 'text668') {
      return `https://smsus.985008.xyz/get_msg?key=${encodeURIComponent(route.credential)}`;
    }
    return `https://smscc.1212999.xyz/api/record?token=${encodeURIComponent(route.credential)}`;
  }

  function buildUsageKey(phoneNumber = '', token = '') {
    const digits = getPhoneDigits(phoneNumber);
    const rawToken = parseOtpToken(token);
    return `${digits}::${rawToken}`;
  }

  function normalizeUsageMap(value = {}) {
    const source = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
    const normalized = {};
    Object.entries(source).forEach(([key, item]) => {
      const usageKey = String(key || '').trim();
      if (!usageKey) return;
      normalized[usageKey] = {
        usedCount: normalizeUsedCount(item && typeof item === 'object' ? item.usedCount : item),
        usedAt: Math.max(0, Number(item?.usedAt) || 0),
      };
    });
    return normalized;
  }

  function parsePoolLine(line = '', index = 0, usage = {}) {
    const text = String(line || '').trim();
    if (!text || text.startsWith('#')) return null;
    const parts = text.split(/-{4,}/).map((part) => String(part || '').trim());
    if (parts.length < 2) return null;
    const phoneNumber = normalizePhoneNumber(parts[0]);
    const otpUrl = parts[1];
    const token = parseOtpToken(otpUrl);
    if (!phoneNumber || !token) return null;
    const usageKey = buildUsageKey(phoneNumber, token);
    const configuredUsedCount = normalizeUsedCount(parts[2]);
    const storedUsage = usage[usageKey] || null;
    const usedCount = storedUsage ? normalizeUsedCount(storedUsage.usedCount) : configuredUsedCount;
    return {
      index,
      phoneNumber,
      otpUrl,
      token,
      apiUrl: buildApiUrl(token),
      usageKey,
      usedCount,
      usedAt: Math.max(0, Number(storedUsage?.usedAt) || 0),
    };
  }

  function parseOtpUrlPoolText(value = '', usageValue = {}) {
    const usage = normalizeUsageMap(usageValue);
    return String(value || '')
      .split(/[\r\n]+/)
      .map((line, index) => parsePoolLine(line, index, usage))
      .filter(Boolean);
  }

  function chooseOtpUrlPoolEntry(state = {}) {
    const entries = parseOtpUrlPoolText(state.otpUrlPoolText || '', state.otpUrlPoolUsage || {});
    return entries
      .filter((entry) => entry.usedCount < MAX_USES_PER_PHONE)
      .sort((left, right) => {
        if (left.usedCount !== right.usedCount) return left.usedCount - right.usedCount;
        if (left.usedAt !== right.usedAt) return left.usedAt - right.usedAt;
        return left.index - right.index;
      })[0] || null;
  }

  function extractVerificationCode(text = '') {
    const raw = String(text || '').trim();
    if (!raw) return '';
    const patterns = [
      /验证码[：:\s]*(\d{4,8})/,
      /code[：:\s]*(\d{4,8})/i,
      /(?:^|\D)(\d{6})(?:\D|$)/,
      /(?:^|\D)(\d{4})(?:\D|$)/,
    ];
    for (const pattern of patterns) {
      const match = raw.match(pattern);
      if (match) return match[1];
    }
    return '';
  }

  function parseJsonCode(payload) {
    const data = payload && typeof payload === 'object' ? payload.data : null;
    if (!payload || payload.code !== 1 || !data) return '';
    return extractVerificationCode(data.code) || extractVerificationCode(data.content) || extractVerificationCode(data.text);
  }

  function parseCodeFromPayload(payload = {}) {
    if (payload.json) {
      return parseJsonCode(payload.json);
    }
    return extractVerificationCode(payload.rawText || '');
  }

  async function fetchOtpPayload(apiUrl, deps = {}) {
    const fetchImpl = deps.fetchImpl || fetch;
    const res = await fetchImpl(apiUrl, {
      method: 'GET',
      headers: {
        accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'accept-language': 'zh-CN,zh;q=0.9',
        'cache-control': 'max-age=0',
      },
    });
    const rawText = await res.text();
    if (!res.ok) {
      throw Object.assign(new Error(`OTP URL pool request failed: HTTP ${res.status}`), { httpStatus: res.status, rawText });
    }
    let json = null;
    const trimmed = String(rawText || '').trim();
    if ((trimmed.startsWith('{') && trimmed.endsWith('}')) || (trimmed.startsWith('[') && trimmed.endsWith(']'))) {
      try { json = JSON.parse(trimmed); } catch { json = null; }
    }
    return { ok: true, rawText, json };
  }

  function normalizeActivation(value = {}) {
    if (!value || typeof value !== 'object') return null;
    const phoneNumber = normalizePhoneNumber(value.phoneNumber);
    const token = String(value.token || '').trim();
    const usageKey = String(value.usageKey || buildUsageKey(phoneNumber, token)).trim();
    if (!phoneNumber || !token || !usageKey) return null;
    return {
      provider: PROVIDER_ID,
      activationId: String(value.activationId || `${PROVIDER_ID}::${usageKey}`).trim(),
      phoneNumber,
      token,
      otpUrl: String(value.otpUrl || '').trim(),
      apiUrl: String(value.apiUrl || buildApiUrl(token)).trim(),
      usageKey,
      usedCount: normalizeUsedCount(value.usedCount),
      countryId: String(value.countryId || '').trim(),
      countryLabel: String(value.countryLabel || '').trim(),
      serviceCode: String(value.serviceCode || 'openai').trim(),
      statusAction: 'otp-url-pool',
    };
  }

  async function requestActivation(state = {}, _options = {}, deps = {}) {
    const entry = chooseOtpUrlPoolEntry(state);
    if (!entry) {
      throw new Error('OTP URL 池没有可用手机号：请配置 手机号----接码URL，且每个手机号最多成功使用 3 次。');
    }
    await fetchOtpPayload(entry.apiUrl, deps).catch((error) => {
      throw new Error(`OTP URL 池启动监听失败：${error?.message || error}`);
    });
    return normalizeActivation({
      activationId: `${PROVIDER_ID}::${entry.usageKey}`,
      phoneNumber: entry.phoneNumber,
      token: entry.token,
      otpUrl: entry.otpUrl,
      apiUrl: entry.apiUrl,
      usageKey: entry.usageKey,
      usedCount: entry.usedCount,
      countryId: 'otp-url-pool',
      countryLabel: 'OTP URL Pool',
    });
  }

  async function pollActivationCode(_state = {}, activation, options = {}, deps = {}) {
    const normalizedActivation = normalizeActivation(activation);
    if (!normalizedActivation) {
      throw new Error('缺少 OTP URL 池手机号记录。');
    }
    const timeoutMs = Math.max(1000, Number(options.timeoutMs) || 180000);
    const intervalMs = Math.max(1000, Number(options.intervalMs) || 5000);
    const maxRoundsRaw = Math.floor(Number(options.maxRounds));
    const maxRounds = Number.isFinite(maxRoundsRaw) && maxRoundsRaw > 0 ? maxRoundsRaw : 0;
    const start = Date.now();
    let pollCount = 0;
    let lastText = '';

    while (Date.now() - start < timeoutMs) {
      if (maxRounds > 0 && pollCount >= maxRounds) break;
      deps.throwIfStopped?.();
      const payload = await fetchOtpPayload(normalizedActivation.apiUrl, deps);
      pollCount += 1;
      lastText = payload.rawText || '';
      const code = parseCodeFromPayload(payload);
      if (code) return code;
      if (typeof options.onWaitingForCode === 'function') {
        await options.onWaitingForCode({
          activation: normalizedActivation,
          elapsedMs: Date.now() - start,
          pollCount,
          statusText: lastText || '暂无验证码',
          timeoutMs,
        });
      }
      await deps.sleepWithStop?.(intervalMs);
    }

    throw new Error(`PHONE_CODE_TIMEOUT::等待手机验证码超时。OTP URL 池最后状态：${lastText || '暂无验证码'}`);
  }

  async function finishActivation(state = {}, activation, deps = {}) {
    const normalizedActivation = normalizeActivation(activation);
    if (!normalizedActivation) return '';
    const usage = normalizeUsageMap(state.otpUrlPoolUsage || {});
    const previous = usage[normalizedActivation.usageKey] || { usedCount: normalizedActivation.usedCount, usedAt: 0 };
    usage[normalizedActivation.usageKey] = {
      usedCount: normalizeUsedCount(Number(previous.usedCount) + 1),
      usedAt: Date.now(),
    };
    const patch = { otpUrlPoolUsage: usage };
    if (typeof deps.setState === 'function') {
      await deps.setState(patch);
    }
    if (typeof deps.broadcastDataUpdate === 'function') {
      deps.broadcastDataUpdate(patch);
    }
    return 'OTP URL pool usage updated';
  }

  async function cancelActivation() {
    return 'OTP URL pool cancel skipped';
  }

  async function requestAdditionalSms(_state = {}, activation, deps = {}) {
    const normalizedActivation = normalizeActivation(activation);
    if (!normalizedActivation) {
      return '';
    }
    await fetchOtpPayload(normalizedActivation.apiUrl, deps);
    return 'OTP URL pool listening restarted';
  }

  function createProvider(deps = {}) {
    const providerDeps = {
      fetchImpl: deps.fetchImpl,
      sleepWithStop: deps.sleepWithStop || (async () => {}),
      throwIfStopped: deps.throwIfStopped || (() => {}),
      setState: deps.setState,
      broadcastDataUpdate: deps.broadcastDataUpdate,
      requestTimeoutMs: deps.requestTimeoutMs || DEFAULT_REQUEST_TIMEOUT_MS,
    };
    return {
      id: PROVIDER_ID,
      label: 'OTP URL 池',
      maxUsesPerPhone: MAX_USES_PER_PHONE,
      buildApiUrl,
      parseOtpToken,
      parseOtpUrlPoolText,
      chooseOtpUrlPoolEntry,
      normalizeActivation,
      requestActivation: (state, options) => requestActivation(state, options, providerDeps),
      pollActivationCode: (state, activation, options) => pollActivationCode(state, activation, options, providerDeps),
      finishActivation: (state, activation) => finishActivation(state, activation, providerDeps),
      cancelActivation: (state, activation) => cancelActivation(state, activation, providerDeps),
      requestAdditionalSms: (state, activation) => requestAdditionalSms(state, activation, providerDeps),
    };
  }

  return {
    PROVIDER_ID,
    MAX_USES_PER_PHONE,
    buildApiUrl,
    parseOtpToken,
    parseOtpUrlPoolText,
    chooseOtpUrlPoolEntry,
    createProvider,
  };
});
