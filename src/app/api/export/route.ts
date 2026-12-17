import { NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { calculateAllProducts } from "@/lib/calculator";
import { readDatabase } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const db = readDatabase();
  const calcs = calculateAllProducts(db);

  const rows = calcs.map((c) => ({
    기준일: c.asOfDate,
    품번: c.product.product_code,
    품명: c.product.name,
    규격: c.product.specification,
    원산지: c.product.origin_country,
    권역: c.product.region,
    리드타임_일: c.leadTimeDays ?? "미설정",
    현재고_MT: c.onHandMt,
    확정미입고_MT: c.openInboundMt,
    출고예약_MT: c.reservedMt,
    예상가용재고_MT: c.projectedAvailableMt,
    월평균판매량_MT: c.monthlyAvgSalesMt ?? "자료없음",
    일평균판매량_MT: c.dailyAvgSalesMt ?? "자료없음",
    안전재고_MT: c.safetyStockMt ?? "미산정",
    발주점_MT: c.reorderPointMt ?? "미산정",
    목표재고_MT: c.targetStockMt ?? "미산정",
    기본추천량_MT: c.baseRecommendedMt ?? "미산정",
    최종추천량_21MT올림: c.finalRecommendedMt ?? "미산정",
    추천컨테이너수: c.recommendedContainers ?? 0,
    상태: c.alertStatus,
    입고전품절위험: c.stockoutRisk ? `위험 (${c.stockoutDate})` : "없음",
    데이터경고: c.dataWarnings.join(", "),
  }));

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, ws, "자동발주_추천현황");

  const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;

  return new NextResponse(new Uint8Array(buf), {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="frozen-veg-auto-order-${db.meta.as_of_date}.xlsx"`,
    },
  });
}
