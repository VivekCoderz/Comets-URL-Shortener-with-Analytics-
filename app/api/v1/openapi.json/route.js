import { getEnv } from "@/lib/env";
import { openApiSpec } from "@/lib/openapi";

// GET /api/v1/openapi.json: machine-readable API description (OpenAPI 3.1).
// Import it into Postman / Insomnia, or generate a client with openapi-generator.
export function GET() {
  const spec = openApiSpec(
    getEnv({ publicOnly: true }).NEXT_PUBLIC_BASE_URL.replace(/\/$/, ""),
  );
  return Response.json(spec, {
    headers: { "Access-Control-Allow-Origin": "*" },
  });
}
