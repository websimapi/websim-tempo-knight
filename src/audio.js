export class AudioSystem {
    constructor() {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        this.bpm = 120;
        this.beatDuration = 60 / this.bpm;
        this.nextNoteTime = 0;
        this.isPlaying = false;
        this.beatCallbacks = [];
        this.lookahead = 25.0; // ms
        this.scheduleAheadTime = 0.1; // s
        this.currentBeatIndex = 0;

        this.assets = {
            bgm: null,
            hit: null,
            miss: null,
            note: null
        };
        
        // C Major scale relative to C4 (semitones)
        // C, D, E, F, G, A, B across 2 octaves
        this.scale = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21, 23, 24];
    }

    async loadAssets() {
        const loadBuffer = async (url) => {
            const response = await fetch(url);
            if (!response.ok) throw new Error(`Failed to load ${url}`);
            const arrayBuffer = await response.arrayBuffer();
            return await this.ctx.decodeAudioData(arrayBuffer);
        };

        try {
            this.assets.bgm = await loadBuffer('adventure_beat.mp3');
            this.assets.hit = await loadBuffer('sfx_sword_hit.mp3');
            this.assets.miss = await loadBuffer('sfx_miss.mp3');
            this.assets.note = await loadBuffer('sfx_synth_c4.mp3');
        } catch (e) {
            console.error("Error loading audio assets:", e);
        }
    }

    start() {
        if (this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
        if (this.isPlaying) return;

        this.isPlaying = true;
        this.nextNoteTime = this.ctx.currentTime + 0.1;
        this.timerID = setInterval(() => this.scheduler(), this.lookahead);

        this.playBGM();
    }

    playBGM() {
        if (!this.assets.bgm) return;
        const source = this.ctx.createBufferSource();
        source.buffer = this.assets.bgm;
        source.loop = true;
        source.connect(this.ctx.destination);
        source.start(this.nextNoteTime);
    }

    playSFX(name) {
        if (!this.assets[name]) return;
        const source = this.ctx.createBufferSource();
        source.buffer = this.assets[name];
        source.connect(this.ctx.destination);
        source.start();
    }

    // Play a note from the scale based on an index (e.g., combo count)
    playMelodyNote(index) {
        if (!this.assets.note) return;
        
        const scaleIndex = index % this.scale.length;
        const semitones = this.scale[scaleIndex];
        
        // Pitch shift: rate = 2 ^ (semitones / 12)
        const rate = Math.pow(2, semitones / 12);

        const source = this.ctx.createBufferSource();
        source.buffer = this.assets.note;
        source.playbackRate.value = rate;
        
        // Simple envelope to prevent clicking
        const gainNode = this.ctx.createGain();
        gainNode.gain.setValueAtTime(0.4, this.ctx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.5);

        source.connect(gainNode);
        gainNode.connect(this.ctx.destination);
        
        source.start();
    }

    scheduler() {
        while (this.nextNoteTime < this.ctx.currentTime + this.scheduleAheadTime) {
            this.scheduleNote(this.nextNoteTime);
            this.nextNoteTime += this.beatDuration;
        }
    }

    scheduleNote(time) {
        // Notify game logic of a beat
        // We use a slight delay in JS main thread to sync visuals with audio time
        const delay = (time - this.ctx.currentTime) * 1000;
        setTimeout(() => {
            this.currentBeatIndex++;
            this.beatCallbacks.forEach(cb => cb(this.currentBeatIndex));
        }, Math.max(0, delay));
    }

    onBeat(callback) {
        this.beatCallbacks.push(callback);
    }

    // Check if player input is within the "window" of the beat
    checkTiming() {
        const now = this.ctx.currentTime;
        // Calculate time distance to nearest beat
        // We can infer beat times from nextNoteTime logic or modulo
        // Easier: check against the tracked nextNoteTime - beatDuration (the current beat)
        // or nextNoteTime (the upcoming beat)

        // Simple logic: Is it close to a beat?
        // Since we are running a fixed BPM, we can math it.
        const timeInBeats = now / this.beatDuration;
        const nearestBeat = Math.round(timeInBeats);
        const diff = Math.abs(timeInBeats - nearestBeat) * this.beatDuration;

        // Window of 0.15s (150ms) either side
        return diff < 0.15;
    }
}