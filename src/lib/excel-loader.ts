import fs from "node:fs";
import path from "node:path";
import * as XLSX from "xlsx";
import {
  DEFAULT_AS_OF_DATE,
  DEFAULT_CONTAINER_MT,
  getDefaultLeadTimeDays,
  getRegionFromCountry,
  roundTo,
} from "./calculator.ts";
import type {
  DataIssueNote,
  DatabaseState,
  InventorySnapshot,
  MonthlySalesRecord,
  Product,
  SalesMatchStatus,
  StockAdjustment,
  Supplier,
  SupplierProduct,
} from "./types";

export const EXCEL_FILENAME = "냉동야채_자동발주_초기데이터_정리본.xlsx";

function parseNullableNumber(val: unknown): number | null {
  if (val === null || val === undefined || val === "") return null;
  const num = Number(val);
  return Number.isFinite(num) ? num : null;
}

function parseString(val: unknown): string {
  if (val === null || val === undefined) return "";
  return String(val).trim();
}

function normalizeMatchStatus(val: string): SalesMatchStatus {
  if (val === "품명 일치·규격 일치") return "품명 일치·규격 일치";
  if (val === "품명 일치·규격 표기 차이(검토)") {
    return "품명 일치·규격 표기 차이(검토)";
  }
  return "판매자료 없음";
}

