import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  calculateProductMetrics,
  getDefaultLeadTimeDays,
  getRegionFromCountry,
} from "../src/lib/calculator.ts";
import type { InventorySnapshot, Product, PurchaseOrder, Supplier, SupplierProduct } from "../src/lib/types.ts";

const makeBaseProduct = (overrides: Partial<Product> = {}): Product => ({
  id: "prod-test",
  product_code: "TEST001",
  name: "테스트 냉동야채(베트남,1KG)",
  specification: "1KG*10EA",
  origin_country: "베트남",
  region: "베트남",
  inventory_unit: "EA",
  management_unit: "EA",
  kg_per_unit: 1,
  unit_conversion_verified: true,
  monthly_avg_sales_qty: 15000,
  monthly_avg_sales_mt: 15,
  sales_match_status: "품명 일치·규격 일치",
  sales_file_spec: "1KG*10EA",
  safety_stock_override_mt: null,
  lead_time_days_override: null,
  container_capacity_mt: 21,
  moq_mt: null,
  active: true,
  ...overrides,
});

const makeInventory = (overrides: Partial<InventorySnapshot> = {}): InventorySnapshot => ({
  product_id: "prod-test",
  as_of_date: "2026-12-17",
  on_hand_qty: 20000,
  on_hand_mt: 20,
  reserved_qty_mt: 0,
  was_blank_initialized: false,
  ...overrides,
});

const suppliers: Supplier[] = [
  {
    id: "sup-베트남",
    supplier_name: "베트남 표준 공급업체",
    country: "베트남",
    region: "베트남",
    lead_time_days: 30,
    container_capacity_mt: 21,
  },
  {
    id: "sup-벨기에",
    supplier_name: "벨기에 표준 공급업체",
    country: "벨기에",
    region: "유럽",
    lead_time_days: 90,
    container_capacity_mt: 21,
  },
];

const supplierProducts: SupplierProduct[] = [
  {
    id: "sp-1",
    product_id: "prod-test",
    supplier_id: "sup-베트남",
    moq_mt: null,
    container_capacity_mt: 21,
    preferred_supplier: true,
  },
];

describe("PRD v3 Calculation Engine", () => {
  it("matches PRD section 4.7 example exactly", () => {
    const product = makeBaseProduct();
    const inventory = makeInventory();
    const calc = calculateProductMetrics({
      product,
      inventory,
      openPOs: [],
      suppliers,
      supplierProducts,
    });

    assert.equal(calc.calculable, true);
    assert.equal(calc.leadTimeDays, 30);
    assert.equal(calc.dailyAvgSalesMt, 0.5);
    assert.equal(calc.safetyStockMt, 15);
    assert.equal(calc.onHandMt, 20);
    assert.equal(calc.openInboundMt, 0);
    assert.equal(calc.projectedAvailableMt, 20);
    assert.equal(calc.reorderPointMt, 30);
    assert.equal(calc.targetStockMt, 30);
    assert.equal(calc.baseRecommendedMt, 10);
    assert.equal(calc.finalRecommendedMt, 21);
    assert.equal(calc.recommendedContainers, 1);
    assert.equal(calc.alertStatus, "긴급");
  });

  it("maps region and lead time properly for Europe, Vietnam, and Other", () => {
    assert.equal(getRegionFromCountry("스페인"), "유럽");
    assert.equal(getRegionFromCountry("벨기에"), "유럽");
    assert.equal(getRegionFromCountry("네덜란드"), "유럽");
    assert.equal(getDefaultLeadTimeDays("벨기에"), 90);
    assert.equal(getDefaultLeadTimeDays("베트남"), 30);
    assert.equal(getDefaultLeadTimeDays("중국"), null);
    assert.equal(getDefaultLeadTimeDays("칠레"), null);
    assert.equal(getDefaultLeadTimeDays("미얀마"), null);
  });

  it("excludes Draft and Cancelled POs and respects partial receipt remaining qty", () => {
    const product = makeBaseProduct();
    const inventory = makeInventory({ on_hand_qty: 10000, on_hand_mt: 10 });
    const pos: PurchaseOrder[] = [
      {
        id: "po-1",
        po_number: "PO-1",
        product_id: "prod-test",
        supplier_id: "sup-베트남",
        order_date: "2026-12-10",
        quantity_mt: 21,
        received_qty_mt: 0,
        expected_arrival_date: "2027-01-10",
        status: "Draft",
        created_at: "2026-12-10T00:00:00Z",
      },
      {
        id: "po-2",
        po_number: "PO-2",
        product_id: "prod-test",
        supplier_id: "sup-베트남",
        order_date: "2026-12-10",
        quantity_mt: 21,
        received_qty_mt: 0,
        expected_arrival_date: "2027-01-10",
        status: "Cancelled",
        created_at: "2026-12-10T00:00:00Z",
      },
      {
        id: "po-3",
        po_number: "PO-3",
        product_id: "prod-test",
        supplier_id: "sup-베트남",
        order_date: "2026-12-01",
        quantity_mt: 21,
        received_qty_mt: 6,
        expected_arrival_date: "2026-12-25",
        status: "Partial",
        created_at: "2026-12-01T00:00:00Z",
      },
    ];

    const calc = calculateProductMetrics({
      product,
      inventory,
      openPOs: pos,
      suppliers,
      supplierProducts,
    });

    assert.equal(calc.openInboundMt, 15);
    assert.equal(calc.projectedAvailableMt, 25);
    assert.equal(calc.baseRecommendedMt, 5);
    assert.equal(calc.finalRecommendedMt, 21);
  });

  it("detects stockout before next PO arrival", () => {
    const product = makeBaseProduct(); // daily sales 0.5 MT
    const inventory = makeInventory({ on_hand_qty: 2000, on_hand_mt: 2 }); // 4 days stock
    const pos: PurchaseOrder[] = [
      {
        id: "po-late",
        po_number: "PO-LATE",
        product_id: "prod-test",
        supplier_id: "sup-베트남",
        order_date: "2026-12-15",
        quantity_mt: 42,
        received_qty_mt: 0,
        expected_arrival_date: "2027-01-10",
        status: "Confirmed",
        created_at: "2026-12-15T00:00:00Z",
      },
    ];

    const calc = calculateProductMetrics({
      product,
      inventory,
      openPOs: pos,
      suppliers,
      supplierProducts,
    });

    assert.equal(calc.stockoutRisk, true);
    assert.equal(calc.stockoutBeforeNextPo, true);
    assert.equal(calc.stockoutDate, "2026-12-20");
    assert.equal(calc.baseRecommendedMt, 0);
    assert.equal(calc.finalRecommendedMt, 0);
  });

  it("marks missing data or unconfigured region as 데이터 확인 without fabricating values", () => {
    const product = makeBaseProduct({
      origin_country: "중국",
      region: "기타",
      monthly_avg_sales_qty: null,
      monthly_avg_sales_mt: null,
      sales_match_status: "판매자료 없음",
    });
    const inventory = makeInventory();

    const calc = calculateProductMetrics({
      product,
      inventory,
      openPOs: [],
      suppliers,
      supplierProducts: [],
    });

    assert.equal(calc.calculable, false);
    assert.equal(calc.alertStatus, "데이터 확인");
    assert.equal(calc.finalRecommendedMt, null);
  });
});
