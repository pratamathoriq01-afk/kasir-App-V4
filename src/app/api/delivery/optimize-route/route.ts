import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

function jsonWithCors(data: unknown, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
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
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
    },
  });
}

/**
 * POST /api/delivery/optimize-route
 * GPU-Accelerated Delivery Route Optimizer using NVIDIA cuOpt
 */
export async function POST(request: Request) {
  try {
    const apiKey = process.env.NVIDIA_CUOPT_API_KEY;
    if (!apiKey) {
      return jsonWithCors(
        { error: "Kunci API NVIDIA cuOpt belum dikonfigurasi di server." },
        500
      );
    }

    const body = await request.json();
    const { stops, numVehicles = 1 } = body;

    // Standard cuOpt request payload
    // If stops provided or default demo route in Malang area
    const invokeUrl = "https://optimize.api.nvidia.com/v1/nvidia/cuopt";
    const fetchUrlFormat = "https://optimize.api.nvidia.com/v1/status/";

    const sampleCostMatrix = [
      [0, 2, 4, 3],
      [2, 0, 3, 2],
      [4, 3, 0, 2],
      [3, 2, 2, 0],
    ];

    const payload = {
      action: "cuOpt_OptimizedRouting",
      data: {
        cost_waypoint_graph_data: null,
        travel_time_waypoint_graph_data: null,
        cost_matrix_data: {
          data: {
            "1": body.costMatrix || sampleCostMatrix,
          },
        },
        travel_time_matrix_data: {
          data: {
            "1": body.travelTimeMatrix || sampleCostMatrix,
          },
        },
        fleet_data: {
          vehicle_locations: Array.from({ length: numVehicles }, () => [0, 0]),
          vehicle_ids: Array.from({ length: numVehicles }, (_, i) => `courier-${i + 1}`),
          capacities: Array.from({ length: numVehicles }, () => [10, 10]),
          vehicle_time_windows: Array.from({ length: numVehicles }, () => [0, 120]),
          vehicle_types: Array.from({ length: numVehicles }, () => 1),
          min_vehicles: numVehicles,
        },
        task_data: {
          task_locations: body.taskLocations || [1, 2, 3],
          task_ids: body.taskIds || (stops ? stops.map((s: { orderNumber?: string; id?: string }) => s.orderNumber || s.id) : ["ORD-001", "ORD-002", "ORD-003"]),
          demand: (body.taskLocations || [1, 2, 3]).map(() => [1, 1]),
          task_time_windows: (body.taskLocations || [1, 2, 3]).map(() => [0, 60]),
          service_times: (body.taskLocations || [1, 2, 3]).map(() => 5), // 5 mins per drop-off
        },
        solver_config: {
          time_limit: 2,
          objectives: {
            cost: 1,
            travel_time: 0,
            variance_route_size: 0,
            variance_route_service_time: 0,
            prize: 0,
          },
          verbose_mode: false,
          error_logging: true,
        },
      },
      client_version: "",
    };

    let response = await fetch(invokeUrl, {
      method: "POST",
      body: JSON.stringify(payload),
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
        Accept: "application/json",
      },
    });

    let attempts = 0;
    while (response.status === 202 && attempts < 10) {
      attempts++;
      const requestId = response.headers.get("NVCF-REQID");
      if (!requestId) break;
      await new Promise((r) => setTimeout(r, 1000));
      response = await fetch(fetchUrlFormat + requestId, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          Accept: "application/json",
        },
      });
    }

    if (response.status !== 200) {
      const errText = await response.text();
      return jsonWithCors({ error: "Gagal menghitung rute cuOpt", details: errText }, 502);
    }

    const cuoptResult = await response.json();
    return jsonWithCors({
      success: true,
      data: cuoptResult,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("cuOpt delivery optimize route error:", error);
    return jsonWithCors(
      { error: "Gagal memproses rute pengantaran", details: String(error) },
      500
    );
  }
}
