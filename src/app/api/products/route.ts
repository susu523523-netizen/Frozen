import { NextResponse } from "next/server";
import { getRegionFromCountry, roundTo } from "@/lib/calculator";
import { updateDatabase } from "@/lib/store";
import type { Product, SalesMatchStatus } from "@/lib/types";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as Partial<Product> & {
      initial_on_hand_qty?: number;
    };

    const productCode = body.product_code?.trim();
    const name = body.name?.trim();
    if (!productCode || !name) {
      return NextResponse.json(
        { error: "품번과 품명은 필수 입력 항목입니다." },
        { status: 400 }
      );
    }

    const originCountry = body.origin_country?.trim() || "베트남";
    const region = getRegionFromCountry(originCountry);
    const kgPerUnit = Number(body.kg_per_unit ?? 1) || 1;
    const initialQty = Number(body.initial_on_hand_qty ?? 0) || 0;
    const monthlyQty =
      body.monthly_avg_sales_qty !== undefined &&
      body.monthly_avg_sales_qty !== null
        ? Number(body.monthly_avg_sales_qty)
        : null;

    let createdId = "";

    updateDatabase((state) => {
      if (state.products.some((p) => p.product_code === productCode)) {
        throw new Error(`이미 존재하는 품번입니다: ${productCode}`);
      }

      createdId = `prod-${productCode}`;
      const product: Product = {
        id: createdId,
        product_code: productCode,
        name,
        specification: body.specification?.trim() || "",
        origin_country: originCountry,
        region,
        inventory_unit: body.inventory_unit?.trim() || "EA",
        management_unit: body.management_unit?.trim() || "EA",
        kg_per_unit: kgPerUnit,
        unit_conversion_verified: Boolean(body.unit_conversion_verified),
        monthly_avg_sales_qty: monthlyQty,
        monthly_avg_sales_mt:
          monthlyQty !== null ? roundTo((monthlyQty * kgPerUnit) / 1000, 4) : null,
        sales_match_status:
          monthlyQty !== null ? "수동 입력" : "판매자료 없음",
        sales_file_spec: null,
        safety_stock_override_mt:
          body.safety_stock_override_mt !== undefined &&
          body.safety_stock_override_mt !== null
            ? Number(body.safety_stock_override_mt)
            : null,
        lead_time_days_override:
          body.lead_time_days_override !== undefined &&
          body.lead_time_days_override !== null
            ? Number(body.lead_time_days_override)
            : null,
        container_capacity_mt: Number(body.container_capacity_mt ?? 21) || 21,
        moq_mt:
          body.moq_mt !== undefined && body.moq_mt !== null
            ? Number(body.moq_mt)
            : null,
        active: true,
      };

      state.products.push(product);
      state.inventory_snapshots.push({
        product_id: createdId,
        as_of_date: state.meta.as_of_date,
        on_hand_qty: initialQty,
        on_hand_mt: roundTo((initialQty * kgPerUnit) / 1000, 4),
        reserved_qty_mt: 0,
        was_blank_initialized: false,
      });

      const matchedSupplier = state.suppliers.find(
        (s) => s.country === originCountry
      );
      if (matchedSupplier) {
        state.supplier_products.push({
          id: `sp-${productCode}-${matchedSupplier.id}`,
          product_id: createdId,
          supplier_id: matchedSupplier.id,
          moq_mt: product.moq_mt,
          container_capacity_mt: product.container_capacity_mt,
          preferred_supplier: true,
        });
      }
    });

    return NextResponse.json({ ok: true, id: createdId });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "품목 생성 실패" },
      { status: 400 }
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const body = (await req.json()) as Partial<Product> & { id: string };
    if (!body.id) {
      return NextResponse.json(
        { error: "품목 ID가 필요합니다." },
        { status: 400 }
      );
    }

    updateDatabase((state) => {
      const product = state.products.find((p) => p.id === body.id);
      if (!product) throw new Error("품목을 찾을 수 없습니다.");

      if (body.name !== undefined) product.name = body.name.trim();
      if (body.specification !== undefined)
        product.specification = body.specification.trim();
      if (body.origin_country !== undefined) {
        product.origin_country = body.origin_country.trim();
        product.region = getRegionFromCountry(product.origin_country);
      }
      if (body.inventory_unit !== undefined)
        product.inventory_unit = body.inventory_unit.trim();
      if (body.management_unit !== undefined)
        product.management_unit = body.management_unit.trim();
      if (body.kg_per_unit !== undefined) {
        const kg = Number(body.kg_per_unit);
        if (Number.isFinite(kg) && kg > 0) {
          product.kg_per_unit = kg;
          const inv = state.inventory_snapshots.find(
            (i) => i.product_id === product.id
          );
          if (inv) {
            inv.on_hand_mt = roundTo((inv.on_hand_qty * kg) / 1000, 4);
          }
          if (product.monthly_avg_sales_qty !== null) {
            product.monthly_avg_sales_mt = roundTo(
              (product.monthly_avg_sales_qty * kg) / 1000,
              4
            );
          }
        }
      }
      if (body.unit_conversion_verified !== undefined) {
        product.unit_conversion_verified = Boolean(body.unit_conversion_verified);
      }
      if (body.monthly_avg_sales_qty !== undefined) {
        if (body.monthly_avg_sales_qty === null) {
          product.monthly_avg_sales_qty = null;
          product.monthly_avg_sales_mt = null;
          product.sales_match_status = "판매자료 없음";
        } else {
          const qty = Number(body.monthly_avg_sales_qty);
          product.monthly_avg_sales_qty = qty;
          product.monthly_avg_sales_mt = roundTo(
            (qty * product.kg_per_unit) / 1000,
            4
          );
          product.sales_match_status =
            (body.sales_match_status as SalesMatchStatus) ?? "수동 입력";
        }
      }
      if (body.sales_match_status !== undefined) {
        product.sales_match_status = body.sales_match_status;
      }
      if (body.safety_stock_override_mt !== undefined) {
        product.safety_stock_override_mt =
          body.safety_stock_override_mt === null
            ? null
            : Number(body.safety_stock_override_mt);
      }
      if (body.lead_time_days_override !== undefined) {
        product.lead_time_days_override =
          body.lead_time_days_override === null
            ? null
            : Number(body.lead_time_days_override);
      }
      if (body.container_capacity_mt !== undefined) {
        product.container_capacity_mt = Number(body.container_capacity_mt) || 21;
      }
      if (body.moq_mt !== undefined) {
        product.moq_mt = body.moq_mt === null ? null : Number(body.moq_mt);
      }
      if (body.active !== undefined) {
        product.active = Boolean(body.active);
      }
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "품목 수정 실패" },
      { status: 400 }
    );
  }
}
