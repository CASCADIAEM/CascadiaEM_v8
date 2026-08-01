# AI Assistant Context & System Directives

**Project:** App Development (Cascadia EM)  
**File Version:** 1.0.0  
**Effective Date:** August 1, 2026  
**Primary Account:** cascadiaem@gmail.com  

---

## 1. System & Subscription Profile

* **Active Developer Account:** cascadiaem@gmail.com
* **Subscription Plan:** Google AI Pro ($19.99/month flat rate)
* **Model Engine:** Google Antigravity (Gemini / Claude / GPT models)
* **Quota Architecture:** 
  * 5-Hour Refresh Window for model request limits.
  * AI Credit Overages: Explicitly set to OFF ("Never") to prevent uncapped usage charges.

### Directive for AI Agents:
* **Token Optimization:** Avoid dumping unnecessary context or re-reading large unchanged codebases. Work incrementally and send targeted diffs to conserve model quota within the 5-hour window.
* **Quota Awareness:** If the 5-hour quota threshold is reached, do not retry continuously in loops; allow the rate window to reset.

---

## 2. Firebase & Backend Architecture Directives

### Cloud Permissions & IAM Constraints
* Live Firebase/GCP cloud resources (`cascadia-em.com` domain) require elevated cross-account IAM permissions managed via administrator@cascadia-em.com.
* **DO NOT** attempt to make live deployment calls, deploy Cloud Functions, or interact with live cloud databases during active local development.

### Mandatory Local Emulator Policy
All feature prototyping, database operations, auth flows, and function testing **MUST** be conducted locally using the **Firebase Local Emulator Suite**.

* **Start Local Emulators Command:**
  ```bash
  firebase emulators:start