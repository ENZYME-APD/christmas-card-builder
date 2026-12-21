/* Minimal animated GIF89a encoder, no dependencies.
 * Global 255-colour palette (median cut), ordered dithering (stable between frames),
 * unchanged pixels become transparent and each frame is cropped to what changed.
 * GifEncoder.encode(frames, width, height, delayCs) -> Blob
 *   frames: array of Uint8ClampedArray (RGBA, width*height*4) */
(function(root){
const BAYER = [0,32,8,40,2,34,10,42,48,16,56,24,50,18,58,26,12,44,4,36,14,46,6,38,60,28,52,20,62,30,54,22,
  3,35,11,43,1,33,9,41,51,19,59,27,49,17,57,25,15,47,7,39,13,45,5,37,63,31,55,23,61,29,53,21];
const DITHER = 0.28;           // strength of the ordered dither (about +/- 9 levels)
const NCOL = 255;              // palette entries; index 255 is the transparent slot

function expand5(v){ return (v << 3) | (v >> 2); }

function buildPalette(frames){
  const hist = new Uint32Array(32768);
  for(const f of frames){
    for(let i = 0; i < f.length; i += 12){            // sample every 3rd pixel
      hist[((f[i] >> 3) << 10) | ((f[i+1] >> 3) << 5) | (f[i+2] >> 3)]++;
    }
  }
  const all = [];
  for(let c = 0; c < 32768; c++) if(hist[c]) all.push(c);
  const boxes = [{ids: all, pop: all.reduce((s,c)=>s+hist[c],0)}];
  while(boxes.length < NCOL){
    let bi = -1, best = 0;
    boxes.forEach((b,i)=>{ if(b.ids.length > 1 && b.pop > best){ best = b.pop; bi = i; } });
    if(bi < 0) break;
    const b = boxes[bi];
    let rmin=31,rmax=0,gmin=31,gmax=0,bmin=31,bmax=0;
    for(const c of b.ids){
      const r=c>>10, g=(c>>5)&31, bl=c&31;
      if(r<rmin)rmin=r; if(r>rmax)rmax=r; if(g<gmin)gmin=g; if(g>gmax)gmax=g; if(bl<bmin)bmin=bl; if(bl>bmax)bmax=bl;
    }
    const rr=rmax-rmin, gr=gmax-gmin, br=bmax-bmin;
    const sh = (rr>=gr && rr>=br) ? 10 : (gr>=br ? 5 : 0);
    b.ids.sort((p,q)=> ((p>>sh)&31) - ((q>>sh)&31));
    let acc = 0, cut = 0;
    for(let i = 0; i < b.ids.length - 1; i++){ acc += hist[b.ids[i]]; cut = i + 1; if(acc >= b.pop/2) break; }
    const a = b.ids.slice(0, cut), c2 = b.ids.slice(cut);
    const pa = a.reduce((s,c)=>s+hist[c],0);
    boxes[bi] = {ids: a, pop: pa};
    boxes.push({ids: c2, pop: b.pop - pa});
  }
  const pal = new Uint8Array(256 * 3);
  boxes.forEach((b,i)=>{
    let r=0,g=0,bl=0;
    for(const c of b.ids){ const w = hist[c]; r+=(c>>10)*w; g+=((c>>5)&31)*w; bl+=(c&31)*w; }
    const n = b.pop || 1;
    pal[i*3]   = expand5(Math.round(r/n));
    pal[i*3+1] = expand5(Math.round(g/n));
    pal[i*3+2] = expand5(Math.round(bl/n));
  });
  return {pal, count: boxes.length};
}

function makeQuantizer(pal, count){
  const lut = new Int16Array(32768).fill(-1);
  function nearest(key){
    const r = expand5(key >> 10), g = expand5((key >> 5) & 31), b = expand5(key & 31);
    let bi = 0, bd = Infinity;
    for(let i = 0; i < count; i++){
      const dr = pal[i*3]-r, dg = pal[i*3+1]-g, db = pal[i*3+2]-b;
      const d = dr*dr*2 + dg*dg*4 + db*db*3;           // rough perceptual weights
      if(d < bd){ bd = d; bi = i; }
    }
    return bi;
  }
  return function quantize(f, w, h){
    const out = new Uint8Array(w * h);
    let p = 0;
    for(let y = 0; y < h; y++){
      for(let x = 0; x < w; x++, p++){
        const d = (BAYER[((y&7)<<3)|(x&7)] - 31.5) * DITHER;
        let r = f[p*4]+d, g = f[p*4+1]+d, b = f[p*4+2]+d;
        r = r<0?0:r>255?255:r; g = g<0?0:g>255?255:g; b = b<0?0:b>255?255:b;
        const key = ((r|0)>>3<<10) | ((g|0)>>3<<5) | ((b|0)>>3);
        let v = lut[key];
        if(v < 0){ v = nearest(key); lut[key] = v; }
        out[p] = v;
      }
    }
    return out;
  };
}

function lzw(data){
  const MIN = 8, CLEAR = 1 << MIN, EOI = CLEAR + 1;
  const out = [];
  let cur = 0, bits = 0, size = MIN + 1, next = EOI + 1;
  const dict = new Map();
  function put(code){
    cur |= code << bits; bits += size;
    while(bits >= 8){ out.push(cur & 255); cur >>>= 8; bits -= 8; }
    if(next > (1 << size) - 1 && size < 12) size++;
  }
  function reset(){ dict.clear(); next = EOI + 1; size = MIN + 1; }
  put(CLEAR);
  let prefix = data[0];
  for(let i = 1; i < data.length; i++){
    const k = data[i], key = (prefix << 8) | k;
    const v = dict.get(key);
    if(v !== undefined){ prefix = v; continue; }
    put(prefix);
    if(next < 4096){ dict.set(key, next++); }
    else { put(CLEAR); reset(); }
    prefix = k;
  }
  put(prefix);
  put(EOI);
  if(bits > 0) out.push(cur & 255);
  return out;
}

function encode(frames, w, h, delayCs){
  const {pal, count} = buildPalette(frames);
  const quantize = makeQuantizer(pal, count);
  const bytes = [];
  const u16 = v => bytes.push(v & 255, (v >> 8) & 255);
  const str = s => { for(let i = 0; i < s.length; i++) bytes.push(s.charCodeAt(i)); };
  str('GIF89a'); u16(w); u16(h); bytes.push(0xF7, 0, 0);
  for(let i = 0; i < 768; i++) bytes.push(pal[i]);
  bytes.push(0x21, 0xFF, 0x0B); str('NETSCAPE2.0'); bytes.push(3, 1, 0, 0, 0);   // loop forever

  let prev = null;
  for(let n = 0; n < frames.length; n++){
    const idx = quantize(frames[n], w, h);
    let x0 = 0, y0 = 0, x1 = w - 1, y1 = h - 1;
    let pix;
    if(prev){
      x0 = w; y0 = h; x1 = -1; y1 = -1;
      for(let y = 0; y < h; y++) for(let x = 0; x < w; x++){
        if(idx[y*w+x] !== prev[y*w+x]){
          if(x < x0) x0 = x; if(x > x1) x1 = x; if(y < y0) y0 = y; if(y > y1) y1 = y;
        }
      }
      if(x1 < 0){ x0 = y0 = x1 = y1 = 0; }              // identical frame: 1 transparent pixel
      const cw = x1 - x0 + 1, ch = y1 - y0 + 1;
      pix = new Uint8Array(cw * ch);
      for(let y = 0; y < ch; y++) for(let x = 0; x < cw; x++){
        const i = (y0+y)*w + (x0+x);
        pix[y*cw+x] = idx[i] === prev[i] ? 255 : idx[i];   // 255 = transparent, keep previous pixel
      }
    } else pix = idx;
    const cw = x1 - x0 + 1, ch = y1 - y0 + 1;
    bytes.push(0x21, 0xF9, 0x04, prev ? (1 << 2) | 1 : (1 << 2), delayCs & 255, (delayCs >> 8) & 255, 255, 0);
    bytes.push(0x2C); u16(x0); u16(y0); u16(cw); u16(ch); bytes.push(0);
    bytes.push(8);
    const data = lzw(pix);
    for(let i = 0; i < data.length; i += 255){
      const chunk = data.slice(i, i + 255);
      bytes.push(chunk.length); for(const b of chunk) bytes.push(b);
    }
    bytes.push(0);
    prev = idx;
  }
  bytes.push(0x3B);
  return new Blob([new Uint8Array(bytes)], {type: 'image/gif'});
}

root.GifEncoder = {encode};
})(window);
