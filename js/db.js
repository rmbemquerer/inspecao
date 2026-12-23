// Armazenamento no próprio celular (IndexedDB). Tudo fica guardado aqui até ser enviado,
// e continua aqui sem internet. As fotos são guardadas no tamanho original.
//
// Lojas:
//   kv         configurações e dados baixados (checklist, inspeções...)
//   anotacoes  anotações feitas no app
//   fotos      dados de cada foto (sem a imagem)
//   blobs      a imagem original de cada foto
//   thumbs     miniatura de cada foto, para mostrar nas listas
//   remotas    anotações que já estavam na planilha (feitas no AppSheet), por inspeção
//   elevadores elevadores cadastrados ou editados no app
//   inspecoes  edifícios (inspeções) cadastrados no app

const NOME = 'inspecao-meuelevador';
const VERSAO = 2;
const LOJAS = { kv: 'k', anotacoes: 'id', fotos: 'id', blobs: 'id', thumbs: 'id', remotas: 'id', elevadores: 'id', inspecoes: 'id' };
let banco = null;

export function abrir() {
  return new Promise((ok, falha) => {
    const req = indexedDB.open(NOME, VERSAO);
    req.onupgradeneeded = () => {
      const d = req.result;
      for (const [loja, chave] of Object.entries(LOJAS)) {
        if (!d.objectStoreNames.contains(loja)) d.createObjectStore(loja, { keyPath: chave });
      }
    };
    req.onsuccess = () => { banco = req.result; ok(banco); };
    req.onerror = () => falha(req.error);
  });
}

function transacao(lojas, modo, fn) {
  return new Promise((ok, falha) => {
    const t = banco.transaction(lojas, modo);
    let resultado;
    const r = fn(t);
    if (r && 'onsuccess' in r) r.onsuccess = () => { resultado = r.result; };
    t.oncomplete = () => ok(resultado);
    t.onerror = () => falha(t.error);
    t.onabort = () => falha(t.error || new Error('Gravação cancelada'));
  });
}

export const ler = (loja, id) => transacao(loja, 'readonly', (t) => t.objectStore(loja).get(id));
export const todos = (loja) => transacao(loja, 'readonly', (t) => t.objectStore(loja).getAll());
export const gravar = (loja, obj) => transacao(loja, 'readwrite', (t) => t.objectStore(loja).put(obj));
export const apagar = (loja, id) => transacao(loja, 'readwrite', (t) => t.objectStore(loja).delete(id));

// Grava a foto inteira de uma vez: dados, imagem original e miniatura.
export function gravarFoto(meta, blob, thumb) {
  return transacao(['fotos', 'blobs', 'thumbs'], 'readwrite', (t) => {
    t.objectStore('fotos').put(meta);
    t.objectStore('blobs').put({ id: meta.id, blob });
    if (thumb) t.objectStore('thumbs').put({ id: meta.id, blob: thumb });
  });
}

export function apagarFoto(id) {
  return transacao(['fotos', 'blobs', 'thumbs'], 'readwrite', (t) => {
    t.objectStore('fotos').delete(id);
    t.objectStore('blobs').delete(id);
    t.objectStore('thumbs').delete(id);
  });
}

export async function kvLer(k, padrao) {
  const r = await ler('kv', k);
  return r ? r.v : padrao;
}
export const kvGravar = (k, v) => gravar('kv', { k, v });

// Troca as anotações remotas de uma inspeção pelas que vieram do servidor.
export function trocarRemotas(inspecaoId, lista) {
  return transacao('remotas', 'readwrite', (t) => {
    const loja = t.objectStore('remotas');
    const req = loja.openCursor();
    req.onsuccess = () => {
      const c = req.result;
      if (c) {
        if (c.value.inspecaoId === inspecaoId) c.delete();
        c.continue();
      } else {
        for (const r of lista) loja.put(r);
      }
    };
  });
}
