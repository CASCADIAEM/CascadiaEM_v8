# Google Stitch & Antigravity Workflow Directives (MCP Integration)

**Project:** App Development (Cascadia EM)  
**File Version:** 1.0.0  
**Effective Date:** August 1, 2026  
**Primary Developer Account:** cascadiaem@gmail.com  
**Plan Tier:** Google AI Pro ($19.99/mo) — Hard Capped at $19.99 (Overages = "Never")

---

## 1. Overview & Architecture

This document defines the operational directives for using **Google Stitch** (UI/UX generation) with **Google Antigravity** via the **Model Context Protocol (MCP)**.

* **Protocol:** Model Context Protocol (MCP)
* **Primary Objective:** Seamless UI design-to-code translation without context-switching between web browsers and the editor.
* **Token Guardrail:** Zero extra financial cost ($0 out-of-pocket). Active token context management to conserve the 5-hour quota.

---

## 2. MCP Server Configuration

### Configuration File Path
Antigravity manages MCP servers at the workspace level in `.agents/mcp_config.json` (or via **Settings → Customizations → Installed MCP Servers**).

```json
{
  "mcpServers": {
    "stitch": {
      "command": "npx",
      "args": ["-y", "@google/stitch-mcp@latest"],
      "env": {
        "STITCH_API_TOKEN": "YOUR_STITCH_API_TOKEN_HERE"
      }
    }
  }
}