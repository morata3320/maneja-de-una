import { describe, expect, it } from "vitest";
import {
  isValidSimulatedPayment,
  normalizeSimulatedCardNumber,
} from "./Checkout";

describe("simulated payment card input", () => {
  it("limits pasted or typed card data to exactly sixteen digits", () => {
    const normalized = normalizeSimulatedCardNumber(
      "4111-1111-1111-1111-9999",
    );
    expect(normalized).toBe("4111 1111 1111 1111");
    expect(normalized.replace(/\s/g, "")).toHaveLength(16);
  });

  it("requires a complete sixteen-digit academic payment form", () => {
    expect(
      isValidSimulatedPayment({
        cardholderName: "Cliente Prueba",
        cardNumber: "4111 1111 1111 1111",
        expiryMonth: "12",
        expiryYear: String(new Date().getFullYear() + 1),
        cvv: "123",
      }),
    ).toBe(true);
    expect(
      isValidSimulatedPayment({
        cardholderName: "Cliente Prueba",
        cardNumber: "4111 1111 1111 111",
        expiryMonth: "12",
        expiryYear: String(new Date().getFullYear() + 1),
        cvv: "1234",
      }),
    ).toBe(false);
  });
});
