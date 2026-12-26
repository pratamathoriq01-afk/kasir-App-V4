import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";
export const revalidate = 0;

function jsonWithCors(data: unknown, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
      "Cache-Control": "no-store, max-age=0, must-revalidate",
    },
  });
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
    },
  });
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const searchKey = (
      searchParams.get("orderNumber") ||
      searchParams.get("id") ||
      searchParams.get("phone") ||
      ""
    ).trim();

    if (!searchKey) {
      return jsonWithCors(
        { error: "Silakan masukkan nomor pesanan (orderNumber) atau ID." },
        400
      );
    }

    let transaction: {
      id: string;
      orderNumber: string;
      customerName?: string | null;
      tableNumber?: string | null;
      orderType?: string | null;
      total?: number | null;
      orderStatus?: string | null;
      items?: unknown[];
      createdAt?: string | Date;
    } | null = null;

    // 1. Direct Supabase Query (Fastest realtime)
    try {
      const cleanKey = searchKey.replace(/^#/, "");
      const { data: supaTrx, error } = await supabase
        .from("Transaction")
        .select("*, items:TransactionItem(*)")
        .or(`id.eq.${searchKey},orderNumber.eq.${searchKey},orderNumber.eq.#${cleanKey},customerPhone.eq.${searchKey}`)
        .limit(1)
        .maybeSingle();

      if (!error && supaTrx) {
        transaction = supaTrx;
      }
    } catch (e) {
      console.warn("Supabase transaction status query notice:", e);
    }

    // 2. Secondary: Prisma Fallback
    if (!transaction) {
      if (prisma?.transaction) {
        transaction = await prisma.transaction.findFirst({
          where: {
            OR: [
              { id: searchKey },
              { orderNumber: searchKey },
              { orderNumber: `#${searchKey.replace(/^#/, "")}` },
              { customerPhone: searchKey },
            ],
          },
          include: { items: true },
        });
      }
    }

    if (!transaction) {
      return jsonWithCors({
        found: false,
        message: `Pesanan dengan nomor/ID "${searchKey}" tidak ditemukan.`,
      });
    }

    // Determine status human label for buyer UI (4 Official Steps)
    let statusLabel = "Menunggu Diterima Kasir";
    let statusBadgeColor = "amber";
    let step = 1;

    const rawStatus = (transaction.orderStatus || "NEW_ORDER").toUpperCase();

    if (rawStatus === "NEW_ORDER" || rawStatus === "PENDING") {
      statusLabel = "1. Pesanan Baru Masuk - Menunggu Diterima Kasir";
      statusBadgeColor = "amber";
      step = 1;
    } else if (rawStatus === "ORDER_ACCEPTED") {
      statusLabel = "2. Pesanan Diterima Kasir - Diteruskan ke Dapur";
      statusBadgeColor = "blue";
      step = 2;
    } else if (rawStatus === "IN_PROCESSED" || rawStatus === "PROCESSED" || rawStatus === "COOKING") {
      statusLabel = "3. Pesanan Sedang Diproses / Dimasak Dapur";
      statusBadgeColor = "indigo";
      step = 3;
    } else if (rawStatus === "ORDER_FINISH" || rawStatus === "COMPLETED" || rawStatus === "PAID" || rawStatus === "DONE") {
      statusLabel = "4. Pesanan Selesai! Silakan Ambil / Diantar";
      statusBadgeColor = "emerald";
      step = 4;
    } else if (rawStatus === "CANCELLED") {
      statusLabel = "Pesanan Dibatalkan";
      statusBadgeColor = "rose";
      step = 0;
    }

    return jsonWithCors({
      found: true,
      id: transaction.id,
      orderNumber: transaction.orderNumber,
      customerName: transaction.customerName,
      tableNumber: transaction.tableNumber,
      orderType: transaction.orderType,
      total: transaction.total,
      orderStatus: rawStatus,
      statusLabel,
      statusBadgeColor,
      step,
      items: transaction.items,
      createdAt: transaction.createdAt,
    });
  } catch (error) {
    return jsonWithCors(
      { error: "Gagal mengecek status pesanan.", details: String(error) },
      500
    );
  }
}
