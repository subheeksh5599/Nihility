import { describe, expect, it } from "vitest"

import { money, pctSigned } from "@/components/dash/price"

describe("price formatting", () => {
  it("signs returns, with flat as 0.0% and a true minus sign", () => {
    expect(pctSigned(3.71)).toBe("+3.7%")
    expect(pctSigned(-67.48)).toBe("−67.5%")
    expect(pctSigned(0.04)).toBe("0.0%")
    expect(pctSigned(-0.01)).toBe("0.0%")
    expect(pctSigned(null)).toBe("–")
  })
  it("shows dollars for USD and stablecoin quotes, the code otherwise, and scales decimals", () => {
    expect(money(91234.5, "USDT")).toBe("$91,235")
    expect(money(128.2887, "USD")).toBe("$128.29")
    expect(money(0.123456, "USD")).toBe("$0.1235")
    expect(money(3.5, "EUR")).toBe("3.50 EUR")
    expect(money(null, "USD")).toBe("–")
  })
})
