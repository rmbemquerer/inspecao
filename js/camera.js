// Câmera dentro do app. Pede a maior resolução que o aparelho entregar.
// No Android (Chrome) usa ImageCapture, que tira a foto na resolução total do sensor.
// No iPhone (Safari) a foto sai do próprio vídeo, na resolução máxima que o iOS libera
// para a câmera do navegador. Para resolução total no iPhone existe o botão
// "Câmera do celular", que abre a câmera nativa.

let stream = null;
let track = null;
let captura = null;
let capacidades = null;
let lanternaLigada = false;

export async function abrir(video) {
  fechar();
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    throw new Error('Este navegador não libera a câmera para o app.');
  }
  const pedidos = [
    { facingMode: { ideal: 'environment' }, width: { ideal: 4032 }, height: { ideal: 3024 } },
    { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 } },
    { facingMode: { ideal: 'environment' } },
  ];
  let erro = null;
  for (const video_ of pedidos) {
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: video_ });
      break;
    } catch (e) { erro = e; }
  }
  if (!stream) throw erro || new Error('Não foi possível abrir a câmera.');
  track = stream.getVideoTracks()[0];
  video.srcObject = stream;
  video.setAttribute('playsinline', '');
  video.muted = true;
  await video.play().catch(() => {});
  await esperarDimensoes(video);
  captura = null;
  capacidades = null;
  if ('ImageCapture' in window) {
    try {
      captura = new window.ImageCapture(track);
      capacidades = await captura.getPhotoCapabilities();
    } catch (e) { captura = null; }
  }
  lanternaLigada = false;
  return resolucao(video);
}

function esperarDimensoes(video) {
  return new Promise((ok) => {
    if (video.videoWidth) return ok();
    const fim = () => { video.removeEventListener('loadedmetadata', fim); ok(); };
    video.addEventListener('loadedmetadata', fim);
    setTimeout(ok, 2500);
  });
}

export function resolucao(video) {
  if (capacidades && capacidades.imageWidth && capacidades.imageWidth.max) {
    return { w: capacidades.imageWidth.max, h: capacidades.imageHeight ? capacidades.imageHeight.max : 0, nativa: true };
  }
  return { w: video.videoWidth || 0, h: video.videoHeight || 0, nativa: false };
}

export function temLanterna() {
  try {
    const c = track && track.getCapabilities ? track.getCapabilities() : {};
    return !!c.torch;
  } catch (e) { return false; }
}

export async function alternarLanterna() {
  if (!track) return false;
  lanternaLigada = !lanternaLigada;
  try { await track.applyConstraints({ advanced: [{ torch: lanternaLigada }] }); } catch (e) { lanternaLigada = false; }
  return lanternaLigada;
}

export async function fotografar(video) {
  if (captura) {
    try {
      const opcoes = {};
      if (capacidades && capacidades.imageWidth) {
        opcoes.imageWidth = capacidades.imageWidth.max;
        if (capacidades.imageHeight) opcoes.imageHeight = capacidades.imageHeight.max;
      }
      if (lanternaLigada) opcoes.fillLightMode = 'flash';
      const blob = await captura.takePhoto(opcoes);
      const dims = await dimensoes(blob);
      return { blob, ...dims };
    } catch (e) { /* cai para o quadro do vídeo */ }
  }
  const w = video.videoWidth;
  const h = video.videoHeight;
  if (!w || !h) throw new Error('A câmera ainda não está pronta.');
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.getContext('2d').drawImage(video, 0, 0, w, h);
  const blob = await new Promise((ok) => canvas.toBlob(ok, 'image/jpeg', 0.95));
  canvas.width = canvas.height = 0;
  return { blob, w, h };
}

export function fechar() {
  if (stream) stream.getTracks().forEach((t) => t.stop());
  stream = null;
  track = null;
  captura = null;
  lanternaLigada = false;
}

export async function dimensoes(blob) {
  try {
    const bmp = await createImageBitmap(blob);
    const d = { w: bmp.width, h: bmp.height };
    bmp.close && bmp.close();
    return d;
  } catch (e) {
    return new Promise((ok) => {
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => { ok({ w: img.naturalWidth, h: img.naturalHeight }); URL.revokeObjectURL(url); };
      img.onerror = () => { ok({ w: 0, h: 0 }); URL.revokeObjectURL(url); };
      img.src = url;
    });
  }
}

// Miniatura de até 320 px para as listas. A foto original não é alterada.
export async function miniatura(blob, lado = 320) {
  let fonte;
  let w;
  let h;
  let url = null;
  try {
    fonte = await createImageBitmap(blob);
    w = fonte.width;
    h = fonte.height;
  } catch (e) {
    url = URL.createObjectURL(blob);
    fonte = await new Promise((ok, falha) => {
      const img = new Image();
      img.onload = () => ok(img);
      img.onerror = falha;
      img.src = url;
    });
    w = fonte.naturalWidth;
    h = fonte.naturalHeight;
  }
  const escala = Math.min(1, lado / Math.max(w, h));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * escala));
  c.height = Math.max(1, Math.round(h * escala));
  c.getContext('2d').drawImage(fonte, 0, 0, c.width, c.height);
  if (fonte.close) fonte.close();
  if (url) URL.revokeObjectURL(url);
  const out = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.8));
  c.width = c.height = 0;
  return out;
}
