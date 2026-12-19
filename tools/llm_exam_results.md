# Bubble LLM exam (37 cases)

Each model gets the same instructions and results; it must propose one action (pick, filter, compare, answer, ask the agent, new search, clarify). Bubble's code carries it out and fails any answer with a number not in the results. '+examples' = 9 worked examples in the instructions. Run with tools/llm_exam.py (llama.cpp) or tools/llm_exam_server.py (PrismML runtime for ternary models).

| Model | Download (MB) | Score of 37 |
|---|---|---|
| Qwen3.5-4B-Q4_K_M.gguf | 2741 | 31 |
| Qwen3.5-4B-Q4_K_M.gguf | 2741 | 31 |
| Qwen3.5-2B-Q4_K_M.gguf | 1281 | 29 |
| Ternary-Bonsai-2-4B (1.2 GB) +examples |  | 28 |
| gemma-4-E2B-it-Q4_K_M.gguf | 3107 | 27 |
| gemma-4-E4B-it-Q4_K_M.gguf | 4977 | 27 |
| Qwen3-4B-Instruct-2507-Q4_K_M.gguf | 2497 | 26 |
| Ministral-3-3B-Instruct-2512-Q4_K_M.gguf | 2146 | 24 |
| NVIDIA-Nemotron-3-Nano-4B-Q4_K_M.gguf | 2900 | 24 |
| Qwen3.5-2B-Q4_K_M.gguf | 1281 | 23 |
| MiniCPM5-2B-Q4_K_M.gguf | 1561 | 22 |
| Llama-3.2-3B-Instruct-Q4_K_M.gguf | 2019 | 22 |
| Ternary-Bonsai-2-2B (547 MB) +examples |  | 22 |
| Qwen3.5-0.8B-Q4_K_M.gguf | 533 | 21 |
| Ternary-Bonsai-2-2B (547 MB) +examples no-grammar |  | 21 |
| kakaocorp.kanana-1.5-2.1b-instruct-2505.Q4_K_M.gguf | 1523 | 20 |
| SmolLM3-Q4_K_M.gguf | 1915 | 20 |
| granite-4.0-h-micro-Q4_K_M.gguf | 1943 | 19 |
| Phi-4-mini-instruct-Q4_K_M.gguf | 2492 | 19 |
| Qwen3-1.7B-Q4_K_M.gguf | 1107 | 18 |
| Qwen3.5-0.8B-Q4_K_M.gguf | 533 | 16 |
| granite-4.0-h-1b-Q4_K_M.gguf | 901 | 16 |
| Hammer2.1-1.5b.Q4_K_M.gguf | 986 | 16 |
| granite-4.0-1b-Q4_K_M.gguf | 1024 | 16 |
| Ternary-Bonsai-2-2B (547 MB) |  | 16 |
| Falcon-H1-1.5B-Instruct-Q4_K_M.gguf | 945 | 15 |
| Qwen3-0.6B-Q4_K_M.gguf | 397 | 13 |
| qwen2.5-1.5b-instruct-q4_k_m.gguf | 1117 | 13 |
| LFM2.5-350M-Q4_K_M.gguf | 229 | 10 |
| EXAONE-4.0-1.2B-Q4_K_M.gguf | 812 | 10 |
| tencent_Hunyuan-1.8B-Instruct-Q4_K_M.gguf | 1133 | 10 |
| LFM2-1.2B-Tool-Q4_K_M.gguf | 731 | 9 |
| Llama-3.2-1B-Instruct-Q4_K_M.gguf | 808 | 6 |
| LFM3-1.7B-Q4_K_M.gguf | 1100 | 6 |
| gemma-3-1b-it-Q4_K_M.gguf | 806 | 5 |
| LFM2-350M-Q4_K_M.gguf | 229 | 3 |
| Falcon-H1-0.5B-Instruct-Q4_K_M.gguf | 315 | 3 |
| LFM2.5-1.2B-Instruct-Q4_K_M.gguf | 731 | 3 |
| SmolLM2-360M-Instruct-Q4_K_M.gguf | 271 | 2 |
| ERNIE-4.5-0.3B-PT-Q4_K_M.gguf | 241 | 2 |
| gemma-3-270m-it-Q4_K_M.gguf | 253 | 2 |
| b1ade-1b-bf16.Q4_K_M.gguf | 659 | 0 |
