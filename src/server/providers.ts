export interface PaystackInitResult {
  configured: boolean;
  authorizationUrl?: string;
  accessCode?: string;
  reference: string;
  message: string;
}

export interface PaystackVerifyResult {
  configured: boolean;
  verified: boolean;
  amountPesewas: number;
  currency: string;
  gatewayResponse: string;
}

export async function initializePaystackTransaction(params: {
  email: string;
  amountPesewas: number;
  reference: string;
  callbackUrl?: string;
  metadata?: Record<string, unknown>;
}): Promise<PaystackInitResult> {
  const secret = process.env.PAYSTACK_SECRET_KEY?.trim();
  if (!secret) {
    return {
      configured: false,
      reference: params.reference,
      message:
        'Live Paystack gateway key is not configured. Submit bank transfer or Mobile Money reference for verification.',
    };
  }

  const response = await fetch('https://api.paystack.co/transaction/initialize', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${secret}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      email: params.email,
      amount: params.amountPesewas,
      currency: 'GHS',
      reference: params.reference,
      callback_url: params.callbackUrl,
      metadata: params.metadata,
    }),
  });

  const data = (await response.json()) as {
    status?: boolean;
    message?: string;
    data?: { authorization_url?: string; access_code?: string; reference?: string };
  };

  if (!response.ok || !data.status || !data.data?.authorization_url) {
    throw new Error(data.message || 'Unable to initialize Paystack checkout.');
  }

  return {
    configured: true,
    authorizationUrl: data.data.authorization_url,
    accessCode: data.data.access_code,
    reference: data.data.reference || params.reference,
    message: 'Paystack GHS checkout initialized.',
  };
}

export async function verifyPaystackTransaction(
  reference: string,
  expectedPesewas: number
): Promise<PaystackVerifyResult> {
  const secret = process.env.PAYSTACK_SECRET_KEY?.trim();
  if (!secret) {
    return {
      configured: false,
      verified: false,
      amountPesewas: 0,
      currency: 'GHS',
      gatewayResponse: 'Paystack secret key is not configured on the server.',
    };
  }

  const encodedRef = encodeURIComponent(reference);
  const response = await fetch(`https://api.paystack.co/transaction/verify/${encodedRef}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${secret}`,
    },
  });

  const payload = (await response.json()) as {
    status?: boolean;
    message?: string;
    data?: {
      status?: string;
      amount?: number;
      currency?: string;
      gateway_response?: string;
    };
  };

  if (!response.ok || !payload.status || !payload.data) {
    return {
      configured: true,
      verified: false,
      amountPesewas: 0,
      currency: 'GHS',
      gatewayResponse: payload.message || 'Payment verification failed at provider.',
    };
  }

  const paidSuccess =
    payload.data.status === 'success' &&
    payload.data.currency === 'GHS' &&
    Number(payload.data.amount || 0) >= expectedPesewas;

  return {
    configured: true,
    verified: paidSuccess,
    amountPesewas: Number(payload.data.amount || 0),
    currency: payload.data.currency || 'GHS',
    gatewayResponse: payload.data.gateway_response || payload.data.status || 'Verified',
  };
}

export interface UtilityDispatchResult {
  status: 'pending' | 'successful' | 'failed';
  providerResponse: string;
  tokenOrPin?: string | null;
}

export async function dispatchUtilityOrder(params: {
  reference: string;
  category: string;
  provider: string;
  customerNumber: string;
  packageCode?: string;
  amountPesewas: number;
}): Promise<UtilityDispatchResult> {
  const apiKey = process.env.UTILITY_PROVIDER_API_KEY?.trim();
  const endpoint = process.env.UTILITY_PROVIDER_API_URL?.trim();

  if (!apiKey || !endpoint) {
    return {
      status: 'pending',
      providerResponse:
        'Payment held from eligible GHS wallet balance. Queued for live Ghana utility provider confirmation or administrator settlement.',
      tokenOrPin: null,
    };
  }

  try {
    const parsedUrl = new URL(endpoint);
    if (parsedUrl.protocol !== 'https:') {
      return {
        status: 'pending',
        providerResponse: 'Provider endpoint must use HTTPS; order queued for manual processing.',
      };
    }

    const res = await fetch(parsedUrl.toString(), {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        reference: params.reference,
        category: params.category,
        provider: params.provider,
        customerNumber: params.customerNumber,
        packageCode: params.packageCode,
        amountPesewas: params.amountPesewas,
        currency: 'GHS',
      }),
    });

    const data = (await res.json()) as {
      status?: string;
      message?: string;
      token?: string;
    };

    if (!res.ok || data.status === 'failed') {
      return {
        status: 'failed',
        providerResponse: data.message || `Provider returned HTTP ${res.status}`,
      };
    }

    if (data.status === 'success' || data.status === 'successful') {
      return {
        status: 'successful',
        providerResponse: data.message || 'Confirmed by utility provider.',
        tokenOrPin: data.token || null,
      };
    }

    return {
      status: 'pending',
      providerResponse: data.message || 'Submitted to provider; awaiting final callback.',
      tokenOrPin: data.token || null,
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Provider request error';
    return {
      status: 'pending',
      providerResponse: `Gateway unreachable (${msg}); queued for settlement.`,
    };
  }
}
