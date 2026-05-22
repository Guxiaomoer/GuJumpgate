const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const source = fs.readFileSync('phone-sms/providers/otp-url-pool.js', 'utf8');
const api = new Function('self', `${source}; return self.PhoneSmsOtpUrlPoolProvider;`)({});

function createTextResponse(payload, ok = true, status = ok ? 200 : 400) {
  return {
    ok,
    status,
    text: async () => (typeof payload === 'string' ? payload : JSON.stringify(payload)),
  };
}

test('OTP URL pool parses phone/url/usage lines and selects first usable entry', async () => {
  const provider = api.createProvider({
    fetchImpl: async () => createTextResponse({ code: 1, data: null }),
  });

  const activation = await provider.requestActivation({
    otpUrlPoolText: [
      '+11111111111----https://otp.985008.xyz?token=p2020smsxFULL----3',
      '+22222222222----https://otp.985008.xyz?token=p2020smsxREADY----1',
    ].join('\n'),
  });

  assert.equal(activation.provider, 'otp-url-pool');
  assert.equal(activation.phoneNumber, '+22222222222');
  assert.equal(activation.activationId, 'otp-url-pool::22222222222::p2020smsxREADY');
  assert.equal(activation.usageKey, '22222222222::p2020smsxREADY');
  assert.equal(activation.usedCount, 1);
});

test('OTP URL pool starts listening by calling the real API before polling code', async () => {
  const requests = [];
  const provider = api.createProvider({
    fetchImpl: async (url) => {
      requests.push(new URL(url));
      return createTextResponse({ code: 1, data: requests.length === 1 ? null : { code: '654321', code_time: 'now' } });
    },
    sleepWithStop: async () => {},
    throwIfStopped: () => {},
  });

  const state = {
    otpUrlPoolText: '+22222222222----https://otp.985008.xyz?token=p2020smsxREADY----1',
  };
  const activation = await provider.requestActivation(state);
  const code = await provider.pollActivationCode(state, activation, { timeoutMs: 1000, intervalMs: 1, maxRounds: 2 });

  assert.equal(code, '654321');
  assert.equal(requests[0].origin, 'https://sms.985008.xyz');
  assert.equal(requests[0].pathname, '/api/sms2020');
  assert.equal(requests[0].searchParams.get('token'), 'READY');
  assert.equal(requests.length, 2);
});

test('OTP URL pool supports legacy text token APIs', async () => {
  const requests = [];
  const provider = api.createProvider({
    fetchImpl: async (url) => {
      requests.push(new URL(url));
      return createTextResponse('yes|OpenAI 验证码：778899|src');
    },
    sleepWithStop: async () => {},
    throwIfStopped: () => {},
  });

  const state = {
    otpUrlPoolText: '+33333333333----https://otp.985008.xyz?token=p985smsxTEXTKEY',
  };
  const activation = await provider.requestActivation(state);
  const code = await provider.pollActivationCode(state, activation, { timeoutMs: 1000, intervalMs: 1, maxRounds: 1 });

  assert.equal(code, '778899');
  assert.equal(requests[0].origin, 'https://sms.985008.xyz');
  assert.equal(requests[0].pathname, '/api/get_sms');
  assert.equal(requests[0].searchParams.get('key'), 'TEXTKEY');
});

test('OTP URL pool increments usage only when activation is finished', async () => {
  const patches = [];
  const provider = api.createProvider({
    fetchImpl: async () => createTextResponse({ code: 1, data: { code: '123456' } }),
    setState: async (patch) => patches.push(patch),
    broadcastDataUpdate: (patch) => patches.push({ broadcast: patch }),
  });

  const state = {
    otpUrlPoolText: '+22222222222----https://otp.985008.xyz?token=p2020smsxREADY----1',
    otpUrlPoolUsage: {},
  };
  const activation = await provider.requestActivation(state);
  await provider.finishActivation(state, activation);

  assert.deepEqual(patches[0], {
    otpUrlPoolUsage: {
      '22222222222::p2020smsxREADY': {
        usedCount: 2,
        usedAt: patches[0].otpUrlPoolUsage['22222222222::p2020smsxREADY'].usedAt,
      },
    },
  });
  assert.equal(typeof patches[0].otpUrlPoolUsage['22222222222::p2020smsxREADY'].usedAt, 'number');
  assert.deepEqual(patches[1], { broadcast: patches[0] });
});

test('OTP URL pool restarts listening before SMS resend', async () => {
  const requests = [];
  const provider = api.createProvider({
    fetchImpl: async (url) => {
      requests.push(new URL(url));
      return createTextResponse({ code: 1, data: null });
    },
  });

  const state = {
    otpUrlPoolText: '+22222222222----https://otp.985008.xyz?token=p2020smsxREADY',
  };
  const activation = await provider.requestActivation(state);
  await provider.requestAdditionalSms(state, activation);

  assert.equal(requests.length, 2);
  assert.equal(requests[1].pathname, '/api/sms2020');
  assert.equal(requests[1].searchParams.get('token'), 'READY');
});
