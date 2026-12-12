/* image.js — client-side compression before upload. */
(function (global) {
  'use strict';

  function fileToDataUrl(file) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () { resolve(r.result); };
      r.onerror = reject;
      r.readAsDataURL(file);
    });
  }

  async function compressImage(file, opts) {
    opts = opts || {};
    var maxDim = opts.maxDim || 1280;
    var quality = opts.quality || 0.78;

    if (!file) return { blob: null, dataUrl: null, width: 0, height: 0 };

    if (!file.type || file.type.indexOf('image/') !== 0) {
      return { blob: file, dataUrl: await fileToDataUrl(file), width: 0, height: 0 };
    }

    var source;
    try {
      source = await createImageBitmap(file);
    } catch (e) {
      source = await new Promise(function (resolve, reject) {
        var img = new Image();
        img.onload = function () { resolve(img); };
        img.onerror = reject;
        img.src = URL.createObjectURL(file);
      });
    }

    var w = source.width;
    var h = source.height;
    var scale = Math.min(1, maxDim / Math.max(w, h));
    var tw = Math.max(1, Math.round(w * scale));
    var th = Math.max(1, Math.round(h * scale));

    var canvas = document.createElement('canvas');
    canvas.width = tw;
    canvas.height = th;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, tw, th);
    ctx.drawImage(source, 0, 0, tw, th);

    var blob = await new Promise(function (resolve) {
      canvas.toBlob(function (b) { resolve(b); }, 'image/jpeg', quality);
    });
    var dataUrl = canvas.toDataURL('image/jpeg', quality);
    if (!blob) blob = file;
    if (source.close) source.close();

    return { blob: blob, dataUrl: dataUrl, width: tw, height: th };
  }

  global.ImageUtil = { compressImage: compressImage, fileToDataUrl: fileToDataUrl };
})(window);
