/**
 * 《宇宙星历 · 生日星海》纯 Web Audio API 音频合成引擎
 * 零外部音频文件：包含宇宙氛围 Pad、五声音阶星辰风铃、跃迁/烟花滤波噪声、八音盒编曲与麦克风吹气检测
 */
export class CosmicAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.musicBus = null;
    this.analyser = null;
    this.freqData = null;
    this.reverbNode = null;

    this.padNodes = null;
    this.muted = false;
    this.isPlayingSong = false;
    this.songTimer = null;
    this.noteIndex = 0;

    // 麦克风吹气检测资源
    this.micStream = null;
    this.micSource = null;
    this.micAnalyser = null;
    this.micData = null;
    this.micRaf = null;

    // 中国五声音阶（C5, D5, E5, G5, A5, C6）用于 6 颗星辰递增和弦
    this.pentatonic = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];

    // 柔和八音盒版《生日快乐歌》(F 大调)
    // [主旋律Hz, 和弦根音Hz, 三音Hz, 拍数]
    this.birthdayScore = [
      [261.63, 174.61, 220.0, 0.75], [261.63, 0, 0, 0.25], [293.66, 174.61, 220.0, 1.0],
      [261.63, 0, 0, 1.0], [349.23, 220.0, 261.63, 1.0], [329.63, 196.0, 261.63, 2.0],

      [261.63, 196.0, 261.63, 0.75], [261.63, 0, 0, 0.25], [293.66, 196.0, 261.63, 1.0],
      [261.63, 0, 0, 1.0], [392.0, 220.0, 261.63, 1.0], [349.23, 174.61, 220.0, 2.0],

      [261.63, 174.61, 220.0, 0.75], [261.63, 0, 0, 0.25], [523.25, 261.63, 329.63, 1.0],
      [440.0, 220.0, 261.63, 1.0], [349.23, 174.61, 220.0, 1.0], [329.63, 196.0, 261.63, 1.0],
      [293.66, 233.08, 293.66, 1.6],

      [466.16, 233.08, 293.66, 0.75], [466.16, 0, 0, 0.25], [440.0, 220.0, 261.63, 1.0],
      [349.23, 174.61, 220.0, 1.0], [392.0, 196.0, 261.63, 1.0], [349.23, 174.61, 220.0, 2.4]
    ];
  }

  /**
   * 在用户首次点击手势中解锁音频上下文
   */
  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.8;

      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = 1.0;

      // 实时频谱分析节点（驱动 3D 粒子音频律动）
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 128;
      this.analyser.smoothingTimeConstant = 0.82;
      this.freqData = new Uint8Array(this.analyser.frequencyBinCount);

      // 程序化空灵混响冲激响应
      this.reverbNode = this.createReverb(2.4, 2.6);
      const reverbWet = this.ctx.createGain();
      reverbWet.gain.value = 0.34;

      this.musicBus.connect(this.analyser);
      this.musicBus.connect(this.reverbNode);
      this.reverbNode.connect(reverbWet);
      reverbWet.connect(this.analyser);

      this.analyser.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  createReverb(duration = 2.2, decay = 2.5) {
    const rate = this.ctx.sampleRate;
    const length = Math.floor(rate * duration);
    const impulse = this.ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const env = Math.pow(1 - i / length, decay);
        data[i] = (Math.random() * 2 - 1) * env;
      }
    }
    const convolver = this.ctx.createConvolver();
    convolver.buffer = impulse;
    return convolver;
  }

  setMuted(mute) {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.8, this.ctx.currentTime, 0.06);
    }
  }

  /**
   * 启动深空氛围底噪（柔和双振荡器低通滤波 Space Pad）
   */
  startSpacePad() {
    this.unlock();
    if (this.padNodes) return;

    const now = this.ctx.currentTime;
    const oscA = this.ctx.createOscillator();
    const oscB = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    const padGain = this.ctx.createGain();

    oscA.type = 'sawtooth';
    oscA.frequency.setValueAtTime(130.81, now); // C3
    oscB.type = 'triangle';
    oscB.frequency.setValueAtTime(196.45, now); // 微微失谐的 G3，产生宇宙漂浮感

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(240, now);
    filter.Q.value = 1.4;

    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(0.11, now);
    lfoGain.gain.setValueAtTime(85, now);
    lfo.connect(lfoGain).connect(filter.frequency);

    padGain.gain.setValueAtTime(0.0001, now);
    padGain.gain.linearRampToValueAtTime(0.042, now + 3.2);

    oscA.connect(filter);
    oscB.connect(filter);
    filter.connect(padGain).connect(this.musicBus);

    oscA.start(now);
    oscB.start(now);
    lfo.start(now);

    this.padNodes = { oscA, oscB, lfo, padGain };
  }

  /**
   * 八音盒 / 空灵风铃单音合成
   */
  playBellNote(freq, duration = 1.8, volume = 0.14, delay = 0) {
    if (!this.ctx || !freq) return;
    const now = this.ctx.currentTime + delay;

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const osc3 = this.ctx.createOscillator();
    const g1 = this.ctx.createGain();
    const g2 = this.ctx.createGain();
    const g3 = this.ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);

    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2, now);

    osc3.type = 'sine';
    osc3.frequency.setValueAtTime(freq * 3, now);

    g1.gain.setValueAtTime(0.0001, now);
    g1.gain.linearRampToValueAtTime(volume, now + 0.014);
    g1.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    g2.gain.setValueAtTime(0.0001, now);
    g2.gain.linearRampToValueAtTime(volume * 0.24, now + 0.01);
    g2.gain.exponentialRampToValueAtTime(0.0001, now + duration * 0.55);

    g3.gain.setValueAtTime(0.0001, now);
    g3.gain.linearRampToValueAtTime(volume * 0.09, now + 0.006);
    g3.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);

    osc1.connect(g1).connect(this.musicBus);
    osc2.connect(g2).connect(this.musicBus);
    osc3.connect(g3).connect(this.musicBus);

    osc1.start(now);
    osc2.start(now);
    osc3.start(now);
    osc1.stop(now + duration + 0.05);
    osc2.stop(now + duration + 0.05);
    osc3.stop(now + 0.22);
  }

  /**
   * 五声音阶递进点亮音效（点亮第 1~6 颗星辰，越点越华丽）
   */
  playPentatonicStar(litOrderIndex) {
    this.unlock();
    const idx = Math.min(litOrderIndex, this.pentatonic.length - 1);
    const root = this.pentatonic[idx];
    const chord = [root];
    if (idx >= 1) chord.push(this.pentatonic[Math.min(idx + 2, 5)] * 0.5);
    if (idx >= 2) chord.push(root * 1.5);
    if (idx >= 4) chord.push(root * 2.0);

    chord.forEach((f, i) => {
      this.playBellNote(f, 2.1, 0.13 - i * 0.015, i * 0.07);
    });
  }

  /**
   * 星际曲速跃迁音效（滤波扫频白噪声 + 低频推升）
   */
  playWarpSweep() {
    this.unlock();
    const now = this.ctx.currentTime;
    const dur = 1.9;

    const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * dur), this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 2.8;
    filter.frequency.setValueAtTime(140, now);
    filter.frequency.exponentialRampToValueAtTime(2400, now + 1.15);
    filter.frequency.exponentialRampToValueAtTime(260, now + dur);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.8);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(filter).connect(gain).connect(this.musicBus);
    noise.start(now);

    // 跃迁终点空灵和弦
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this.playBellNote(f, 2.4, 0.09, 1.35 + i * 0.06);
    });
  }

  /**
   * 粒子变形星尘滑音
   */
  playMorphWhoosh() {
    this.unlock();
    this.pentatonic.forEach((f, i) => {
      this.playBellNote(f, 1.9, 0.085, i * 0.08);
    });
  }

  /**
   * 烟花升空与炸裂音效（滤波白噪声）
   */
  playFireworkBurst() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const dur = 0.65;
    const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * dur), this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 2.2);
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900 + Math.random() * 1100, now);
    filter.frequency.exponentialRampToValueAtTime(220, now + dur);
    filter.Q.value = 1.2;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(filter).connect(gain).connect(this.musicBus);
    src.start(now);
  }

  /**
   * 启动八音盒版《生日快乐歌》循环编曲
   */
  startBirthdaySong() {
    this.unlock();
    if (this.isPlayingSong) return;
    this.isPlayingSong = true;
    this.noteIndex = 0;

    const beatMs = 520;
    const tick = () => {
      if (!this.isPlayingSong) return;
      const [melody, bass, third, beats] = this.birthdayScore[this.noteIndex];
      this.playBellNote(melody * 2, Math.max(1.5, beats * 1.15), 0.14, 0);
      if (bass > 0) this.playBellNote(bass, 2.1, 0.065, 0.02);
      if (third > 0) this.playBellNote(third * 2, 1.8, 0.045, 0.045);

      this.noteIndex = (this.noteIndex + 1) % this.birthdayScore.length;
      this.songTimer = setTimeout(tick, beats * beatMs);
    };
    tick();
  }

  stopBirthdaySong() {
    this.isPlayingSong = false;
    if (this.songTimer) {
      clearTimeout(this.songTimer);
      this.songTimer = null;
    }
  }

  /**
   * 实时音频能量值（0 ~ 1），供 GPU 粒子着色器做律动响应
   */
  getAudioBeat() {
    if (!this.analyser || !this.freqData || this.muted) return 0;
    this.analyser.getByteFrequencyData(this.freqData);
    let sum = 0;
    const bins = Math.min(24, this.freqData.length);
    for (let i = 0; i < bins; i++) {
      sum += this.freqData[i];
    }
    return Math.min(1, sum / (bins * 165));
  }

  /**
   * 启动麦克风吹气监测（微信/无权限/无设备自动触发 onFallback）
   */
  async startMicBlowDetector(onLevel, onFallback) {
    this.unlock();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      onFallback();
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false
        }
      });
      this.micStream = stream;
      this.micSource = this.ctx.createMediaStreamSource(stream);
      this.micAnalyser = this.ctx.createAnalyser();
      this.micAnalyser.fftSize = 256;
      this.micAnalyser.smoothingTimeConstant = 0.65;
      this.micData = new Uint8Array(this.micAnalyser.frequencyBinCount);
      this.micSource.connect(this.micAnalyser);

      const monitor = () => {
        if (!this.micAnalyser) return;
        this.micAnalyser.getByteFrequencyData(this.micData);
        // 吹气声主要集中在低中频段（前 20 个频点）
        let lowSum = 0;
        let totalSum = 0;
        for (let i = 0; i < 20; i++) lowSum += this.micData[i];
        for (let i = 0; i < 64; i++) totalSum += this.micData[i];
        const level = Math.min(1, (lowSum / (20 * 145)) * 0.65 + (totalSum / (64 * 120)) * 0.35);
        onLevel(level);
        this.micRaf = requestAnimationFrame(monitor);
      };
      monitor();
    } catch (_) {
      onFallback();
    }
  }

  stopMicBlowDetector() {
    if (this.micRaf) {
      cancelAnimationFrame(this.micRaf);
      this.micRaf = null;
    }
    if (this.micSource) {
      try { this.micSource.disconnect(); } catch (_) {}
      this.micSource = null;
    }
    this.micAnalyser = null;
    if (this.micStream) {
      this.micStream.getTracks().forEach((t) => t.stop());
      this.micStream = null;
    }
  }
}
