export class RockRadio {
    constructor() {
        this.context = null;
        this.master = null;
        this.guitarBus = null;
        this.bassBus = null;
        this.noiseBuffer = null;
        this.timer = null;
        this.nextStepAt = 0;
        this.step = 0;
        this.playing = false;
        this.bpm = 104;
    }

    get isPlaying() {
        return this.playing;
    }

    async start() {
        const AudioContextClass = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!AudioContextClass) return false;

        try {
            this.context = new AudioContextClass();
            await this.context.resume();

            const ctx = this.context;
            const compressor = ctx.createDynamicsCompressor();
            compressor.threshold.value = -20;
            compressor.knee.value = 16;
            compressor.ratio.value = 4;
            compressor.attack.value = .004;
            compressor.release.value = .16;
            compressor.connect(ctx.destination);

            this.master = ctx.createGain();
            this.master.gain.value = .22;
            this.master.connect(compressor);

            const distortion = ctx.createWaveShaper();
            distortion.curve = this.makeDistortionCurve(210);
            distortion.oversample = "4x";
            const guitarFilter = ctx.createBiquadFilter();
            guitarFilter.type = "lowpass";
            guitarFilter.frequency.value = 3600;
            guitarFilter.Q.value = .7;
            this.guitarBus = ctx.createGain();
            this.guitarBus.gain.value = .52;
            this.guitarBus.connect(guitarFilter);
            guitarFilter.connect(distortion);
            distortion.connect(this.master);

            this.bassBus = ctx.createGain();
            this.bassBus.gain.value = .7;
            this.bassBus.connect(this.master);
            this.noiseBuffer = this.createNoiseBuffer(ctx);

            this.step = 0;
            this.nextStepAt = ctx.currentTime + .06;
            this.playing = true;
            this.timer = setInterval(() => this.schedule(), 25);
            this.schedule();
            return true;
        } catch {
            this.stop();
            return false;
        }
    }

    stop() {
        if (this.timer) clearInterval(this.timer);
        this.timer = null;
        this.playing = false;

        const ctx = this.context;
        if (ctx) {
            try {
                if (this.master) {
                    this.master.gain.cancelScheduledValues(ctx.currentTime);
                    this.master.gain.setTargetAtTime(.0001, ctx.currentTime, .025);
                }
            } catch { }
            setTimeout(() => ctx.close().catch(() => { }), 140);
        }

        this.context = null;
        this.master = null;
        this.guitarBus = null;
        this.bassBus = null;
        this.noiseBuffer = null;
    }

    toggle() {
        if (this.playing) {
            this.stop();
            return Promise.resolve(false);
        }
        return this.start();
    }

    schedule() {
        if (!this.playing || !this.context) return;
        const ctx = this.context;
        const sixteenth = 60 / this.bpm / 4;
        const horizon = ctx.currentTime + .16;

        while (this.nextStepAt < horizon) {
            this.playStep(this.step, this.nextStepAt);
            this.nextStepAt += sixteenth;
            this.step = (this.step + 1) % 16;
        }
    }

    playStep(step, time) {
        const beat = Math.floor(step / 4);
        const roots = [40, 40, 43, 45];
        const riff = [52, 55, 59, 55, 62, 59, 55, 52, 55, 59, 62, 64, 62, 59, 55, 52];

        if (step === 0 || step === 8) this.playKick(time);
        if (step === 4 || step === 12) this.playSnare(time);
        if (step % 2 === 0) this.playHat(time, step === 14);

        if (step === 0 || step === 8) {
            const root = roots[beat];
            this.playGuitarChord(root, time, .31);
            this.playBass(root - 12, time, .34);
        } else if ([3, 4, 7, 10, 11, 14, 15].includes(step)) {
            this.playGuitarNote(riff[step], time, .115, .065);
        } else if (step === 6 || step === 14) {
            this.playBass(roots[beat] - 12, time, .16);
        }
    }

    playGuitarChord(root, time, duration) {
        [root, root + 7, root + 12].forEach((note, index) => {
            this.playGuitarNote(note, time + index * .009, duration, .095);
        });
        this.playGuitarNote(root + 19, time + .026, duration * .72, .035);
    }

    playGuitarNote(note, time, duration, volume) {
        const ctx = this.context;
        if (!ctx || !this.guitarBus) return;
        const frequency = this.noteFrequency(note);

        [-5, 5].forEach((detune, index) => {
            const oscillator = ctx.createOscillator();
            const envelope = ctx.createGain();
            const filter = ctx.createBiquadFilter();
            oscillator.type = index ? "square" : "sawtooth";
            oscillator.frequency.value = frequency;
            oscillator.detune.value = detune;
            filter.type = "lowpass";
            filter.frequency.setValueAtTime(2400, time);
            filter.frequency.exponentialRampToValueAtTime(1050, time + duration);
            envelope.gain.setValueAtTime(.0001, time);
            envelope.gain.linearRampToValueAtTime(volume * (index ? .38 : 1), time + .008);
            envelope.gain.exponentialRampToValueAtTime(.0001, time + duration);
            oscillator.connect(filter);
            filter.connect(envelope);
            envelope.connect(this.guitarBus);
            oscillator.start(time);
            oscillator.stop(time + duration + .02);
        });
    }

    playBass(note, time, duration) {
        const ctx = this.context;
        if (!ctx || !this.bassBus) return;
        const oscillator = ctx.createOscillator();
        const envelope = ctx.createGain();
        oscillator.type = "triangle";
        oscillator.frequency.value = this.noteFrequency(note);
        envelope.gain.setValueAtTime(.0001, time);
        envelope.gain.linearRampToValueAtTime(.105, time + .012);
        envelope.gain.exponentialRampToValueAtTime(.0001, time + duration);
        oscillator.connect(envelope);
        envelope.connect(this.bassBus);
        oscillator.start(time);
        oscillator.stop(time + duration + .02);
    }

    playKick(time) {
        const ctx = this.context;
        const oscillator = ctx.createOscillator();
        const envelope = ctx.createGain();
        oscillator.type = "sine";
        oscillator.frequency.setValueAtTime(125, time);
        oscillator.frequency.exponentialRampToValueAtTime(42, time + .13);
        envelope.gain.setValueAtTime(.0001, time);
        envelope.gain.linearRampToValueAtTime(.34, time + .004);
        envelope.gain.exponentialRampToValueAtTime(.0001, time + .17);
        oscillator.connect(envelope);
        envelope.connect(this.master);
        oscillator.start(time);
        oscillator.stop(time + .19);
    }

    playSnare(time) {
        const ctx = this.context;
        const noise = ctx.createBufferSource();
        const filter = ctx.createBiquadFilter();
        const envelope = ctx.createGain();
        noise.buffer = this.noiseBuffer;
        filter.type = "highpass";
        filter.frequency.value = 1100;
        envelope.gain.setValueAtTime(.0001, time);
        envelope.gain.linearRampToValueAtTime(.16, time + .003);
        envelope.gain.exponentialRampToValueAtTime(.0001, time + .12);
        noise.connect(filter);
        filter.connect(envelope);
        envelope.connect(this.master);
        noise.start(time);
        noise.stop(time + .13);

        const body = ctx.createOscillator();
        const bodyGain = ctx.createGain();
        body.type = "triangle";
        body.frequency.setValueAtTime(185, time);
        bodyGain.gain.setValueAtTime(.0001, time);
        bodyGain.gain.linearRampToValueAtTime(.07, time + .002);
        bodyGain.gain.exponentialRampToValueAtTime(.0001, time + .075);
        body.connect(bodyGain);
        bodyGain.connect(this.master);
        body.start(time);
        body.stop(time + .08);
    }

    playHat(time, open = false) {
        const ctx = this.context;
        const noise = ctx.createBufferSource();
        const filter = ctx.createBiquadFilter();
        const envelope = ctx.createGain();
        noise.buffer = this.noiseBuffer;
        filter.type = "highpass";
        filter.frequency.value = 7200;
        envelope.gain.setValueAtTime(open ? .035 : .019, time);
        envelope.gain.exponentialRampToValueAtTime(.0001, time + (open ? .12 : .035));
        noise.connect(filter);
        filter.connect(envelope);
        envelope.connect(this.master);
        noise.start(time);
        noise.stop(time + (open ? .13 : .04));
    }

    createNoiseBuffer(ctx) {
        const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        return buffer;
    }

    makeDistortionCurve(amount) {
        const samples = 2048;
        const curve = new Float32Array(samples);
        const drive = Math.max(1.5, amount / 35);
        const normalizer = Math.tanh(drive);
        for (let i = 0; i < samples; i++) {
            const x = (i * 2) / samples - 1;
            curve[i] = Math.tanh(x * drive) / normalizer;
        }
        return curve;
    }

    noteFrequency(note) {
        return 440 * Math.pow(2, (note - 69) / 12);
    }
}
