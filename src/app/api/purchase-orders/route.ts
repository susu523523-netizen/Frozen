import { NextResponse } from "next/server";
import { roundTo } from "@/lib/calculator";
import { updateDatabase } from "@/lib/store";
import type { POStatus, PurchaseOrder } from "@/lib/types";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      po_number?: string;
      product_id: string;
      supplier_id: string;
      order_date: string;
      quantity_mt: number;
      expected_arrival_date: string;
      status?: POStatus;
      notes?: string;
    };

    if (
      !body.product_id ||
      !body.supplier_id ||
      !body.order_date ||
      !body.expected_arrival_date ||
      !body.quantity_mt ||
      Number(body.quantity_mt) <= 0
    ) {
      return NextResponse.json(
        { error: "품목, 공급업체, 발주일, 예상 입항일, 발주량(MT)은 필수입니다." },
        { status: 400 }
      );
    }

    let createdPo: PurchaseOrder | null = null;

    updateDatabase((state) => {
      const product = state.products.find((p) => p.id === body.product_id);
      const supplier = state.suppliers.find((s) => s.id === body.supplier_id);
      if (!product) throw new Error("품목을 찾을 수 없습니다.");
      if (!supplier) throw new Error("공급업체를 찾을 수 없습니다.");

      const seq = state.purchase_orders.length + 1;
      const poNumber =
        body.po_number?.trim() ||
        `PO-${body.order_date.replace(/-/g, "")}-${String(seq).padStart(3, "0")}`;

      createdPo = {
        id: `po-${Date.now()}`,
        po_number: poNumber,
        product_id: body.product_id,
        supplier_id: body.supplier_id,
        order_date: body.order_date,
        quantity_mt: roundTo(Number(body.quantity_mt), 3),
        received_qty_mt: 0,
        expected_arrival_date: body.expected_arrival_date,
        status: body.status ?? "Confirmed",
        notes: body.notes?.trim(),
        created_at: new Date().toISOString(),
      };

      state.purchase_orders.unshift(createdPo);
    });

    return NextResponse.json({ ok: true, purchase_order: createdPo });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "발주 등록 실패" },
      { status: 400 }
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const body = (await req.json()) as {
      id: string;
      action?: "receive" | "update";
      status?: POStatus;
      expected_arrival_date?: string;
      quantity_mt?: number;
      receipt_qty_mt?: number;
      receipt_date?: string;
      notes?: string;
    };

    if (!body.id) {
      return NextResponse.json(
        { error: "발주 ID가 필요합니다." },
        { status: 400 }
      );
    }

    updateDatabase((state) => {
      const po = state.purchase_orders.find((p) => p.id === body.id);
      if (!po) throw new Error("발주 건을 찾을 수 없습니다.");

      if (body.action === "receive") {
        if (po.status === "Draft" || po.status === "Cancelled" || po.status === "Received") {
          throw new Error(`현재 상태(${po.status})에서는 입고 처리를 할 수 없습니다.`);
        }

        const remaining = roundTo(po.quantity_mt - po.received_qty_mt, 4);
        const receiveQty = Number(body.receipt_qty_mt ?? remaining);
        if (!Number.isFinite(receiveQty) || receiveQty <= 0) {
          throw new Error("입고 수량은 0보다 커야 합니다.");
        }
        if (receiveQty > remaining + 0.0001) {
          throw new Error(
            `입고 수량(${receiveQty} MT)이 미입고 잔량(${remaining} MT)을 초과합니다.`
          );
        }

        const appliedQty = Math.min(receiveQty, remaining);
        const receiptDate = body.receipt_date || state.meta.as_of_date;

        po.received_qty_mt = roundTo(po.received_qty_mt + appliedQty, 4);
        po.status =
          po.received_qty_mt >= po.quantity_mt - 0.0001
            ? "Received"
            : "Partial";

        state.purchase_order_receipts.unshift({
          id: `rcpt-${Date.now()}`,
          purchase_order_id: po.id,
          receipt_date: receiptDate,
          received_qty_mt: appliedQty,
          notes: body.notes?.trim(),
          created_at: new Date().toISOString(),
        });

        // Reflect received quantity into on-hand inventory once without double counting
        const product = state.products.find((p) => p.id === po.product_id);
        const inv = state.inventory_snapshots.find(
          (i) => i.product_id === po.product_id
        );
        if (product && inv) {
          const deltaQty =
            product.kg_per_unit > 0
              ? roundTo((appliedQty * 1000) / product.kg_per_unit, 2)
              : 0;
          inv.on_hand_qty = roundTo(inv.on_hand_qty + deltaQty, 2);
          inv.on_hand_mt = roundTo(
            (inv.on_hand_qty * product.kg_per_unit) / 1000,
            4
          );
          state.stock_adjustments.unshift({
            id: `adj-rcpt-${Date.now()}`,
            product_id: product.id,
            adjustment_date: receiptDate,
            quantity_qty: deltaQty,
            quantity_mt: appliedQty,
            reason: `PO 입고 반영 (${po.po_number})`,
            created_at: new Date().toISOString(),
          });
        }
        return;
      }

      if (body.status !== undefined) po.status = body.status;
      if (body.expected_arrival_date !== undefined)
        po.expected_arrival_date = body.expected_arrival_date;
      if (body.quantity_mt !== undefined && Number(body.quantity_mt) > 0)
        po.quantity_mt = roundTo(Number(body.quantity_mt), 3);
      if (body.notes !== undefined) po.notes = body.notes;
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "발주 수정 실패" },
      { status: 400 }
    );
  }
}
