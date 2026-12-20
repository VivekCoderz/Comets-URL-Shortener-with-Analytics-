// OpenAPI 3.1 description of the public API (/api/v1, PRD FR-12).
// Served at GET /api/v1/openapi.json and rendered on the /docs page, so tools
// like Postman, Insomnia or openapi-generator can import it directly.
// No server-only code here: the /docs page imports it too.

const error = (description, example) => ({
  description,
  content: {
    "application/json": {
      schema: { $ref: "#/components/schemas/Error" },
      example: { error: example },
    },
  },
});

const rateLimitHeaders = {
  "X-RateLimit-Limit": {
    schema: { type: "integer" },
    description: "Requests (or links) allowed in the window",
  },
  "X-RateLimit-Remaining": {
    schema: { type: "integer" },
    description: "What is left in the window",
  },
  "X-RateLimit-Reset": {
    schema: { type: "integer" },
    description: "Unix time (seconds) when the window resets",
  },
};

const authErrors = {
  401: error("No key, unknown key or revoked key", {
    code: "UNAUTHORIZED",
    message: "Missing, invalid or revoked API key",
  }),
  403: error("The key does not have the scope this endpoint needs", {
    code: "FORBIDDEN",
    message: "This API key does not have the links:write scope",
  }),
  429: error(
    "More than the key's requests per minute, or today's link limit is used up",
    {
      code: "RATE_LIMITED",
      message:
        "This API key can make 60 requests per minute. Try again shortly.",
    },
  ),
};

const codeParam = {
  name: "code",
  in: "path",
  required: true,
  description: "Short code or alias (case-insensitive)",
  schema: { type: "string", example: "geeta-fest" },
};

