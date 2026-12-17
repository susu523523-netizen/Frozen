import { NextResponse } from "next/server";
import { calculateAllProducts } from "@/lib/calculator";
import { readDatabase, resetDatabaseFromExcel } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const db = readDatabase();
    const calculations = calculateAllProducts(db);

    const summary = {
      totalProducts: calculations.length,
      urgentCount: calculations.filter((c) => c.alertStatus === "긴급").length,
      warningCount: calculations.filter((c) => c.alertStatus === "주의").length,
      normalCount: calculations.filter((c) => c.alertStatus === "정상").length,
      dataCheckCount: calculations.filter((c) => c.alertStatus === "데이터 확인")
        .length,
      stockoutRiskCount: calculations.filter((c) => c.stockoutRisk).length,
      totalOpenInboundMt: Number(
        calculations
          .reduce((acc, c) => acc + c.openInboundMt, 0)
          .toFixed(2)
      ),
      totalRecommendedMt: Number(
        calculations
          .reduce((acc, c) => acc + (c.finalRecommendedMt ?? 0), 0)
          .toFixed(2)
      ),
    };

    return NextResponse.json({
      meta: db.meta,
      summary,
      calculations,
      suppliers: db.suppliers,
      supplier_products: db.supplier_products,
      monthly_sales: db.monthly_sales,
      purchase_orders: db.purchase_orders,
      purchase_order_receipts: db.purchase_order_receipts,
      stock_adjustments: db.stock_adjustments,
      data_issues: db.data_issues,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "상태 조회 실패" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { action?: string };
    if (body.action === "reset") {
      resetDatabaseFromExcel();
      return GET();
    }
    return NextResponse.json({ error: "지원하지 않는 요청입니다." }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "초기화 실패" },
      { status: 500 }
    );
  }
}
