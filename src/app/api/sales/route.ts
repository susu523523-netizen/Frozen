import { NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { roundTo } from "@/lib/calculator";
import { updateDatabase } from "@/lib/store";

export async function PATCH(req: Request) {
  try {
    const body = (await req.json()) as {
      product_id: string;
      monthly_avg_sales_qty?: number | null;
      monthly_avg_sales_mt?: number | null;
      sales_record_id?: string;
    };

    if (!body.product_id) {
      return NextResponse.json(
        { error: "품목 ID가 필요합니다." },
        { status: 400 }
      );
    }

    updateDatabase((state) => {
      const product = state.products.find((p) => p.id === body.product_id);
      if (!product) throw new Error("품목을 찾을 수 없습니다.");

      if (body.sales_record_id) {
        const rec = state.monthly_sales.find(
          (s) => s.id === body.sales_record_id
        );
        if (!rec) throw new Error("판매량 기록을 찾을 수 없습니다.");
        rec.product_id = product.id;
        rec.match_status = "수동 매칭";
        product.monthly_avg_sales_qty = rec.monthly_avg_sales_qty;
        product.monthly_avg_sales_mt = roundTo(
          (rec.monthly_avg_sales_qty * product.kg_per_unit) / 1000,
          4
        );
        product.sales_match_status = "수동 입력";
        return;
      }

      if (body.monthly_avg_sales_mt !== undefined) {
        if (body.monthly_avg_sales_mt === null) {
          product.monthly_avg_sales_qty = null;
          product.monthly_avg_sales_mt = null;
          product.sales_match_status = "판매자료 없음";
        } else {
          const mt = Math.max(0, Number(body.monthly_avg_sales_mt));
          product.monthly_avg_sales_mt = roundTo(mt, 4);
          product.monthly_avg_sales_qty =
            product.kg_per_unit > 0
              ? roundTo((mt * 1000) / product.kg_per_unit, 2)
              : null;
          product.sales_match_status = "수동 입력";
        }
        return;
      }

      if (body.monthly_avg_sales_qty !== undefined) {
        if (body.monthly_avg_sales_qty === null) {
          product.monthly_avg_sales_qty = null;
          product.monthly_avg_sales_mt = null;
          product.sales_match_status = "판매자료 없음";
        } else {
          const qty = Math.max(0, Number(body.monthly_avg_sales_qty));
          product.monthly_avg_sales_qty = qty;
          product.monthly_avg_sales_mt = roundTo(
            (qty * product.kg_per_unit) / 1000,
            4
          );
          product.sales_match_status = "수동 입력";
        }
      }
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "판매량 수정 실패" },
      { status: 400 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "엑셀(.xlsx) 파일을 업로드해주세요." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const workbook = XLSX.read(buffer, { type: "buffer" });
    const firstSheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[firstSheetName];
    if (!sheet) {
      return NextResponse.json(
        { error: "엑셀 시트를 읽을 수 없습니다." },
        { status: 400 }
      );
    }

    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
      defval: null,
    });

    let updatedCount = 0;
    let unmatchedCount = 0;
    const seenCodes = new Set<string>();
    const duplicates: string[] = [];

    updateDatabase((state) => {
      for (const row of rows) {
        const code = String(row["품번"] ?? "").trim();
        const name = String(row["품명"] ?? "").trim();
        const rawQty =
          row["월출고량_원본"] ??
          row["월출고량_입력값"] ??
          row["월출고량"] ??
          row["월평균판매량"];

        if (!code && !name) continue;
        if (rawQty === null || rawQty === undefined || rawQty === "") continue;
        const qty = Number(rawQty);
        if (!Number.isFinite(qty) || qty < 0) continue;

        if (code) {
          if (seenCodes.has(code)) duplicates.push(code);
          seenCodes.add(code);
        }

        const product =
          (code
            ? state.products.find((p) => p.product_code === code)
            : undefined) ?? state.products.find((p) => p.name === name);

        if (product) {
          product.monthly_avg_sales_qty = qty;
          product.monthly_avg_sales_mt = roundTo(
            (qty * product.kg_per_unit) / 1000,
            4
          );
          product.sales_match_status = "수동 입력";
          updatedCount += 1;
        } else {
          unmatchedCount += 1;
        }
      }
    });

    return NextResponse.json({
      ok: true,
      updatedCount,
      unmatchedCount,
      duplicates,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "엑셀 업로드 실패" },
      { status: 400 }
    );
  }
}
