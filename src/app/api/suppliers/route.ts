import { NextResponse } from "next/server";
import { getRegionFromCountry } from "@/lib/calculator";
import { updateDatabase } from "@/lib/store";
import type { Supplier } from "@/lib/types";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      action?: "create_supplier" | "link_product";
      supplier_name?: string;
      country?: string;
      lead_time_days?: number | null;
      container_capacity_mt?: number;
      notes?: string;
      product_id?: string;
      supplier_id?: string;
      moq_mt?: number | null;
      preferred_supplier?: boolean;
    };

    if (body.action === "link_product") {
      if (!body.product_id || !body.supplier_id) {
        return NextResponse.json(
          { error: "품목과 공급업체 ID가 필요합니다." },
          { status: 400 }
        );
      }

      updateDatabase((state) => {
        if (body.preferred_supplier) {
          for (const sp of state.supplier_products) {
            if (sp.product_id === body.product_id) {
              sp.preferred_supplier = false;
            }
          }
        }
        const existing = state.supplier_products.find(
          (sp) =>
            sp.product_id === body.product_id &&
            sp.supplier_id === body.supplier_id
        );
        if (existing) {
          existing.moq_mt = body.moq_mt ?? existing.moq_mt;
          existing.container_capacity_mt =
            body.container_capacity_mt ?? existing.container_capacity_mt;
          existing.preferred_supplier =
            body.preferred_supplier ?? existing.preferred_supplier;
        } else {
          state.supplier_products.push({
            id: `sp-${Date.now()}`,
            product_id: body.product_id!,
            supplier_id: body.supplier_id!,
            moq_mt: body.moq_mt ?? null,
            container_capacity_mt: Number(body.container_capacity_mt ?? 21),
            preferred_supplier: Boolean(body.preferred_supplier),
          });
        }
      });

      return NextResponse.json({ ok: true });
    }

    const name = body.supplier_name?.trim();
    const country = body.country?.trim();
    if (!name || !country) {
      return NextResponse.json(
        { error: "공급업체명과 국가는 필수입니다." },
        { status: 400 }
      );
    }

    const newSupplier: Supplier = {
      id: `sup-${Date.now()}`,
      supplier_name: name,
      country,
      region: getRegionFromCountry(country),
      lead_time_days:
        body.lead_time_days !== undefined && body.lead_time_days !== null
          ? Number(body.lead_time_days)
          : null,
      container_capacity_mt: Number(body.container_capacity_mt ?? 21) || 21,
      notes: body.notes?.trim(),
    };

    updateDatabase((state) => {
      state.suppliers.push(newSupplier);
    });

    return NextResponse.json({ ok: true, supplier: newSupplier });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "공급업체 처리 실패" },
      { status: 400 }
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const body = (await req.json()) as {
      id: string;
      supplier_name?: string;
      country?: string;
      lead_time_days?: number | null;
      container_capacity_mt?: number;
      notes?: string;
    };

    if (!body.id) {
      return NextResponse.json(
        { error: "공급업체 ID가 필요합니다." },
        { status: 400 }
      );
    }

    updateDatabase((state) => {
      const supplier = state.suppliers.find((s) => s.id === body.id);
      if (!supplier) throw new Error("공급업체를 찾을 수 없습니다.");
      if (body.supplier_name !== undefined)
        supplier.supplier_name = body.supplier_name.trim();
      if (body.country !== undefined) {
        supplier.country = body.country.trim();
        supplier.region = getRegionFromCountry(supplier.country);
      }
      if (body.lead_time_days !== undefined) {
        supplier.lead_time_days =
          body.lead_time_days === null ? null : Number(body.lead_time_days);
      }
      if (body.container_capacity_mt !== undefined) {
        supplier.container_capacity_mt =
          Number(body.container_capacity_mt) || 21;
      }
      if (body.notes !== undefined) supplier.notes = body.notes;
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "공급업체 수정 실패" },
      { status: 400 }
    );
  }
}
