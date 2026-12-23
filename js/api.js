// Conversa com o servidor (Apps Script publicado como app da web).
// Tudo vai por POST com o corpo em texto, para o navegador não exigir permissão extra (CORS).

let cfg = { url: '', chave: '' };

export function configurar(c) { cfg = { url: (c.url || '').trim(), chave: (c.chave || '').trim() }; }
export function configurado() { return !!(cfg.url && cfg.chave); }

export async function chamar(acao, dados = {}, tempoMs = 45000) {
  if (!configurado()) throw new Error('Servidor não configurado');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), tempoMs);
  try {
    const resp = await fetch(cfg.url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ ...dados, acao, token: cfg.chave }),
      redirect: 'follow',
      signal: ctrl.signal,
    });
    if (!resp.ok) throw new Error('Servidor respondeu ' + resp.status);
    const texto = await resp.text();
    let j;
    try { j = JSON.parse(texto); } catch (e) { throw new Error('Resposta inesperada do servidor'); }
    if (!j.ok) throw new Error(j.erro || 'Erro no servidor');
    return j;
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('Tempo esgotado (internet lenta)');
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

export function blobParaBase64(blob) {
  return new Promise((ok, falha) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).split(',')[1] || '');
    r.onerror = () => falha(r.error);
    r.readAsDataURL(blob);
  });
}
