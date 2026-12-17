import type {
  AlertStatus,
  DatabaseState,
  InventorySnapshot,
  POStatus,
  Product,
  ProductCalculation,
  PurchaseOrder,
  RegionType,
  SimulationDay,
  Supplier,
  SupplierProduct,
} from "./types";

export const DEFAULT_AS_OF_DATE = "2026-12-17";
export const DEFAULT_CONTAINER_MT = 21;

export const OPEN_PO_STATUSES: ReadonlySet<POStatus> = new Set([
  "Confirmed",
  "In Production",
  "Shipped",
  "Partial",
]);

const EUROPE_COUNTRIES = new Set(["스페인", "벨기에", "네덜란드"]);

export function getRegionFromCountry(country: string): RegionType {
  const c = country.trim();
  if (c === "베트남") return "베트남";
  if (EUROPE_COUNTRIES.has(c)) return "유럽";
  return "기타";
}

export function getDefaultLeadTimeDays(originCountry: string): number | null {
  const region = getRegionFromCountry(originCountry);
  if (region === "베트남") return 30;
  if (region === "유럽") return 90;
  return null;
}

export function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

export function roundTo(value: number, decimals = 3): number {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function getOpenPoRemainingMt(po: PurchaseOrder): number {
  if (!OPEN_PO_STATUSES.has(po.status)) return 0;
  return Math.max(0, roundTo(po.quantity_mt - po.received_qty_mt, 4));
}

export interface SimulationInput {
  asOfDate: string;
  startingStockMt: number;
  dailyAvgSalesMt: number;
  openPOs: Array<{ expected_arrival_date: string; remaining_mt: number }>;
  horizonDays: number;
}

export function simulateInventory(input: SimulationInput): SimulationDay[] {
  const { asOfDate, startingStockMt, dailyAvgSalesMt, openPOs, horizonDays } = input;
  const arrivalsByDate = new Map<string, number>();

  for (const po of openPOs) {
    if (po.remaining_mt <= 0) continue;
    const effectiveDate =
      po.expected_arrival_date <= asOfDate ? asOfDate : po.expected_arrival_date;
    arrivalsByDate.set(
      effectiveDate,
      (arrivalsByDate.get(effectiveDate) ?? 0) + po.remaining_mt
    );
  }

  const days: SimulationDay[] = [];
  let running = startingStockMt;

  for (let i = 0; i <= horizonDays; i++) {
    const date = addDays(asOfDate, i);
    const incomingMt = roundTo(arrivalsByDate.get(date) ?? 0, 4);
    const stockBeforeSalesMt = roundTo(running + incomingMt, 4);
    const stockAfterSalesMt = roundTo(stockBeforeSalesMt - dailyAvgSalesMt, 4);
    days.push({
      dayIndex: i,
      date,
      stockBeforeSalesMt,
      incomingMt,
      dailySalesMt: roundTo(dailyAvgSalesMt, 4),
      stockAfterSalesMt,
    });
    running = stockAfterSalesMt;
  }

  return days;
}

export function calculateProductMetrics(params: {
  product: Product;
  inventory: InventorySnapshot;
  openPOs: PurchaseOrder[];
  suppliers: Supplier[];
  supplierProducts: SupplierProduct[];
  asOfDate?: string;
}): ProductCalculation {
  const {
    product,
    inventory,
    openPOs,
    suppliers,
    supplierProducts,
    asOfDate = inventory.as_of_date || DEFAULT_AS_OF_DATE,
  } = params;

  const links = supplierProducts.filter((sp) => sp.product_id === product.id);
  const preferredLink =
    links.find((sp) => sp.preferred_supplier) ?? links[0] ?? null;
  const preferredSupplier = preferredLink
    ? suppliers.find((s) => s.id === preferredLink.supplier_id) ?? null
    : suppliers.find((s) => s.country === product.origin_country) ?? null;

  const leadTimeDays =
    product.lead_time_days_override ??
    preferredSupplier?.lead_time_days ??
    getDefaultLeadTimeDays(product.origin_country);

  const containerCapacityMt =
    preferredLink?.container_capacity_mt ??
    preferredSupplier?.container_capacity_mt ??
    product.container_capacity_mt ??
    DEFAULT_CONTAINER_MT;

  const moqMt = preferredLink?.moq_mt ?? product.moq_mt ?? null;

  const onHandMt =
    product.kg_per_unit > 0
      ? roundTo((inventory.on_hand_qty * product.kg_per_unit) / 1000, 4)
      : roundTo(inventory.on_hand_mt, 4);
  const reservedMt = roundTo(inventory.reserved_qty_mt, 4);

  const activePoList = openPOs
    .filter((po) => po.product_id === product.id && OPEN_PO_STATUSES.has(po.status))
    .map((po) => ({
      ...po,
      remaining_mt: getOpenPoRemainingMt(po),
    }))
    .filter((po) => po.remaining_mt > 0);

  const openInboundMt = roundTo(
    activePoList.reduce((acc, po) => acc + po.remaining_mt, 0),
    4
  );
  const projectedAvailableMt = roundTo(onHandMt + openInboundMt - reservedMt, 4);

  const futureArrivals = activePoList
    .filter((po) => po.expected_arrival_date >= asOfDate)
    .sort((a, b) => a.expected_arrival_date.localeCompare(b.expected_arrival_date));
  const nextArrivalDate = futureArrivals[0]?.expected_arrival_date ?? null;

  const dataWarnings: string[] = [];
  if (product.monthly_avg_sales_mt === null) {
    dataWarnings.push("월평균 판매량 없음");
  }
  if (leadTimeDays === null) {
    dataWarnings.push("리드타임 미설정(기타 원산지)");
  }
  if (!product.kg_per_unit || product.kg_per_unit <= 0) {
    dataWarnings.push("단위 환산 중량 미설정");
  }
  const hasSpecMismatch =
    product.sales_match_status === "품명 일치·규격 표기 차이(검토)";
  if (hasSpecMismatch) {
    dataWarnings.push("규격 표기 차이 확인 필요");
  }
  const hasUnverifiedUnit = !product.unit_conversion_verified;
  if (hasUnverifiedUnit) {
    dataWarnings.push("관리단위 환산 추정치");
  }

  const calculable =
    product.monthly_avg_sales_mt !== null &&
    leadTimeDays !== null &&
    product.kg_per_unit > 0;

  if (!calculable) {
    return {
      product,
      inventory,
      preferredSupplier,
      supplierLink: preferredLink,
      calculable: false,
      dataWarnings,
      hasSpecMismatch,
      hasUnverifiedUnit,
      leadTimeDays,
      containerCapacityMt,
      moqMt,
      onHandMt,
      reservedMt,
      openInboundMt,
      projectedAvailableMt,
      monthlyAvgSalesMt: product.monthly_avg_sales_mt,
      dailyAvgSalesMt: null,
      safetyStockMt: product.safety_stock_override_mt,
      reorderPointMt: null,
      targetStockMt: null,
      baseRecommendedMt: null,
      finalRecommendedMt: null,
      recommendedContainers: null,
      daysToReorderPoint: null,
      orderNeededDate: null,
      alertStatus: "데이터 확인",
      stockoutRisk: false,
      stockoutDate: null,
      stockoutBeforeNextPo: false,
      nextArrivalDate,
      simulation: [],
      asOfDate,
      salesBasisLabel: "최근 3개월 평균",
    };
  }

  const monthlyAvgSalesMt = roundTo(product.monthly_avg_sales_mt as number, 4);
  const dailyAvgSalesMt = roundTo(monthlyAvgSalesMt / 30, 6);
  const safetyStockMt = roundTo(
    product.safety_stock_override_mt ?? monthlyAvgSalesMt * 1,
    4
  );
  const reorderPointMt = roundTo(
    dailyAvgSalesMt * (leadTimeDays as number) + safetyStockMt,
    4
  );
  const targetStockMt = roundTo(
    dailyAvgSalesMt * (leadTimeDays as number) + safetyStockMt,
    4
  );
  const baseRecommendedMt = roundTo(
    Math.max(0, targetStockMt - projectedAvailableMt),
    4
  );
  const finalRecommendedMt =
    baseRecommendedMt > 0
      ? Math.ceil(baseRecommendedMt / containerCapacityMt) * containerCapacityMt
      : 0;
  const recommendedContainers =
    finalRecommendedMt > 0
      ? Math.round(finalRecommendedMt / containerCapacityMt)
      : 0;

  const horizonDays = Math.max(leadTimeDays as number, 90) + 30;
  const simulation = simulateInventory({
    asOfDate,
    startingStockMt: roundTo(onHandMt - reservedMt, 4),
    dailyAvgSalesMt,
    openPOs: activePoList.map((po) => ({
      expected_arrival_date: po.expected_arrival_date,
      remaining_mt: po.remaining_mt,
    })),
    horizonDays,
  });

  // Check stockout within the lead time window (or before next scheduled PO arrival)
  const leadWindowDays = leadTimeDays as number;
  const stockoutInWindow =
    dailyAvgSalesMt > 0
      ? simulation.find(
          (day) => day.dayIndex <= leadWindowDays && day.stockAfterSalesMt <= 0
        ) ?? null
      : null;

  const stockoutDate = stockoutInWindow?.date ?? null;
  const stockoutBeforeNextPo = Boolean(
    stockoutDate && nextArrivalDate && stockoutDate < nextArrivalDate
  );
  const stockoutRisk = Boolean(stockoutInWindow);

  // Determine days to reorder point & order needed date
  let daysToReorderPoint: number | null = null;
  let orderNeededDate: string | null = null;

  if (dailyAvgSalesMt > 0) {
    if (projectedAvailableMt <= reorderPointMt) {
      daysToReorderPoint = 0;
      orderNeededDate = asOfDate;
    } else if (futureArrivals.length === 0) {
      const exactDays = (projectedAvailableMt - reorderPointMt) / dailyAvgSalesMt;
      daysToReorderPoint = Math.max(0, roundTo(exactDays, 1));
      orderNeededDate = addDays(asOfDate, Math.floor(exactDays));
    } else {
      // With future arrivals, walk simulation and account for remaining future inbound from each day
      const hitDay = simulation.find((day) => {
        const remainingFutureInbound = futureArrivals
          .filter((po) => po.expected_arrival_date > day.date)
          .reduce((acc, po) => acc + po.remaining_mt, 0);
        return day.stockAfterSalesMt + remainingFutureInbound <= reorderPointMt;
      });
      if (hitDay) {
        daysToReorderPoint = hitDay.dayIndex;
        orderNeededDate = hitDay.date;
      } else {
        const exactDays = (projectedAvailableMt - reorderPointMt) / dailyAvgSalesMt;
        daysToReorderPoint = Math.max(0, roundTo(exactDays, 1));
        orderNeededDate = addDays(asOfDate, Math.floor(exactDays));
      }
    }
  }

  let alertStatus: AlertStatus = "정상";
  if (dailyAvgSalesMt > 0) {
    if (projectedAvailableMt <= reorderPointMt) {
      alertStatus = "긴급";
    } else if (daysToReorderPoint !== null && daysToReorderPoint <= 7) {
      alertStatus = "주의";
    }
  }

  return {
    product,
    inventory,
    preferredSupplier,
    supplierLink: preferredLink,
    calculable: true,
    dataWarnings,
    hasSpecMismatch,
    hasUnverifiedUnit,
    leadTimeDays,
    containerCapacityMt,
    moqMt,
    onHandMt,
    reservedMt,
    openInboundMt,
    projectedAvailableMt,
    monthlyAvgSalesMt,
    dailyAvgSalesMt,
    safetyStockMt,
    reorderPointMt,
    targetStockMt,
    baseRecommendedMt,
    finalRecommendedMt,
    recommendedContainers,
    daysToReorderPoint,
    orderNeededDate,
    alertStatus,
    stockoutRisk,
    stockoutDate,
    stockoutBeforeNextPo,
    nextArrivalDate,
    simulation,
    asOfDate,
    salesBasisLabel: "최근 3개월 평균",
  };
}

export function calculateAllProducts(state: DatabaseState): ProductCalculation[] {
  const invMap = new Map<string, InventorySnapshot>();
  for (const inv of state.inventory_snapshots) {
    invMap.set(inv.product_id, inv);
  }

  return state.products
    .filter((p) => p.active)
    .map((product) => {
      const inventory = invMap.get(product.id) ?? {
        product_id: product.id,
        as_of_date: state.meta.as_of_date,
        on_hand_qty: 0,
        on_hand_mt: 0,
        reserved_qty_mt: 0,
        was_blank_initialized: false,
      };
      return calculateProductMetrics({
        product,
        inventory,
        openPOs: state.purchase_orders,
        suppliers: state.suppliers,
        supplierProducts: state.supplier_products,
        asOfDate: state.meta.as_of_date,
      });
    });
}
