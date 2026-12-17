export type RegionType = "유럽" | "베트남" | "기타";

export type SalesMatchStatus =
  | "품명 일치·규격 일치"
  | "품명 일치·규격 표기 차이(검토)"
  | "판매자료 없음"
  | "수동 입력";

export type POStatus =
  | "Draft"
  | "Confirmed"
  | "In Production"
  | "Shipped"
  | "Partial"
  | "Received"
  | "Cancelled";

export type AlertStatus = "긴급" | "주의" | "정상" | "데이터 확인";

export interface Product {
  id: string;
  product_code: string;
  name: string;
  specification: string;
  origin_country: string;
  region: RegionType;
  inventory_unit: string;
  management_unit: string;
  kg_per_unit: number;
  unit_conversion_verified: boolean;
  monthly_avg_sales_qty: number | null;
  monthly_avg_sales_mt: number | null;
  sales_match_status: SalesMatchStatus;
  sales_file_spec: string | null;
  safety_stock_override_mt: number | null;
  lead_time_days_override: number | null;
  container_capacity_mt: number;
  moq_mt: number | null;
  active: boolean;
}

export interface Supplier {
  id: string;
  supplier_name: string;
  country: string;
  region: RegionType;
  lead_time_days: number | null;
  container_capacity_mt: number;
  notes?: string;
}

export interface SupplierProduct {
  id: string;
  product_id: string;
  supplier_id: string;
  moq_mt: number | null;
  container_capacity_mt: number;
  preferred_supplier: boolean;
}

export interface InventorySnapshot {
  product_id: string;
  as_of_date: string;
  on_hand_qty: number;
  on_hand_mt: number;
  reserved_qty_mt: number;
  was_blank_initialized: boolean;
}

export interface MonthlySalesRecord {
  id: string;
  product_id: string | null;
  product_name: string;
  sales_spec: string;
  avg_period: string;
  monthly_avg_sales_qty: number;
  sales_unit: string;
  kg_per_unit: number | null;
  monthly_avg_sales_mt: number | null;
  match_status: string;
}

export interface PurchaseOrder {
  id: string;
  po_number: string;
  product_id: string;
  supplier_id: string;
  order_date: string;
  quantity_mt: number;
  received_qty_mt: number;
  expected_arrival_date: string;
  status: POStatus;
  notes?: string;
  created_at: string;
}

export interface PurchaseOrderReceipt {
  id: string;
  purchase_order_id: string;
  receipt_date: string;
  received_qty_mt: number;
  notes?: string;
  created_at: string;
}

export interface StockAdjustment {
  id: string;
  product_id: string;
  adjustment_date: string;
  quantity_qty: number;
  quantity_mt: number;
  reason: string;
  created_at: string;
}

export interface DataIssueNote {
  id: string;
  issue_type: string;
  product_code: string | null;
  product_name: string;
  spec_or_origin: string;
  note: string;
}

export interface DatabaseState {
  meta: {
    as_of_date: string;
    source_excel: string;
    initialized_at: string;
    blank_inventory_count: number;
  };
  products: Product[];
  suppliers: Supplier[];
  supplier_products: SupplierProduct[];
  inventory_snapshots: InventorySnapshot[];
  monthly_sales: MonthlySalesRecord[];
  purchase_orders: PurchaseOrder[];
  purchase_order_receipts: PurchaseOrderReceipt[];
  stock_adjustments: StockAdjustment[];
  data_issues: DataIssueNote[];
}

export interface SimulationDay {
  dayIndex: number;
  date: string;
  stockBeforeSalesMt: number;
  incomingMt: number;
  dailySalesMt: number;
  stockAfterSalesMt: number;
}

export interface ProductCalculation {
  product: Product;
  inventory: InventorySnapshot;
  preferredSupplier: Supplier | null;
  supplierLink: SupplierProduct | null;
  calculable: boolean;
  dataWarnings: string[];
  hasSpecMismatch: boolean;
  hasUnverifiedUnit: boolean;
  leadTimeDays: number | null;
  containerCapacityMt: number;
  moqMt: number | null;
  onHandMt: number;
  reservedMt: number;
  openInboundMt: number;
  projectedAvailableMt: number;
  monthlyAvgSalesMt: number | null;
  dailyAvgSalesMt: number | null;
  safetyStockMt: number | null;
  reorderPointMt: number | null;
  targetStockMt: number | null;
  baseRecommendedMt: number | null;
  finalRecommendedMt: number | null;
  recommendedContainers: number | null;
  daysToReorderPoint: number | null;
  orderNeededDate: string | null;
  alertStatus: AlertStatus;
  stockoutRisk: boolean;
  stockoutDate: string | null;
  stockoutBeforeNextPo: boolean;
  nextArrivalDate: string | null;
  simulation: SimulationDay[];
  asOfDate: string;
  salesBasisLabel: string;
}