export function openApiSpec(baseUrl = "http://localhost:3000") {
  return {
    openapi: "3.1.0",
    info: {
      title: "Comets URL Shortener API",
      version: "1.0.0",
      description:
        "Create short links and read their analytics from your own app. " +
        "Create an API key in Dashboard → API keys and send it as `Authorization: Bearer sk_…`. " +
        'Every error has the shape `{ "error": { "code", "message" } }`.',
    },
    servers: [{ url: baseUrl }],
    security: [{ apiKey: [] }],
    tags: [
      { name: "Links", description: "Create and list short links" },
      {
        name: "Analytics",
        description: "Click analytics (bots and refreshes excluded)",
      },
    ],
    paths: {
      "/api/v1/links": {
        post: {
          tags: ["Links"],
          summary: "Create a short link",
          description:
            "Scope `links:write`. Counts toward the owner's daily link limit (50 on Free, 500 on Pro, 5,000 on Business). " +
            "Rate-limit headers show the daily limit.",
          operationId: "createLink",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/CreateLink" },
                example: {
                  longUrl: "https://example.com/geeta-fest-2026",
                  alias: "geeta-fest",
                  title: "Fest registrations",
                },
              },
            },
          },
          responses: {
            201: {
              description: "Link created",
              headers: rateLimitHeaders,
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: { link: { $ref: "#/components/schemas/Link" } },
                  },
                },
              },
            },
            400: error("Invalid body", {
              code: "INVALID_URL",
              message: "URL must use http or https",
            }),
            ...authErrors,
            409: error("Alias already taken", {
              code: "ALIAS_TAKEN",
              message: "This alias is already taken. Please try another one.",
            }),
            422: error("Destination flagged as unsafe or another shortener", {
              code: "UNSAFE_URL",
              message: "This URL is flagged as unsafe",
            }),
          },
        },
        get: {
          tags: ["Links"],
          summary: "List your links",
          description: "Scope `links:read`. Newest first.",
          operationId: "listLinks",
          parameters: [
            {
              name: "page",
              in: "query",
              schema: { type: "integer", minimum: 1, default: 1 },
            },
            {
              name: "limit",
              in: "query",
              schema: {
                type: "integer",
                minimum: 1,
                maximum: 100,
                default: 20,
              },
            },
            {
              name: "search",
              in: "query",
              description: "Text in the code, title or destination",
              schema: { type: "string" },
            },
          ],
          responses: {
            200: {
              description: "One page of links",
              headers: rateLimitHeaders,
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      links: {
                        type: "array",
                        items: { $ref: "#/components/schemas/Link" },
                      },
                      page: { type: "integer" },
                      limit: { type: "integer" },
                      total: { type: "integer" },
                    },
                  },
                },
              },
            },
            ...authErrors,
          },
        },
      },
      "/api/v1/links/{code}": {
        get: {
          tags: ["Links"],
          summary: "Get one link",
          description: "Scope `links:read`. Someone else's code answers 404.",
          operationId: "getLink",
          parameters: [codeParam],
          responses: {
            200: {
              description: "The link",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: { link: { $ref: "#/components/schemas/Link" } },
                  },
                },
              },
            },
            ...authErrors,
            404: error("No such link, or not yours", {
              code: "NOT_FOUND",
              message: "Link not found",
            }),
          },
        },
      },
      "/api/v1/links/{code}/analytics": {
        get: {
          tags: ["Analytics"],
          summary: "Analytics of one link",
          description:
            "Scope `analytics:read`. Days are Indian days (Asia/Kolkata); every day of the range is present.",
          operationId: "getAnalytics",
          parameters: [
            codeParam,
            {
              name: "range",
              in: "query",
              schema: { type: "string", enum: ["7", "30", "90"], default: "7" },
            },
          ],
          responses: {
            200: {
              description: "Totals, daily series, breakdowns",
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/Analytics" },
                },
              },
            },
            400: error("Bad range", {
              code: "VALIDATION_ERROR",
              message: "range must be 7, 30 or 90",
            }),
            ...authErrors,
            404: error("No such link, or not yours", {
              code: "NOT_FOUND",
              message: "Link not found",
            }),
          },
        },
      },
    },
    components: {
      securitySchemes: {
        apiKey: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "sk_ + 32 characters",
        },
      },
      schemas: {
        Error: {
          type: "object",
          properties: {
            error: {
              type: "object",
              properties: {
                code: { type: "string" },
                message: { type: "string" },
              },
              required: ["code", "message"],
            },
          },
        },
        CreateLink: {
          type: "object",
          required: ["longUrl"],
          properties: {
            longUrl: {
              type: "string",
              format: "uri",
              maxLength: 2048,
              description:
                "http or https; no private addresses or other shorteners",
            },
            alias: {
              type: "string",
              minLength: 3,
              maxLength: 30,
              pattern: "^[a-z0-9]+(-[a-z0-9]+)*$",
            },
            title: { type: "string", maxLength: 100 },
            expiresAt: {
              type: "string",
              format: "date-time",
              description: "With a timezone, in the future",
            },
            maxClicks: { type: "integer", minimum: 1 },
            password: { type: "string", minLength: 6, maxLength: 128 },
            domain: {
              type: "string",
              description: "One of your active custom domains (Dashboard → Domains), e.g. go.yourbrand.com",
            },
          },
        },
        Link: {
          type: "object",
          properties: {
            id: { type: "string" },
            code: { type: "string" },
            shortUrl: { type: "string", format: "uri" },
            domain: { type: ["string", "null"], description: "Custom domain, null = the main site" },
            longUrl: { type: "string", format: "uri" },
            title: { type: ["string", "null"] },
            isCustomAlias: { type: "boolean" },
            isActive: { type: "boolean" },
            expiresAt: { type: ["string", "null"], format: "date-time" },
            maxClicks: { type: ["integer", "null"] },
            totalClicks: { type: "integer" },
            hasPassword: { type: "boolean" },
            safetyStatus: {
              type: "string",
              enum: ["safe", "unsafe", "unchecked"],
            },
            risk: {
              type: "object",
              nullable: true,
              description:
                "Link Guardian score of the destination, from the URL text only (never fetched). A warning, not a block.",
              properties: {
                score: { type: "integer", minimum: 0, maximum: 100 },
                level: { type: "string", enum: ["low", "medium", "high"] },
                reasons: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      code: { type: "string", example: "BRAND_IMPERSONATION" },
                      text: { type: "string" },
                    },
                  },
                },
              },
            },
            reportCount: {
              type: "integer",
              description: "How many visitors reported this link as harmful.",
            },
            status: {
              type: "string",
              enum: ["active", "disabled", "expired_date", "expired_clicks"],
            },
            createdAt: { type: "string", format: "date-time" },
          },
        },
        Analytics: {
          type: "object",
          properties: {
            code: { type: "string" },
            range: { type: "integer" },
            from: { type: "string", format: "date" },
            to: { type: "string", format: "date" },
            totals: {
              type: "object",
              properties: {
                clicks: { type: "integer" },
                uniqueClicks: { type: "integer" },
                qrClicks: { type: "integer" },
                refreshes: { type: "integer" },
              },
            },
            daily: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  day: { type: "string" },
                  clicks: { type: "integer" },
                },
              },
            },
            breakdowns: {
              type: "object",
              additionalProperties: {
                type: "object",
                additionalProperties: { type: "integer" },
              },
              example: {
                country: { IN: 40, US: 3 },
                referrer: { "instagram.com": 12, Direct: 31 },
              },
            },
          },
        },
      },
    },
  };
}
