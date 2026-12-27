(function(){
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const ctx = c.getContext('2d');
  // 深綠背景
  ctx.fillStyle = '#2d6a4f';
  const r = 100;
  ctx.beginPath();
  ctx.moveTo(r,0);ctx.lineTo(512-r,0);ctx.arcTo(512,0,512,r,r);
  ctx.lineTo(512,512-r);ctx.arcTo(512,512,512-r,512,r);
  ctx.lineTo(r,512);ctx.arcTo(0,512,0,512-r,r);
  ctx.lineTo(0,r);ctx.arcTo(0,0,r,0,r);
  ctx.closePath();ctx.fill();
  // 龍蝦 emoji
  ctx.font = '300px serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('🦞', 256, 256);
  document.getElementById('apple-icon').href = c.toDataURL('image/png');
})();
