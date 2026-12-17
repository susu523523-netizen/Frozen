"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Boxes,
  Calculator,
  ClipboardList,
  Factory,
  FileSpreadsheet,
  LayoutDashboard,
  RefreshCw,
  ShoppingBag,
  Snowflake,
} from "lucide-react";
import { ConfirmOrderModal } from "@/components/ConfirmOrderModal";
import { DashboardTab } from "@/components/DashboardTab";
import {
  InventoryTab,
  ProductsTab,
  SalesAndExcelTab,
  SuppliersTab,
} from "@/components/MasterDataTabs";
import { PurchaseOrdersTab } from "@/components/PurchaseOrdersTab";
import { RecommendationsTab } from "@/components/RecommendationsTab";
import { SimulationModal } from "@/components/SimulationModal";
import type {
  DataIssueNote,
  MonthlySalesRecord,
  ProductCalculation,
  PurchaseOrder,
  PurchaseOrderReceipt,
  RegionType,
  StockAdjustment,
  Supplier,
  SupplierProduct,
} from "@/lib/types";

type TabId =
  | "dashboard"
  | "recommendations"
  | "purchase-orders"
  | "products"
  | "suppliers"
  | "inventory"
  | "sales";

interface ApiStatePayload {
  meta: {
    as_of_date: string;
    source_excel: string;
    initialized_at: string;
    blank_inventory_count: number;
  };
  summary: {
    totalProducts: number;
    urgentCount: number;
    warningCount: number;
    normalCount: number;
    dataCheckCount: number;
    stockoutRiskCount: number;
    totalOpenInboundMt: number;
    totalRecommendedMt: number;
  };
  calculations: ProductCalculation[];
  suppliers: Supplier[];
  supplier_products: SupplierProduct[];
  monthly_sales: MonthlySalesRecord[];
  purchase_orders: PurchaseOrder[];
  purchase_order_receipts: PurchaseOrderReceipt[];
  stock_adjustments: StockAdjustment[];
  data_issues: DataIssueNote[];
}

const NAV_ITEMS: Array<{ id: TabId; label: string; icon: React.ReactNode }> = [
  {
    id: "dashboard",
    label: "대시보드",
    icon: <LayoutDashboard className="h-4 w-4" />,
  },
  {
    id: "recommendations",
    label: "발주 추천",
    icon: <Calculator className="h-4 w-4" />,
  },
  {
    id: "purchase-orders",
    label: "발주 관리",
    icon: <ShoppingBag className="h-4 w-4" />,
  },
  {
    id: "products",
    label: "품목 관리",
    icon: <ClipboardList className="h-4 w-4" />,
  },
  {
    id: "suppliers",
    label: "공급업체",
    icon: <Factory className="h-4 w-4" />,
  },
  {
    id: "inventory",
    label: "재고 관리",
    icon: <Boxes className="h-4 w-4" />,
  },
  {
    id: "sales",
    label: "판매량 & 엑셀",
    icon: <FileSpreadsheet className="h-4 w-4" />,
  },
];

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<TabId>("dashboard");
  const [state, setState] = useState<ApiStatePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [regionFilter, setRegionFilter] = useState<"ALL" | RegionType>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  const [simCalc, setSimCalc] = useState<ProductCalculation | null>(null);
  const [orderCalc, setOrderCalc] = useState<ProductCalculation | null>(null);

  const fetchState = useCallback(async () => {
    try {
      const res = await fetch("/api/state", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "데이터 로드 실패");
      setState(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "오류가 발생했습니다.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchState();
  }, [fetchState]);

  const handleJumpStatus = (status: string) => {
    setStatusFilter(status);
    setActiveTab("recommendations");
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
              <Snowflake className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold text-slate-900">
                  냉동야채 수입 자동 발주 시스템
                </h1>
                <span className="rounded bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700">
                  PRD v3.0
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Frozen Vegetable Auto Order Planner · 기준 엑셀:{" "}
                {state?.meta.source_excel ?? "로딩 중"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={fetchState}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              새로고침
            </button>
          </div>
        </div>

        <nav className="mx-auto flex max-w-[1440px] gap-1 overflow-x-auto px-4 sm:px-6">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3.5 py-2.5 text-xs font-semibold transition ${
                  active
                    ? "border-blue-600 text-blue-600"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                {item.icon}
                {item.label}
                {item.id === "purchase-orders" &&
                  state &&
                  state.purchase_orders.length > 0 && (
                    <span className="rounded-full bg-blue-100 px-1.5 py-0.5 text-[10px] text-blue-700">
                      {state.purchase_orders.length}
                    </span>
                  )}
              </button>
            );
          })}
        </nav>
      </header>

      <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6">
        {loading && (
          <div className="flex h-64 items-center justify-center text-sm text-slate-500">
            초기 엑셀 데이터를 불러와 발주 시뮬레이션을 계산하는 중입니다...
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
            {error}
          </div>
        )}

        {!loading && state && (
          <>
            {activeTab === "dashboard" && (
              <DashboardTab
                asOfDate={state.meta.as_of_date}
                blankCount={state.meta.blank_inventory_count}
                summary={state.summary}
                calculations={state.calculations}
                regionFilter={regionFilter}
                onRegionFilterChange={setRegionFilter}
                onSelectStatusFilter={handleJumpStatus}
                onOpenSimulation={setSimCalc}
                onOpenOrderModal={setOrderCalc}
              />
            )}

            {activeTab === "recommendations" && (
              <RecommendationsTab
                calculations={state.calculations}
                regionFilter={regionFilter}
                onRegionFilterChange={setRegionFilter}
                statusFilter={statusFilter}
                onStatusFilterChange={setStatusFilter}
                onOpenSimulation={setSimCalc}
                onOpenOrderModal={setOrderCalc}
              />
            )}

            {activeTab === "purchase-orders" && (
              <PurchaseOrdersTab
                asOfDate={state.meta.as_of_date}
                calculations={state.calculations}
                suppliers={state.suppliers}
                purchaseOrders={state.purchase_orders}
                receipts={state.purchase_order_receipts}
                onRefresh={fetchState}
              />
            )}

            {activeTab === "products" && (
              <ProductsTab
                calculations={state.calculations}
                onRefresh={fetchState}
              />
            )}

            {activeTab === "suppliers" && (
              <SuppliersTab
                suppliers={state.suppliers}
                supplierProducts={state.supplier_products}
                calculations={state.calculations}
                onRefresh={fetchState}
              />
            )}

            {activeTab === "inventory" && (
              <InventoryTab
                asOfDate={state.meta.as_of_date}
                calculations={state.calculations}
                adjustments={state.stock_adjustments}
                onRefresh={fetchState}
              />
            )}

            {activeTab === "sales" && (
              <SalesAndExcelTab
                calculations={state.calculations}
                monthlySales={state.monthly_sales}
                dataIssues={state.data_issues}
                onRefresh={fetchState}
              />
            )}
          </>
        )}
      </main>

      <SimulationModal
        calc={simCalc}
        onClose={() => setSimCalc(null)}
        onOpenOrderModal={(c) => setOrderCalc(c)}
      />

      {state && (
        <ConfirmOrderModal
          calc={orderCalc}
          suppliers={state.suppliers}
          supplierProducts={state.supplier_products}
          asOfDate={state.meta.as_of_date}
          onClose={() => setOrderCalc(null)}
          onConfirmed={fetchState}
        />
      )}
    </div>
  );
}
