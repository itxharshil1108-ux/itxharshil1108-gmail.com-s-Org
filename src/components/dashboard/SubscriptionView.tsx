import React, { useEffect, useState } from 'react';
import {
  Building2,
  Check,
  CreditCard,
  Loader2,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import { apiFetch } from '../../lib/api';
import type { PlanDefinition, PlanId, QuotaStatus, UserInfo, UserSubscription } from '../../types';

interface SubscriptionViewProps {
  user: UserInfo;
  quota: QuotaStatus;
  onQuotaChange: (quota: QuotaStatus) => void;
}

interface SandboxCheckoutSession {
  orderId: string;
  sandboxToken: string;
  plan: PlanDefinition;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
    };
  }
}

function loadRazorpayCheckoutScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export const SubscriptionView: React.FC<SubscriptionViewProps> = ({
  user,
  quota,
  onQuotaChange,
}) => {
  const [plans, setPlans] = useState<PlanDefinition[]>([]);
  const [subscription, setSubscription] = useState<UserSubscription | null>(null);
  const [razorpayConfigured, setRazorpayConfigured] = useState(false);
  const [loading, setLoading] = useState(true);
  const [processingPlan, setProcessingPlan] = useState<PlanId | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Built-in Test Checkout Modal state (used when Razorpay API keys aren't set)
  const [testCheckout, setTestCheckout] = useState<SandboxCheckoutSession | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'UPI' | 'Card' | 'NetBanking'>('UPI');
  const [upiId, setUpiId] = useState('student@okaxis');
  const [selectedBank, setSelectedBank] = useState('State Bank of India');
  const [confirmingTestPayment, setConfirmingTestPayment] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await apiFetch<{
          plans: PlanDefinition[];
          subscription: UserSubscription;
          quota: QuotaStatus;
          razorpayConfigured: boolean;
        }>('/api/subscription');
        if (active) {
          setPlans(res.plans);
          setSubscription(res.subscription);
          setRazorpayConfigured(res.razorpayConfigured);
          onQuotaChange(res.quota);
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load subscription');
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [onQuotaChange]);

  const handleSelectPlan = async (planId: PlanId) => {
    setError(null);
    setSuccessMsg(null);
    setProcessingPlan(planId);

    try {
      if (planId === 'free') {
        const res = await apiFetch<{ subscription: UserSubscription; quota: QuotaStatus }>(
          '/api/payments/verify',
          {
            method: 'POST',
            body: JSON.stringify({ planId: 'free' }),
          },
        );
        setSubscription(res.subscription);
        onQuotaChange(res.quota);
        setSuccessMsg('Switched to the Free Plan.');
        return;
      }

      const orderRes = await apiFetch<{
        mode: 'razorpay' | 'sandbox_checkout';
        keyId?: string;
        orderId: string;
        sandboxToken?: string;
        amount: number;
        currency: string;
        plan: PlanDefinition;
      }>('/api/payments/create-order', {
        method: 'POST',
        body: JSON.stringify({ planId }),
      });

      if (orderRes.mode === 'sandbox_checkout') {
        setTestCheckout({
          orderId: orderRes.orderId,
          sandboxToken: orderRes.sandboxToken || '',
          plan: orderRes.plan,
        });
        return;
      }

      const loaded = await loadRazorpayCheckoutScript();
      if (!loaded || !window.Razorpay) {
        throw new Error('Could not load Razorpay Checkout. Check your network connection.');
      }

      await new Promise<void>((resolve, reject) => {
        const rzp = new window.Razorpay!({
          key: orderRes.keyId,
          amount: orderRes.amount,
          currency: orderRes.currency || 'INR',
          name: 'StudyMate AI',
          description: `${orderRes.plan.name} Monthly Subscription`,
          order_id: orderRes.orderId,
          prefill: {
            name: user.fullName,
            email: user.email,
          },
          theme: { color: '#2563EB' },
          handler: async (response: {
            razorpay_order_id: string;
            razorpay_payment_id: string;
            razorpay_signature: string;
          }) => {
            try {
              const verified = await apiFetch<{
                subscription: UserSubscription;
                quota: QuotaStatus;
              }>('/api/payments/verify', {
                method: 'POST',
                body: JSON.stringify({
                  planId,
                  razorpay_order_id: response.razorpay_order_id,
                  razorpay_payment_id: response.razorpay_payment_id,
                  razorpay_signature: response.razorpay_signature,
                }),
              });
              setSubscription(verified.subscription);
              onQuotaChange(verified.quota);
              setSuccessMsg(`Payment verified! Upgraded to ${orderRes.plan.name}.`);
              resolve();
            } catch (err) {
              reject(err);
            }
          },
          modal: {
            ondismiss: () => resolve(),
          },
        });
        rzp.open();
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Subscription update failed.');
    } finally {
      setProcessingPlan(null);
    }
  };

  const handleCompleteTestPayment = async (simulateSuccess: boolean) => {
    if (!testCheckout) return;
    setError(null);

    if (!simulateSuccess) {
      setTestCheckout(null);
      setError('Test payment was cancelled or declined. Your current plan was not changed.');
      return;
    }

    setConfirmingTestPayment(true);
    try {
      const verifyRes = await apiFetch<{ subscription: UserSubscription; quota: QuotaStatus }>(
        '/api/payments/verify',
        {
          method: 'POST',
          body: JSON.stringify({
            planId: testCheckout.plan.id,
            mode: 'sandbox',
            razorpay_order_id: testCheckout.orderId,
            sandboxToken: testCheckout.sandboxToken,
            paymentMethod,
          }),
        },
      );
      setSubscription(verifyRes.subscription);
      onQuotaChange(verifyRes.quota);
      setSuccessMsg(
        `Test payment verified via ${paymentMethod} (${verifyRes.subscription.razorpayPaymentId}). Your ${testCheckout.plan.name} quota (${testCheckout.plan.quotaLimit} requests/month) is now active.`,
      );
      setTestCheckout(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to verify test payment.');
    } finally {
      setConfirmingTestPayment(false);
    }
  };

  const pctUsed = Math.min(100, Math.round((quota.used / Math.max(1, quota.quotaLimit)) * 100));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Subscription &amp; AI Credits</h1>
        <p className="text-sm text-slate-600 mt-1">
          Server-verified plan quotas with built-in Test Checkout and Razorpay INR support.
        </p>
      </div>

      {/* Current Usage Card */}
      <div className="bg-gradient-to-br from-white via-indigo-50/40 to-violet-50/50 rounded-2xl border border-indigo-200/80 p-6 space-y-4 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-indigo-700">Active Plan</p>
            <h2 className="text-xl font-bold text-slate-900 mt-0.5">{quota.planName}</h2>
            <p className="text-xs text-slate-500 mt-1 font-mono">
              {subscription?.razorpayPaymentId
                ? `Payment Ref: ${subscription.razorpayPaymentId} · Order: ${subscription.razorpayOrderId}`
                : 'Default Free Tier'}
            </p>
          </div>
          <div className="text-left sm:text-right">
            <p className="text-2xl font-bold font-mono tabular-nums text-slate-900">
              {quota.remaining}{' '}
              <span className="text-sm font-normal text-slate-500">/ {quota.quotaLimit} left</span>
            </p>
            <p className="text-xs text-slate-500">
              {quota.quotaPeriod === 'daily'
                ? 'Daily AI request allowance'
                : 'Monthly AI request allowance'}
            </p>
          </div>
        </div>

        <div className="h-2.5 rounded-full bg-indigo-100/80 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 transition-all"
            style={{ width: `${pctUsed}%` }}
          />
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-600 pt-1">
          <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0" />
          <span>
            {razorpayConfigured
              ? 'Live Razorpay checkout & HMAC signature verification active.'
              : 'Built-in Test Checkout Mode active (no Razorpay keys needed—no real money is charged). Add RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET in Settings > Secrets anytime to switch to live payments.'}
          </span>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
          {error}
        </div>
      )}

      {successMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-900">
          {successMsg}
        </div>
      )}

      {loading ? (
        <div className="py-12 flex justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
        </div>
      ) : (
        <div className="grid lg:grid-cols-3 gap-6 items-stretch">
          {plans.map((plan) => {
            const isCurrent = quota.planId === plan.id;
            return (
              <div
                key={plan.id}
                className={`rounded-2xl bg-white border p-6 flex flex-col justify-between transition-shadow hover:shadow-md ${
                  isCurrent
                    ? 'border-indigo-500 ring-2 ring-indigo-500/20 shadow-md shadow-indigo-500/5'
                    : plan.id === 'basic'
                      ? 'border-blue-200'
                      : plan.id === 'pro'
                        ? 'border-violet-200'
                        : 'border-slate-200'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-bold text-slate-900">{plan.name}</h3>
                    {isCurrent && (
                      <span className="text-xs font-semibold text-indigo-700">Current Plan</span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-1">{plan.audience}</p>

                  <p className="text-3xl font-extrabold font-mono tabular-nums text-slate-900 mt-5">
                    ₹{plan.priceInr}
                    <span className="text-sm font-normal text-slate-500">/month</span>
                  </p>

                  <ul className="mt-5 pt-5 border-t border-slate-100 space-y-2.5">
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-start gap-2 text-sm text-slate-700">
                        <Check className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  disabled={isCurrent || processingPlan !== null}
                  onClick={() => handleSelectPlan(plan.id)}
                  className={`mt-7 w-full py-2.5 px-4 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60 disabled:cursor-default ${
                    isCurrent
                      ? 'bg-slate-100 text-slate-500'
                      : 'bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-700 hover:to-violet-700 text-white shadow-sm'
                  }`}
                >
                  {processingPlan === plan.id ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CreditCard className="w-4 h-4" />
                  )}
                  {isCurrent
                    ? 'Active Plan'
                    : plan.id === 'free'
                      ? 'Downgrade to Free'
                      : razorpayConfigured
                        ? `Pay ₹${plan.priceInr} via Razorpay`
                        : `Pay ₹${plan.priceInr} (Test Checkout)`}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Built-in Test Checkout Modal */}
      {testCheckout && (
        <div className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full overflow-hidden">
            {/* Checkout Header */}
            <div className="bg-gradient-to-r from-blue-600 to-violet-600 text-white p-5 flex items-start justify-between gap-4">
              <div>
                <p className="text-xs text-blue-100 font-medium">
                  StudyMate AI · Test Checkout (No real charge)
                </p>
                <h3 className="text-lg font-bold mt-0.5">{testCheckout.plan.name}</h3>
                <p className="text-2xl font-extrabold font-mono tabular-nums mt-1">
                  ₹{testCheckout.plan.priceInr}.00
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTestCheckout(null)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                aria-label="Close checkout"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="flex items-center justify-between text-xs text-slate-500 pb-3 border-b border-slate-100">
                <span className="truncate">{user.email}</span>
                <span className="font-mono shrink-0">{testCheckout.orderId}</span>
              </div>

              {/* Payment Method Selector */}
              <div>
                <p className="text-xs font-semibold text-slate-700 mb-2">
                  Select Test Payment Method
                </p>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('UPI')}
                    className={`py-2.5 px-3 rounded-xl border text-xs font-semibold flex flex-col items-center gap-1.5 cursor-pointer ${
                      paymentMethod === 'UPI'
                        ? 'border-blue-600 bg-blue-50 text-blue-800'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Smartphone className="w-4 h-4" />
                    UPI
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('Card')}
                    className={`py-2.5 px-3 rounded-xl border text-xs font-semibold flex flex-col items-center gap-1.5 cursor-pointer ${
                      paymentMethod === 'Card'
                        ? 'border-blue-600 bg-blue-50 text-blue-800'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <CreditCard className="w-4 h-4" />
                    Card
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('NetBanking')}
                    className={`py-2.5 px-3 rounded-xl border text-xs font-semibold flex flex-col items-center gap-1.5 cursor-pointer ${
                      paymentMethod === 'NetBanking'
                        ? 'border-blue-600 bg-blue-50 text-blue-800'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Building2 className="w-4 h-4" />
                    NetBanking
                  </button>
                </div>
              </div>

              {paymentMethod === 'UPI' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Test UPI ID
                  </label>
                  <input
                    type="text"
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono"
                  />
                </div>
              )}

              {paymentMethod === 'Card' && (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-1 font-mono">
                  <p>Test Card: 4111 •••• •••• 1111</p>
                  <p>Expiry: 12/28 · CVV: 123</p>
                </div>
              )}

              {paymentMethod === 'NetBanking' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Select Bank
                  </label>
                  <select
                    value={selectedBank}
                    onChange={(e) => setSelectedBank(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    <option>State Bank of India</option>
                    <option>HDFC Bank</option>
                    <option>ICICI Bank</option>
                    <option>Axis Bank</option>
                  </select>
                </div>
              )}

              <div className="pt-2 flex flex-col gap-2">
                <button
                  type="button"
                  disabled={confirmingTestPayment}
                  onClick={() => handleCompleteTestPayment(true)}
                  className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 hover:from-blue-700 hover:via-indigo-700 hover:to-violet-700 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shadow-sm"
                >
                  {confirmingTestPayment && <Loader2 className="w-4 h-4 animate-spin" />}
                  Complete Test Payment (₹{testCheckout.plan.priceInr})
                </button>
                <button
                  type="button"
                  disabled={confirmingTestPayment}
                  onClick={() => handleCompleteTestPayment(false)}
                  className="w-full py-2 px-4 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Simulate Failed / Cancelled Payment
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
