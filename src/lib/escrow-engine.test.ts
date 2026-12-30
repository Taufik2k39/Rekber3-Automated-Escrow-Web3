import test from "node:test";
import assert from "node:assert/strict";
import {
  HOUR_MS,
  DEMO_WALLETS,
  calculateProtocolFeeBps,
  calculatePayoutBreakdown,
  createEscrowOrder,
  fundEscrowOrder,
  claimShippingTimeoutRefund,
  confirmShipmentOrder,
  confirmReceiptOrder,
  claimAutoReleaseOrder,
  raiseDisputeOrder,
  approveDisputeRefundOrder,
  claimDisputeTimeoutRefundOrder,
  resolveDisputeByArbiterOrder,
} from "./escrow-engine";

const SELLER = DEMO_WALLETS[0].address;
const BUYER = DEMO_WALLETS[1].address;
const NOW = 1_767_000_000_000;

function makeBaseOrder() {
  const res = createEscrowOrder(
    {
      title: "NFT Genesis Test",
      description: "Test escrow item",
      category: "NFT_DIGITAL",
      sellerAddress: SELLER,
      buyerAddress: BUYER,
      token: "POL",
      amount: 1000,
      shippingDeadlineHours: 24,
      inspectionDeadlineHours: 48,
      disputeResponseDeadlineHours: 24,
      rkb3Staked: 10000,
    },
    NOW,
    99
  );
  assert.equal(res.ok, true);
  return res.order!;
}

test("fee rebate scales correctly with staked RKB3", () => {
  assert.equal(calculateProtocolFeeBps(0), 100);
  assert.equal(calculateProtocolFeeBps(3000), 80);
  assert.equal(calculateProtocolFeeBps(10000), 60);
  assert.equal(calculateProtocolFeeBps(30000), 40);
  assert.deepEqual(calculatePayoutBreakdown(1000, 60), {
    feeAmount: 6,
    netSellerAmount: 994,
  });
});

test("happy path UI-03 -> UI-04 -> UI-06 -> UI-07 transitions deterministically", () => {
  const created = makeBaseOrder();
  assert.equal(created.state, "CREATED");

  // Seller cannot fund
  const badFund = fundEscrowOrder(created, SELLER, NOW + HOUR_MS);
  assert.equal(badFund.ok, false);

  const funded = fundEscrowOrder(created, BUYER, NOW + HOUR_MS);
  assert.equal(funded.ok, true);
  assert.equal(funded.order!.state, "FUNDED");

  // Buyer cannot confirm shipment
  const badShip = confirmShipmentOrder(funded.order!, BUYER, "TRK-1", NOW + 2 * HOUR_MS);
  assert.equal(badShip.ok, false);

  const shipped = confirmShipmentOrder(funded.order!, SELLER, "TRK-001", NOW + 2 * HOUR_MS);
  assert.equal(shipped.ok, true);
  assert.equal(shipped.order!.state, "SHIPPED");
  assert.ok(shipped.order!.shipmentEvidenceHash?.startsWith("QmRkb3"));

  const completed = confirmReceiptOrder(shipped.order!, BUYER, NOW + 5 * HOUR_MS);
  assert.equal(completed.ok, true);
  assert.equal(completed.order!.state, "COMPLETED");
});

test("UI-05 shipping timeout refund enforces Rule 1 deadline", () => {
  const created = makeBaseOrder();
  const funded = fundEscrowOrder(created, BUYER, NOW).order!;

  const tooEarly = claimShippingTimeoutRefund(funded, BUYER, NOW + 23 * HOUR_MS);
  assert.equal(tooEarly.ok, false);

  const refunded = claimShippingTimeoutRefund(funded, BUYER, NOW + 25 * HOUR_MS);
  assert.equal(refunded.ok, true);
  assert.equal(refunded.order!.state, "REFUNDED");
});

