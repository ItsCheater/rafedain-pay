/* image.js — client-side compression before upload. */
(function(global){
  'use strict';

  async function compressImage(file, opts){
    opts = opts || {};
    var maxDim = opts.maxDim || 1280;
    var quality = opts.quality || 0.75;

    if (!file || !file.type || file.type.indexOf('image/') !== 0){
      return { blob: file, dataUrl: null, width: 0, height: 0 };
    }

    var bmp;
    try {
      bmp = await createImageBitmap(file);
    } catch (e) {
      // fallback: draw via <img>
      bmp = await new Promise(function(resolve, reject){
        var img = new Image();
        img.onload = function(){ resolve(img); };
        img.onerror = reject;
        img.src = URL.createObjectURL(file);
      });
    }

    var w = bmp.width, h = bmp.height;
    var scale = Math.min(1, maxDim / Math.max(w, h));
    var tw = Math.max(1, Math.round(w * scale));
    var th = Math.max(1, Math.round(h * scale));

    var canvas = document.createElement('canvas');
    canvas.width = tw; canvas.height = th;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, tw, th);
    ctx.drawImage(bmp, 0, 0, tw, th);

    var blob = await new Promise(function(resolve){
      canvas.toBlob(function(b){ resolve(b); }, 'image/jpeg', quality);
    });

    if (!blob) blob = file;

    var dataUrl = canvas.toDataURL('image/jpeg', quality);

    if (bmp.close) bmp.close();

    return { blob: blob, dataUrl: dataUrl, width: tw, height: th };
  }

  global.ImageUtil = { compressImage: compressImage };

})(window);