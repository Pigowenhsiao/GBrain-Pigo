# Local Install: MiniMax + Ollama + PGLite

這份是 **本機安裝 GBrain** 的收斂版操作單。

目標：
- 安裝在單一 Linux / macOS 機器
- 不先依賴 Supabase
- embedding 走本機 Ollama
- 主 LLM 走 MiniMax
- fallback 走 OpenRouter

---

## 1. 推薦架構

- **Engine**: PGLite
- **Embedding**: Ollama
- **Embedding model**: `mxbai-embed-large:latest`
- **Primary LLM**: `minimax/MiniMax-M2.7`
- **Fallback LLM**: `openai/gpt-oss-20b:free` via OpenRouter

這是目前最適合單機本地使用的起點。

不要先上 Supabase，除非你明確需要：
- 多裝置共用
- 遠端 worker
- 長期擴展到遠端服務

---

## 2. 前置需求

### Bun
```bash
curl -fsSL https://bun.sh/install | bash
export PATH="$HOME/.bun/bin:$PATH"
```

### Ollama
先確認 Ollama 已安裝並啟動。

```bash
ollama pull mxbai-embed-large:latest
curl http://127.0.0.1:11434/api/tags
```

如果這個 `curl` 不通，先不要怪 GBrain，先修 Ollama。

---

## 3. 安裝 GBrain

```bash
git clone https://github.com/garrytan/gbrain.git ~/gbrain
cd ~/gbrain
bun install
bun link
```

驗證：
```bash
gbrain --version
```

**不要用**：
```bash
bun install -g github:garrytan/gbrain
```

那條路會踩到 postinstall / migration 問題。

---

## 4. 設定環境變數

### 最小可用版本
```bash
export MINIMAX_API_KEY=your_minimax_key
export OPENROUTER_API_KEY=your_openrouter_key
```

### 建議完整版本
```bash
export GBRAIN_EMBEDDING_PROVIDER=ollama
export GBRAIN_EMBEDDING_MODEL=mxbai-embed-large:latest
export GBRAIN_EMBEDDING_DIMENSIONS=1024
export GBRAIN_EMBEDDING_BASE_URL=http://127.0.0.1:11434/v1
export GBRAIN_EMBEDDING_API_KEY=ollama-local

export GBRAIN_LLM_PROVIDER=openai-compatible
export GBRAIN_LLM_MODEL=minimax/MiniMax-M2.7
export GBRAIN_LLM_BASE_URL=https://api.minimaxi.chat/v1
export MINIMAX_API_KEY=your_minimax_key

export GBRAIN_LLM_FALLBACK_PROVIDER=openrouter
export GBRAIN_LLM_FALLBACK_MODEL=openai/gpt-oss-20b:free
export GBRAIN_LLM_FALLBACK_BASE_URL=https://openrouter.ai/api/v1
export OPENROUTER_API_KEY=your_openrouter_key
```

建議存進 shell profile 或 `.env`。

---

## 5. 初始化本機 brain

```bash
gbrain init
gbrain doctor --json
```

這會建立：
- `~/.gbrain/config.json`
- 本機 PGLite brain

目前 init 預設已經對齊：
- Ollama embeddings
- MiniMax 主 LLM
- OpenRouter fallback

---

## 6. 建立或指定 markdown repo

```bash
mkdir -p ~/brain
```

然後把你的 markdown / notes 放進去。

---

## 7. 匯入與建索引

```bash
gbrain import ~/brain --no-embed
gbrain embed --stale
gbrain query "what themes show up across my notes?"
```

如果是既有 brain，建議再補：

```bash
gbrain extract links --source db
gbrain extract timeline --source db
gbrain stats
```

---

## 8. 驗證清單

### 驗 Bun / CLI
```bash
gbrain --version
```

### 驗 Ollama
```bash
curl http://127.0.0.1:11434/api/tags
```

### 驗 config
```bash
cat ~/.gbrain/config.json
```

應該看到類似：
- `engine: pglite`
- `embedding_provider: ollama`
- `llm_provider: openai-compatible`
- `llm_model: minimax/MiniMax-M2.7`
- `llm_fallback_provider: openrouter`

### 驗 brain 健康
```bash
gbrain doctor --json
```

### 驗查詢
```bash
gbrain query "what themes show up across my notes?"
```

---

## 9. 常見錯誤

### `curl http://127.0.0.1:11434/api/tags` 不通
原因：Ollama 沒起來。

先修 Ollama，不要先動 GBrain。

### `gbrain init` 後 embedding 失敗
先檢查：
- Ollama endpoint
- `mxbai-embed-large:latest` 是否已 pull
- env 是否覆蓋成奇怪 provider

### `gbrain jobs work` 跑不起來
如果你現在是 **PGLite 本機單機**，這是正常限制。

PGLite 有 file lock，不適合 persistent worker daemon。
單機本地先把：
- brain
- import
- embed
- query
- agent runtime basic path

跑順就好。

### 想多裝置 / 遠端 worker
那時再考慮：
- `gbrain migrate --to supabase`

不要一開始就把架構搞複雜。

---

## 10. 現在這條路的結論

如果你的目標是：
**先在自己電腦上把 GBrain 真正跑起來**

那正確順序就是：
1. Bun
2. Ollama
3. GBrain install
4. MiniMax/OpenRouter keys
5. `gbrain init`
6. `gbrain doctor`
7. `gbrain import`
8. `gbrain embed --stale`
9. `gbrain query`

先把這條跑順，再談 Supabase、worker、遠端化。
