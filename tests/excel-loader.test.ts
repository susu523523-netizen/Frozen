import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { calculateAllProducts } from "../src/lib/calculator.ts";
import { loadInitialDatabaseFromExcel } from "../src/lib/excel-loader.ts";

describe("Excel Initial Data Loader + PRD v3 Integration", () => {
  it("loads all 72 products, 69 sales records, and 9 blank-to-zero histories", () => {
    const db = loadInitialDatabaseFromExcel();
    assert.equal(db.products.length, 72);
    assert.equal(db.monthly_sales.length, 69);
    assert.equal(db.meta.blank_inventory_count, 9);
    assert.equal(db.stock_adjustments.length, 9);

    const calcs = calculateAllProducts(db);
    assert.equal(calcs.length, 72);

    const vietnamCount = calcs.filter((c) => c.product.region === "베트남").length;
    const europeCount = calcs.filter((c) => c.product.region === "유럽").length;
    const otherCount = calcs.filter((c) => c.product.region === "기타").length;
    assert.equal(vietnamCount, 34);
    assert.equal(europeCount, 29);
    assert.equal(otherCount, 9);

    // Verify Belgium Green Beans (588660671) under PRD v3 rules
    const greenBeans = calcs.find((c) => c.product.product_code === "588660671");
    assert.ok(greenBeans);
    assert.equal(greenBeans.onHandMt, 20.35);
    assert.equal(greenBeans.monthlyAvgSalesMt, 11);
    assert.equal(greenBeans.safetyStockMt, 11);
    assert.equal(greenBeans.leadTimeDays, 90);
    assert.equal(greenBeans.reorderPointMt, 44);
    assert.equal(greenBeans.targetStockMt, 44);
    assert.equal(greenBeans.baseRecommendedMt, 23.65);
    assert.equal(greenBeans.finalRecommendedMt, 42);
    assert.equal(greenBeans.recommendedContainers, 2);
    assert.equal(greenBeans.alertStatus, "긴급");

    // Verify 기타 origin (중국) is excluded from auto calculation
    const chinaItem = calcs.find((c) => c.product.origin_country === "중국");
    assert.ok(chinaItem);
    assert.equal(chinaItem.calculable, false);
    assert.equal(chinaItem.alertStatus, "데이터 확인");
    assert.equal(chinaItem.finalRecommendedMt, null);
  });
});
