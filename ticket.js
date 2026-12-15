/**
 * 《宇宙星历 · 生日星海》高分辨率星际生日登机牌生成器
 * 基于离屏 HTML5 Canvas 绘制深空烫金风 3:4 竖版纪念卡，输出 DataURL 供长按保存或下载
 */
export function generateBoardingPass({
  friendName,
  stats,
  lucky,
  wishText,
  stars,
  litOrder
}) {
  const W = 900;
  const H = 1280;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // 1. 深空渐层底色
  const bgGrad = ctx.createLinearGradient(0, 0, W * 0.4, H);
  bgGrad.addColorStop(0, '#0d1534');
  bgGrad.addColorStop(0.45, '#070b1e');
  bgGrad.addColorStop(1, '#030510');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // 柔光星云晕染
  const nebula1 = ctx.createRadialGradient(W * 0.82, H * 0.16, 10, W * 0.82, H * 0.16, 360);
  nebula1.addColorStop(0, 'rgba(166, 124, 255, 0.22)');
  nebula1.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = nebula1;
  ctx.fillRect(0, 0, W, H);

  const nebula2 = ctx.createRadialGradient(W * 0.18, H * 0.72, 10, W * 0.18, H * 0.72, 380);
  nebula2.addColorStop(0, 'rgba(106, 212, 255, 0.15)');
  nebula2.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = nebula2;
  ctx.fillRect(0, 0, W, H);

  // 细密背景星点
  for (let i = 0; i < 130; i++) {
    const sx = (Math.sin(i * 12.9898) * 43758.5453 % 1 + 1) % 1 * W;
    const sy = (Math.sin(i * 78.233) * 23421.631 % 1 + 1) % 1 * H;
    const sr = (i % 5 === 0) ? 1.8 : 1.0;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(245, 211, 142, 0.65)' : 'rgba(255, 252, 246, 0.42)';
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. 烫金外框与登机牌票面装饰
  const pad = 42;
  const gold = '#f5d38e';
  const goldSoft = 'rgba(245, 211, 142, 0.32)';
  const white = '#fffcf6';
  const sub = 'rgba(212, 224, 248, 0.72)';

  ctx.strokeStyle = goldSoft;
  ctx.lineWidth = 2;
  roundRect(ctx, pad, pad, W - pad * 2, H - pad * 2, 28);
  ctx.stroke();

  // 内框微光细线
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 1;
  roundRect(ctx, pad + 12, pad + 12, W - (pad + 12) * 2, H - (pad + 12) * 2, 20);
  ctx.stroke();

  // 3. 顶部航班编号与日期
  ctx.fillStyle = gold;
  ctx.font = '500 22px "Helvetica Neue", "PingFang SC", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`FLIGHT NO. HBD-${stats.year}`, 82, 110);

  ctx.fillStyle = sub;
  ctx.textAlign = 'right';
  ctx.fillText(`STAR DATE · ${stats.dateLabel}`, W - 82, 110);

  // 顶部分割线
  ctx.strokeStyle = 'rgba(245, 211, 142, 0.25)';
  ctx.beginPath();
  ctx.moveTo(82, 134);
  ctx.lineTo(W - 82, 134);
  ctx.stroke();

  // 4. 乘客信息与公转航程
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(245, 211, 142, 0.72)';
  ctx.font = '400 18px "Helvetica Neue", "PingFang SC", sans-serif';
  ctx.fillText('PASSENGER · 星际旅人', 82, 186);

  ctx.fillStyle = white;
  ctx.font = '500 52px "PingFang SC", "Hiragino Sans GB", sans-serif';
  ctx.fillText(friendName, 82, 248);

  // 右侧公转徽章
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(106, 212, 255, 0.85)';
  ctx.font = '400 18px "Helvetica Neue", "PingFang SC", sans-serif';
  ctx.fillText('SOLAR ORBIT', W - 82, 186);

  ctx.fillStyle = gold;
  ctx.font = '600 44px "Helvetica Neue", "PingFang SC", sans-serif';
  ctx.fillText(`第 ${stats.orbits} 圈`, W - 82, 244);

  // 三栏遥测数据盒
  const boxY = 282;
  const boxH = 88;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.lineWidth = 1;
  roundRect(ctx, 82, boxY, W - 164, boxH, 16);
  ctx.fill();
  ctx.stroke();

  const metrics = [
    { label: '出发坐标', val: 'EARTH' },
    { label: '星际漫游', val: `${stats.days.toLocaleString()} 天` },
    { label: '绕日里程', val: `约 ${stats.distanceBillionKm} 亿公里` }
  ];
  const colW = (W - 164) / 3;
  metrics.forEach((m, idx) => {
    const cx = 82 + colW * idx + colW / 2;
    ctx.textAlign = 'center';
    ctx.fillStyle = sub;
    ctx.font = '300 18px "PingFang SC", sans-serif';
    ctx.fillText(m.label, cx, boxY + 33);
    ctx.fillStyle = white;
    ctx.font = '500 22px "Helvetica Neue", "PingFang SC", sans-serif';
    ctx.fillText(m.val, cx, boxY + 66);
  });

  // 5. 程序化专属星座连线微缩图
  const mapTop = 406;
  const mapH = 264;
  ctx.fillStyle = 'rgba(6, 11, 28, 0.65)';
  ctx.strokeStyle = 'rgba(245, 211, 142, 0.22)';
  roundRect(ctx, 82, mapTop, W - 164, mapH, 20);
  ctx.fill();
  ctx.stroke();

  // 星图坐标圆环装饰
  const mapCx = W / 2;
  const mapCy = mapTop + mapH / 2;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.lineWidth = 1;
  [54, 98].forEach((r) => {
    ctx.beginPath();
    ctx.arc(mapCx, mapCy, r, 0, Math.PI * 2);
    ctx.stroke();
  });

  // 6 颗星在卡片内的优雅星图坐标
  const starPts = [
    { x: mapCx - 230, y: mapCy - 35 },
    { x: mapCx - 120, y: mapCy + 58 },
    { x: mapCx - 15,  y: mapCy - 66 },
    { x: mapCx + 95,  y: mapCy + 34 },
    { x: mapCx + 195, y: mapCy - 48 },
    { x: mapCx + 255, y: mapCy + 42 }
  ];
  const order = litOrder && litOrder.length === 6 ? litOrder : [0, 1, 2, 3, 4, 5];

  // 连线流光
  ctx.save();
  ctx.strokeStyle = 'rgba(245, 211, 142, 0.72)';
  ctx.lineWidth = 2;
  ctx.shadowColor = '#f5d38e';
  ctx.shadowBlur = 12;
  ctx.beginPath();
  order.forEach((starIdx, step) => {
    const pt = starPts[starIdx % starPts.length];
    if (step === 0) ctx.moveTo(pt.x, pt.y);
    else ctx.lineTo(pt.x, pt.y);
  });
  ctx.stroke();
  ctx.restore();

  // 绘制星点与星名
  starPts.forEach((pt, idx) => {
    const glow = ctx.createRadialGradient(pt.x, pt.y, 1, pt.x, pt.y, 18);
    glow.addColorStop(0, '#fff9e8');
    glow.addColorStop(0.4, 'rgba(245, 211, 142, 0.65)');
    glow.addColorStop(1, 'rgba(245, 211, 142, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 18, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fffdf5';
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 4.2, 0, Math.PI * 2);
    ctx.fill();

    const label = stars[idx]?.title || `STAR ${idx + 1}`;
    ctx.fillStyle = 'rgba(235, 240, 255, 0.78)';
    ctx.font = '300 16px "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, pt.x, pt.y + (idx % 2 === 0 ? -16 : 26));
  });

  // 6. 随机好运签文（大号衬线体关键词）
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(245, 211, 142, 0.75)';
  ctx.font = '400 18px "Helvetica Neue", "PingFang SC", sans-serif';
  ctx.fillText('— 新岁星运签文 · FORTUNE KEYWORD —', W / 2, 728);

  ctx.save();
  ctx.fillStyle = gold;
  ctx.shadowColor = 'rgba(245, 211, 142, 0.45)';
  ctx.shadowBlur = 18;
  ctx.font = '600 72px "Songti SC", "STSong", "Noto Serif SC", Georgia, serif';
  ctx.fillText(lucky.word, W / 2, 818);
  ctx.restore();

  ctx.fillStyle = white;
  ctx.font = '300 24px "PingFang SC", sans-serif';
  ctx.fillText(lucky.note, W / 2, 868);

  // 7. 登机牌虚线撕口与两侧半圆缺口
  const tearY = 928;
  ctx.save();
  ctx.setLineDash([8, 8]);
  ctx.strokeStyle = 'rgba(245, 211, 142, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(pad + 22, tearY);
  ctx.lineTo(W - pad - 22, tearY);
  ctx.stroke();
  ctx.restore();

  // 两侧缺口
  ctx.fillStyle = '#040714';
  ctx.beginPath();
  ctx.arc(pad, tearY, 18, 0, Math.PI * 2);
  ctx.arc(W - pad, tearY, 18, 0, Math.PI * 2);
  ctx.fill();

  // 8. 许下的心愿
  const finalWish = (wishText && wishText.trim())
    ? `「${wishText.trim()}」`
    : '「愿你岁岁常欢愉，万事皆胜意」';

  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(106, 212, 255, 0.8)';
  ctx.font = '400 17px "Helvetica Neue", "PingFang SC", sans-serif';
  ctx.fillText('STARLIGHT WISH · 专属心愿存档', W / 2, 982);

  ctx.fillStyle = white;
  ctx.font = '300 24px "PingFang SC", sans-serif';
  ctx.fillText(truncateText(ctx, finalWish, W - 180), W / 2, 1026);

  // 9. 底部精致条形码装饰
  const barY = 1074;
  const barH = 72;
  const barW = 540;
  let bx = (W - barW) / 2;
  const seedStr = `${friendName}-${stats.orbits}-${stats.days}-${lucky.word}`;
  let hash = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    hash ^= seedStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  ctx.fillStyle = 'rgba(245, 211, 142, 0.82)';
  let step = 0;
  while (bx < (W + barW) / 2) {
    hash = Math.imul(hash ^ (step * 2654435761), 1597334677);
    const w = 2 + (Math.abs(hash) % 5);
    const gap = 2 + (Math.abs(hash >> 3) % 4);
    if (bx + w <= (W + barW) / 2) {
      ctx.fillRect(bx, barY, w, barH);
    }
    bx += w + gap;
    step++;
  }

  ctx.fillStyle = sub;
  ctx.font = '400 17px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`COSMOS-${stats.year}-ORBIT${String(stats.orbits).padStart(2, '0')}-STARLIGHT`, W / 2, 1184);

  return canvas.toDataURL('image/png');
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function truncateText(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let s = text;
  while (s.length > 2 && ctx.measureText(s + '…').width > maxWidth) {
    s = s.slice(0, -1);
  }
  return s + '…';
}
