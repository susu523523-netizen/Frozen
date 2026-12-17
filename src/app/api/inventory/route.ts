import { NextResponse } from "next/server";
import { roundTo } from "@/lib/calculator";
import { updateDatabase } from "@/lib/store";

export async function PATCH(req: Request) {
  try {
    const body = (await req.json()) as {
      product_id?: string;
      as_of_date?: string;
      on_hand_qty?: number;
      reserved_qty_mt?: number;
      adjustment_qty?: number;
      reason?: string;
    };

    if (body.as_of_date && !body.product_id) {
      updateDatabase((state) => {
        state.meta.as_of_date = body.as_of_date!;
        for (const inv of state.inventory_snapshots) {
          inv.as_of_date = body.as_of_date!;
        }
      });
      return NextResponse.json({ ok: true });
    }

    if (!body.product_id) {
      return NextResponse.json(
        { error: "품목 ID가 필요합니다." },
        { status: 400 }
      );
    }

    updateDatabase((state) => {
      const product = state.products.find((p) => p.id === body.product_id);
      const inv = state.inventory_snapshots.find(
        (i) => i.product_id === body.product_id
      );
      if (!product || !inv) {
        throw new Error("재고 정보를 찾을 수 없습니다.");
      }

      if (body.as_of_date) inv.as_of_date = body.as_of_date;

      if (body.adjustment_qty !== undefined && body.adjustment_qty !== 0) {
        const deltaQty = Number(body.adjustment_qty);
        const deltaMt = roundTo((deltaQty * product.kg_per_unit) / 1000, 4);
        inv.on_hand_qty = Math.max(0, roundTo(inv.on_hand_qty + deltaQty, 4));
        inv.on_hand_mt = roundTo(
          (inv.on_hand_qty * product.kg_per_unit) / 1000,
          4
        );
        state.stock_adjustments.unshift({
          id: `adj-${Date.now()}`,
          product_id: product.id,
          adjustment_date: inv.as_of_date,
          quantity_qty: deltaQty,
          quantity_mt: deltaMt,
          reason: body.reason?.trim() || "수동 재고 조정",
          created_at: new Date().toISOString(),
        });
      } else if (body.on_hand_qty !== undefined) {
        const newQty = Math.max(0, Number(body.on_hand_qty));
        const deltaQty = roundTo(newQty - inv.on_hand_qty, 4);
        const deltaMt = roundTo((deltaQty * product.kg_per_unit) / 1000, 4);
        inv.on_hand_qty = newQty;
        inv.on_hand_mt = roundTo(
          (newQty * product.kg_per_unit) / 1000,
          4
        );
        if (deltaQty !== 0) {
          state.stock_adjustments.unshift({
            id: `adj-${Date.now()}`,
            product_id: product.id,
            adjustment_date: inv.as_of_date,
            quantity_qty: deltaQty,
            quantity_mt: deltaMt,
            reason: body.reason?.trim() || "현재고 직접 수정",
            created_at: new Date().toISOString(),
          });
        }
      }

      if (body.reserved_qty_mt !== undefined) {
        inv.reserved_qty_mt = Math.max(0, Number(body.reserved_qty_mt));
      }
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "재고 수정 실패" },
      { status: 400 }
    );
  }
}
