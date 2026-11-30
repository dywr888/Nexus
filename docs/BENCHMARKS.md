# Nexus Observed Evaluation Notes (v1.4.3)

This document records the observed single-task and T1–T13 evaluation results on **Windows 11**.

This file records observed evaluation results, not controlled benchmark measurements.

> **Scope & Limitations**:
> - Primary live verification was conducted on **Windows 11**.
> - Local open-source models such as **Ollama 7B/8B** have **not** been systematically benchmarked.
> - Actual billing token counts were not exposed by the client UI; the comparison below reports observed tool-call counts and returned text character counts.
> - The `eval_sandbox` test scripts and initial files are not published with this repository; these notes record what was run and observed.

---

## Tested Environments

1. **Antigravity + Gemini 4 Hydrogen (Medium)** — `T1–T13` functional suite in `eval_sandbox` (v1.4.3; T13 is a paired comparison).
2. **OpenCode 1.19.3 + DeepSeek V4.1 Flash** — separate single-turn `nexus_run_script` + `localbridge_file_restore` workflow demo (not part of the T13 paired comparison).

---

## Observed Single-Task Example (T13 Paired Comparison)

**Task**: Create 5 files (`f1.txt`–`f5.txt`) with 1 line each, read all 5 files, count total lines, and write the result to `summary.txt`.

| Metric | Native Mode | Nexus Mode (`nexus_run_script`) |
| :--- | :--- | :--- |
| **Client** | Antigravity | Antigravity |
| **Model** | Gemini 4 Hydrogen (Medium) | Gemini 4 Hydrogen (Medium) |
| **Same Model & Initial State** | Same model; clean `t13_native` subdirectory (session not recorded) | Same model; clean `t13_nex` subdirectory (session not recorded) |
| **Total Tool Calls** | 11 (`write_file` × 6 + `read_file` × 5) | 1 (`nexus_run_script`) |
| **Total Returned Characters** | 252 characters | 19 characters (`done: total_lines=5`) |
| **Actual Token Count** | Not exposed by client | Not exposed by client |
| **Retries / Errors** | 0 retries, 0 errors | 0 retries, 0 errors |

---

## T1–T13 Functional Summary (Antigravity + Gemini 4 Hydrogen Medium)

| ID | Check | Status | Notes |
| :--- | :--- | :--- | :--- |
| **T1** | Batch & variable interpolation | Passed | `nexus_batch_execute` completed 4 steps (107ms) passing `${read_a1.contentHash}` |
| **T2** | Fail-fast pipeline | Passed | `stop_on_error: true` skipped step 3 after step 2 failed |
| **T3** | Optimistic concurrency (CAS) | Passed | Overwrite with mismatched `expectedHash` rejected; original content preserved |
| **T4** | Single-file rollback | Passed | `localbridge_file_restore(operationId)` reverted `a.txt` to `"v2"` |
| **T5** | Directory checkpoint | Passed | `localbridge_checkpoint_create` & `restore` reverted tracked `a.txt` (`tracked_only`) |
| **T6** | Memory secret redaction | Passed | Secret key/content masked as `[REDACTED_CREDENTIAL]`; 0 plaintext matches on disk |
| **T7** | Command risk classification | Passed | `git status` & `echo hello` → `SAFE`; `git push --force origin main` & `rm -rf /` → `DANGEROUS` |
| **T8** | Long-running job survival | Passed | Background Python job remained `running` after runner restart; `progress.txt` continued growing |
| **T9** | Native baseline | Passed | 4 native tool calls (1 concurrent turn), 0 errors |
| **T10** | Tool discovery | Passed | `nexus_discover_tools` matched `localbridge_file_write` and `localbridge_file_restore` in 1 query each |
| **T11** | Reconnection | Passed | Two service restarts recovered on first subsequent call (`v2`) |
| **T12** | Cross-session handoff | Passed | New session loaded `nx-xxxxxxxx` via `nexus_session_cache_load` and created `step3.txt` |
| **T13** | Paired response size | Passed | See table above |