test("UI-08 auto-release enforces Rule 3 inspection deadline", () => {
  const created = makeBaseOrder();
  const funded = fundEscrowOrder(created, BUYER, NOW).order!;
  const shipped = confirmShipmentOrder(funded, SELLER, "TRK-88", NOW + HOUR_MS).order!;

  const tooEarly = claimAutoReleaseOrder(shipped, SELLER, NOW + 10 * HOUR_MS);
  assert.equal(tooEarly.ok, false);

  const released = claimAutoReleaseOrder(shipped, SELLER, NOW + 50 * HOUR_MS);
  assert.equal(released.ok, true);
  assert.equal(released.order!.state, "COMPLETED");
});

test("UI-09 -> UI-10 seller approves refund during dispute", () => {
  const created = makeBaseOrder();
  const funded = fundEscrowOrder(created, BUYER, NOW).order!;
  const shipped = confirmShipmentOrder(funded, SELLER, "TRK-99", NOW + HOUR_MS).order!;

  const disputed = raiseDisputeOrder(shipped, BUYER, "File rusak", "proof-zip", NOW + 10 * HOUR_MS);
  assert.equal(disputed.ok, true);
  assert.equal(disputed.order!.state, "DISPUTED");
  assert.equal(disputed.order!.disputeBondAmount, 50);

  // Buyer cannot approve seller refund
  assert.equal(approveDisputeRefundOrder(disputed.order!, BUYER, NOW + 12 * HOUR_MS).ok, false);

  const resolved = approveDisputeRefundOrder(disputed.order!, SELLER, NOW + 12 * HOUR_MS);
  assert.equal(resolved.ok, true);
  assert.equal(resolved.order!.state, "RESOLVED_REFUNDED");
});

test("UI-09 -> UI-11 buyer claims dispute timeout refund when seller is passive", () => {
  const created = makeBaseOrder();
  const funded = fundEscrowOrder(created, BUYER, NOW).order!;
  const shipped = confirmShipmentOrder(funded, SELLER, "TRK-11", NOW + HOUR_MS).order!;
  const disputed = raiseDisputeOrder(shipped, BUYER, "Item tidak sesuai", "img-hash", NOW + 10 * HOUR_MS).order!;

  const tooEarly = claimDisputeTimeoutRefundOrder(disputed, BUYER, NOW + 20 * HOUR_MS);
  assert.equal(tooEarly.ok, false);

  const resolved = claimDisputeTimeoutRefundOrder(disputed, BUYER, NOW + 35 * HOUR_MS);
  assert.equal(resolved.ok, true);
  assert.equal(resolved.order!.state, "RESOLVED_REFUNDED");
});

test("Arbiter quorum resolve enforces onlyAuthorizedResolver and BPS == 10000", () => {
  const arbiter = DEMO_WALLETS[2].address;
  const created = makeBaseOrder();
  const funded = fundEscrowOrder(created, BUYER, NOW).order!;
  const shipped = confirmShipmentOrder(funded, SELLER, "TRK-77", NOW + HOUR_MS).order!;
  const disputed = raiseDisputeOrder(shipped, BUYER, "Cacat mutu", "cid-proof", NOW + 8 * HOUR_MS).order!;

  assert.equal(
    resolveDisputeByArbiterOrder(disputed, BUYER, 5000, 5000, "Hack", true, NOW + 10 * HOUR_MS).ok,
    false
  );
  assert.equal(
    resolveDisputeByArbiterOrder(disputed, arbiter, 6000, 3000, "Invalid bps", true, NOW + 10 * HOUR_MS).ok,
    false
  );
  const resolved = resolveDisputeByArbiterOrder(
    disputed,
    arbiter,
    7000,
    3000,
    "Mayoritas bukti mendukung pembeli",
    true,
    NOW + 10 * HOUR_MS
  );
  assert.equal(resolved.ok, true);
  assert.equal(resolved.order!.state, "RESOLVED_REFUNDED");
});
