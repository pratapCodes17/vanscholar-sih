/** Local-only adapter. It never contacts DBT, PFMS, a bank, or a government system. */
export const localDemoPaymentProvider = {
  id: "local-demo-payment",
  label: "Local/demo payment provider — no live DBT integration",
  isLiveGovernmentIntegration: false,
  initiate(input: { applicationNumber: string; installment: number }) {
    return { providerRef: `DEMO-PAY-${input.applicationNumber}-${input.installment}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`, status: "INITIATED" as const };
  },
};
