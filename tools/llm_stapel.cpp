// Stapelübersetzung mit llama.cpp: gemeinsamer Vorspann, N parallele Folgen, greedy.
// Übersetzen (llama.cpp vorher mit cmake bauen): g++ -O2 -std=c++17 -I llama.cpp/include -I llama.cpp/ggml/include -I llama.cpp/vendor llm_stapel.cpp -L llama.cpp/build/bin -lllama -lggml -lggml-base -o llm_stapel
// Aufruf: llm_stapel MODELL.gguf vorspann.txt auftrag.jsonl antwort.jsonl [Folgen] [Kerne] [max_neu] [Tokens_je_Folge] [Sekunden]
// auftrag.jsonl: {"id":"…","p":"…","a":"Anfang der Antwort","max":Tokens} je Zeile; antwort.jsonl: {"id":"…","r":"…","n":Tokens,"e":Grund}
#include "llama.h"
#include <nlohmann/json.hpp>
#include <cstdio>
#include <cstring>
#include <fstream>
#include <string>
#include <vector>
#include <chrono>
#include <algorithm>
using json = nlohmann::json; using clk = std::chrono::steady_clock;
static std::vector<llama_token> tok(const llama_vocab* v, const std::string& s, bool bos) {
  std::vector<llama_token> r(s.size() + 16); int n = llama_tokenize(v, s.data(), s.size(), r.data(), r.size(), bos, true);
  if (n < 0) { r.resize(-n); n = llama_tokenize(v, s.data(), s.size(), r.data(), r.size(), bos, true); } r.resize(n); return r; }
static std::string piece(const llama_vocab* v, llama_token t) { char b[256]; int n = llama_token_to_piece(v, t, b, 256, 0, false); return n > 0 ? std::string(b, n) : ""; }
struct Slot { int seq; bool on = false; std::string id, out; std::vector<llama_token> in; size_t fed = 0; int pos = 0, gen = 0, maxn = 0, idx = -1; llama_token next = 0; };
int main(int c, char** a) {
  int N = c > 5 ? atoi(a[5]) : 8, T = c > 6 ? atoi(a[6]) : 4, MAXN = c > 7 ? atoi(a[7]) : 1200, CTX = c > 8 ? atoi(a[8]) : 2048; double LIM = c > 9 ? atof(a[9]) : 1e18;
  llama_log_set([](ggml_log_level l, const char* t, void*) { if (l >= GGML_LOG_LEVEL_ERROR) fputs(t, stderr); }, nullptr);
  llama_backend_init();
  auto mp = llama_model_default_params();
  llama_model_kv_override ov[2]; memset(ov, 0, sizeof ov); strcpy(ov[0].key, "gemma4.final_logit_softcapping"); ov[0].tag = LLAMA_KV_OVERRIDE_TYPE_FLOAT; ov[0].val_f64 = 0; mp.kv_overrides = ov; llama_model* m = llama_model_load_from_file(a[1], mp); if (!m) return 1;
  const llama_vocab* v = llama_model_get_vocab(m); int nv = llama_vocab_n_tokens(v);
  std::ifstream pf(a[2]); std::string pre((std::istreambuf_iterator<char>(pf)), {});
  auto P = tok(v, pre, llama_vocab_get_add_bos(v));
  auto cp = llama_context_default_params(); cp.kv_unified = getenv("KVU") != nullptr; cp.n_ctx = cp.kv_unified ? P.size() + N * CTX : (N + 1) * (((int)P.size() + CTX + 255) / 256 * 256); cp.n_batch = 2048; cp.n_ubatch = 512; cp.n_seq_max = N + 1; cp.n_threads = T; cp.n_threads_batch = T;
  cp.kv_unified = getenv("KVU") != nullptr; cp.swa_full = true; cp.no_perf = true;
  llama_context* x = llama_init_from_model(m, cp); if (!x) return 2;
  auto mem = llama_get_memory(x);
  llama_batch b = llama_batch_init(2048, 0, 1);
  auto add = [&](llama_token t, int pos, int seq, bool lg) { int i = b.n_tokens++; b.token[i] = t; b.pos[i] = pos; b.n_seq_id[i] = 1; b.seq_id[i][0] = seq; b.logits[i] = lg; return i; };
  auto t0 = clk::now(); auto sec = [&] { return std::chrono::duration<double>(clk::now() - t0).count(); };
  for (size_t i = 0; i < P.size(); i += 512) { b.n_tokens = 0; for (size_t k = i; k < std::min(P.size(), i + 512); k++) add(P[k], k, 0, false); if (llama_decode(x, b)) return 3; }
  for (int s = 1; s <= N; s++) llama_memory_seq_cp(mem, 0, s, -1, -1);
  fprintf(stderr, "Vorspann %zu Tokens in %.1f s\n", P.size(), sec());
  std::ifstream in(a[3]); FILE* out = fopen(a[4], "a"); std::vector<Slot> S(N); for (int i = 0; i < N; i++) S[i].seq = i + 1;
  long tg = 0, tp = 0, done = 0; bool eof = false; double last = 0; auto tstart = sec();
  auto finish = [&](Slot& s, const char* why) { json j = {{"id", s.id}, {"r", s.out}, {"n", s.gen}, {"e", why}}; fputs((j.dump(-1, ' ', false, json::error_handler_t::replace) + "\n").c_str(), out); fflush(out); s.on = false; done++; llama_memory_seq_rm(mem, s.seq, P.size(), -1); };
  while (true) {
    for (auto& s : S) if (!s.on && !eof && sec() < LIM) { std::string l; do { if (!std::getline(in, l)) { eof = true; break; } } while (l.empty()); if (eof) break;
        auto j = json::parse(l); s.id = j["id"]; s.in = tok(v, j["p"].get<std::string>() + j.value("a", std::string()), false); s.out = j.value("a", std::string()); s.fed = 0; s.gen = 0; s.pos = P.size(); s.on = true; s.idx = -1; s.maxn = std::min<int>(j.value("max", MAXN), CTX - (int)s.in.size() - 8);
        if (s.maxn < 16) { finish(s, "zu lang"); } }
    b.n_tokens = 0;
    for (auto& s : S) if (s.on && s.fed == s.in.size()) { s.idx = add(s.next, s.pos++, s.seq, true); } else s.idx = -1;
    for (auto& s : S) if (s.on && s.fed < s.in.size()) { while (s.fed < s.in.size() && b.n_tokens < 512) { bool e = s.fed + 1 == s.in.size(); int i = add(s.in[s.fed++], s.pos++, s.seq, e); tp++; if (e) s.idx = i; } if (b.n_tokens >= 512) break; }
    if (!b.n_tokens) break;
    int r = llama_decode(x, b); if (r) { fprintf(stderr, "decode %d\n", r); return 4; }
    for (auto& s : S) if (s.on && s.idx >= 0) { float* L = llama_get_logits_ith(x, s.idx); llama_token t = std::max_element(L, L + nv) - L; tg++;
        if (llama_vocab_is_eog(v, t)) { finish(s, "ok"); continue; } s.out += piece(v, t); s.gen++; s.next = t; if (s.gen >= s.maxn) finish(s, "max"); }
    double n = sec(); if (n - last > 20) { last = n; fprintf(stderr, "%.0f s: %ld fertig, %.1f Tok/s neu, %.1f Tok/s gelesen\n", n, done, tg / (n - tstart), tp / (n - tstart)); }
  }
  double n = sec(); fprintf(stderr, "Ende %.0f s: %ld fertig, %ld neu (%.1f/s), %ld gelesen\n", n, done, tg, tg / (n - tstart), tp);
  fclose(out); return 0;
}
