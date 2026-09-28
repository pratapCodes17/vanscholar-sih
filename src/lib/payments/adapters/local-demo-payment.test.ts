import { describe, expect, it } from "vitest";
import { localDemoPaymentProvider } from "./local-demo-payment";

describe("local demo payment provider", () => {
  it("creates clearly demo-only payment references", () => {
    const payment = localDemoPaymentProvider.initiate({ applicationNumber: "VS-DEMO-001", installment: 2 });
    expect(localDemoPaymentProvider.isLiveGovernmentIntegration).toBe(false);
    expect(payment.status).toBe("INITIATED");
    expect(payment.providerRef).toMatch(/^DEMO-PAY-VS-DEMO-001-2-/);
  });
});
