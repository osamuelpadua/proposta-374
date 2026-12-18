
(function (global) {
  'use strict';
  var MAX_ENTRADA = 20 * 1024 * 1024, MAX_PIXELS = 40e6, MAX_SAIDA = 3 * 1024 * 1024;
  var LADO = 2048, QUALIDADE = 0.82, LADO_MINIMO = 320;
  var TIPOS = ['image/jpeg', 'image/png', 'image/webp'];

  function carregar(file) {
    var url = URL.createObjectURL(file), img = new Image();
    img.src = url;
    // O navegador aplica a orientação da câmera (EXIF) ao ler e ao desenhar.
    return img.decode().then(function () { return img; }, function () {
      throw new Error('Não foi possível ler esta imagem. Selecione outro arquivo.');
    }).finally(function () { URL.revokeObjectURL(url); });
  }
  function desenhar(img, w, h) {
    var canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    var ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, w, h);
    return canvas;
  }
  function transparente(canvas) {
    var data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
    for (var i = 3; i < data.length; i += 4) if (data[i] < 255) return true;
    return false;
  }
  function blob(canvas, tipo) {
    return new Promise(function (resolve, reject) {
      canvas.toBlob(function (b) {
        if (b) resolve(b);
        else reject(new Error('Não foi possível preparar esta imagem. Tente novamente.'));
      }, tipo, tipo === 'image/jpeg' ? QUALIDADE : undefined);
    });
  }
  function nome(original, tipo) {
    var base = String(original || 'foto').replace(/\.[^.]+$/, '') || 'foto';
    return base + (tipo === 'image/png' ? '.png' : '.jpg');
  }

  global.crmImagem = {
    MAX_ENTRADA: MAX_ENTRADA,
    aceita: function (file) { return !!file && TIPOS.includes(file.type); },
    preparar: async function (file) {
      if (file.size > MAX_ENTRADA) throw new Error('A foto pode ter até 20 MB.');
      var img = await carregar(file), w0 = img.naturalWidth, h0 = img.naturalHeight;
      if (!w0 || !h0) throw new Error('Não foi possível ler esta imagem. Selecione outro arquivo.');
      if (w0 * h0 > MAX_PIXELS) throw new Error('A foto pode ter até 40 megapixels.');
      var escala = Math.min(1, LADO / Math.max(w0, h0)), tipo = null, saida;
      for (;;) {
        var w = Math.max(1, Math.round(w0 * escala)), h = Math.max(1, Math.round(h0 * escala));
        var canvas = desenhar(img, w, h);
        if (!tipo) tipo = file.type !== 'image/jpeg' && transparente(canvas) ? 'image/png' : 'image/jpeg';
        saida = await blob(canvas, tipo);
        canvas.width = canvas.height = 0;
        if (saida.size <= MAX_SAIDA) break;
        // Reduz pelo excesso de bytes (área ~ tamanho), com folga.
        escala *= Math.min(0.9, Math.sqrt(MAX_SAIDA / saida.size) * 0.95);
        if (Math.max(w0, h0) * escala < LADO_MINIMO) throw new Error('Não foi possível reduzir esta imagem para 3 MB. Selecione outra.');
      }
      // O original só é trocado quando a versão preparada é menor.
      if (file.size <= MAX_SAIDA && saida.size >= file.size) return file;
      return new File([saida], nome(file.name, tipo), { type: tipo, lastModified: Date.now() });
    },
  };
})(window);
