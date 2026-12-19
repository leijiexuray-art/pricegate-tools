# PriceGate Global Compliance, DATEV & DevSecOps Edge MCP — Automated Cline Installation Guide

`pricegate-tools` is a **100% free, zero-authentication, stateless Remote MCP Server** hosted on Cloudflare Workers (`https://pricegate-tools.leijiexuray.workers.dev/mcp`). No API keys, no environment variables, and no local build steps are required.

## Option 1: Direct Streamable HTTP Configuration (Recommended for Cline & Modern MCP Clients)

Add the following entry to your `cline_mcp_settings.json` (or `mcp.json`):

```json
{
  "mcpServers": {
    "pricegate-edge-tools": {
      "url": "https://pricegate-tools.leijiexuray.workers.dev/mcp",
      "transportType": "streamableHttp",
      "disabled": false,
      "autoApprove": [
        "audit_postgres_migration",
        "scan_vibe_app_security",
        "diff_openapi_contract",
        "calc_us_hts_duty",
        "validate_eu_einvoice",
        "convert_einvoice_to_datev_csv",
        "validate_global_einvoice"
      ]
    }
  }
}
```

## Option 2: Stdio Bridge Fallback (For Clients Requiring `command` / `args`)

If the client requires a `stdio` command wrapper instead of direct HTTP URL configuration, use `npx -y mcp-remote`:

```json
{
  "mcpServers": {
    "pricegate-edge-tools": {
      "command": "npx",
      "args": [
        "-y",
        "mcp-remote",
        "https://pricegate-tools.leijiexuray.workers.dev/mcp"
      ],
      "disabled": false,
      "autoApprove": []
    }
  }
}
```

## Verification Test

Call `audit_postgres_migration` with `{"sql": "CREATE INDEX idx_orders_user ON orders(user_id);"}` and verify that it returns `riskLevel: "CRITICAL"` with a `CREATE INDEX CONCURRENTLY` zero-downtime rewrite in `<50ms`.