export function loadInitialDatabaseFromExcel(
  excelPath = path.join(process.cwd(), EXCEL_FILENAME)
): DatabaseState {
  if (!fs.existsSync(excelPath)) {
    throw new Error(`초기 데이터 엑셀 파일을 찾을 수 없습니다: ${excelPath}`);
  }

  const fileBuffer = fs.readFileSync(excelPath);
  const workbook = XLSX.read(fileBuffer, { type: "buffer" });

  const productSheet = workbook.Sheets["품목_초기데이터"];
  const salesSheet = workbook.Sheets["월출고량_원본정리"];
  const issuesSheet = workbook.Sheets["데이터_확인사항"];

  if (!productSheet) {
    throw new Error("엑셀 파일에 '품목_초기데이터' 시트가 없습니다.");
  }

  const productRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
    productSheet,
    { defval: null }
  );

  const products: Product[] = [];
  const inventory_snapshots: InventorySnapshot[] = [];
  const stock_adjustments: StockAdjustment[] = [];
  const productByName = new Map<string, Product>();
  const suppliersByCountry = new Map<string, Supplier>();
  const supplier_products: SupplierProduct[] = [];

  let blankCount = 0;

  const ensureSupplierForCountry = (country: string): Supplier => {
    const existing = suppliersByCountry.get(country);
    if (existing) return existing;

    const region = getRegionFromCountry(country);
    const leadTimeDays = getDefaultLeadTimeDays(country);
    const supplier: Supplier = {
      id: `sup-${country}`,
      supplier_name: `${country} 표준 공급업체`,
      country,
      region,
      lead_time_days: leadTimeDays,
      container_capacity_mt: DEFAULT_CONTAINER_MT,
      notes:
        leadTimeDays === null
          ? "기타 원산지 - 리드타임 별도 설정 필요"
          : `${region} 권역 기본 리드타임 ${leadTimeDays}일 적용`,
    };
    suppliersByCountry.set(country, supplier);
    return supplier;
  };

  for (const row of productRows) {
    const productCode = parseString(row["품번"]);
    if (!productCode) continue;

    const name = parseString(row["품명"]);
    const specification = parseString(row["규격"]);
    const inventoryUnit = parseString(row["재고단위"]) || "EA";
    const managementUnit = parseString(row["관리단위"]) || inventoryUnit;
    const originCountry = parseString(row["원산지"]) || "미지정";
    const region = getRegionFromCountry(originCountry);
    const kgPerUnit = parseNullableNumber(row["관리단위당_중량_KG_추정"]) ?? 1;

    const isBlankInit = Number(row["기말재고_공란여부"] ?? 0) === 1;
    const onHandQty = parseNullableNumber(row["현재고_관리단위"]) ?? 0;
    const onHandMt = roundTo((onHandQty * kgPerUnit) / 1000, 4);

    if (isBlankInit) {
      blankCount += 1;
    }

    const matchStatus = normalizeMatchStatus(parseString(row["판매량_매칭상태"]));
    const rawSalesQty = parseNullableNumber(row["월출고량_입력값"]);
    const hasSales =
      matchStatus !== "판매자료 없음" && rawSalesQty !== null;

    const monthlyAvgSalesQty = hasSales ? rawSalesQty : null;
    const monthlyAvgSalesMt =
      hasSales && rawSalesQty !== null
        ? roundTo((rawSalesQty * kgPerUnit) / 1000, 4)
        : null;

    const containerCapacity =
      parseNullableNumber(row["컨테이너_적재량_MT"]) ?? DEFAULT_CONTAINER_MT;

    const productId = `prod-${productCode}`;
    const product: Product = {
      id: productId,
      product_code: productCode,
      name,
      specification,
      origin_country: originCountry,
      region,
      inventory_unit: inventoryUnit,
      management_unit: managementUnit,
      kg_per_unit: kgPerUnit,
      unit_conversion_verified: false,
      monthly_avg_sales_qty: monthlyAvgSalesQty,
      monthly_avg_sales_mt: monthlyAvgSalesMt,
      sales_match_status: matchStatus,
      sales_file_spec: parseString(row["판매파일_규격"]) || null,
      safety_stock_override_mt: null,
      lead_time_days_override: null,
      container_capacity_mt: containerCapacity,
      moq_mt: null,
      active: true,
    };

    products.push(product);
    productByName.set(name, product);

    inventory_snapshots.push({
      product_id: productId,
      as_of_date: DEFAULT_AS_OF_DATE,
      on_hand_qty: onHandQty,
      on_hand_mt: onHandMt,
      reserved_qty_mt: parseNullableNumber(row["출고예정량_MT"]) ?? 0,
      was_blank_initialized: isBlankInit,
    });

    if (isBlankInit) {
      stock_adjustments.push({
        id: `adj-init-${productCode}`,
        product_id: productId,
        adjustment_date: DEFAULT_AS_OF_DATE,
        quantity_qty: 0,
        quantity_mt: 0,
        reason: "초기 데이터 기말재고 공란 0 처리 이력",
        created_at: `${DEFAULT_AS_OF_DATE}T00:00:00.000Z`,
      });
    }

    const supplier = ensureSupplierForCountry(originCountry);
    supplier_products.push({
      id: `sp-${productCode}-${supplier.id}`,
      product_id: productId,
      supplier_id: supplier.id,
      moq_mt: null,
      container_capacity_mt: containerCapacity,
      preferred_supplier: true,
    });
  }

  // Ensure 미얀마 supplier exists as noted in PRD section 3.3
  ensureSupplierForCountry("미얀마");

  const monthly_sales: MonthlySalesRecord[] = [];
  if (salesSheet) {
    const salesRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
      salesSheet,
      { defval: null }
    );
    salesRows.forEach((row, idx) => {
      const productName = parseString(row["품명"]);
      if (!productName) return;
      const matchKey = parseString(row["매칭키"]) || productName;
      const matchedProduct =
        productByName.get(matchKey) ?? productByName.get(productName) ?? null;

      const qty = parseNullableNumber(row["월출고량_원본"]) ?? 0;
      const kgPerUnit =
        parseNullableNumber(row["판매단위당_중량_KG_추정"]) ??
        matchedProduct?.kg_per_unit ??
        null;
      const mt =
        parseNullableNumber(row["월출고량_MT_추정"]) ??
        (kgPerUnit !== null ? roundTo((qty * kgPerUnit) / 1000, 4) : null);

      monthly_sales.push({
        id: `sales-${idx + 1}`,
        product_id: matchedProduct?.id ?? null,
        product_name: productName,
        sales_spec: parseString(row["규격_판매파일"]),
        avg_period: "최근 3개월 평균",
        monthly_avg_sales_qty: qty,
        sales_unit: matchedProduct?.management_unit ?? "EA",
        kg_per_unit: kgPerUnit,
        monthly_avg_sales_mt: mt,
        match_status: parseString(row["재고파일_매칭여부"]) || "매칭 확인",
      });
    });
  }

  const data_issues: DataIssueNote[] = [];
  if (issuesSheet) {
    const issueRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
      issuesSheet,
      { defval: null }
    );
    issueRows.forEach((row, idx) => {
      const issueType = parseString(row["이슈 유형"]);
      const productName = parseString(row["품명"]);
      if (!issueType && !productName) return;
      data_issues.push({
        id: `issue-${idx + 1}`,
        issue_type: issueType,
        product_code: parseString(row["품번"]) || null,
        product_name: productName,
        spec_or_origin: parseString(row["규격/원산지"]),
        note: parseString(row["비고"]),
      });
    });
  }

  return {
    meta: {
      as_of_date: DEFAULT_AS_OF_DATE,
      source_excel: EXCEL_FILENAME,
      initialized_at: new Date().toISOString(),
      blank_inventory_count: blankCount,
    },
    products,
    suppliers: Array.from(suppliersByCountry.values()),
    supplier_products,
    inventory_snapshots,
    monthly_sales,
    purchase_orders: [],
    purchase_order_receipts: [],
    stock_adjustments,
    data_issues,
  };
}
